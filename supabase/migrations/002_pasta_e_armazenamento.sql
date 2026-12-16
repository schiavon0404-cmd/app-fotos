-- Pasta única por código+cor (evita produto duplicado) e bucket privado para fotos temporárias.
alter table produtos add column if not exists pasta text;
create unique index if not exists produtos_pasta_uniq on produtos(pasta);

insert into storage.buckets (id, name, public)
values ('fotos-temp', 'fotos-temp', false)
on conflict (id) do nothing;
-- Sem policies no bucket: só o servidor (chave de serviço) lê e grava.
