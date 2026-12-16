import { validarNovoProduto, type NovoProduto } from './novoProduto';
import { nomePasta } from '@/regras/nomes';

export type DepsProduto = {
  buscarPorPasta(pasta: string): Promise<{ id: string } | null>;
  inserir(p: NovoProduto & { pasta: string; criado_por: string }): Promise<{ id: string }>;
};

// Mesmo código e cor reaproveita o produto: as fotos novas viram nova versão, nada some.
export async function criarOuReusarProduto(
  deps: DepsProduto,
  entrada: unknown,
  usuarioId: string,
): Promise<{ id: string; jaExistia: boolean }> {
  const p = validarNovoProduto(entrada);
  const pasta = nomePasta(p);
  const existente = await deps.buscarPorPasta(pasta);
  if (existente) return { id: existente.id, jaExistia: true };
  const { id } = await deps.inserir({ ...p, pasta, criado_por: usuarioId });
  return { id, jaExistia: false };
}
