import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import sharp from 'sharp';
import { processarCalcado, processarCalcadoDetalhado } from '@/imagem/calcado';
import { fundoEhBranco } from '@/imagem/padronizar';

const svg = (bg: string, corpo: string) =>
  sharp(Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="1600" height="1200"><rect width="100%" height="100%" fill="${bg}"/>${corpo}</svg>`)).jpeg({ quality: 95 }).toBuffer();

const TENIS = `<ellipse cx="800" cy="600" rx="500" ry="220" fill="#8b1a1a"/><circle cx="950" cy="600" r="45" fill="#00cc00"/>`;

async function contar(buf: Buffer, quando: (r: number, g: number, b: number) => boolean) {
  const { data, info } = await sharp(buf).raw().toBuffer({ resolveWithObject: true });
  let n = 0, sr = 0, sg = 0, sb = 0;
  for (let i = 0; i < data.length; i += info.channels) {
    if (quando(data[i], data[i + 1], data[i + 2])) { n++; sr += data[i]; sg += data[i + 1]; sb += data[i + 2]; }
  }
  return { n, media: n ? [sr / n, sg / n, sb / n] : [0, 0, 0] };
}

describe('processarCalcado', () => {
  it('devolve JPEG 1200x1200 com fundo branco, mesmo se o fundo original for cinza claro', async () => {
    const saida = await processarCalcado(await svg('#f0f0f0', TENIS));
    const meta = await sharp(saida).metadata();
    expect([meta.format, meta.width, meta.height]).toEqual(['jpeg', 1200, 1200]);
    expect(await fundoEhBranco(saida)).toBe(true);
    const canto = await sharp(saida).extract({ left: 0, top: 0, width: 20, height: 20 }).raw().toBuffer();
    const cantos = await sharp(canto, { raw: { width: 20, height: 20, channels: 3 } }).stats();
    expect(Math.min(...cantos.channels.map((c) => c.min))).toBeGreaterThanOrEqual(245);
  });
  it('mantém as cores reais do calçado, sem recriar', async () => {
    const saida = await processarCalcado(await svg('#f4f4f4', TENIS));
    const vermelho = await contar(saida, (r, g, b) => r > 100 && g < 70 && b < 70);
    expect(vermelho.n).toBeGreaterThan(50000);
    expect(Math.abs(vermelho.media[0] - 0x8b)).toBeLessThan(20);
    expect(Math.abs(vermelho.media[1] - 0x1a)).toBeLessThan(20);
  });
  it('não corta partes de dentro do calçado (buraco com outra cor continua lá)', async () => {
    const saida = await processarCalcado(await svg('#f4f4f4', TENIS));
    const verde = await contar(saida, (r, g, b) => g > 150 && r < 90 && b < 90);
    expect(verde.n).toBeGreaterThan(300);
  });
  it('o calçado fica grande e centralizado no quadro', async () => {
    const saida = await processarCalcado(await svg('#f4f4f4', TENIS));
    const escuro = await contar(saida, (r, g, b) => r < 200 || g < 200 || b < 200);
    expect(escuro.n).toBeGreaterThan(1200 * 1200 * 0.2);
  });
  it('sem objeto claro na foto, a confiança é baixa', async () => {
    const r = await processarCalcadoDetalhado(await svg('#f4f4f4', ''));
    expect(r.confiavel).toBe(false);
  });
  it('com calçado bem separado do fundo, a confiança é alta', async () => {
    const r = await processarCalcadoDetalhado(await svg('#f4f4f4', TENIS));
    expect(r.confiavel).toBe(true);
  });
  it('arquivo que não é imagem lança erro', async () => {
    await expect(processarCalcado(Buffer.from('nada'))).rejects.toThrow();
  });
  it('nunca usa IA generativa: o módulo não importa nada de src/ia nem do openai', () => {
    const fonte = readFileSync('src/imagem/calcado.ts', 'utf8');
    expect(fonte).not.toMatch(/@\/ia|openai|ajusteRoupa/);
  });
});
