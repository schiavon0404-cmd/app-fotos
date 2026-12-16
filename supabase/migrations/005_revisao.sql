-- Motivo escrito por uma pessoa ao mandar refazer uma foto (entra na instrução da IA).
alter table fotos add column if not exists motivo_refazer text;

-- Biblioteca de decisões da revisão (aprovadas e refeitas), para treinar o agente depois.
-- Só o servidor (chave de serviço) lê e grava: RLS ligado e nenhuma policy para usuários logados.
create table if not exists exemplos (
  id uuid primary key default gen_random_uuid(),
  foto_id uuid not null,
  codigo text not null,
  cor text not null,
  tipo text not null check (tipo in ('roupa', 'calcado')),
  posicao text not null,
  decisao text not null check (decisao in ('aprovado', 'refazer')),
  motivo text,
  observacao_ia text,
  drive_id text,
  drive_original_id text,
  criado_por uuid not null,
  criado_em timestamptz not null default now()
);
alter table exemplos enable row level security;
