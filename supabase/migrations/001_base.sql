-- Tabelas do app de fotos. Só usuários logados acessam (acesso por linha ligado).
create table if not exists produtos (
  id uuid primary key default gen_random_uuid(),
  codigo text not null check (length(trim(codigo)) > 0),
  cor text not null,
  tipo text not null check (tipo in ('roupa', 'calcado')),
  marca text,
  tamanho text,
  criado_por uuid not null references auth.users(id),
  criado_em timestamptz not null default now()
);

create table if not exists fotos (
  id uuid primary key default gen_random_uuid(),
  produto_id uuid not null references produtos(id) on delete cascade,
  ordem int not null check (ordem between 1 and 5),
  posicao text not null check (posicao in ('etiqueta','frente','costas','detalhe','look','lateral','par','solado')),
  status text not null default 'pendente' check (status in ('pendente','processando','pronta','revisar')),
  versao int not null default 1,
  tentativas int not null default 0,
  custo_usd numeric(10,4) not null default 0,
  caminho_original text,
  caminho_final text,
  drive_id text,
  observacao text,
  criado_em timestamptz not null default now()
);

create index if not exists fotos_produto_idx on fotos(produto_id);
create index if not exists fotos_criado_idx on fotos(criado_em);

alter table produtos enable row level security;
alter table fotos enable row level security;

create policy "logados leem produtos" on produtos for select to authenticated using (true);
create policy "logados criam produtos" on produtos for insert to authenticated with check (criado_por = auth.uid());
create policy "logados atualizam produtos" on produtos for update to authenticated using (true);
create policy "logados leem fotos" on fotos for select to authenticated using (true);
create policy "logados criam fotos" on fotos for insert to authenticated with check (true);
create policy "logados atualizam fotos" on fotos for update to authenticated using (true);
-- Sem policy de delete: ninguém apaga pelo app. O servidor (chave de serviço) faz a limpeza.
