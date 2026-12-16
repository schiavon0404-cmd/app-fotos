import { describe, it, expect } from 'vitest';
import { criarOuReusarProduto, type DepsProduto } from '@/fluxo/criarProduto';

function deps(existente: string | null): DepsProduto & { criados: unknown[] } {
  const criados: unknown[] = [];
  return {
    criados,
    buscarPorPasta: async () => (existente ? { id: existente } : null),
    inserir: async (p) => { criados.push(p); return { id: 'novo' }; },
  };
}
const entrada = { codigo: '45821', cor: 'Azul Marinho/Branco', tipo: 'roupa', marca: 'X', tamanho: 'M' };

describe('criarOuReusarProduto', () => {
  it('cria o produto novo com a pasta calculada e o dono', async () => {
    const d = deps(null);
    const r = await criarOuReusarProduto(d, entrada, 'u1');
    expect(r).toEqual({ id: 'novo', jaExistia: false });
    expect(d.criados[0]).toMatchObject({ pasta: '45821_AZUL-MARINHO-BRANCO', criado_por: 'u1', codigo: '45821' });
  });
  it('mesmo código e cor reaproveita o produto e avisa que já existia', async () => {
    const d = deps('p9');
    const r = await criarOuReusarProduto(d, entrada, 'u1');
    expect(r).toEqual({ id: 'p9', jaExistia: true });
    expect(d.criados).toEqual([]);
  });
  it('dados inválidos não chegam ao banco', async () => {
    const d = deps(null);
    await expect(criarOuReusarProduto(d, { ...entrada, codigo: '' }, 'u1')).rejects.toThrow();
    expect(d.criados).toEqual([]);
  });
});
