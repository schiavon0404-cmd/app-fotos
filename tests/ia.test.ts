import { describe, it, expect } from 'vitest';
import type { ClienteIA, LerImagemParams } from '@/ia/cliente';
import { ajustarRoupa } from '@/ia/ajusteRoupa';
import { conferir } from '@/ia/conferencia';

const A = Buffer.from('original');
const B = Buffer.from('ajustada');

function cliente(sobre: Partial<ClienteIA> = {}) {
  const editadas: string[] = [];
  const lidas: LerImagemParams[] = [];
  const c: ClienteIA = {
    editarImagem: async (_i, instrucao) => { editadas.push(instrucao); return Buffer.from('nova'); },
    lerImagem: async (p) => { lidas.push(p); return { aprovado: true, problemas: [], observacao: 'ok' }; },
    ...sobre,
  };
  return { c, editadas, lidas };
}

describe('ajustarRoupa', () => {
  it('usa a instrução da posição e devolve a imagem nova', async () => {
    const { c, editadas } = cliente();
    expect((await ajustarRoupa(A, 'costas', c)).toString()).toBe('nova');
    expect(editadas[0]).toMatch(/amassos/i);
    expect(editadas[0]).toMatch(/COSTAS/);
    expect(editadas[0]).toMatch(/NÃO mude a cor/i);
  });
  it('look usa cabide ou manequim e proíbe pessoa', async () => {
    const { c, editadas } = cliente();
    await ajustarRoupa(A, 'look', c);
    expect(editadas[0]).toMatch(/cabide|manequim/i);
    expect(editadas[0]).toMatch(/nenhuma pessoa/i);
  });
  it('ao refazer, põe os problemas apontados e a observação na instrução', async () => {
    const { c, editadas } = cliente();
    await ajustarRoupa(A, 'frente', c, { problemas: ['cor', 'logotipo'], observacao: 'a cor ficou mais clara' });
    expect(editadas[0]).toMatch(/a cor e o logotipo/);
    expect(editadas[0]).toMatch(/a cor ficou mais clara/);
  });
  it('motivo escrito por uma pessoa entra na instrução, mesmo sem problemas listados', async () => {
    const { c, editadas } = cliente();
    await ajustarRoupa(A, 'frente', c, { problemas: [], observacao: 'a gola ficou torta' });
    expect(editadas[0]).toMatch(/a gola ficou torta/);
    expect(editadas[0]).toMatch(/reprovada/i);
  });
  it('refazer sem problema e sem observação não muda a instrução', async () => {
    const { c, editadas } = cliente();
    await ajustarRoupa(A, 'frente', c);
    await ajustarRoupa(A, 'frente', c, { problemas: [], observacao: '  ' });
    expect(editadas[1]).toBe(editadas[0]);
  });
  it('etiqueta não é ajustada pela IA', async () => {
    const { c, editadas } = cliente();
    await expect(ajustarRoupa(A, 'etiqueta', c)).rejects.toThrow(/etiqueta/i);
    expect(editadas).toEqual([]);
  });
  it('posição de calçado é recusada (calçado nunca é recriado)', async () => {
    const { c, editadas } = cliente();
    await expect(ajustarRoupa(A, 'solado', c)).rejects.toThrow(/roupa/i);
    expect(editadas).toEqual([]);
  });
});

describe('conferir', () => {
  it('manda as duas imagens, original primeiro, e aprova quando tudo bate', async () => {
    const { c, lidas } = cliente();
    const v = await conferir(A, B, c);
    expect(v).toEqual({ aprovado: true, problemas: [], observacao: 'ok' });
    expect(lidas[0].imagens).toEqual([A, B]);
    expect(lidas[0].instrucao).toMatch(/cor/i);
  });
  it('problema de cor reprova', async () => {
    const { c } = cliente({ lerImagem: async () => ({ aprovado: false, problemas: ['cor'], observacao: 'mais clara' }) });
    const v = await conferir(A, B, c);
    expect(v.aprovado).toBe(false);
    expect(v.problemas).toEqual(['cor']);
  });
  it('aprovado=true com problemas listados é tratado como reprovado', async () => {
    const { c } = cliente({ lerImagem: async () => ({ aprovado: true, problemas: ['estampa'], observacao: 'x' }) });
    expect((await conferir(A, B, c)).aprovado).toBe(false);
  });
  it('resposta fora do formato reprova com "conferência inválida"', async () => {
    for (const ruim of [null, 'oi', {}, { aprovado: 'sim' }, { aprovado: true, problemas: ['sapato'], observacao: '' }]) {
      const { c } = cliente({ lerImagem: async () => ruim });
      const v = await conferir(A, B, c);
      expect(v.aprovado).toBe(false);
      expect(v.observacao).toMatch(/conferência inválida/i);
    }
  });
  it('erro da IA reprova (nunca aprova sem conferir)', async () => {
    const { c } = cliente({ lerImagem: async () => { throw new Error('503'); } });
    const v = await conferir(A, B, c);
    expect(v.aprovado).toBe(false);
    expect(v.observacao).toMatch(/não foi possível conferir/i);
  });
  it('tempo esgotado reprova', async () => {
    const { c } = cliente({ lerImagem: () => new Promise(() => {}) });
    const v = await conferir(A, B, c, 20);
    expect(v.aprovado).toBe(false);
    expect(v.observacao).toMatch(/tempo/i);
  });
});
