import type { SupabaseClient } from '@supabase/supabase-js';
import type { DepsRegistro } from './registrarFoto';
import type { DepsProduto } from './criarProduto';

export const BUCKET_TEMP = 'fotos-temp';

// Escritas sempre com a chave de serviço, depois de a rota checar o login: usuários só têm permissão de leitura no banco.
export function depsProduto(admin: SupabaseClient): DepsProduto {
  return {
    async buscarPorPasta(pasta) {
      const { data, error } = await admin.from('produtos').select('id').eq('pasta', pasta).maybeSingle();
      if (error) throw new Error(error.message);
      return data;
    },
    async inserir(p) {
      const { data, error } = await admin.from('produtos').insert(p).select('id').single();
      if (error) throw new Error(error.message);
      return data;
    },
  };
}

export function depsRegistro(usuario: SupabaseClient, admin: SupabaseClient, iniciar: (id: string) => Promise<void>): DepsRegistro {
  return {
    async buscarProduto(id) {
      const { data, error } = await usuario.from('produtos').select('id, tipo, codigo, cor').eq('id', id).maybeSingle();
      if (error) throw new Error(error.message);
      return data;
    },
    async versoesDaFoto(produtoId, ordem) {
      const { data, error } = await usuario.from('fotos').select('versao').eq('produto_id', produtoId).eq('ordem', ordem);
      if (error) throw new Error(error.message);
      return (data ?? []).map((l) => l.versao as number);
    },
    async guardarArquivo(caminho, arquivo) {
      const { error } = await admin.storage.from(BUCKET_TEMP).upload(caminho, arquivo, { contentType: 'image/jpeg', upsert: false });
      if (error) throw new Error(error.message);
    },
    async inserirFoto(f) {
      const { data, error } = await admin
        .from('fotos')
        .insert({ produto_id: f.produtoId, ordem: f.ordem, posicao: f.posicao, versao: f.versao, status: f.status, caminho_original: f.caminhoOriginal })
        .select('id')
        .single();
      if (error) throw new Error(error.message);
      return data;
    },
    iniciarProcessamento: iniciar,
  };
}
