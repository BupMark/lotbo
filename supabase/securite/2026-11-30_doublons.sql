-- 30 nov. 2026 — Admin › Événements › Doublons
-- 1) evenements.fusionne_dans : l'ancienne adresse d'un doublon renvoie vers l'événement gardé
-- 2) doublons_ignores : paires marquées « ce ne sont pas des doublons »
-- 3) fusionner_evenements(garde, autres[]) : tout rejoint l'événement gardé, les autres passent hors ligne
-- Une seule transaction : tout passe ou rien ne change.

begin;

-- 1) Redirection
alter table public.evenements
  add column if not exists fusionne_dans uuid references public.evenements(id) on delete set null;

-- 2) Faux doublons (lecture et écriture réservées au serveur)
create table if not exists public.doublons_ignores (
  evenement_a uuid not null references public.evenements(id) on delete cascade,
  evenement_b uuid not null references public.evenements(id) on delete cascade,
  marque_par  uuid,
  cree_le     timestamptz not null default now(),
  primary key (evenement_a, evenement_b),
  check (evenement_a < evenement_b)
);
alter table public.doublons_ignores enable row level security;
revoke all on public.doublons_ignores from anon, authenticated;

-- 3) Fusion
create or replace function public.fusionner_evenements(p_garde uuid, p_autres uuid[])
returns integer
language plpgsql
set search_path = public
as $$
declare
  v_autres uuid[];
begin
  v_autres := array(select x from unnest(p_autres) x where x is not null and x <> p_garde);
  if array_length(v_autres, 1) is null then return 0; end if;
  if not exists (select 1 from evenements where id = p_garde) then
    raise exception 'Événement gardé introuvable';
  end if;

  -- Par membre, une seule ligne par événement : on déplace ce qui manque, on retire le reste
  update favoris f set evenement_id = p_garde
   where f.evenement_id = any(v_autres)
     and not exists (select 1 from favoris g where g.evenement_id = p_garde and g.user_id = f.user_id);
  delete from favoris where evenement_id = any(v_autres);

  update participations p set evenement_id = p_garde
   where p.evenement_id = any(v_autres)
     and not exists (select 1 from participations g where g.evenement_id = p_garde and g.user_id = p.user_id);
  delete from participations where evenement_id = any(v_autres);

  -- Vues : on déplace ce qui ne crée pas de doublon (les autres restent sur l'ancien événement)
  update vues_evenements v set evenement_id = p_garde
   where v.evenement_id = any(v_autres)
     and not exists (select 1 from vues_evenements g where g.evenement_id = p_garde
                       and ((v.user_id is not null and g.user_id = v.user_id)
                         or (v.session_id is not null and g.session_id = v.session_id)));

  update evenement_themes t set evenement_id = p_garde
   where t.evenement_id = any(v_autres)
     and not exists (select 1 from evenement_themes g where g.evenement_id = p_garde and g.theme_id = t.theme_id);

  update evenement_co_organisateurs c set evenement_id = p_garde
   where c.evenement_id = any(v_autres)
     and not exists (select 1 from evenement_co_organisateurs g where g.evenement_id = p_garde
                       and ((c.user_id is not null and g.user_id = c.user_id)
                         or (c.organisation_id is not null and g.organisation_id = c.organisation_id)));

  -- Sans règle d'unicité : tout rejoint l'événement gardé
  update commentaires                            set evenement_id = p_garde where evenement_id = any(v_autres);
  update partages_evenements                     set evenement_id = p_garde where evenement_id = any(v_autres);
  update signalements                            set evenement_id = p_garde where evenement_id = any(v_autres);
  update propositions_modifications              set evenement_id = p_garde where evenement_id = any(v_autres);
  update reclamations_evenements                 set evenement_id = p_garde where evenement_id = any(v_autres);
  update invitations_co_organisateurs_en_attente set evenement_id = p_garde where evenement_id = any(v_autres);
  -- transactions_points, revision_geolocalisation et annonces_evenements restent sur l'ancien événement (historique)

  update evenements
     set nb_participants = (select count(*) from participations where evenement_id = p_garde)
   where id = p_garde;

  update evenements
     set statut = 'hors_ligne', fusionne_dans = p_garde, mis_en_avant = false
   where id = any(v_autres);

  return array_length(v_autres, 1);
end;
$$;
revoke execute on function public.fusionner_evenements(uuid, uuid[]) from public, anon, authenticated;
grant execute on function public.fusionner_evenements(uuid, uuid[]) to service_role;

commit;

-- Vérification : colonne, table et fonction présentes
select
  exists (select 1 from information_schema.columns where table_name = 'evenements' and column_name = 'fusionne_dans') as colonne_ok,
  to_regclass('public.doublons_ignores') is not null                                                                    as table_ok,
  exists (select 1 from pg_proc where proname = 'fusionner_evenements')                                                 as fonction_ok;
