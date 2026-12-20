begin;

alter table public.recursos_conta
  add column pode_consultar_lesoes_personalizadas boolean not null default false;

-- Vincula a permissão à conta ativa já usada para a administração do Endocarta.
insert into public.recursos_conta (user_id, pode_consultar_lesoes_personalizadas)
select u.id, true
from auth.users as u
join public.medicos as m on m.user_id = u.id
where pg_catalog.lower(u.email) = 'danielmed124@gmail.com'
  and m.ativo = 'sim'
on conflict (user_id) do update set pode_consultar_lesoes_personalizadas = true;

create policy lesoes_personalizadas_consulta_administrativa
on public.lesoes_personalizadas for select to authenticated
using (
  (select exists (
    select 1 from public.recursos_conta as recursos
    where recursos.user_id = (select auth.uid())
      and recursos.pode_consultar_lesoes_personalizadas
  ))
);

commit;
