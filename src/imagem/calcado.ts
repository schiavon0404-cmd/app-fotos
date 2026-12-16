import sharp from 'sharp';
import { padronizar } from './padronizar';

// Calçado: só recorta, limpa o fundo, deixa branco e enquadra em 1200x1200.
// Nada aqui recria a imagem: os pixels do calçado são os da foto original.
const LADO_MASCARA = 700;
const LIMITE_CONFIANCA = 0.6;

export type ResultadoCalcado = { imagem: Buffer; confianca: number; confiavel: boolean };

function mediana(v: number[]): number {
  const o = [...v].sort((a, b) => a - b);
  return o[Math.floor(o.length / 2)];
}

function morfologia(m: Uint8Array, w: number, h: number, r: number, dilatar: boolean): Uint8Array {
  const alvo = dilatar ? 1 : 0;
  const passo = (src: Uint8Array, horizontal: boolean) => {
    const dst = new Uint8Array(src.length);
    for (let y = 0; y < h; y++)
      for (let x = 0; x < w; x++) {
        let achou = false;
        for (let k = -r; k <= r && !achou; k++) {
          const xx = horizontal ? x + k : x, yy = horizontal ? y : y + k;
          if (xx < 0 || yy < 0 || xx >= w || yy >= h) continue; // fora da foto não conta
          if (src[yy * w + xx] === alvo) achou = true;
        }
        dst[y * w + x] = achou ? alvo : 1 - alvo;
      }
    return dst;
  };
  return passo(passo(m, true), false);
}

function componentes(m: Uint8Array, w: number, h: number) {
  const rotulo = new Int32Array(m.length);
  const areas: number[] = [0];
  const pilha = new Int32Array(m.length);
  for (let i = 0; i < m.length; i++) {
    if (!m[i] || rotulo[i]) continue;
    const id = areas.length;
    let topo = 0, area = 0;
    pilha[topo++] = i; rotulo[i] = id;
    while (topo) {
      const p = pilha[--topo]; area++;
      const x = p % w, y = (p - x) / w;
      if (x > 0 && m[p - 1] && !rotulo[p - 1]) { rotulo[p - 1] = id; pilha[topo++] = p - 1; }
      if (x < w - 1 && m[p + 1] && !rotulo[p + 1]) { rotulo[p + 1] = id; pilha[topo++] = p + 1; }
      if (y > 0 && m[p - w] && !rotulo[p - w]) { rotulo[p - w] = id; pilha[topo++] = p - w; }
      if (y < h - 1 && m[p + w] && !rotulo[p + w]) { rotulo[p + w] = id; pilha[topo++] = p + w; }
    }
    areas.push(area);
  }
  return { rotulo, areas };
}

function preencherBuracos(m: Uint8Array, w: number, h: number): Uint8Array {
  const fundo = new Uint8Array(m.length);
  const pilha = new Int32Array(m.length);
  let topo = 0;
  const semear = (p: number) => { if (!m[p] && !fundo[p]) { fundo[p] = 1; pilha[topo++] = p; } };
  for (let x = 0; x < w; x++) { semear(x); semear((h - 1) * w + x); }
  for (let y = 0; y < h; y++) { semear(y * w); semear(y * w + w - 1); }
  while (topo) {
    const p = pilha[--topo];
    const x = p % w, y = (p - x) / w;
    if (x > 0) semear(p - 1);
    if (x < w - 1) semear(p + 1);
    if (y > 0) semear(p - w);
    if (y < h - 1) semear(p + w);
  }
  const fora = new Uint8Array(m.length);
  for (let i = 0; i < m.length; i++) fora[i] = m[i] || !fundo[i] ? 1 : 0; // o que o fundo não alcança é calçado
  return fora;
}

function segmentar(px: Buffer, w: number, h: number) {
  // Cor do fundo = mediana da borda da foto.
  const borda: number[] = [];
  const r = Math.min(3, Math.floor(Math.min(w, h) / 4));
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) if (x < r || y < r || x >= w - r || y >= h - r) borda.push((y * w + x) * 3);
  const bg = [0, 1, 2].map((c) => mediana(borda.map((i) => px[i + c])));
  const dist = (i: number) => Math.hypot(px[i] - bg[0], px[i + 1] - bg[1], px[i + 2] - bg[2]);
  const db = borda.map(dist);
  const mu = db.reduce((a, b) => a + b, 0) / db.length;
  const sigma = Math.sqrt(db.reduce((a, b) => a + (b - mu) ** 2, 0) / db.length);
  const limite = Math.max(32, mu + 4 * sigma);

  let m: Uint8Array = new Uint8Array(w * h);
  for (let i = 0; i < w * h; i++) m[i] = dist(i * 3) > limite ? 1 : 0;
  m = morfologia(morfologia(m, w, h, 2, true), w, h, 2, false); // fecha frestas finas (cadarço, costura)

  const { rotulo, areas } = componentes(m, w, h);
  const maior = Math.max(0, ...areas);
  const manter = new Set<number>();
  areas.forEach((a, id) => { if (id > 0 && a >= maior * 0.1 && a >= w * h * 0.004) manter.add(id); });
  for (let i = 0; i < m.length; i++) m[i] = manter.has(rotulo[i]) ? 1 : 0;
  m = preencherBuracos(m, w, h);

  let area = 0, toqueBorda = 0, anelTotal = 0;
  let x0 = w, y0 = h, x1 = -1, y1 = -1;
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      const dentro = m[y * w + x] === 1;
      const naBorda = x === 0 || y === 0 || x === w - 1 || y === h - 1;
      if (naBorda) anelTotal++;
      if (!dentro) continue;
      area++;
      if (naBorda) toqueBorda++;
      if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y;
    }
  const fracao = area / (w * h);
  let confianca = 0.95;
  if (fracao < 0.02 || fracao > 0.85) confianca = 0.1;
  else {
    if (toqueBorda / anelTotal > 0.02) confianca -= 0.5; // peça cortada pela borda ou fundo parecido
    if (manter.size > 3) confianca -= 0.2;
  }
  return { m, area, caixa: area ? { x0, y0, x1, y1 } : null, confianca };
}

export async function processarCalcadoDetalhado(buf: Buffer): Promise<ResultadoCalcado> {
  const base = sharp(buf).rotate().flatten({ background: '#ffffff' }).removeAlpha();
  const cheia = await base.clone().raw().toBuffer({ resolveWithObject: true });
  const W = cheia.info.width, H = cheia.info.height;
  const esc = Math.min(1, LADO_MASCARA / Math.max(W, H));
  const w = Math.max(3, Math.round(W * esc)), h = Math.max(3, Math.round(H * esc));
  const pequena = await base.clone().resize(w, h, { fit: 'fill' }).raw().toBuffer();

  const seg = segmentar(pequena, w, h);
  if (!seg.caixa || seg.confianca < LIMITE_CONFIANCA) {
    // Sem recorte confiável: devolve a foto só padronizada e avisa que não é confiável.
    return { imagem: await padronizar(buf), confianca: seg.confianca, confiavel: false };
  }

  const m255 = Buffer.from(seg.m.map((v) => (v ? 255 : 0)));
  const alfa = await sharp(m255, { raw: { width: w, height: h, channels: 1 } })
    .resize(W, H, { kernel: 'cubic' }).blur(1).extractChannel(0).raw().toBuffer();
  const saida = Buffer.alloc(W * H * 3);
  for (let i = 0; i < W * H; i++) {
    const a = alfa[i];
    for (let c = 0; c < 3; c++) saida[i * 3 + c] = (cheia.data[i * 3 + c] * a + 255 * (255 - a)) / 255;
  }

  const { x0, y0, x1, y1 } = seg.caixa;
  const margem = Math.round(0.06 * Math.max(x1 - x0, y1 - y0) / esc);
  const left = Math.max(0, Math.floor(x0 / esc) - margem), top = Math.max(0, Math.floor(y0 / esc) - margem);
  const right = Math.min(W, Math.ceil((x1 + 1) / esc) + margem), bottom = Math.min(H, Math.ceil((y1 + 1) / esc) + margem);
  const recorte = await sharp(saida, { raw: { width: W, height: H, channels: 3 } })
    .extract({ left, top, width: right - left, height: bottom - top })
    .png({ compressionLevel: 1 }).toBuffer();

  return { imagem: await padronizar(recorte), confianca: seg.confianca, confiavel: true };
}

export async function processarCalcado(buf: Buffer): Promise<Buffer> {
  return (await processarCalcadoDetalhado(buf)).imagem;
}
