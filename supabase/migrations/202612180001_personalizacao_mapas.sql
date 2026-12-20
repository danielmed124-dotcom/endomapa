create table public.personalizacao_mapas (
  user_id uuid primary key references auth.users(id) on delete cascade,
  preferencias jsonb not null check (jsonb_typeof(preferencias) = 'object' and octet_length(preferencias::text) <= 5000)
);

create table public.lesoes_personalizadas (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  nome text not null check (char_length(btrim(nome)) between 1 and 60),
  proporcao real not null check (proporcao between 0.02 and 50),
  imagem text not null check (
    octet_length(imagem) <= 450000 and imagem ~ '^data:image/(png|webp);base64,[A-Za-z0-9+/]+=*$'
  )
);

create index lesoes_personalizadas_conta on public.lesoes_personalizadas(user_id);
alter table public.personalizacao_mapas enable row level security;
alter table public.lesoes_personalizadas enable row level security;

revoke all on public.personalizacao_mapas, public.lesoes_personalizadas from public, anon, authenticated;
grant select, insert, update on public.personalizacao_mapas to authenticated;
grant select, insert, delete on public.lesoes_personalizadas to authenticated;

create policy personalizacao_mapas_dono on public.personalizacao_mapas
  for all to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy lesoes_personalizadas_dono on public.lesoes_personalizadas
  for all to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
