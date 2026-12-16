// Quem pode ver o quê. Único lugar com a regra de acesso por rota.
export type Decisao =
  | { tipo: 'seguir' }
  | { tipo: 'redirecionar'; para: string }
  | { tipo: 'negar'; status: 401 };

export function decidirAcesso(caminho: string, logado: boolean): Decisao {
  if (caminho === '/') return { tipo: 'redirecionar', para: logado ? '/produtos' : '/login' };
  if (caminho === '/login') return logado ? { tipo: 'redirecionar', para: '/produtos' } : { tipo: 'seguir' };
  if (logado) return { tipo: 'seguir' };
  if (caminho.startsWith('/api/')) return { tipo: 'negar', status: 401 };
  return { tipo: 'redirecionar', para: '/login' };
}
