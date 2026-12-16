import instrucoes from '../../instrucoes/roupa.json';
import type { ClienteIA } from './cliente';
import type { Posicao } from '@/regras/tipos';

export type Problema = 'cor' | 'estampa' | 'logotipo' | 'forma' | 'quantidade';
export type Refazer = { problemas: Problema[]; observacao?: string };

const rotulos = instrucoes.rotulos as Record<Problema, string>;
const posicoes = instrucoes.posicoes as Partial<Record<Posicao, string>>;

function lista(itens: string[]): string {
  if (itens.length <= 1) return itens.join('');
  return `${itens.slice(0, -1).join(', ')} e ${itens[itens.length - 1]}`;
}

// A instrução de cada posição fica em instrucoes/roupa.json, para o dono ajustar sem mexer no código.
export function montarInstrucao(posicao: Posicao, refazer?: Refazer): string {
  if (posicao === 'etiqueta') throw new Error('A foto da etiqueta não é ajustada pela IA');
  const especifica = posicoes[posicao];
  if (!especifica) throw new Error(`A posição "${posicao}" não é de roupa: calçado nunca é recriado pela IA`);
  const partes = [instrucoes.base, especifica];
  const obs = refazer?.observacao?.trim() ?? '';
  if (refazer && refazer.problemas.length) {
    const nomes = lista(refazer.problemas.map((p) => rotulos[p]));
    partes.push(instrucoes.refazer.replaceAll('{problemas}', nomes).replace('{observacao}', obs).trim());
  } else if (obs) {
    // Motivo escrito por uma pessoa (ou problema que não é de conferência, como o fundo).
    partes.push(instrucoes.refazerGeral.replace('{observacao}', obs));
  }
  return partes.join('\n\n');
}

export async function ajustarRoupa(original: Buffer, posicao: Posicao, cliente: ClienteIA, refazer?: Refazer): Promise<Buffer> {
  return cliente.editarImagem(original, montarInstrucao(posicao, refazer));
}
