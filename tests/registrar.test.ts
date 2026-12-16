import { describe, it, expect, vi } from 'vitest';
import { registrarFoto, type DepsRegistro } from '@/fluxo/registrarFoto';
import { validarNovoProduto } from '@/fluxo/novoProduto';
import { ErroDeEntrada } from '@/lib/erros';

function deps(sobre: Partial<DepsRegistro> = {}): DepsRegistro & { chamadas: string[] } {
  const chamadas: string[] = [];
  return {
    chamadas,
    buscarProduto: async (id) => (id === 'p1' ? { id: 'p1', tipo: 'roupa' as const, codigo: '45821', cor: 'Azul' } : null),
    versoesDaFoto: async () => [],
    guardarArquivo: async (c) => { chamadas.push(`guardar:${c}`); },
    inserirFoto: async (f) => { chamadas.push(`inserir:${f.status}:v${f.versao}`); return { id: 'f1' }; },
    iniciarProcessamento: async (id) => { chamadas.push(`processar:${id}`); },
    ...sobre,
  };
}
const arquivo = Buffer.from('x');

describe('registrarFoto', () => {
  it('guarda o arquivo, cria a linha pendente e dispara o processamento', async () => {
    const d = deps();
    const r = await registrarFoto(d, { produtoId: 'p1', ordem: 2, posicao: 'frente', arquivo });
    expect(r).toEqual({ fotoId: 'f1', versao: 1 });
    expect(d.chamadas).toEqual(['guardar:p1/02-v1.jpg', 'inserir:pendente:v1', 'processar:f1']);
  });
  it('refazer uma foto cria nova versão e nunca sobrescreve', async () => {
    const d = deps({ versoesDaFoto: async () => [1, 2] });
    const r = await registrarFoto(d, { produtoId: 'p1', ordem: 3, posicao: 'costas', arquivo });
    expect(r.versao).toBe(3);
    expect(d.chamadas[0]).toBe('guardar:p1/03-v3.jpg');
  });
  it('recusa posição que não combina com a ordem do tipo de peça', async () => {
    await expect(registrarFoto(deps(), { produtoId: 'p1', ordem: 2, posicao: 'lateral', arquivo })).rejects.toBeInstanceOf(ErroDeEntrada);
  });
  it('recusa ordem fora da sequência', async () => {
    await expect(registrarFoto(deps(), { produtoId: 'p1', ordem: 6, posicao: 'look', arquivo })).rejects.toBeInstanceOf(ErroDeEntrada);
  });
  it('recusa produto que não existe', async () => {
    await expect(registrarFoto(deps(), { produtoId: 'zzz', ordem: 1, posicao: 'etiqueta', arquivo })).rejects.toThrow(/produto/i);
  });
  it('se não conseguir guardar o arquivo, não cria linha nem processa', async () => {
    const d = deps({ guardarArquivo: async () => { throw new Error('storage fora'); } });
    await expect(registrarFoto(d, { produtoId: 'p1', ordem: 1, posicao: 'etiqueta', arquivo })).rejects.toThrow(/storage/);
    expect(d.chamadas).toEqual([]);
  });
  it('se falhar ao disparar o processamento, a foto continua pendente (não perde)', async () => {
    const d = deps({ iniciarProcessamento: vi.fn(async () => { throw new Error('fila fora'); }) });
    const r = await registrarFoto(d, { produtoId: 'p1', ordem: 1, posicao: 'etiqueta', arquivo });
    expect(r.fotoId).toBe('f1');
  });
});

describe('validarNovoProduto', () => {
  const ok = { codigo: ' 45821 ', cor: ' Azul ', tipo: 'roupa', marca: ' Nike ', tamanho: 'M' };
  it('limpa espaços e aceita dados completos', () => {
    expect(validarNovoProduto(ok)).toEqual({ codigo: '45821', cor: 'Azul', tipo: 'roupa', marca: 'Nike', tamanho: 'M' });
  });
  it('recusa código vazio, cor só com símbolos e tipo inválido', () => {
    expect(() => validarNovoProduto({ ...ok, codigo: '  ' })).toThrow(ErroDeEntrada);
    expect(() => validarNovoProduto({ ...ok, cor: '///' })).toThrow(ErroDeEntrada);
    expect(() => validarNovoProduto({ ...ok, tipo: 'acessorio' })).toThrow(ErroDeEntrada);
  });
  it('marca e tamanho são opcionais', () => {
    expect(validarNovoProduto({ codigo: '1', cor: 'a', tipo: 'calcado' })).toEqual({ codigo: '1', cor: 'a', tipo: 'calcado', marca: null, tamanho: null });
  });
});
