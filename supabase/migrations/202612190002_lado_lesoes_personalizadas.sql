begin;

alter table public.lesoes_personalizadas
  add column tem_seletor_lado boolean not null default false;

grant update (tem_seletor_lado) on public.lesoes_personalizadas to authenticated;

commit;
