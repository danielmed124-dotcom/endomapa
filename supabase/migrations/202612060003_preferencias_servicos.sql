-- Preferências adicionais da conta. Não altera nem remove dados existentes.
begin;
create table public.preferencias_editor (
  user_id uuid primary key references auth.users(id) on delete cascade,
  servicos jsonb not null default '[]'::jsonb,
  servico_ativo integer not null default 0 check(servico_ativo between 0 and 3)
);
alter table public.preferencias_editor enable row level security;
revoke all on public.preferencias_editor from public,anon,authenticated;
grant select on public.preferencias_editor to authenticated;
create policy preferencias_editor_proprias on public.preferencias_editor for select to authenticated using (auth.uid()=user_id);
create function public.salvar_servicos_editor(p_servicos jsonb,p_ativo integer) returns void language plpgsql security definer set search_path='' as $$
declare usuario uuid:=auth.uid(); item jsonb; logo text;
begin
 if usuario is null or not exists(select 1 from public.medicos where user_id=usuario and ativo='sim') then raise exception 'Perfil ativo necessário'; end if;
 if p_servicos is null or jsonb_typeof(p_servicos)<>'array' or p_ativo is null or p_ativo not between 0 and 3 then raise exception 'Serviços inválidos';end if;
 if jsonb_array_length(p_servicos)>4 then raise exception 'Até quatro serviços';end if;
 for item in select value from jsonb_array_elements(p_servicos) loop
  if item='null'::jsonb then continue;end if;
  if jsonb_typeof(item)<>'object' or coalesce(jsonb_typeof(item->'nome'),'')<>'string' or length(item->>'nome')>80 then raise exception 'Nome inválido';end if;
  logo:=item->>'logo'; if logo is not null and (length(logo)>700000 or logo !~ '^data:image/png;base64,iVBORw0KGgo[A-Za-z0-9+/=]+$') then raise exception 'Logo inválida';end if;
 end loop;
 insert into public.preferencias_editor(user_id,servicos,servico_ativo) values(usuario,p_servicos,p_ativo) on conflict(user_id) do update set servicos=excluded.servicos,servico_ativo=excluded.servico_ativo;
end;$$;
revoke all on function public.salvar_servicos_editor(jsonb,integer) from public,anon;
grant execute on function public.salvar_servicos_editor(jsonb,integer) to authenticated;
commit;
