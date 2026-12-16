import { createServerClient } from '@supabase/ssr';
import { NextResponse, type NextRequest } from 'next/server';
import { decidirAcesso } from '@/regras/acesso';

export async function proxy(request: NextRequest) {
  let resposta = NextResponse.next({ request });
  let logado = false;

  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const chave = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (url && chave) {
    const supabase = createServerClient(url, chave, {
      cookies: {
        getAll: () => request.cookies.getAll(),
        setAll: (lista) => {
          lista.forEach(({ name, value }) => request.cookies.set(name, value));
          resposta = NextResponse.next({ request });
          lista.forEach(({ name, value, options }) => resposta.cookies.set(name, value, options));
        },
      },
    });
    const { data } = await supabase.auth.getUser();
    if (data.user) {
      // Conta do Supabase não basta: precisa estar na lista de funcionários (falha fechada em qualquer erro).
      const { data: func, error } = await supabase.from('funcionarios').select('user_id').eq('user_id', data.user.id).maybeSingle();
      logado = !error && !!func;
    }
  }
  // Sem configuração do Supabase, ninguém passa: falha fechada.

  const decisao = decidirAcesso(request.nextUrl.pathname, logado);
  if (decisao.tipo === 'redirecionar') return NextResponse.redirect(new URL(decisao.para, request.url));
  if (decisao.tipo === 'negar') return NextResponse.json({ erro: 'Faça login para continuar' }, { status: decisao.status });
  return resposta;
}

export const config = {
  matcher: ['/((?!_next/static|_next/image|favicon.ico|zuazen-logo.*\\.svg|\\.well-known/workflow/).*)'],
};
