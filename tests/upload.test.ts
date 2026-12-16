import { describe, it, expect } from 'vitest';
import sharp from 'sharp';
import { validarImagem, exigirTamanhoDoPedido, LIMITE_BYTES, LIMITE_PIXELS } from '@/lib/upload';

async function jpeg() {
  return sharp({ create: { width: 20, height: 20, channels: 3, background: '#fff' } }).jpeg().toBuffer();
}

describe('validarImagem', () => {
  it('aceita um JPEG de verdade', async () => {
    const buf = await jpeg();
    const r = await validarImagem(new File([new Uint8Array(buf)], 'a.jpg', { type: 'image/jpeg' }));
    expect(r.length).toBe(buf.length);
  });
  it('recusa arquivo que diz ser imagem mas não é', async () => {
    await expect(validarImagem(new File(['<script>alert(1)</script>'], 'a.jpg', { type: 'image/jpeg' }))).rejects.toThrow(/imagem válida/i);
  });
  it('recusa arquivo grande demais', async () => {
    const grande = new File([new Uint8Array(LIMITE_BYTES + 1)], 'a.jpg', { type: 'image/jpeg' });
    await expect(validarImagem(grande)).rejects.toThrow(/grande demais/i);
  });
  it('recusa imagem com pixels demais (bomba de descompressão), mesmo pequena em bytes', async () => {
    const lado = Math.ceil(Math.sqrt(LIMITE_PIXELS)) + 10;
    const enorme = await sharp({ create: { width: lado, height: lado, channels: 3, background: '#000' } }).png({ compressionLevel: 9 }).toBuffer();
    expect(enorme.length).toBeLessThan(LIMITE_BYTES);
    await expect(validarImagem(new File([new Uint8Array(enorme)], 'a.png', { type: 'image/png' }))).rejects.toThrow(/imagem válida/i);
  }, 60000);
  it('recusa cedo pelo cabeçalho quando o pedido declara tamanho enorme', () => {
    const req = new Request('http://x', { method: 'POST', headers: { 'content-length': String(LIMITE_BYTES * 5) }, body: 'x' });
    expect(() => exigirTamanhoDoPedido(req)).toThrow(/grande demais/i);
    expect(() => exigirTamanhoDoPedido(new Request('http://x', { method: 'POST', body: 'x' }))).not.toThrow();
  });
  it('recusa quando não veio arquivo', async () => {
    await expect(validarImagem(null)).rejects.toThrow(/nenhuma foto/i);
  });
});
