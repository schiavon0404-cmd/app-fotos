import sharp from 'sharp';

export const LADO_FINAL = 1200;

// Deixa a foto no padrão dos marketplaces: JPEG 1200x1200, fundo branco, peça centralizada sem esticar.
export async function padronizar(buf: Buffer): Promise<Buffer> {
  return sharp(buf)
    .rotate() // aplica a rotação gravada pelo celular
    .flatten({ background: '#ffffff' }) // transparência vira branco
    .resize(LADO_FINAL, LADO_FINAL, { fit: 'contain', background: '#ffffff' })
    .toColourspace('srgb')
    .jpeg({ quality: 92 })
    .toBuffer();
}

// Confere se a borda da foto é branca (a peça não deve encostar nas bordas).
export async function fundoEhBranco(buf: Buffer): Promise<boolean> {
  const lado = 200, faixa = 4;
  const { data, info } = await sharp(buf).rotate().removeAlpha().resize(lado, lado, { fit: 'fill' }).raw().toBuffer({ resolveWithObject: true });
  let total = 0, brancos = 0;
  for (let y = 0; y < lado; y++)
    for (let x = 0; x < lado; x++) {
      if (x >= faixa && y >= faixa && x < lado - faixa && y < lado - faixa) continue;
      const i = (y * lado + x) * info.channels;
      total++;
      if (data[i] >= 235 && data[i + 1] >= 235 && data[i + 2] >= 235) brancos++;
    }
  return brancos / total >= 0.95;
}
