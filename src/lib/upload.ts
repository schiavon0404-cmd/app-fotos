import sharp from 'sharp';
import { ErroDeEntrada } from './erros';

export const LIMITE_BYTES = 12 * 1024 * 1024;
// Foto de celular tem até uns 50 MP; acima disso é suspeito (imagem "bomba" que gasta toda a memória ao abrir).
export const LIMITE_PIXELS = 50_000_000;
export const OPCOES_SHARP = { limitInputPixels: LIMITE_PIXELS } as const;
const FORMATOS = new Set(['jpeg', 'png', 'webp']);

// Recusa cedo, pelo cabeçalho, antes de ler o corpo inteiro do pedido.
export function exigirTamanhoDoPedido(req: Request): void {
  const declarado = Number(req.headers.get('content-length'));
  if (Number.isFinite(declarado) && declarado > LIMITE_BYTES + 512 * 1024) {
    throw new ErroDeEntrada('A foto é grande demais (limite de 12 MB)');
  }
}

// Confere o arquivo recebido: tamanho e conteúdo real (não confia no nome nem no tipo declarado).
export async function validarImagem(arquivo: File | null | undefined | FormDataEntryValue): Promise<Buffer> {
  if (!arquivo || typeof arquivo === 'string') throw new ErroDeEntrada('Nenhuma foto foi enviada');
  if (arquivo.size > LIMITE_BYTES) throw new ErroDeEntrada('A foto é grande demais (limite de 12 MB)');
  const buf = Buffer.from(await arquivo.arrayBuffer());
  try {
    const meta = await sharp(buf, OPCOES_SHARP).metadata();
    if (!meta.format || !FORMATOS.has(meta.format)) throw new Error('formato');
    if (!meta.width || !meta.height || meta.width * meta.height > LIMITE_PIXELS) throw new Error('pixels');
  } catch {
    throw new ErroDeEntrada('O arquivo enviado não é uma imagem válida (use JPEG, PNG ou WebP, até 50 megapixels)');
  }
  return buf;
}
