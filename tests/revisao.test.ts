import { describe, it, expect } from 'vitest';
import { decidirRevisao, type DepsRevisao, type FotoRevisao } from '@/fluxo/revisao';
import { responderRevisao } from '@/fluxo/revisaoHttp';

const foto = (sobre: Partial<FotoRevisao> = {}): FotoRevisao => ({
  id: 'f1', ordem: 2, posicao: 'costas', versao: 1, status: 'revisar',
  driveId: null, driveOriginalId: 'orig-ja', caminhoOriginal: 'p1/02-v1.jpg', caminhoFinal: 'p1/02-v1-candidata.jpg',
  observacao: 'cor mudou', produto: { codigo: '45821', cor: 'Azul Marinho/Branco', tipo: 'roupa' },
  ...sobre,
});

function montar(f: FotoRevisao | null, sobre: Partial<DepsRevisao> = {}) {
  const log: string[] = [];
  const estado: Record<string, unknown> = {};
  const exemplos: unknown[] = [];
  let status = f?.status;
  const d: DepsRevisao = {
    carregar: async () => f,
    reservar: async (_id, de, para, visto) => { if (status !== de || visto.versao !== f?.versao || visto.caminhoFinal !== f?.caminhoFinal) return false; status = para; log.push(`reservar:${de}>${para}`); return true; },
    atualizar: async (_id, c) => { Object.assign(estado, c); log.push(`atualizar:${JSON.stringify(c)}`); },
    baixar: async (c) => Buffer.from(`conteudo:${c}`),
    enviarDrive: async (p) => { log.push(`drive:${p.pasta}/${p.subpasta}/${p.nome}:v${p.versao}`); return { driveId: `d-${p.subpasta}` }; },
    apagarTemporario: async (c) => { log.push(`apagar:${c.join(',')}`); },
    registrarExemplo: async (e) => { exemplos.push(e); },
    iniciarProcessamento: async (id) => { log.push(`iniciar:${id}`); },
    ...sobre,
  };
  return { d, log, estado, exemplos };
}
const U = { id: 'u1', email: 'a@b.c' };
// O que a pessoa estava vendo na tela: a versão e a imagem ajustada da foto padrão.
const V = { versao: 1, caminhoFinal: 'p1/02-v1-candidata.jpg' as string | null };

describe('decidirRevisao: aprovar', () => {
  it('envia a ajustada para final, marca pronta e apaga os temporários', async () => {
    const { d, log, estado, exemplos } = montar(foto());
    const r = await decidirRevisao(d, { fotoId: 'f1', acao: 'aprovar', ...V }, U);
    expect(r).toEqual({ status: 'pronta' });
    expect(log).toContain('drive:45821_AZUL-MARINHO-BRANCO/final/45821_AZUL-MARINHO-BRANCO_02-costas.jpg:v1');
    expect(log.some((l) => l.includes('/original/'))).toBe(false); // a original já estava no Drive
    expect(estado).toMatchObject({ status: 'pronta', driveId: 'd-final', observacao: null });
    expect(log[log.length - 1]).toBe('apagar:p1/02-v1.jpg,p1/02-v1-candidata.jpg');
    expect(exemplos).toHaveLength(1);
    expect(exemplos[0]).toMatchObject({ decisao: 'aprovado', posicao: 'costas', tipo: 'roupa', criadoPor: 'u1' });
  });
  it('se a original ainda não está no Drive, envia também', async () => {
    const { d, log } = montar(foto({ driveOriginalId: null }));
    await decidirRevisao(d, { fotoId: 'f1', acao: 'aprovar', ...V }, U);
    expect(log.some((l) => l.includes('/original/'))).toBe(true);
  });
  it('sem imagem ajustada guardada, não aprova', async () => {
    const { d, log } = montar(foto({ caminhoFinal: null }));
    await expect(decidirRevisao(d, { fotoId: 'f1', acao: 'aprovar', ...V, caminhoFinal: null }, U)).rejects.toThrow(/refazer/i);
    expect(log.some((l) => l.startsWith('drive:'))).toBe(false);
  });
  it('foto que não está em revisão não pode ser aprovada', async () => {
    const { d } = montar(foto({ status: 'pronta' }));
    await expect(decidirRevisao(d, { fotoId: 'f1', acao: 'aprovar', ...V }, U)).rejects.toThrow(/revisão/i);
  });
  it('duas aprovações ao mesmo tempo: só a primeira vale e o Drive recebe uma vez', async () => {
    const { d, log } = montar(foto());
    const resultados = await Promise.allSettled([
      decidirRevisao(d, { fotoId: 'f1', acao: 'aprovar', ...V }, U),
      decidirRevisao(d, { fotoId: 'f1', acao: 'aprovar', ...V }, U),
    ]);
    expect(resultados.filter((r) => r.status === 'fulfilled')).toHaveLength(1);
    expect(log.filter((l) => l.includes('/final/'))).toHaveLength(1);
  });
  it('falha no Drive devolve a foto para revisão com o motivo e lança erro', async () => {
    const { d, estado } = montar(foto(), { enviarDrive: async () => { throw new Error('Drive fora'); } });
    await expect(decidirRevisao(d, { fotoId: 'f1', acao: 'aprovar', ...V }, U)).rejects.toThrow(/Drive fora/);
    expect(estado.status).toBe('revisar');
    expect(String(estado.observacao)).toMatch(/Drive fora/);
  });
});

describe('decidirRevisao: só vale o que a pessoa viu', () => {
  it('aprovar uma versão que já foi refeita por outra pessoa é recusado e nada vai ao Drive', async () => {
    const { d, log } = montar(foto({ versao: 2 }));
    await expect(decidirRevisao(d, { fotoId: 'f1', acao: 'aprovar', ...V }, U)).rejects.toThrow(/mudou/i);
    expect(log.some((l) => l.startsWith('drive:') || l.startsWith('reservar'))).toBe(false);
  });
  it('aprovar com a imagem ajustada trocada depois de aberta a página é recusado', async () => {
    const { d, log } = montar(foto({ caminhoFinal: 'p1/02-v1-OUTRA.jpg' }));
    await expect(decidirRevisao(d, { fotoId: 'f1', acao: 'aprovar', ...V }, U)).rejects.toThrow(/mudou/i);
    expect(log.some((l) => l.startsWith('drive:'))).toBe(false);
  });
  it('refazer também vale só para a versão vista', async () => {
    const { d } = montar(foto({ versao: 3 }));
    await expect(decidirRevisao(d, { fotoId: 'f1', acao: 'refazer', ...V }, U)).rejects.toThrow(/mudou/i);
  });
  it('a reserva no banco recebe a versão e a imagem vistas (troca no último instante também falha)', async () => {
    let recebido: unknown;
    const { d } = montar(foto(), { reservar: async (_i, _d, _p, visto) => { recebido = visto; return false; } });
    await expect(decidirRevisao(d, { fotoId: 'f1', acao: 'aprovar', ...V }, U)).rejects.toThrow(/outra pessoa/i);
    expect(recebido).toEqual({ versao: 1, caminhoFinal: 'p1/02-v1-candidata.jpg' });
  });
});

describe('decidirRevisao: refazer', () => {
  it('sobe a versão, volta para pendente com o motivo, limpa a candidata e reinicia o processamento', async () => {
    const { d, log, estado, exemplos } = montar(foto({ versao: 1 }));
    const r = await decidirRevisao(d, { fotoId: 'f1', acao: 'refazer', ...V, motivo: '  a cor ficou clara  ' }, U);
    expect(r).toEqual({ status: 'pendente' });
    expect(estado).toMatchObject({ status: 'pendente', versao: 2, motivoRefazer: 'a cor ficou clara', caminhoFinal: null, driveId: null });
    expect(log).toContain('iniciar:f1');
    expect(log.some((l) => l.includes('/final/'))).toBe(false);
    expect(exemplos[0]).toMatchObject({ decisao: 'refazer', motivo: 'a cor ficou clara', observacaoIa: 'cor mudou' });
  });
  it('apaga só a candidata antiga; a original continua para o novo processamento', async () => {
    const { d, log } = montar(foto());
    await decidirRevisao(d, { fotoId: 'f1', acao: 'refazer', ...V }, U);
    expect(log).toContain('apagar:p1/02-v1-candidata.jpg');
    expect(log.some((l) => l.includes('02-v1.jpg') && l.startsWith('apagar') && !l.includes('candidata'))).toBe(false);
  });
  it('motivo é opcional, mas não pode passar de 500 letras', async () => {
    const { d } = montar(foto());
    await expect(decidirRevisao(d, { fotoId: 'f1', acao: 'refazer', ...V, motivo: 'x'.repeat(501) }, U)).rejects.toThrow(/500/);
    const { d: d2, estado } = montar(foto());
    await decidirRevisao(d2, { fotoId: 'f1', acao: 'refazer', ...V }, U);
    expect(estado.motivoRefazer).toBeNull();
  });
  it('se o disparo do processamento falha, a foto fica pendente (o reprocessar retoma) e não dá erro', async () => {
    const { d, estado } = montar(foto(), { iniciarProcessamento: async () => { throw new Error('Workflow fora'); } });
    await expect(decidirRevisao(d, { fotoId: 'f1', acao: 'refazer', ...V }, U)).resolves.toEqual({ status: 'pendente' });
    expect(estado.status).toBe('pendente');
  });
  it('foto inexistente dá erro claro', async () => {
    const { d } = montar(null);
    await expect(decidirRevisao(d, { fotoId: 'zzz', acao: 'refazer', ...V }, U)).rejects.toThrow(/não encontrada/i);
  });
});

describe('responderRevisao (a rota)', () => {
  const corpo = (o: unknown) => new Request('http://x/api/revisao', { method: 'POST', headers: { 'content-type': 'application/json' }, body: typeof o === 'string' ? o : JSON.stringify(o) });
  it('sem login devolve 401 e nem toca no banco', async () => {
    let criou = false;
    const r = await responderRevisao(corpo({ fotoId: 'f1', acao: 'aprovar', ...V }), async () => null, () => { criou = true; return montar(foto()).d; });
    expect(r.status).toBe(401);
    expect(criou).toBe(false);
  });
  it('corpo inválido devolve 400', async () => {
    const mk = () => montar(foto()).d;
    for (const ruim of ['isso não é json', {}, { fotoId: '', acao: 'aprovar', ...V }, { fotoId: 'f1', acao: 'aprovar' }, { fotoId: 'f1', acao: 'aprovar', versao: 1 }, { fotoId: 'f1', acao: 'apagar' }, { fotoId: 'f1', acao: 'refazer', ...V, motivo: 5 }]) {
      const r = await responderRevisao(corpo(ruim), async () => U, mk);
      expect(r.status).toBe(400);
    }
  });
  it('aprovar com login devolve 200 e o novo status', async () => {
    const r = await responderRevisao(corpo({ fotoId: 'f1', acao: 'aprovar', ...V }), async () => U, () => montar(foto()).d);
    expect(r.status).toBe(200);
    expect(await r.json()).toEqual({ status: 'pronta' });
  });
});
