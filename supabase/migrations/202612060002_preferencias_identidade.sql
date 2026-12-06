begin;
create table public.preferencias_identidade (
  user_id uuid primary key references auth.users(id) on delete cascade,
  lembrar boolean not null default false,
  posicoes jsonb not null default '{}'::jsonb,
  atualizado_em timestamptz not null default now()
);
alter table public.preferencias_identidade enable row level security;
revoke all on public.preferencias_identidade from public, anon, authenticated;
grant select on public.preferencias_identidade to authenticated;

-- Somente a conta autenticada e ativa que recebeu a personalização.
create function public.pode_lembrar_identidade()
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from auth.users u join public.medicos m on m.user_id=u.id
    where u.id=auth.uid() and lower(btrim(u.email))='draliviaantunes@gmail.com' and m.ativo='sim'
  );
$$;
revoke all on function public.pode_lembrar_identidade() from public,anon;
grant execute on function public.pode_lembrar_identidade() to authenticated;
create policy ler_proprias_posicoes on public.preferencias_identidade for select to authenticated
  using(user_id=(select auth.uid()) and (select public.pode_lembrar_identidade()));

create function public.salvar_preferencias_identidade(p_lembrar boolean,p_posicoes jsonb)
returns void language plpgsql security definer set search_path = '' as $$
declare
  usuario uuid := auth.uid();
  vista record;
  item record;
  x numeric;
  y numeric;
  escala numeric;
begin
  if usuario is null or not public.pode_lembrar_identidade() then
    raise exception 'Conta não autorizada';
  end if;
  if p_lembrar is null or p_posicoes is null or jsonb_typeof(p_posicoes) <> 'object' or octet_length(p_posicoes::text)>30000 then
    raise exception 'Posições inválidas';
  end if;
  if not p_lembrar and p_posicoes <> '{}'::jsonb then raise exception 'Posições inválidas'; end if;
  for vista in select * from jsonb_each(p_posicoes) loop
    if vista.key not in ('coronal','histerectomia-parcial-preservados','histerectomia-parcial-direita','histerectomia-parcial-esquerda','histerectomia-parcial-bilateral','histerectomia-total-preservados','histerectomia-total-direita','histerectomia-total-esquerda','histerectomia-total-bilateral','mulleriana-arqueado','mulleriana-septado-incompleto','mulleriana-septado-completo','mulleriana-bicorno','mulleriana-bicorno-bicolo','mulleriana-unicorno-direito','mulleriana-unicorno-esquerdo','mulleriana-unicorno-remanescente-1','mulleriana-unicorno-remanescente-2','mulleriana-unicorno-comunicante','mulleriana-didelfo','mulleriana-didelfo-septo-parcial','mulleriana-didelfo-septo-completo','mulleriana-didelfo-obstrucao-direita','mulleriana-didelfo-obstrucao-esquerda','sagital','falha-peritoneal-sagital','utero-retrofletido','ooforectomia-direita','ooforectomia-esquerda','ooforectomia-bilateral','kissing-ovaries','hidrosalpinge-direita','hidrosalpinge-esquerda','hidrosalpinge-bilateral','ceco-apendice-ileo-diafragma','parede-abdominal') or jsonb_typeof(vista.value)<>'object' then raise exception 'Vista inválida'; end if;
    for item in select * from jsonb_each(vista.value) loop
      if item.key not in ('assinatura','clinica','endocarta') or jsonb_typeof(item.value)<>'object' then raise exception 'Elemento inválido'; end if;
      if (select count(*) from jsonb_object_keys(item.value))<>3 or
        jsonb_typeof(item.value->'x') is distinct from 'number' or
        jsonb_typeof(item.value->'y') is distinct from 'number' or
        jsonb_typeof(item.value->'escala') is distinct from 'number' then raise exception 'Posição inválida'; end if;
      x := (item.value->>'x')::numeric; y := (item.value->>'y')::numeric; escala := (item.value->>'escala')::numeric;
      if x<0 or x>1 or y<0 or y>1 or escala<0.25 or escala>3 or (item.key='endocarta' and escala<>1) then raise exception 'Posição inválida'; end if;
    end loop;
  end loop;
  insert into public.preferencias_identidade(user_id,lembrar,posicoes) values(usuario,p_lembrar,p_posicoes)
  on conflict(user_id) do update set lembrar=excluded.lembrar,posicoes=excluded.posicoes,atualizado_em=now();
end;
$$;
revoke all on function public.salvar_preferencias_identidade(boolean,jsonb) from public,anon;
grant execute on function public.salvar_preferencias_identidade(boolean,jsonb) to authenticated;
commit;
