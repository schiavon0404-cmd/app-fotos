import sharp from 'sharp';

// Diferença máxima aceita entre a cor média da peça na original e na ajustada (CIELAB, ΔE76).
// Defesa extra além da conferência da IA. Ajustar no teste com produtos reais.
export const LIMITE_DELTA_E = 25;

const LADO = 200;
const BRANCO_MIN = 240; // pixel com os três canais acima disso conta como fundo branco
const PECA_MIN = 0.01; // menos de 1% de pixels de peça: não dá para medir (ex.: peça branca em fundo branco)

function paraLab([r, g, b]: number[]): number[] {
  const lin = (v: number) => { const c = v / 255; return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4; };
  const [R, G, B] = [lin(r), lin(g), lin(b)];
  const X = (R * 0.4124 + G * 0.3576 + B * 0.1805) / 0.95047;
  const Y = R * 0.2126 + G * 0.7152 + B * 0.0722;
  const Z = (R * 0.0193 + G * 0.1192 + B * 0.9505) / 1.08883;
  const f = (t: number) => (t > 0.008856 ? Math.cbrt(t) : 7.787 * t + 16 / 116);
  return [116 * f(Y) - 16, 500 * (f(X) - f(Y)), 200 * (f(Y) - f(Z))];
}

async function pixels(img: Buffer): Promise<Buffer> {
  return sharp(img, { limitInputPixels: 40_000_000 }).resize(LADO, LADO, { fit: 'fill' }).removeAlpha().raw().toBuffer();
}

// Cor média da peça: usa só os pixels que NÃO são fundo branco na imagem ajustada, e compara com os
// mesmos pontos da original (assim a parede ou a mesa da foto original não contam como "peça").
// Devolve 0 quando não há peça suficiente para medir; nesse caso só a conferência da IA vale.
export async function diferencaDeCor(original: Buffer, ajustada: Buffer): Promise<number> {
  const [o, a] = await Promise.all([pixels(original), pixels(ajustada)]);
  const somaO = [0, 0, 0];
  const somaA = [0, 0, 0];
  let n = 0;
  for (let i = 0; i < a.length; i += 3) {
    if (a[i] >= BRANCO_MIN && a[i + 1] >= BRANCO_MIN && a[i + 2] >= BRANCO_MIN) continue;
    for (let c = 0; c < 3; c++) { somaO[c] += o[i + c]; somaA[c] += a[i + c]; }
    n++;
  }
  if (n < LADO * LADO * PECA_MIN) return 0;
  const lo = paraLab(somaO.map((s) => s / n));
  const la = paraLab(somaA.map((s) => s / n));
  return Math.hypot(lo[0] - la[0], lo[1] - la[1], lo[2] - la[2]);
}
