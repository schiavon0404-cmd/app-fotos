import { exigirUsuario } from '@/lib/auth';
import { respostaDeErro } from '@/lib/erros';
import { usuarioAtual } from '@/lib/usuario';
import { clienteAdmin } from '@/lib/supabase/admin';
import { iniciarProcessamento } from '@/fluxo/iniciar';

// Retoma fotos que ficaram "pendente" há mais de 2 minutos (ex.: o disparo falhou).
export async function POST(req: Request) {
  try {
    await exigirUsuario(req, () => usuarioAtual());
    const limite = new Date(Date.now() - 2 * 60 * 1000).toISOString();
    const { data, error } = await clienteAdmin().from('fotos').select('id').eq('status', 'pendente').lt('criado_em', limite).limit(20);
    if (error) throw new Error(error.message);
    for (const f of data ?? []) await iniciarProcessamento(f.id);
    return Response.json({ retomadas: data?.length ?? 0 });
  } catch (e) {
    return respostaDeErro(e);
  }
}
