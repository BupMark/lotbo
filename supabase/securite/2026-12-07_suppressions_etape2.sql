-- Lot « suppressions » (backlog n° 9) — ÉTAPE 2 : modifications (7 déc. 2026)
-- Décisions de Juridique (retour du Conseiller du 2 déc.) :
--   T-JURIDIQUE-1 : un événement dont le retrait est demandé (suppression_demandee = true)
--     • disparaît tout de suite du public (statut 'retire' ; toutes les pages publiques ne lisent que 'approuve'),
--     • est dissocié de son auteur (user_id vidé),
--     • garde ses participations 90 jours,
--     • est supprimé définitivement à J+90 (ses participations partent avec lui : ON DELETE CASCADE déjà en place).
--     Événements de l'agent de collecte : suppression_demandee = false par défaut (déjà le cas).
--   T-JURIDIQUE-4 : les participations d'un membre sont effacées automatiquement avec son compte
--     (clé étrangère participations.user_id → auth.users ON DELETE CASCADE).
-- Vérification du 7 déc. : suppression_demandee existe (boolean, défaut false) ; participations.user_id n'a
-- aucune clé étrangère ; la fonction supprimer_compte_utilisateur efface déjà les participations.
-- Tout le script s'exécute d'un bloc : à la moindre erreur, rien n'est appliqué.

-- 0. Garde-fou : une contrainte CHECK sur evenements.statut refuserait la valeur 'retire'
do $$
declare v_def text;
begin
  select string_agg(pg_get_constraintdef(c.oid), ' | ') into v_def
  from pg_constraint c
  where c.conrelid = 'public.evenements'::regclass and c.contype = 'c'
    and pg_get_constraintdef(c.oid) ilike '%statut%';
  if v_def is not null and v_def not ilike '%retire%' then
    raise exception 'Contrainte sur evenements.statut sans la valeur retire : %. Rien n''a été appliqué : envoyer ce message à Technique.', v_def;
  end if;
end $$;

-- 1. Date de la demande de retrait (point de départ des 90 jours)
alter table public.evenements
  add column if not exists suppression_demandee_at timestamptz;

comment on column public.evenements.suppression_demandee is
  'Retrait demandé (T-JURIDIQUE-1) : retiré du public, auteur dissocié, suppression définitive à J+90';
comment on column public.evenements.suppression_demandee_at is
  'Date de la demande de retrait ; la purge supprime l''événement 90 jours après';

-- 2. Effets immédiats d'une demande de retrait
create or replace function public.appliquer_suppression_demandee()
returns trigger
language plpgsql
set search_path = public
as $$
begin
  -- Seul un admin (ou le serveur) peut annuler une demande de retrait
  if tg_op = 'UPDATE' and old.suppression_demandee and not new.suppression_demandee
     and public.appel_client() and not public.est_admin() then
    new.suppression_demandee := true;
  end if;

  if new.suppression_demandee then
    if tg_op = 'INSERT' or not coalesce(old.suppression_demandee, false) then
      new.suppression_demandee_at := now();
    end if;
    new.suppression_demandee_at := coalesce(new.suppression_demandee_at, now());
    new.statut  := 'retire';   -- invisible partout côté public
    new.user_id := null;       -- auteur dissocié
  elsif tg_op = 'UPDATE' and old.suppression_demandee then
    -- Annulation par un admin : la date tombe ; le statut est à rétablir à la main dans l'admin
    new.suppression_demandee_at := null;
  end if;
  return new;
end;
$$;

-- Nom en « zz » : s'exécute après trg_proteger_moderation_evenement (ordre alphabétique des déclencheurs)
drop trigger if exists trg_zz_suppression_demandee_evenement on public.evenements;
create trigger trg_zz_suppression_demandee_evenement
  before insert or update on public.evenements
  for each row execute function public.appliquer_suppression_demandee();

-- 3. Purge à J+90 (appelée chaque nuit par le serveur, comme les autres tâches)
create or replace function public.purger_evenements_retires()
returns integer
language plpgsql
security definer
set search_path = public
as $$
declare v_nb integer;
begin
  delete from public.evenements
  where suppression_demandee
    and suppression_demandee_at < now() - interval '90 days';
  get diagnostics v_nb = row_count;
  return v_nb;
end;
$$;

revoke all on function public.purger_evenements_retires() from public, anon, authenticated;
grant execute on function public.purger_evenements_retires() to service_role;

-- 4. T-JURIDIQUE-4 : participations effacées avec le compte
--    a) participations de comptes déjà supprimés (orphelines) : effacées, sinon la clé ne peut pas être créée
delete from public.participations p
where p.user_id is not null
  and not exists (select 1 from auth.users u where u.id = p.user_id);

--    b) clé étrangère avec effacement en cascade (les participations anonymes, user_id nul, ne sont pas concernées)
alter table public.participations
  drop constraint if exists participations_user_id_fkey;
alter table public.participations
  add constraint participations_user_id_fkey
  foreign key (user_id) references auth.users (id) on delete cascade;

-- 5. Contrôle (lecture seule) : une ligne par point
select 'colonne suppression_demandee_at' as controle,
       (exists (select 1 from information_schema.columns where table_schema = 'public' and table_name = 'evenements'
                and column_name = 'suppression_demandee_at'))::text as resultat
union all
select 'déclencheur de retrait',
       (exists (select 1 from pg_trigger where tgname = 'trg_zz_suppression_demandee_evenement'))::text
union all
select 'fonction de purge',
       (exists (select 1 from pg_proc where proname = 'purger_evenements_retires'))::text
union all
select 'participations.user_id → auth.users',
       (select rc.delete_rule from information_schema.referential_constraints rc
        where rc.constraint_schema = 'public' and rc.constraint_name = 'participations_user_id_fkey')
union all
select 'événements déjà marqués à retirer', (select count(*) from public.evenements where suppression_demandee)::text
union all
select 'participations restantes', (select count(*) from public.participations)::text;
