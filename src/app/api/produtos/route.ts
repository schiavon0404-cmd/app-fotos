import { exigirUsuario } from '@/lib/auth';
import { respostaDeErro } from '@/lib/erros';
import { usuarioAtual } from '@/lib/usuario';
import { clienteAdmin } from '@/lib/supabase/admin';
import { criarOuReusarProduto } from '@/fluxo/criarProduto';
import { depsProduto } from '@/fluxo/depsSupabase';

export async function POST(req: Request) {
  try {
    const usuario = await exigirUsuario(req, () => usuarioAtual());
    const corpo = await req.json().catch(() => null);
    const r = await criarOuReusarProduto(depsProduto(clienteAdmin()), corpo, usuario.id);
    return Response.json(r);
  } catch (e) {
    return respostaDeErro(e);
  }
}
