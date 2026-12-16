import { clienteServidor } from './supabase/servidor';
import type { Usuario } from './auth';

// Lê o usuário logado a partir dos cookies da requisição atual.
// Só vale quem está na lista de funcionários: ter conta no Supabase não basta.
export async function usuarioAtual(): Promise<Usuario | null> {
  const supabase = await clienteServidor();
  const { data } = await supabase.auth.getUser();
  if (!data.user) return null;
  const { data: func, error } = await supabase.from('funcionarios').select('user_id').eq('user_id', data.user.id).maybeSingle();
  if (error || !func) return null;
  return { id: data.user.id, email: data.user.email ?? '' };
}
