-- Migração aditiva: mantém preferências existentes e a função antiga para clientes já abertos.
begin;
alter table public.preferencias_mapas
 add column fonte_lesoes_tamanho integer not null default 10 check (fonte_lesoes_tamanho between 8 and 15),
 add column fonte_caixas_tamanho integer not null default 10 check (fonte_caixas_tamanho between 8 and 15),
 add column crm text not null default '' check (length(crm)<=40 and crm !~ '[[:cntrl:]]'),
 add column rqe text not null default '' check (length(rqe)<=40 and rqe !~ '[[:cntrl:]]'),
 add column assinatura_png text check (assinatura_png is null or (length(assinatura_png)<=700000 and assinatura_png ~ '^data:image/png;base64,iVBORw0KGgo[A-Za-z0-9+/=]+$')),
 add column assinatura_fonte text not null default 'caligrafica' check (assinatura_fonte in ('caligrafica','arial','georgia','times','verdana','trebuchet','cormorant','baskerville','playfair','allura','greatvibes')),
 add column assinatura_tamanho integer not null default 10 check (assinatura_tamanho between 1 and 15),
 add column registros_fonte text not null default 'arial' check (registros_fonte in ('caligrafica','arial','georgia','times','verdana','trebuchet','cormorant','baskerville','playfair','allura','greatvibes')),
 add column registros_tamanho integer not null default 10 check (registros_tamanho between 8 and 15);

create function public.salvar_preferencias_mapas_v2(p_assinatura text,p_cor_mapa text,p_logo_png text,p_transparencia_cinza integer,p_fonte_lesoes_tamanho integer,p_fonte_caixas_tamanho integer,p_crm text,p_rqe text,p_assinatura_png text,p_assinatura_fonte text,p_assinatura_tamanho integer,p_registros_fonte text,p_registros_tamanho integer)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare usuario uuid := auth.uid(); nome_assinatura text := btrim(p_assinatura); crm_limpo text := btrim(p_crm); rqe_limpo text := btrim(p_rqe);
begin
 if usuario is null then raise exception 'Sessão necessária'; end if;
 if nome_assinatura is null or length(nome_assinatura) not between 1 and 100 or nome_assinatura ~ '[[:cntrl:]]' then raise exception 'Assinatura inválida'; end if;
 if p_cor_mapa is null or p_cor_mapa not in ('colorido','cinza') then raise exception 'Cor inválida'; end if;
 if p_transparencia_cinza is null or p_transparencia_cinza not between 0 and 100 then raise exception 'Transparência inválida'; end if;
 if p_fonte_lesoes_tamanho is null or p_fonte_lesoes_tamanho not between 8 and 15 or p_fonte_caixas_tamanho is null or p_fonte_caixas_tamanho not between 8 and 15 then raise exception 'Tamanho de fonte inválido'; end if;
 if p_assinatura_fonte is null or p_assinatura_fonte not in ('caligrafica','arial','georgia','times','verdana','trebuchet','cormorant','baskerville','playfair','allura','greatvibes') or p_assinatura_tamanho is null or p_assinatura_tamanho not between 1 and 15 or p_registros_fonte is null or p_registros_fonte not in ('caligrafica','arial','georgia','times','verdana','trebuchet','cormorant','baskerville','playfair','allura','greatvibes') or p_registros_tamanho is null or p_registros_tamanho not between 8 and 15 then raise exception 'Tipografia inválida'; end if;
 if crm_limpo is null or length(crm_limpo)>40 or crm_limpo ~ '[[:cntrl:]]' or rqe_limpo is null or length(rqe_limpo)>40 or rqe_limpo ~ '[[:cntrl:]]' then raise exception 'Registro profissional inválido'; end if;
 if p_logo_png is not null and (length(p_logo_png)>700000 or p_logo_png !~ '^data:image/png;base64,iVBORw0KGgo[A-Za-z0-9+/=]+$') then raise exception 'Logomarca inválida'; end if;
 if p_assinatura_png is not null and (length(p_assinatura_png)>700000 or p_assinatura_png !~ '^data:image/png;base64,iVBORw0KGgo[A-Za-z0-9+/=]+$') then raise exception 'Imagem da assinatura inválida'; end if;
 update public.medicos set assinatura=nome_assinatura where user_id=usuario and ativo='sim';
 if not found then raise exception 'Perfil ativo necessário'; end if;
 insert into public.preferencias_mapas(user_id,cor_mapa,logo_png,transparencia_cinza,fonte_lesoes_tamanho,fonte_caixas_tamanho,crm,rqe,assinatura_png,assinatura_fonte,assinatura_tamanho,registros_fonte,registros_tamanho)
 values(usuario,p_cor_mapa,p_logo_png,p_transparencia_cinza,p_fonte_lesoes_tamanho,p_fonte_caixas_tamanho,crm_limpo,rqe_limpo,p_assinatura_png,p_assinatura_fonte,p_assinatura_tamanho,p_registros_fonte,p_registros_tamanho)
 on conflict(user_id) do update set cor_mapa=excluded.cor_mapa,logo_png=excluded.logo_png,transparencia_cinza=excluded.transparencia_cinza,fonte_lesoes_tamanho=excluded.fonte_lesoes_tamanho,fonte_caixas_tamanho=excluded.fonte_caixas_tamanho,crm=excluded.crm,rqe=excluded.rqe,assinatura_png=excluded.assinatura_png,assinatura_fonte=excluded.assinatura_fonte,assinatura_tamanho=excluded.assinatura_tamanho,registros_fonte=excluded.registros_fonte,registros_tamanho=excluded.registros_tamanho,atualizado_em=now();
 return jsonb_build_object('assinatura',nome_assinatura,'cor_mapa',p_cor_mapa,'logo_png',p_logo_png,'transparencia_cinza',p_transparencia_cinza,'fonte_lesoes_tamanho',p_fonte_lesoes_tamanho,'fonte_caixas_tamanho',p_fonte_caixas_tamanho,'crm',crm_limpo,'rqe',rqe_limpo,'assinatura_png',p_assinatura_png,'assinatura_fonte',p_assinatura_fonte,'assinatura_tamanho',p_assinatura_tamanho,'registros_fonte',p_registros_fonte,'registros_tamanho',p_registros_tamanho);
end;
$$;
revoke all on function public.salvar_preferencias_mapas_v2(text,text,text,integer,integer,integer,text,text,text,text,integer,text,integer) from public,anon;
grant execute on function public.salvar_preferencias_mapas_v2(text,text,text,integer,integer,integer,text,text,text,text,integer,text,integer) to authenticated;
commit;
