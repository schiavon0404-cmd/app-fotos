import { describe, it, expect } from 'vitest';
import { CABECALHOS_SEGURANCA } from '@/seguranca';

describe('cabeçalhos de segurança', () => {
  const mapa = Object.fromEntries(CABECALHOS_SEGURANCA.map((h) => [h.key, h.value]));
  it('impede que o app seja aberto dentro de outro site', () => {
    expect(mapa['X-Frame-Options']).toBe('DENY');
  });
  it('mantém a câmera ligada para o app e desliga microfone e localização', () => {
    expect(mapa['Permissions-Policy']).toContain('camera=(self)');
    expect(mapa['Permissions-Policy']).toContain('microphone=()');
    expect(mapa['Permissions-Policy']).toContain('geolocation=()');
  });
  it('política de conteúdo: só o próprio site e o Supabase, nada de plugins nem de ser embutido', () => {
    const csp = mapa['Content-Security-Policy'];
    expect(csp).toContain("default-src 'self'");
    expect(csp).toContain("frame-ancestors 'none'");
    expect(csp).toContain("object-src 'none'");
    expect(csp).toMatch(/connect-src[^;]*supabase\.co/);
    expect(csp).not.toMatch(/default-src[^;]*\*/);
  });
  it('tem proteção contra adivinhação de tipo e força HTTPS', () => {
    expect(mapa['X-Content-Type-Options']).toBe('nosniff');
    expect(mapa['Strict-Transport-Security']).toMatch(/max-age=\d+/);
  });
});
