import { describe, it, expect } from 'vitest';
import sharp from 'sharp';
import { padronizar, fundoEhBranco } from '@/imagem/padronizar';

const cor = (hex: string) => ({ create: { width: 1, height: 1, channels: 3 as const, background: hex } });

async function retangulo(w: number, h: number, fundo: string, peca?: { w: number; h: number; cor: string }) {
  let img = sharp({ create: { width: w, height: h, channels: 3, background: fundo } });
  if (peca) {
    const p = await sharp({ create: { width: peca.w, height: peca.h, channels: 3, background: peca.cor } }).png().toBuffer();
    img = img.composite([{ input: p, gravity: 'center' }]);
  }
  return img.jpeg().toBuffer();
}
async function pixel(buf: Buffer, x: number, y: number) {
  const { data, info } = await sharp(buf).raw().toBuffer({ resolveWithObject: true });
  const i = (y * info.width + x) * info.channels;
  return [data[i], data[i + 1], data[i + 2]];
}

describe('padronizar', () => {
  it('foto 3000x2000 vira JPEG 1200x1200', async () => {
    const saida = await padronizar(await retangulo(3000, 2000, '#ffffff', { w: 800, h: 800, cor: '#0000ff' }));
    const meta = await sharp(saida).metadata();
    expect([meta.format, meta.width, meta.height]).toEqual(['jpeg', 1200, 1200]);
  });
  it('foto em pé mantém a proporção e ganha bordas brancas, sem esticar', async () => {
    // Peça vermelha 400x2000 num fundo branco 1000x2000: no resultado ela tem ~200 de largura.
    const saida = await padronizar(await retangulo(1000, 2000, '#ffffff', { w: 400, h: 2000, cor: '#ff0000' }));
    const [r1, g1] = await pixel(saida, 500, 500);
    expect(r1).toBeGreaterThan(200); expect(g1).toBeLessThan(60); // vermelho no centro
    const lado = await pixel(saida, 380, 500); // fora da faixa 400–600
    expect(Math.min(...lado)).toBeGreaterThan(235);
  });
  it('PNG com transparência fica com fundo branco', async () => {
    const png = await sharp({ create: { width: 400, height: 400, channels: 4, background: { r: 0, g: 0, b: 0, alpha: 0 } } }).png().toBuffer();
    const saida = await padronizar(png);
    expect(Math.min(...(await pixel(saida, 10, 10)))).toBeGreaterThan(245);
  });
  it('respeita a rotação gravada pelo celular (EXIF)', async () => {
    const base = await sharp({ create: { width: 200, height: 100, channels: 3, background: '#ffffff' } })
      .composite([{ input: await sharp({ create: { width: 200, height: 20, channels: 3, background: '#000000' } }).png().toBuffer(), top: 0, left: 0 }])
      .jpeg().withMetadata({ orientation: 6 }).toBuffer(); // gira 90° para a direita
    const saida = await padronizar(base);
    // 200x100 girado vira 100x200, ampliado para 600x1200 e centralizado (x de 300 a 900).
    // A faixa preta do topo passa a ficar no lado direito (x de 780 a 900).
    expect(Math.max(...(await pixel(saida, 850, 600)))).toBeLessThan(60);
    expect(Math.min(...(await pixel(saida, 400, 600)))).toBeGreaterThan(235);
  });
  it('arquivo que não é imagem lança erro', async () => {
    await expect(padronizar(Buffer.from('isto nao e imagem'))).rejects.toThrow();
  });
});

describe('fundoEhBranco', () => {
  it('é verdadeiro para foto padronizada com bordas brancas', async () => {
    const saida = await padronizar(await retangulo(1000, 2000, '#ffffff', { w: 400, h: 1500, cor: '#222222' }));
    expect(await fundoEhBranco(saida)).toBe(true);
  });
  it('é falso para fundo cinza', async () => {
    expect(await fundoEhBranco(await retangulo(1000, 1000, '#787878'))).toBe(false);
  });
  it('é falso quando a peça encosta e domina a borda', async () => {
    expect(await fundoEhBranco(await retangulo(1000, 1000, '#ffffff', { w: 1000, h: 1000, cor: '#aa0000' }))).toBe(false);
  });
});
