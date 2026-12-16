// Cabeçalhos de proteção enviados em todas as páginas e rotas.
const dev = process.env.NODE_ENV !== 'production';

// Política de conteúdo: só o próprio site e o Supabase (login e imagens temporárias).
// 'unsafe-inline' em script é exigência do Next sem nonce; em desenvolvimento o Next também usa eval.
export const POLITICA_CONTEUDO = [
  "default-src 'self'",
  `script-src 'self' 'unsafe-inline'${dev ? " 'unsafe-eval'" : ''}`,
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data: blob: https://*.supabase.co",
  "media-src 'self' blob:",
  "connect-src 'self' https://*.supabase.co" + (dev ? ' ws: wss:' : ''),
  "worker-src 'self' blob:",
  "font-src 'self' data:",
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self'",
  "frame-ancestors 'none'",
].join('; ');

export const CABECALHOS_SEGURANCA = [
  { key: 'Content-Security-Policy', value: POLITICA_CONTEUDO },
  { key: 'X-Content-Type-Options', value: 'nosniff' },
  { key: 'X-Frame-Options', value: 'DENY' },
  { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
  // A câmera é usada pelo próprio app; microfone e localização ficam desligados.
  { key: 'Permissions-Policy', value: 'camera=(self), microphone=(), geolocation=()' },
  { key: 'Strict-Transport-Security', value: 'max-age=63072000; includeSubDomains' },
];
