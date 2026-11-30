-- Transfert de propriété d'une organisation (Admin › Organisations, réclamations)
-- En une seule transaction : organisations.owner_id + rôles dans organisation_membres
-- + une ligne explicite au journal admin (qui, motif). Appel réservé au serveur (clé service).

create or replace function public.transferer_propriete_organisation(
  p_org uuid,
  p_nouveau uuid,
  p_ancien_devient text,          -- 'admin' | 'editeur' | 'retire'
  p_admin uuid default null,      -- admin qui agit (null : automatique)
  p_motif text default null
) returns uuid                    -- ancien propriétaire
language plpgsql
security definer
set search_path = public
as $$
declare
  v_ancien uuid;
begin
  if p_ancien_devient not in ('admin', 'editeur', 'retire') then
    raise exception 'ancien_devient invalide : %', p_ancien_devient;
  end if;

  select owner_id into v_ancien from organisations where id = p_org for update;
  if not found then raise exception 'organisation introuvable'; end if;
  if v_ancien is not distinct from p_nouveau then raise exception 'deja_proprietaire'; end if;

  update organisations set owner_id = p_nouveau where id = p_org;

  -- Nouveau propriétaire : rôle owner (ligne créée si besoin)
  if exists (select 1 from organisation_membres where org_id = p_org and user_id = p_nouveau) then
    update organisation_membres set role = 'owner' where org_id = p_org and user_id = p_nouveau;
  else
    insert into organisation_membres (org_id, user_id, role) values (p_org, p_nouveau, 'owner');
  end if;

  -- Ancien propriétaire : admin, éditeur ou retiré
  if v_ancien is not null then
    if p_ancien_devient = 'retire' then
      delete from organisation_membres where org_id = p_org and user_id = v_ancien;
    else
      update organisation_membres set role = p_ancien_devient where org_id = p_org and user_id = v_ancien;
    end if;
  end if;

  insert into journal_admin (acteur, origine, table_nom, ligne_id, action, avant, apres)
  values (p_admin, 'serveur', 'organisations', p_org::text, 'TRANSFERT',
          jsonb_build_object('owner_id', v_ancien),
          jsonb_build_object('owner_id', p_nouveau, 'ancien_devient', p_ancien_devient, 'motif', p_motif));

  return v_ancien;
end;
$$;

revoke all on function public.transferer_propriete_organisation(uuid, uuid, text, uuid, text) from public, anon, authenticated;
grant execute on function public.transferer_propriete_organisation(uuid, uuid, text, uuid, text) to service_role;

-- Contrôle
select exists (select 1 from pg_proc where proname = 'transferer_propriete_organisation') as fonction_ok,
       has_function_privilege('authenticated', 'public.transferer_propriete_organisation(uuid, uuid, text, uuid, text)', 'execute') as ouverte_aux_membres;
