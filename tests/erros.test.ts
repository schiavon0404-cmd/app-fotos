import { describe, it, expect } from 'vitest';
import { ErroDeEntrada, LimiteExcedido, NaoAutorizado, respostaDeErro } from '@/lib/erros';

describe('respostaDeErro', () => {
  it('login ausente vira 401', async () => {
    const r = respostaDeErro(new NaoAutorizado());
    expect(r.status).toBe(401);
  });
  it('dado inválido vira 400 com a mensagem para a pessoa', async () => {
    const r = respostaDeErro(new ErroDeEntrada('A foto é grande demais'));
    expect(r.status).toBe(400);
    expect(await r.json()).toEqual({ erro: 'A foto é grande demais' });
  });
  it('limite excedido vira 429 com a mensagem para a pessoa', async () => {
    const r = respostaDeErro(new LimiteExcedido());
    expect(r.status).toBe(429);
    expect(JSON.stringify(await r.json())).toMatch(/tente de novo/i);
  });
  it('erro desconhecido vira 500 sem vazar detalhe interno', async () => {
    const r = respostaDeErro(new Error('chave sk-123 inválida'));
    expect(r.status).toBe(500);
    expect(JSON.stringify(await r.json())).not.toContain('sk-123');
  });
});
