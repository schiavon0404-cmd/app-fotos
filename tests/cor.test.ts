import { describe, it, expect } from 'vitest';
import sharp from 'sharp';
import { diferencaDeCor, LIMITE_DELTA_E } from '@/imagem/cor';

const peca = (fundo: string, cor: string) =>
  sharp(Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="600" height="600"><rect width="100%" height="100%" fill="${fundo}"/><rect x="150" y="150" width="300" height="300" fill="${cor}"/></svg>`)).jpeg({ quality: 95 }).toBuffer();

describe('diferencaDeCor', () => {
  it('mesma peça com fundo diferente (parede cinza na original, branco na ajustada): quase zero', async () => {
    const d = await diferencaDeCor(await peca('#9a9a9a', '#8b1a1a'), await peca('#ffffff', '#8b1a1a'));
    expect(d).toBeLessThan(5);
  });
  it('peça azul virou vermelha: passa muito do limite', async () => {
    const d = await diferencaDeCor(await peca('#ffffff', '#1a1a8b'), await peca('#ffffff', '#8b1a1a'));
    expect(d).toBeGreaterThan(LIMITE_DELTA_E);
  });
  it('variação leve de brilho (amassado tirado, luz mais limpa) fica abaixo do limite', async () => {
    const d = await diferencaDeCor(await peca('#ffffff', '#8b1a1a'), await peca('#ffffff', '#962323'));
    expect(d).toBeLessThan(LIMITE_DELTA_E);
  });
  it('peça branca em fundo branco não dá para medir: devolve 0 e só a conferência da IA vale', async () => {
    expect(await diferencaDeCor(await peca('#ffffff', '#ffffff'), await peca('#ffffff', '#ffffff'))).toBe(0);
  });
});
