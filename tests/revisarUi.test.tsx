import { describe, it, expect } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { enviarDecisao } from '@/app/revisar/enviarDecisao';
import { AcoesRevisao } from '@/app/revisar/AcoesRevisao';

describe('enviarDecisao', () => {
  it('manda a decisão em JSON para /api/revisao', async () => {
    let visto: { url: string; init: RequestInit } | null = null;
    const buscar = (async (url: string, init: RequestInit) => {
      visto = { url, init };
      return new Response(JSON.stringify({ status: 'pronta' }), { status: 200 });
    }) as unknown as typeof fetch;
    const r = await enviarDecisao('f1', 'refazer', 'a manga cortou', { versao: 2, caminhoFinal: 'p/02-v2-candidata.jpg' }, buscar);
    expect(r).toEqual({ ok: true });
    expect(visto!.url).toBe('/api/revisao');
    expect(visto!.init.method).toBe('POST');
    expect(JSON.parse(String(visto!.init.body))).toEqual({ fotoId: 'f1', acao: 'refazer', motivo: 'a manga cortou', versao: 2, caminhoFinal: 'p/02-v2-candidata.jpg' });
  });
  it('mostra a mensagem de erro que o servidor mandou', async () => {
    const buscar = (async () => new Response(JSON.stringify({ erro: 'Essa foto já foi decidida por outra pessoa' }), { status: 400 })) as unknown as typeof fetch;
    expect(await enviarDecisao('f1', 'aprovar', '', { versao: 1, caminhoFinal: null }, buscar)).toEqual({ ok: false, erro: 'Essa foto já foi decidida por outra pessoa' });
  });
  it('sem internet, mostra uma mensagem em português', async () => {
    const buscar = (async () => { throw new TypeError('Failed to fetch'); }) as unknown as typeof fetch;
    const r = await enviarDecisao('f1', 'aprovar', '', { versao: 1, caminhoFinal: null }, buscar);
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.erro).toMatch(/conexão|internet/i);
  });
  it('resposta fora do padrão não quebra', async () => {
    const buscar = (async () => new Response('<html>erro</html>', { status: 502 })) as unknown as typeof fetch;
    const r = await enviarDecisao('f1', 'aprovar', '', { versao: 1, caminhoFinal: null }, buscar);
    expect(r.ok).toBe(false);
  });
});

describe('AcoesRevisao', () => {
  it('mostra aprovar e refazer', () => {
    const html = renderToStaticMarkup(<AcoesRevisao fotoId="f1" versao={1} caminhoFinal="p/02-v1-candidata.jpg" temCandidata />);
    expect(html).toContain('Aprovar');
    expect(html).toContain('Refazer');
  });
  it('sem imagem ajustada, aprovar fica desligado e explica por quê', () => {
    const html = renderToStaticMarkup(<AcoesRevisao fotoId="f1" versao={1} caminhoFinal={null} temCandidata={false} />);
    expect(html).toMatch(/<button[^>]*disabled[^>]*>[^<]*Aprovar/);
    expect(html).toMatch(/refazer/i);
  });
});
