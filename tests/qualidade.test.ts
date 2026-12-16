import { describe, it, expect } from 'vitest';
import { avaliarQualidade } from '@/imagem/qualidade';

type Img = { width: number; height: number; data: Uint8ClampedArray };

function imagem(w: number, h: number, pixel: (x: number, y: number) => number): Img {
  const data = new Uint8ClampedArray(w * h * 4);
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      const v = pixel(x, y), i = (y * w + x) * 4;
      data[i] = data[i + 1] = data[i + 2] = v;
      data[i + 3] = 255;
    }
  return { width: w, height: h, data };
}

describe('avaliarQualidade', () => {
  it('foto com detalhes marcados é nítida', () => {
    const xadrez = imagem(64, 64, (x, y) => (((x >> 1) + (y >> 1)) % 2 ? 255 : 0));
    expect(avaliarQualidade(xadrez).nitida).toBe(true);
  });
  it('foto lisa e borrada não é nítida', () => {
    const borrada = imagem(64, 64, (x) => 100 + x); // degradê suave
    expect(avaliarQualidade(borrada).nitida).toBe(false);
  });
  it('foto escura não é clara', () => {
    expect(avaliarQualidade(imagem(32, 32, () => 20)).clara).toBe(false);
  });
  it('foto bem iluminada é clara', () => {
    expect(avaliarQualidade(imagem(32, 32, () => 200)).clara).toBe(true);
  });
  it('borda branca com peça escura no meio tem fundo claro', () => {
    const f = imagem(64, 64, (x, y) => (x < 8 || y < 8 || x >= 56 || y >= 56 ? 255 : 30));
    expect(avaliarQualidade(f).fundoClaro).toBe(true);
  });
  it('fundo escuro não é fundo claro', () => {
    expect(avaliarQualidade(imagem(64, 64, () => 60)).fundoClaro).toBe(false);
  });
  it('imagem vazia não quebra e é reprovada', () => {
    const r = avaliarQualidade({ width: 0, height: 0, data: new Uint8ClampedArray(0) });
    expect(r).toEqual({ nitida: false, clara: false, fundoClaro: false });
  });
});
