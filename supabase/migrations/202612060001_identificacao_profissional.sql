-- Migração aditiva: nome opcional com controles próprios e legado preservado.
-- nome_medico NULL mantém a assinatura em texto anterior; texto vazio remove-a.
begin;
alter table public.preferencias_mapas
 add column nome_medico text check (nome_medico is null or (length(nome_medico)<=100 and nome_medico !~ '[[:cntrl:]]')),
 add column nome_fonte text not null default 'arial' check (nome_fonte in ('caligrafica','arial','georgia','times','verdana','trebuchet','cormorant','baskerville','playfair','allura','greatvibes')),
 add column nome_tamanho integer not null default 10 check (nome_tamanho between 8 and 15);

create function public.salvar_preferencias_mapas_v3(p_nome_medico text,p_nome_fonte text,p_nome_tamanho integer,p_cor_mapa text,p_logo_png text,p_transparencia_cinza integer,p_fonte_lesoes_tamanho integer,p_fonte_caixas_tamanho integer,p_crm text,p_rqe text,p_assinatura_png text,p_assinatura_fonte text,p_assinatura_tamanho integer,p_registros_fonte text,p_registros_tamanho integer)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare usuario uuid := auth.uid(); nome_limpo text := btrim(p_nome_medico); crm_limpo text := btrim(p_crm); rqe_limpo text := btrim(p_rqe); assinatura_anterior text; preferencias public.preferencias_mapas%rowtype;
begin
 if usuario is null then raise exception 'Sessão necessária'; end if;
 select assinatura into assinatura_anterior from public.medicos where user_id=usuario and ativo='sim';
 if not found then raise exception 'Perfil ativo necessário'; end if;
 if nome_limpo is not null and (length(nome_limpo)>100 or nome_limpo ~ '[[:cntrl:]]') then raise exception 'Nome inválido'; end if;
 if p_cor_mapa is null or p_cor_mapa not in ('colorido','cinza') then raise exception 'Cor inválida'; end if;
 if p_transparencia_cinza is null or p_transparencia_cinza not between 0 and 100 then raise exception 'Transparência inválida'; end if;
 if p_fonte_lesoes_tamanho is null or p_fonte_lesoes_tamanho not between 8 and 15 or p_fonte_caixas_tamanho is null or p_fonte_caixas_tamanho not between 8 and 15 then raise exception 'Tamanho de fonte inválido'; end if;
 if p_nome_fonte is null or p_nome_fonte not in ('caligrafica','arial','georgia','times','verdana','trebuchet','cormorant','baskerville','playfair','allura','greatvibes') or p_nome_tamanho is null or p_nome_tamanho not between 8 and 15 or p_assinatura_fonte is null or p_assinatura_fonte not in ('caligrafica','arial','georgia','times','verdana','trebuchet','cormorant','baskerville','playfair','allura','greatvibes') or p_assinatura_tamanho is null or p_assinatura_tamanho not between 1 and 15 or p_registros_fonte is null or p_registros_fonte not in ('caligrafica','arial','georgia','times','verdana','trebuchet','cormorant','baskerville','playfair','allura','greatvibes') or p_registros_tamanho is null or p_registros_tamanho not between 8 and 15 then raise exception 'Tipografia inválida'; end if;
 if crm_limpo is null or length(crm_limpo)>40 or crm_limpo ~ '[[:cntrl:]]' or rqe_limpo is null or length(rqe_limpo)>40 or rqe_limpo ~ '[[:cntrl:]]' then raise exception 'Registro profissional inválido'; end if;
 if p_logo_png is not null and (length(p_logo_png)>700000 or p_logo_png !~ '^data:image/png;base64,iVBORw0KGgo[A-Za-z0-9+/=]+$') then raise exception 'Logomarca inválida'; end if;
 if p_assinatura_png is not null and (length(p_assinatura_png)>700000 or p_assinatura_png !~ '^data:image/png;base64,iVBORw0KGgo[A-Za-z0-9+/=]+$') then raise exception 'Imagem da assinatura inválida'; end if;
 insert into public.preferencias_mapas as atual(user_id,nome_medico,nome_fonte,nome_tamanho,cor_mapa,logo_png,transparencia_cinza,fonte_lesoes_tamanho,fonte_caixas_tamanho,crm,rqe,assinatura_png,assinatura_fonte,assinatura_tamanho,registros_fonte,registros_tamanho)
 values(usuario,nome_limpo,p_nome_fonte,p_nome_tamanho,p_cor_mapa,p_logo_png,p_transparencia_cinza,p_fonte_lesoes_tamanho,p_fonte_caixas_tamanho,crm_limpo,rqe_limpo,p_assinatura_png,p_assinatura_fonte,p_assinatura_tamanho,p_registros_fonte,p_registros_tamanho)
 on conflict(user_id) do update set nome_medico=coalesce(excluded.nome_medico,atual.nome_medico),nome_fonte=case when excluded.nome_medico is null then atual.nome_fonte else excluded.nome_fonte end,nome_tamanho=case when excluded.nome_medico is null then atual.nome_tamanho else excluded.nome_tamanho end,cor_mapa=excluded.cor_mapa,logo_png=excluded.logo_png,transparencia_cinza=excluded.transparencia_cinza,fonte_lesoes_tamanho=excluded.fonte_lesoes_tamanho,fonte_caixas_tamanho=excluded.fonte_caixas_tamanho,crm=excluded.crm,rqe=excluded.rqe,assinatura_png=excluded.assinatura_png,assinatura_fonte=excluded.assinatura_fonte,assinatura_tamanho=excluded.assinatura_tamanho,registros_fonte=excluded.registros_fonte,registros_tamanho=excluded.registros_tamanho,atualizado_em=now()
 returning * into preferencias;
 return jsonb_build_object('assinatura',coalesce(assinatura_anterior,''),'nome_medico',preferencias.nome_medico,'nome_fonte',preferencias.nome_fonte,'nome_tamanho',preferencias.nome_tamanho,'cor_mapa',preferencias.cor_mapa,'logo_png',preferencias.logo_png,'transparencia_cinza',preferencias.transparencia_cinza,'fonte_lesoes_tamanho',preferencias.fonte_lesoes_tamanho,'fonte_caixas_tamanho',preferencias.fonte_caixas_tamanho,'crm',preferencias.crm,'rqe',preferencias.rqe,'assinatura_png',preferencias.assinatura_png,'assinatura_fonte',preferencias.assinatura_fonte,'assinatura_tamanho',preferencias.assinatura_tamanho,'registros_fonte',preferencias.registros_fonte,'registros_tamanho',preferencias.registros_tamanho);
end;
$$;
revoke all on function public.salvar_preferencias_mapas_v3(text,text,integer,text,text,integer,integer,integer,text,text,text,text,integer,text,integer) from public,anon;
grant execute on function public.salvar_preferencias_mapas_v3(text,text,integer,text,text,integer,integer,integer,text,text,text,text,integer,text,integer) to authenticated;
commit;
