import { z } from 'zod';
import { ErroDeEntrada } from '@/lib/erros';
import { nomePasta } from '@/regras/nomes';
import type { Tipo } from '@/regras/tipos';

export type NovoProduto = { codigo: string; cor: string; tipo: Tipo; marca: string | null; tamanho: string | null };

const opcional = z.string().nullish();
const Entrada = z.object({
  codigo: z.string().trim().min(1),
  cor: z.string().trim().min(1),
  tipo: z.enum(['roupa', 'calcado']),
  marca: opcional,
  tamanho: opcional,
});

export function validarNovoProduto(entrada: unknown): NovoProduto {
  const r = Entrada.safeParse(entrada);
  if (!r.success) throw new ErroDeEntrada('Confira o código, a cor e o tipo da peça');
  try {
    nomePasta(r.data); // garante que dá para montar nome de arquivo e pasta
  } catch (e) {
    throw new ErroDeEntrada((e as Error).message);
  }
  const limpa = (v: string | null | undefined) => (v && v.trim() ? v.trim() : null);
  return { codigo: r.data.codigo, cor: r.data.cor, tipo: r.data.tipo, marca: limpa(r.data.marca), tamanho: limpa(r.data.tamanho) };
}
