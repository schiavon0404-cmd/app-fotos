import type { Posicao } from './tipos';

function limpar(texto: string): string {
  return texto
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toUpperCase()
    .replace(/[^A-Z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

export function limparCor(cor: string): string {
  return limpar(cor);
}

function codigoValido(codigo: string): string {
  const limpo = limpar(codigo);
  if (!limpo) throw new Error('O código do produto é obrigatório para nomear a foto');
  return limpo;
}

function corValida(cor: string): string {
  const limpa = limparCor(cor);
  if (!limpa) throw new Error('A cor do produto é obrigatória para nomear a foto');
  return limpa;
}

export function nomePasta(p: { codigo: string; cor: string }): string {
  return `${codigoValido(p.codigo)}_${corValida(p.cor)}`;
}

export function nomeArquivo(p: { codigo: string; cor: string; ordem: number; posicao: Posicao }): string {
  const ordem = String(p.ordem).padStart(2, '0');
  return `${nomePasta(p)}_${ordem}-${p.posicao}.jpg`;
}
