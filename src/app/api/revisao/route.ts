import { usuarioAtual } from '@/lib/usuario';
import { responderRevisao } from '@/fluxo/revisaoHttp';
import { depsRevisaoReais } from '@/fluxo/depsRevisao';
import { iniciarProcessamento } from '@/fluxo/iniciar';

// Aprovar ou mandar refazer uma foto que ficou em revisão. Só para quem está logado.
export async function POST(req: Request) {
  return responderRevisao(req, () => usuarioAtual(), () => depsRevisaoReais(iniciarProcessamento));
}
