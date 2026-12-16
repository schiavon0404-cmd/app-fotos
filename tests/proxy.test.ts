import { describe, it, expect } from 'vitest';
import { config } from '@/proxy';

const casa = (caminho: string) => new RegExp('^' + (config.matcher as string[])[0] + '$').test(caminho);

describe('rotas que passam pelo proxy de login', () => {
  it('rotas do fluxo em segundo plano ficam de fora (elas se autenticam sozinhas)', () => {
    expect(casa('/.well-known/workflow/v1/flow')).toBe(false);
    expect(casa('/.well-known/workflow/v1/webhook/abc')).toBe(false);
  });
  it('páginas e api do app continuam protegidas', () => {
    expect(casa('/produtos')).toBe(true);
    expect(casa('/api/fotos')).toBe(true);
    expect(casa('/api/reprocessar')).toBe(true);
    expect(casa('/capturar/novo')).toBe(true);
  });
  it('arquivos estáticos e o logo ficam livres', () => {
    expect(casa('/_next/static/x.js')).toBe(false);
    expect(casa('/zuazen-logo-branco.svg')).toBe(false);
  });
});
