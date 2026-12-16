import type { Posicao, Tipo } from './tipos';

// Ordem das fotos por tipo de peça. Único lugar para mudar a sequência.
const SEQUENCIAS: Record<Tipo, Posicao[]> = {
  roupa: ['etiqueta', 'frente', 'costas', 'detalhe', 'look'],
  calcado: ['etiqueta', 'lateral', 'par', 'solado', 'detalhe'],
};

export function sequenciaPorTipo(tipo: Tipo): Posicao[] {
  return [...SEQUENCIAS[tipo]];
}
