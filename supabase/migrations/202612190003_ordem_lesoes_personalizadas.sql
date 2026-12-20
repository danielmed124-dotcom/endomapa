begin;

-- As imagens já guardadas mantêm sua ordem por nome. As novas ficam abaixo delas.
alter table public.lesoes_personalizadas
  add column criada_em timestamptz;

alter table public.lesoes_personalizadas
  alter column criada_em set default now();

commit;
