// Avaliação rápida da foto no próprio celular, antes do envio.
// Os limites abaixo são pontos de partida; calibrar com fotos reais das lojas (ver ledger).
export type Pixels = { width: number; height: number; data: Uint8ClampedArray };
export type Qualidade = { nitida: boolean; clara: boolean; fundoClaro: boolean };

const LIMITE_NITIDEZ = 40; // variância do Laplaciano
const LIMITE_CLARA = 70; // brilho médio (0 a 255)
const LIMITE_FUNDO = 170; // brilho médio da borda

function cinza(p: Pixels): Float32Array {
  const g = new Float32Array(p.width * p.height);
  for (let i = 0; i < g.length; i++) {
    const o = i * 4;
    g[i] = 0.299 * p.data[o] + 0.587 * p.data[o + 1] + 0.114 * p.data[o + 2];
  }
  return g;
}

export function avaliarQualidade(p: Pixels): Qualidade {
  const { width: w, height: h } = p;
  if (w < 3 || h < 3 || p.data.length < w * h * 4) return { nitida: false, clara: false, fundoClaro: false };
  const g = cinza(p);

  let soma = 0;
  for (let i = 0; i < g.length; i++) soma += g[i];
  const media = soma / g.length;

  let n = 0, s = 0, s2 = 0;
  for (let y = 1; y < h - 1; y++)
    for (let x = 1; x < w - 1; x++) {
      const i = y * w + x;
      const lap = g[i - 1] + g[i + 1] + g[i - w] + g[i + w] - 4 * g[i];
      n++; s += lap; s2 += lap * lap;
    }
  const variancia = s2 / n - (s / n) ** 2;

  const faixa = Math.max(1, Math.round(Math.min(w, h) * 0.1));
  let bSoma = 0, bN = 0;
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      if (x < faixa || y < faixa || x >= w - faixa || y >= h - faixa) { bSoma += g[y * w + x]; bN++; }
    }

  return { nitida: variancia > LIMITE_NITIDEZ, clara: media >= LIMITE_CLARA, fundoClaro: bSoma / bN >= LIMITE_FUNDO };
}
