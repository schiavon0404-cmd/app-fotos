import { NaoAutorizado } from './erros';

export { NaoAutorizado, respostaDeErro } from './erros';

export type Usuario = { id: string; email: string };
export type ObterUsuario = (req: Request) => Promise<Usuario | null>;

// Usado no começo de toda rota da api. Sem login, lança NaoAutorizado (401).
export async function exigirUsuario(req: Request, obter: ObterUsuario): Promise<Usuario> {
  const usuario = await obter(req);
  if (!usuario) throw new NaoAutorizado();
  return usuario;
}
