import { clienteAdmin } from '@/lib/supabase/admin';
import { enviarParaDrive } from '@/drive/enviar';
import { driveReal } from './driveReal';
import { BUCKET_TEMP } from './depsSupabase';
import { tratarFoto, type OpcoesIA } from './tratar';
import { carregarConfig } from '@/regras/config';
import { reservarGasto } from './gastos';
import { criarClienteOpenAI } from '@/ia/cliente';
import type { Campos, DepsProcessar, Foto } from './processarFoto';

const COLUNAS: Record<keyof Campos, string> = {
  status: 'status', driveId: 'drive_id', driveOriginalId: 'drive_original_id',
  observacao: 'observacao', custoUsd: 'custo_usd', caminhoFinal: 'caminho_final',
};

let iaMemo: OpcoesIA | null = null;
// Só roupa usa IA. A configuração é lida na hora de usar, para o calçado funcionar mesmo sem a chave da OpenAI.
function ia(admin: ReturnType<typeof clienteAdmin>): OpcoesIA {
  if (!iaMemo) {
    const config = carregarConfig();
    iaMemo = {
      cliente: criarClienteOpenAI(config),
      config,
      reservarGasto: (fotoId, usd) => reservarGasto(admin, fotoId, usd, config.limiteDiarioUsd),
    };
  }
  return iaMemo;
}

// Dependências reais do processamento: banco e armazenamento com a chave de serviço (só servidor).
export function depsReais(): DepsProcessar {
  const admin = clienteAdmin();
  return {
    async carregar(id) {
      const { data, error } = await admin
        .from('fotos')
        .select('id, produto_id, ordem, posicao, versao, status, drive_id, drive_original_id, caminho_original, motivo_refazer, produtos(codigo, cor, tipo)')
        .eq('id', id)
        .maybeSingle();
      if (error) throw new Error(error.message);
      if (!data) return null;
      const produto = Array.isArray(data.produtos) ? data.produtos[0] : data.produtos;
      if (!produto) throw new Error('Produto da foto não encontrado');
      return {
        id: data.id, produtoId: data.produto_id, ordem: data.ordem, posicao: data.posicao, versao: data.versao,
        status: data.status, driveId: data.drive_id, driveOriginalId: data.drive_original_id,
        caminhoOriginal: data.caminho_original, motivoRefazer: data.motivo_refazer, produto,
      } as Foto;
    },
    async reservar(id, versao) {
      const { data, error } = await admin.rpc('reservar_foto', { p_id: id, p_versao: versao });
      if (error) throw new Error(error.message);
      return data === true;
    },
    async baixarOriginal(caminho) {
      const { data, error } = await admin.storage.from(BUCKET_TEMP).download(caminho);
      if (error || !data) throw new Error(error?.message ?? 'Arquivo não encontrado');
      return Buffer.from(await data.arrayBuffer());
    },
    async atualizar(id, campos) {
      const linha: Record<string, unknown> = {};
      for (const [k, v] of Object.entries(campos)) linha[COLUNAS[k as keyof Campos]] = v;
      const { error } = await admin.from('fotos').update(linha).eq('id', id);
      if (error) throw new Error(error.message);
    },
    enviarDrive: (p) => enviarParaDrive(p, driveReal()),
    async apagarTemporario(caminhos) {
      const { error } = await admin.storage.from(BUCKET_TEMP).remove(caminhos);
      if (error) throw new Error(error.message);
    },
    tratar: (foto, original) =>
      tratarFoto(foto, original, foto.produto.tipo === 'roupa' && foto.posicao !== 'etiqueta' ? ia(admin) : undefined),
    async guardarCandidata(foto, imagem) {
      const caminho = `${foto.produtoId}/${String(foto.ordem).padStart(2, '0')}-v${foto.versao}-candidata.jpg`;
      const { error } = await admin.storage.from(BUCKET_TEMP).upload(caminho, imagem, { contentType: 'image/jpeg', upsert: true });
      if (error) throw new Error(error.message);
      return caminho;
    },
  };
}
