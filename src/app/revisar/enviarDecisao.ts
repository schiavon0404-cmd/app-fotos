export type ResultadoDecisao = { ok: true } | { ok: false; erro: string };

// Chama a rota de revisão e devolve uma mensagem pronta para mostrar à pessoa.
export async function enviarDecisao(
  fotoId: string,
  acao: 'aprovar' | 'refazer',
  motivo: string,
  visto: { versao: number; caminhoFinal: string | null },
  buscar: typeof fetch = fetch,
): Promise<ResultadoDecisao> {
  try {
    const resposta = await buscar('/api/revisao', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ fotoId, acao, motivo: motivo.trim() || undefined, versao: visto.versao, caminhoFinal: visto.caminhoFinal }),
    });
    if (resposta.ok) return { ok: true };
    let erro = 'Não deu certo. Tente de novo.';
    try {
      const corpo = (await resposta.json()) as { erro?: unknown };
      if (typeof corpo.erro === 'string' && corpo.erro) erro = corpo.erro;
    } catch { /* resposta que não é JSON: fica a mensagem padrão */ }
    return { ok: false, erro };
  } catch {
    return { ok: false, erro: 'Sem conexão com a internet. Tente de novo.' };
  }
}
