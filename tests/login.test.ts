import { describe, it, expect } from 'vitest';
import { decidirAcesso } from '@/regras/acesso';
import { exigirUsuario, NaoAutorizado } from '@/lib/auth';

describe('acesso por rota', () => {
  it('página protegida sem login redireciona para /login', () => {
    expect(decidirAcesso('/produtos', false)).toEqual({ tipo: 'redirecionar', para: '/login' });
    expect(decidirAcesso('/capturar/abc', false)).toEqual({ tipo: 'redirecionar', para: '/login' });
  });
  it('rota de api sem login devolve 401, sem redirecionar', () => {
    expect(decidirAcesso('/api/fotos', false)).toEqual({ tipo: 'negar', status: 401 });
  });
  it('/login é livre sem login e manda quem já entrou para /produtos', () => {
    expect(decidirAcesso('/login', false)).toEqual({ tipo: 'seguir' });
    expect(decidirAcesso('/login', true)).toEqual({ tipo: 'redirecionar', para: '/produtos' });
  });
  it('logado segue em qualquer rota protegida', () => {
    expect(decidirAcesso('/produtos', true)).toEqual({ tipo: 'seguir' });
    expect(decidirAcesso('/api/fotos', true)).toEqual({ tipo: 'seguir' });
  });
  it('raiz manda para /produtos (logado) ou /login', () => {
    expect(decidirAcesso('/', true)).toEqual({ tipo: 'redirecionar', para: '/produtos' });
    expect(decidirAcesso('/', false)).toEqual({ tipo: 'redirecionar', para: '/login' });
  });
});

describe('exigirUsuario', () => {
  const req = new Request('http://x/api/fotos');
  it('devolve id e e-mail quando há usuário', async () => {
    const u = await exigirUsuario(req, async () => ({ id: 'u1', email: 'a@zuazen.com' }));
    expect(u).toEqual({ id: 'u1', email: 'a@zuazen.com' });
  });
  it('lança NaoAutorizado com status 401 sem usuário', async () => {
    await expect(exigirUsuario(req, async () => null)).rejects.toBeInstanceOf(NaoAutorizado);
    await expect(exigirUsuario(req, async () => null)).rejects.toMatchObject({ status: 401 });
  });
});
