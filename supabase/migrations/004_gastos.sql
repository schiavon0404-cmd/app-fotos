-- Gastos com IA, uma linha por imagem editada. Serve para o limite diário.
-- Só o servidor (chave de serviço) lê e grava: RLS ligado e nenhuma policy para usuários logados.
create table if not exists gastos (
  id uuid primary key default gen_random_uuid(),
  foto_id uuid not null references fotos(id) on delete cascade,
  usd numeric(10,4) not null check (usd >= 0),
  em timestamptz not null default now()
);
create index if not exists gastos_em_idx on gastos(em);
alter table gastos enable row level security;
