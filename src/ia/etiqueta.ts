import { z } from 'zod';
import type { ClienteIA } from './cliente';
import type { Tipo } from '@/regras/tipos';

export type DadosEtiqueta = {
  codigo: string | null;
  cor: string | null;
  tamanho: string | null;
  marca: string | null;
  tipo: Tipo;
  confianca: number;
};

const texto = z.union([z.string(), z.null()]).transform((v) => (v && v.trim() ? v.trim() : null));

const Resposta = z.object({
  codigo: texto,
  cor: texto,
  tamanho: texto,
  marca: texto,
  tipo: z.enum(['roupa', 'calcado']),
  confianca: z.number().min(0).max(1),
});

const SCHEMA = {
  type: 'object',
  properties: {
    codigo: { type: ['string', 'null'] },
    cor: { type: ['string', 'null'] },
    tamanho: { type: ['string', 'null'] },
    marca: { type: ['string', 'null'] },
    tipo: { type: 'string', enum: ['roupa', 'calcado'] },
    confianca: { type: 'number' },
  },
  required: ['codigo', 'cor', 'tamanho', 'marca', 'tipo', 'confianca'],
  additionalProperties: false,
};

const INSTRUCAO = `Você lê etiquetas de produtos de uma loja de moda e calçados no Brasil.
Na foto há a etiqueta do produto. Extraia:
- codigo: o código do produto do sistema da loja (número ou código de barras impresso). Se não estiver legível, use null. Nunca invente.
- cor: a cor escrita na etiqueta. Se não houver, use null.
- tamanho e marca: como estão escritos; null se não houver.
- tipo: "calcado" se o produto é calçado (tênis, sandália, bota etc.), senão "roupa".
- confianca: de 0 a 1, o quanto você tem certeza da leitura do código e da cor.
Responda só no formato pedido.`;

export async function lerEtiqueta(imagem: Buffer, cliente: ClienteIA): Promise<DadosEtiqueta> {
  let bruto: unknown;
  try {
    bruto = await cliente.lerImagem({ instrucao: INSTRUCAO, imagens: [imagem], nomeSchema: 'etiqueta', schema: SCHEMA });
  } catch {
    throw new Error('Não consegui ler a etiqueta agora. Tente de novo ou digite os dados.');
  }
  const r = Resposta.safeParse(bruto);
  if (!r.success) throw new Error('A leitura da etiqueta veio em formato inválido. Digite os dados.');
  return r.data;
}
