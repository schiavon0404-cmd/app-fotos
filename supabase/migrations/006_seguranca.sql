-- Endurecimento de segurança (revisão da Task 11).
-- Rodar no SQL Editor do Supabase (ou `supabase db push`) ANTES de publicar o código novo.
-- Depois de rodar, cadastre cada funcionário (veja o fim deste arquivo): quem não estiver em `funcionarios` perde o acesso.

-- 1) Lista de funcionários permitidos. Mesmo que o cadastro público do Supabase fique ligado por engano,
--    quem não está aqui não lê nada e a API recusa (src/lib/usuario.ts).
create table if not exists funcionarios (
  user_id uuid primary key references auth.users(id) on delete cascade,
  criado_em timestamptz not null default now()
);
alter table funcionarios enable row level security;
drop policy if exists "cada um le o proprio registro" on funcionarios;
create policy "cada um le o proprio registro" on funcionarios for select to authenticated using (user_id = auth.uid());

create or replace function eh_funcionario() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.funcionarios where user_id = auth.uid())
$$;
revoke execute on function eh_funcionario() from public, anon;
grant execute on function eh_funcionario() to authenticated;

-- 2) Usuários só LEEM. Toda escrita passa pelo servidor (chave de serviço), depois de checar o login.
--    Antes, qualquer usuário logado podia alterar cor/tipo/caminhos/status direto pela API do Supabase.
drop policy if exists "logados leem produtos" on produtos;
drop policy if exists "logados criam produtos" on produtos;
drop policy if exists "logados atualizam produtos" on produtos;
drop policy if exists "logados leem fotos" on fotos;
drop policy if exists "logados criam fotos" on fotos;
drop policy if exists "logados atualizam fotos" on fotos;

create policy "funcionarios leem produtos" on produtos for select to authenticated using (eh_funcionario());
create policy "funcionarios leem fotos" on fotos for select to authenticated using (eh_funcionario());

-- 3) Gasto com IA reservado de forma atômica (um processo por vez), antes de chamar a OpenAI.
--    `foto_id` passa a ser opcional: a leitura da etiqueta também gasta, mas ainda não tem foto.
alter table gastos alter column foto_id drop not null;
create index if not exists gastos_foto_idx on gastos(foto_id);

create or replace function reservar_gasto(p_foto uuid, p_usd numeric, p_limite numeric, p_inicio timestamptz)
returns boolean language plpgsql security definer set search_path = public as $$
begin
  perform pg_advisory_xact_lock(4242);
  if (select coalesce(sum(usd), 0) from gastos where em >= p_inicio) + p_usd > p_limite then
    return false;
  end if;
  insert into gastos (foto_id, usd) values (p_foto, p_usd);
  return true;
end $$;
revoke execute on function reservar_gasto(uuid, numeric, numeric, timestamptz) from public, anon, authenticated;
grant execute on function reservar_gasto(uuid, numeric, numeric, timestamptz) to service_role;

-- 4) Limite de chamadas por pessoa (leitura de etiqueta).
create table if not exists uso_api (
  id bigserial primary key,
  user_id uuid not null,
  em timestamptz not null default now()
);
create index if not exists uso_api_user_em_idx on uso_api(user_id, em);
alter table uso_api enable row level security;

create or replace function limitar_uso(p_user uuid, p_max int, p_janela_seg int)
returns boolean language plpgsql security definer set search_path = public as $$
begin
  perform pg_advisory_xact_lock(hashtext(p_user::text));
  delete from uso_api where user_id = p_user and em < now() - interval '1 day';
  if (select count(*) from uso_api where user_id = p_user and em > now() - make_interval(secs => p_janela_seg)) >= p_max then
    return false;
  end if;
  insert into uso_api (user_id) values (p_user);
  return true;
end $$;
revoke execute on function limitar_uso(uuid, int, int) from public, anon, authenticated;
grant execute on function limitar_uso(uuid, int, int) to service_role;

-- 5) Uma foto só é processada por um fluxo de cada vez (e nunca duas vezes ao mesmo tempo).
--    Pode ser reservada se: está pendente; está em revisão SEM imagem ajustada (erro, nada foi mostrado a ninguém);
--    ou ficou "processando" por mais de 10 minutos (o servidor caiu no meio).
alter table fotos add column if not exists processando_desde timestamptz;

create or replace function reservar_foto(p_id uuid, p_versao int)
returns boolean language plpgsql security definer set search_path = public as $$
declare n int;
begin
  update fotos set status = 'processando', processando_desde = now()
  where id = p_id and versao = p_versao and (
    status = 'pendente'
    or (status = 'revisar' and caminho_final is null)
    or (status = 'processando' and processando_desde is not null and processando_desde < now() - interval '10 minutes')
  );
  get diagnostics n = row_count;
  return n > 0;
end $$;
revoke execute on function reservar_foto(uuid, int) from public, anon, authenticated;
grant execute on function reservar_foto(uuid, int) to service_role;

-- Cadastro de funcionários (rode uma vez por pessoa, com o e-mail do login criado por você):
--   insert into funcionarios (user_id) select id from auth.users where email = 'fulano@zuazen.com.br';
-- Para liberar todos os usuários que já existem hoje (confira a lista antes!):
--   select id, email, created_at from auth.users order by created_at;
--   insert into funcionarios (user_id) select id from auth.users on conflict do nothing;
