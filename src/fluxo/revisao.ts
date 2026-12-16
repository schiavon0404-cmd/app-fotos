import { ErroDeEntrada } from '@/lib/erros';
import { nomeArquivo, nomePasta } from '@/regras/nomes';
import type { Posicao, Tipo } from '@/regras/tipos';
import type { EnvioDrive } from '@/drive/enviar';
import type { Usuario } from '@/lib/auth';

export type FotoRevisao = {
  id: string; ordem: number; posicao: Posicao; versao: number;
  status: 'pendente' | 'processando' | 'pronta' | 'revisar';
  driveId: string | null; driveOriginalId: string | null;
  caminhoOriginal: string; caminhoFinal: string | null; observacao: string | null;
  produto: { codigo: string; cor: string; tipo: Tipo };
};

export type CamposRevisao = Partial<{
  status: FotoRevisao['status']; driveId: string | null; driveOriginalId: string | null;
  observacao: string | null; versao: number; motivoRefazer: string | null; caminhoFinal: string | null;
}>;

// Biblioteca de decisões (aprovadas e refeitas) para treinar o agente depois.
export type Exemplo = {
  fotoId: string; codigo: string; cor: string; tipo: Tipo; posicao: Posicao;
  decisao: 'aprovado' | 'refazer'; motivo: string | null; observacaoIa: string | null;
  driveId: string | null; driveOriginalId: string | null; criadoPor: string;
};

export type DepsRevisao = {
  carregar(id: string): Promise<FotoRevisao | null>;
  /** Troca o status só se ainda for `de` e a foto continuar na versão e com a imagem que a pessoa viu. Devolve false se outra pessoa chegou antes. */
  reservar(id: string, de: FotoRevisao['status'], para: FotoRevisao['status'], visto: Visto): Promise<boolean>;
  atualizar(id: string, campos: CamposRevisao): Promise<void>;
  baixar(caminho: string): Promise<Buffer>;
  enviarDrive(p: EnvioDrive): Promise<{ driveId: string }>;
  apagarTemporario(caminhos: string[]): Promise<void>;
  registrarExemplo(e: Exemplo): Promise<void>;
  iniciarProcessamento(fotoId: string): Promise<void>;
};

// O que a pessoa estava vendo na tela ao decidir. A decisão só vale para essa versão e essa imagem.
export type Visto = { versao: number; caminhoFinal: string | null };
export type PedidoRevisao = { fotoId: string; acao: 'aprovar' | 'refazer'; motivo?: string } & Visto;
export const MOTIVO_MAX = 500;

async function semFalhar(fn: () => Promise<unknown>): Promise<void> {
  try { await fn(); } catch { /* limpeza e registro de exemplo não podem desfazer uma decisão já tomada */ }
}

export async function decidirRevisao(
  deps: DepsRevisao,
  pedido: PedidoRevisao,
  usuario: Pick<Usuario, 'id'>,
): Promise<{ status: 'pronta' | 'pendente' }> {
  const motivo = pedido.motivo?.trim() || null;
  if (motivo && motivo.length > MOTIVO_MAX) throw new ErroDeEntrada(`O motivo pode ter no máximo ${MOTIVO_MAX} letras`);

  const foto = await deps.carregar(pedido.fotoId);
  if (!foto) throw new ErroDeEntrada('Foto não encontrada');
  if (foto.status !== 'revisar') throw new ErroDeEntrada('Essa foto não está esperando revisão');
  const visto: Visto = { versao: pedido.versao, caminhoFinal: pedido.caminhoFinal ?? null };
  if (foto.versao !== visto.versao || (foto.caminhoFinal ?? null) !== visto.caminhoFinal) {
    throw new ErroDeEntrada('Essa foto mudou desde que você abriu a página. Recarregue e confira de novo.');
  }
  if (pedido.acao === 'aprovar' && !foto.caminhoFinal) {
    throw new ErroDeEntrada('Não há imagem ajustada para aprovar. Peça para refazer.');
  }
  if (!(await deps.reservar(foto.id, 'revisar', 'processando', visto))) {
    throw new ErroDeEntrada('Essa foto já foi decidida por outra pessoa');
  }

  const exemplo = (decisao: Exemplo['decisao'], driveId: string | null, driveOriginalId: string | null): Exemplo => ({
    fotoId: foto.id, codigo: foto.produto.codigo, cor: foto.produto.cor, tipo: foto.produto.tipo, posicao: foto.posicao,
    decisao, motivo, observacaoIa: foto.observacao, driveId, driveOriginalId, criadoPor: usuario.id,
  });

  try {
    if (pedido.acao === 'aprovar') {
      const pasta = nomePasta(foto.produto);
      const nome = nomeArquivo({ ...foto.produto, ordem: foto.ordem, posicao: foto.posicao });
      let driveId = foto.driveId;
      let driveOriginalId = foto.driveOriginalId;
      if (!driveId) {
        const imagem = await deps.baixar(foto.caminhoFinal as string);
        driveId = (await deps.enviarDrive({ pasta, subpasta: 'final', nome, arquivo: imagem, versao: foto.versao })).driveId;
      }
      if (!driveOriginalId) {
        const original = await deps.baixar(foto.caminhoOriginal);
        driveOriginalId = (await deps.enviarDrive({ pasta, subpasta: 'original', nome, arquivo: original, versao: foto.versao })).driveId;
      }
      await deps.atualizar(foto.id, { status: 'pronta', driveId, driveOriginalId, observacao: null });
      await semFalhar(() => deps.registrarExemplo(exemplo('aprovado', driveId, driveOriginalId)));
      await semFalhar(() => deps.apagarTemporario([foto.caminhoOriginal, foto.caminhoFinal as string]));
      return { status: 'pronta' };
    }

    // Refazer: versão nova (nunca sobrescreve), volta para a fila com o motivo na instrução.
    await deps.atualizar(foto.id, {
      status: 'pendente', versao: foto.versao + 1, motivoRefazer: motivo, caminhoFinal: null, driveId: null, observacao: null,
    });
    await semFalhar(() => deps.registrarExemplo(exemplo('refazer', null, foto.driveOriginalId)));
    if (foto.caminhoFinal) await semFalhar(() => deps.apagarTemporario([foto.caminhoFinal as string]));
    await semFalhar(() => deps.iniciarProcessamento(foto.id)); // se falhar, fica pendente e o reprocessar retoma
    return { status: 'pendente' };
  } catch (e) {
    await semFalhar(() => deps.atualizar(foto.id, { status: 'revisar', observacao: (e as Error).message }));
    throw e;
  }
}
