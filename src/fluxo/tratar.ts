import { padronizar, fundoEhBranco } from '@/imagem/padronizar';
import { processarCalcadoDetalhado } from '@/imagem/calcado';
import { ajustarRoupa, type Refazer } from '@/ia/ajusteRoupa';
import { conferir } from '@/ia/conferencia';
import { diferencaDeCor, LIMITE_DELTA_E } from '@/imagem/cor';
import type { ClienteIA } from '@/ia/cliente';
import type { Config } from '@/regras/config';
import type { Foto, Resultado } from './processarFoto';

export type OpcoesIA = {
  cliente: ClienteIA;
  config: Pick<Config, 'maxRefazer' | 'precoImagemUsd'> & Partial<Pick<Config, 'precoVisaoUsd'>>;
  /** Reserva o gasto no banco antes de chamar a IA. Devolve false se o limite diário não comporta. */
  reservarGasto(fotoId: string, usd: number): Promise<boolean>;
};

// Escolhe o tratamento da imagem.
// - Etiqueta: só padroniza (1200x1200, fundo branco).
// - Calçado: só recorta e limpa o fundo (nunca usa IA que recria a imagem). Se o recorte
//   não for confiável, vai para revisão humana em vez de sair errado.
// - Roupa: a IA ajusta, outra chamada confere contra a original, e refaz até `maxRefazer` vezes.
//   Nada ajustado pela IA vai para `final` sem passar na conferência.
export async function tratarFoto(foto: Foto, original: Buffer, ia?: OpcoesIA): Promise<Resultado> {
  if (foto.posicao === 'etiqueta') return { pronta: true, final: await padronizar(original) };

  if (foto.produto.tipo === 'calcado') {
    const r = await processarCalcadoDetalhado(original);
    if (r.confiavel) return { pronta: true, final: r.imagem };
    return {
      pronta: false,
      observacao: 'Recorte do calçado pouco confiável: confira o fundo e a borda antes de aprovar.',
      candidata: r.imagem,
    };
  }

  if (!ia) throw new Error('IA não configurada para ajustar roupa');
  return tratarRoupa(foto, original, ia);
}

async function tratarRoupa(foto: Foto, original: Buffer, ia: OpcoesIA): Promise<Resultado> {
  const { cliente, config } = ia;
  const base = await padronizar(original);
  // Cada tentativa gasta uma edição de imagem e uma conferência (leitura de imagem).
  const custoTentativa = config.precoImagemUsd + (config.precoVisaoUsd ?? 0);
  let gastoFoto = 0;
  const motivoPessoa = foto.motivoRefazer?.trim();
  let refazer: Refazer | undefined = motivoPessoa ? { problemas: [], observacao: motivoPessoa } : undefined;
  let ultima: Buffer | undefined;
  let motivo = 'A conferência não aprovou a foto.';

  for (let tentativa = 0; tentativa <= config.maxRefazer; tentativa++) {
    if (!(await ia.reservarGasto(foto.id, custoTentativa))) {
      if (tentativa === 0) {
        return { pronta: false, adiar: true, observacao: 'Limite diário de gasto com IA atingido: a foto será processada quando o limite liberar.' };
      }
      motivo = 'Limite diário de gasto com IA atingido durante as tentativas. ' + motivo;
      break;
    }

    gastoFoto += custoTentativa;
    let ajustada: Buffer;
    try {
      ajustada = await ajustarRoupa(original, foto.posicao, cliente, refazer);
    } catch (e) {
      console.error('Falha da IA ao ajustar a foto', foto.id, (e as Error).message); // detalhe só no log do servidor
      return {
        pronta: false,
        observacao: 'A IA não conseguiu ajustar a foto agora. Tente refazer mais tarde.',
        candidata: ultima ?? base,
        custoUsd: gastoFoto,
      };
    }

    let padronizada: Buffer;
    try {
      padronizada = await padronizar(ajustada);
    } catch {
      motivo = 'A IA devolveu um arquivo que não é imagem válida.';
      continue;
    }
    ultima = padronizada;

    const veredito = await conferir(base, padronizada, cliente);
    const fundoBranco = await fundoEhBranco(padronizada);
    // Checagem objetiva além da IA: a cor média da peça não pode ter mudado.
    const deltaE = veredito.aprovado && fundoBranco ? await diferencaDeCor(base, padronizada) : 0;
    const corIgual = deltaE <= LIMITE_DELTA_E;
    if (veredito.aprovado && fundoBranco && corIgual) return { pronta: true, final: padronizada, custoUsd: gastoFoto };

    const msgCor = 'A cor da peça ficou diferente da original.';
    motivo = !veredito.aprovado ? veredito.observacao || motivo : !fundoBranco ? 'O fundo da imagem ajustada não ficou branco.' : msgCor;
    const dicas = [veredito.aprovado ? '' : veredito.observacao, fundoBranco ? '' : 'O fundo precisa ficar branco liso (#FFFFFF).', corIgual ? '' : `${msgCor} Mantenha exatamente a mesma cor.`];
    refazer = { problemas: veredito.problemas, observacao: dicas.filter(Boolean).join(' ') };
  }

  return { pronta: false, observacao: `Conferência reprovou: ${motivo}`, candidata: ultima ?? base, custoUsd: gastoFoto };
}
