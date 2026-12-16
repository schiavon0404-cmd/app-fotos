import { ErroDeEntrada } from '@/lib/erros';
import { sequenciaPorTipo } from '@/regras/sequencias';
import type { Posicao, Tipo } from '@/regras/tipos';

export type FotoNova = {
  produtoId: string; ordem: number; posicao: Posicao; versao: number;
  status: 'pendente'; caminhoOriginal: string;
};

export type DepsRegistro = {
  buscarProduto(id: string): Promise<{ id: string; tipo: Tipo; codigo: string; cor: string } | null>;
  versoesDaFoto(produtoId: string, ordem: number): Promise<number[]>;
  guardarArquivo(caminho: string, arquivo: Buffer): Promise<void>;
  inserirFoto(f: FotoNova): Promise<{ id: string }>;
  iniciarProcessamento(fotoId: string): Promise<void>;
};

export async function registrarFoto(
  deps: DepsRegistro,
  p: { produtoId: string; ordem: number; posicao: Posicao; arquivo: Buffer },
): Promise<{ fotoId: string; versao: number }> {
  const produto = await deps.buscarProduto(p.produtoId);
  if (!produto) throw new ErroDeEntrada('Produto não encontrado');

  const sequencia = sequenciaPorTipo(produto.tipo);
  if (!Number.isInteger(p.ordem) || p.ordem < 1 || p.ordem > sequencia.length || sequencia[p.ordem - 1] !== p.posicao) {
    throw new ErroDeEntrada('Essa posição de foto não combina com a ordem desse tipo de peça');
  }

  const versoes = await deps.versoesDaFoto(p.produtoId, p.ordem);
  const versao = Math.max(0, ...versoes) + 1; // refazer cria versão nova, nunca sobrescreve
  const caminho = `${p.produtoId}/${String(p.ordem).padStart(2, '0')}-v${versao}.jpg`;

  await deps.guardarArquivo(caminho, p.arquivo);
  const { id } = await deps.inserirFoto({ produtoId: p.produtoId, ordem: p.ordem, posicao: p.posicao, versao, status: 'pendente', caminhoOriginal: caminho });
  try {
    await deps.iniciarProcessamento(id);
  } catch {
    // A foto já está guardada e "pendente"; a rotina de reprocessar pendentes a retoma.
  }
  return { fotoId: id, versao };
}
