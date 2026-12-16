import { nomeArquivo, nomePasta } from '@/regras/nomes';
import type { Posicao, Tipo } from '@/regras/tipos';
import type { EnvioDrive } from '@/drive/enviar';

export type Foto = {
  id: string; produtoId: string; ordem: number; posicao: Posicao; versao: number;
  status: 'pendente' | 'processando' | 'pronta' | 'revisar';
  driveId: string | null; driveOriginalId: string | null; caminhoOriginal: string;
  produto: { codigo: string; cor: string; tipo: Tipo };
  motivoRefazer?: string | null; // motivo escrito por uma pessoa ao mandar refazer
};

// O que o tratamento da imagem devolve: pronta para o Drive, ou precisa de revisão humana.
export type Resultado =
  | { pronta: true; final: Buffer; custoUsd?: number }
  | { pronta: false; observacao: string; candidata?: Buffer; custoUsd?: number; adiar?: boolean };

export type Campos = Partial<{
  status: Foto['status']; driveId: string; driveOriginalId: string;
  observacao: string | null; custoUsd: number; caminhoFinal: string;
}>;

export type DepsProcessar = {
  carregar(id: string): Promise<Foto | null>;
  /** Pega a foto para este fluxo, de forma atômica. Devolve false se outro fluxo já a pegou ou ela não está esperando processamento. */
  reservar(id: string, versao: number): Promise<boolean>;
  baixarOriginal(caminho: string): Promise<Buffer>;
  atualizar(id: string, campos: Campos): Promise<void>;
  enviarDrive(p: EnvioDrive): Promise<{ driveId: string }>;
  apagarTemporario(caminhos: string[]): Promise<void>;
  tratar(foto: Foto, original: Buffer): Promise<Resultado>;
  guardarCandidata?(foto: Foto, imagem: Buffer): Promise<string>;
  esperaMs?: number;
};

async function repetir<T>(fn: () => Promise<T>, esperaMs: number, vezes = 3): Promise<T> {
  let ultimo: unknown;
  for (let i = 0; i < vezes; i++) {
    try {
      return await fn();
    } catch (e) {
      ultimo = e;
      if (i < vezes - 1 && esperaMs > 0) await new Promise((r) => setTimeout(r, esperaMs * 2 ** i));
    }
  }
  throw ultimo;
}

class ErroDeEtapa extends Error {}

async function etapa<T>(rotulo: string, fn: () => Promise<T>): Promise<T> {
  try {
    return await fn();
  } catch (e) {
    // O detalhe (erro do Drive, da OpenAI, do banco) fica só no log do servidor; a tela mostra uma frase fixa.
    console.error(rotulo, (e as Error).message);
    throw new ErroDeEtapa(rotulo);
  }
}

// Pode ser chamada de novo sem duplicar: foto pronta não refaz, e o que já foi ao Drive não é reenviado.
export async function processarFoto(fotoId: string, deps: DepsProcessar): Promise<void> {
  const foto = await deps.carregar(fotoId);
  if (!foto) throw new Error('Foto não encontrada');
  if (foto.status === 'pronta') return;
  // Duas execuções da mesma foto (retentativa, painel aberto em dois lugares) não podem rodar juntas: só uma pega.
  if (!(await deps.reservar(fotoId, foto.versao))) return;
  const espera = deps.esperaMs ?? 500;
  try {
    const original = await etapa('Falha ao ler a foto guardada', () => repetir(() => deps.baixarOriginal(foto.caminhoOriginal), espera));
    const resultado = await etapa('Falha ao tratar a imagem', () => deps.tratar(foto, original));

    if (!resultado.pronta) {
      // Adiada (ex.: limite diário de gasto): volta a pendente, sem revisão humana, e o reprocessamento tenta de novo.
      if (resultado.adiar) {
        await deps.atualizar(fotoId, { status: 'pendente', observacao: resultado.observacao });
        return;
      }
      // Revisão: a original vai para a pasta `original` do Drive; nada vai para `final`.
      if (!foto.driveOriginalId) {
        const pasta = nomePasta(foto.produto);
        const nome = nomeArquivo({ ...foto.produto, ordem: foto.ordem, posicao: foto.posicao });
        const enviado = await etapa('Falha ao enviar ao Drive', () =>
          repetir(() => deps.enviarDrive({ pasta, subpasta: 'original', nome, arquivo: original, versao: foto.versao }), espera));
        await deps.atualizar(fotoId, { driveOriginalId: enviado.driveId });
      }
      const campos: Campos = { status: 'revisar', observacao: resultado.observacao };
      if (resultado.custoUsd !== undefined) campos.custoUsd = resultado.custoUsd;
      if (resultado.candidata && deps.guardarCandidata) campos.caminhoFinal = await deps.guardarCandidata(foto, resultado.candidata);
      await deps.atualizar(fotoId, campos);
      return;
    }

    const pasta = nomePasta(foto.produto);
    const nome = nomeArquivo({ ...foto.produto, ordem: foto.ordem, posicao: foto.posicao });
    let driveId = foto.driveId;
    let driveOriginalId = foto.driveOriginalId;
    await etapa('Falha ao enviar ao Drive', async () => {
      if (!driveId) {
        driveId = (await repetir(() => deps.enviarDrive({ pasta, subpasta: 'final', nome, arquivo: resultado.final, versao: foto.versao }), espera)).driveId;
        await deps.atualizar(fotoId, { driveId });
      }
      if (!driveOriginalId) {
        driveOriginalId = (await repetir(() => deps.enviarDrive({ pasta, subpasta: 'original', nome, arquivo: original, versao: foto.versao }), espera)).driveId;
        await deps.atualizar(fotoId, { driveOriginalId });
      }
    });

    const fim: Campos = { status: 'pronta', observacao: null };
    if (resultado.custoUsd !== undefined) fim.custoUsd = resultado.custoUsd;
    await deps.atualizar(fotoId, fim);
    await deps.apagarTemporario([foto.caminhoOriginal]);
  } catch (e) {
    if (!(e instanceof ErroDeEtapa)) console.error('Erro ao processar a foto', fotoId, (e as Error).message);
    const observacao = e instanceof ErroDeEtapa ? e.message : 'Erro inesperado ao processar a foto';
    await deps.atualizar(fotoId, { status: 'revisar', observacao });
    throw e;
  }
}
