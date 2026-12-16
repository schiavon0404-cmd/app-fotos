import { describe, it, expect } from 'vitest';
import { lerEtiqueta } from '@/ia/etiqueta';
import type { ClienteIA } from '@/ia/cliente';

function clienteComResposta(resposta: unknown): ClienteIA {
  return {
    lerImagem: async () => resposta,
    editarImagem: async () => { throw new Error('não deve ser chamado'); },
  };
}
const img = Buffer.from('fake');

describe('lerEtiqueta', () => {
  it('devolve os campos lidos e tipo calçado', async () => {
    const c = clienteComResposta({ codigo: '45821', cor: 'AZUL', tamanho: '42', marca: 'Nike', tipo: 'calcado', confianca: 0.93 });
    expect(await lerEtiqueta(img, c)).toEqual({ codigo: '45821', cor: 'AZUL', tamanho: '42', marca: 'Nike', tipo: 'calcado', confianca: 0.93 });
  });
  it('mantém null quando a IA não leu o código, sem inventar', async () => {
    const c = clienteComResposta({ codigo: null, cor: 'Azul', tamanho: null, marca: null, tipo: 'roupa', confianca: 0.2 });
    const r = await lerEtiqueta(img, c);
    expect(r.codigo).toBeNull();
    expect(r.tamanho).toBeNull();
  });
  it('trata texto vazio como null', async () => {
    const c = clienteComResposta({ codigo: '   ', cor: '', tamanho: null, marca: null, tipo: 'roupa', confianca: 0.5 });
    const r = await lerEtiqueta(img, c);
    expect(r.codigo).toBeNull();
    expect(r.cor).toBeNull();
  });
  it('lança erro claro quando a resposta vem fora do formato', async () => {
    const c = clienteComResposta({ codigo: 123, tipo: 'roupa' });
    await expect(lerEtiqueta(img, c)).rejects.toThrow(/etiqueta/i);
  });
  it('só aceita tipo roupa ou calcado', async () => {
    const c = clienteComResposta({ codigo: '1', cor: 'a', tamanho: null, marca: null, tipo: 'acessorio', confianca: 1 });
    await expect(lerEtiqueta(img, c)).rejects.toThrow(/etiqueta/i);
  });
  it('propaga falha da IA com mensagem em português', async () => {
    const c: ClienteIA = { lerImagem: async () => { throw new Error('timeout'); }, editarImagem: async () => Buffer.alloc(0) };
    await expect(lerEtiqueta(img, c)).rejects.toThrow(/não consegui ler a etiqueta/i);
  });
});
