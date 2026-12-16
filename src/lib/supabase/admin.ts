import 'server-only';
import { createClient } from '@supabase/supabase-js';

// Só no servidor: usa a chave de serviço, que nunca vai para o navegador.
// O `server-only` faz o build falhar se algum componente de navegador importar este arquivo.
export function clienteAdmin() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const chave = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !chave) throw new Error('Supabase não configurado no servidor');
  return createClient(url, chave, { auth: { persistSession: false } });
}
