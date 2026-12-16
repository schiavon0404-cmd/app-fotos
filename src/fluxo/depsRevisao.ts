import { clienteAdmin } from '@/lib/supabase/admin';
import { enviarParaDrive } from '@/drive/enviar';
import { driveReal } from './driveReal';
import { BUCKET_TEMP } from './depsSupabase';
import type { CamposRevisao, DepsRevisao, FotoRevisao } from './revisao';

const COLUNAS: Record<keyof CamposRevisao, string> = {
  status: 'status', driveId: 'drive_id', driveOriginalId: 'drive_original_id', observacao: 'observacao',
  versao: 'versao', motivoRefazer: 'motivo_refazer', caminhoFinal: 'caminho_final',
};

// Dependências reais da revisão: banco e armazenamento com a chave de serviço (só servidor).
export function depsRevisaoReais(iniciar: (fotoId: string) => Promise<void>): DepsRevisao {
  const admin = clienteAdmin();
  return {
    async carregar(id) {
      const { data, error } = await admin
        .from('fotos')
        .select('id, ordem, posicao, versao, status, drive_id, drive_original_id, caminho_original, caminho_final, observacao, produtos(codigo, cor, tipo)')
        .eq('id', id)
        .maybeSingle();
      if (error) throw new Error(error.message);
      if (!data) return null;
      const produto = Array.isArray(data.produtos) ? data.produtos[0] : data.produtos;
      if (!produto) throw new Error('Produto da foto não encontrado');
      return {
        id: data.id, ordem: data.ordem, posicao: data.posicao, versao: data.versao, status: data.status,
        driveId: data.drive_id, driveOriginalId: data.drive_original_id, caminhoOriginal: data.caminho_original,
        caminhoFinal: data.caminho_final, observacao: data.observacao, produto,
      } as FotoRevisao;
    },
    async reservar(id, de, para, visto) {
      let consulta = admin
        .from('fotos')
        .update({ status: para, processando_desde: new Date().toISOString() })
        .eq('id', id)
        .eq('status', de)
        .eq('versao', visto.versao);
      consulta = visto.caminhoFinal === null ? consulta.is('caminho_final', null) : consulta.eq('caminho_final', visto.caminhoFinal);
      const { data, error } = await consulta.select('id');
      if (error) throw new Error(error.message);
      return (data?.length ?? 0) > 0;
    },
    async atualizar(id, campos) {
      const linha: Record<string, unknown> = {};
      for (const [k, v] of Object.entries(campos)) linha[COLUNAS[k as keyof CamposRevisao]] = v;
      const { error } = await admin.from('fotos').update(linha).eq('id', id);
      if (error) throw new Error(error.message);
    },
    async baixar(caminho) {
      const { data, error } = await admin.storage.from(BUCKET_TEMP).download(caminho);
      if (error || !data) throw new Error(error?.message ?? 'Arquivo não encontrado');
      return Buffer.from(await data.arrayBuffer());
    },
    enviarDrive: (p) => enviarParaDrive(p, driveReal()),
    async apagarTemporario(caminhos) {
      const { error } = await admin.storage.from(BUCKET_TEMP).remove(caminhos);
      if (error) throw new Error(error.message);
    },
    async registrarExemplo(e) {
      const { error } = await admin.from('exemplos').insert({
        foto_id: e.fotoId, codigo: e.codigo, cor: e.cor, tipo: e.tipo, posicao: e.posicao, decisao: e.decisao,
        motivo: e.motivo, observacao_ia: e.observacaoIa, drive_id: e.driveId, drive_original_id: e.driveOriginalId, criado_por: e.criadoPor,
      });
      if (error) throw new Error(error.message);
    },
    iniciarProcessamento: iniciar,
  };
}
