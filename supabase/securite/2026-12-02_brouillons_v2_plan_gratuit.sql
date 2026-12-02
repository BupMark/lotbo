-- Brouillons d'événements — v2 (décisions de Handgod, 2 déc. 2026, 00 h 23)
-- À exécuter par Handgod dans Supabase › SQL Editor, APRÈS 2026-12-02_brouillons_evenements.sql. Idempotent.
--
--  • Plan gratuit : 3 brouillons au plus
--      – par organisation pour les brouillons d'une organisation ;
--      – par personne pour les brouillons personnels (sans organisation).
--  • Plan gratuit : suppression 30 jours après la CRÉATION (les modifications ne repoussent pas la date).
--  • Plans payants (plus tard) : plus de brouillons, et choix entre « après création » et
--    « après dernière modification » → colonne expiration_mode et fonction limite_brouillons()
--    prêtes, à brancher sur les plans le jour venu.

-- ────────────────────────────────────────────────────────────────────────────
-- 1) Mode d'expiration
-- ────────────────────────────────────────────────────────────────────────────
alter table public.evenements_brouillons
  add column if not exists expiration_mode text not null default 'creation';

alter table public.evenements_brouillons
  drop constraint if exists evenements_brouillons_expiration_mode_check;
alter table public.evenements_brouillons
  add constraint evenements_brouillons_expiration_mode_check
  check (expiration_mode in ('creation', 'modification'));

-- Brouillons déjà créés : on applique la règle du plan gratuit
update public.evenements_brouillons
   set expiration_mode = 'creation',
       expire_le = created_at + interval '30 days';

-- ────────────────────────────────────────────────────────────────────────────
-- 2) Expiration selon le mode
-- ────────────────────────────────────────────────────────────────────────────
create or replace function public.brouillon_prolonger()
returns trigger
language plpgsql
set search_path = public
as $$
begin
  if tg_op = 'INSERT' then
    new.created_at   := now();
    new.updated_at   := now();
    new.expire_le    := now() + interval '30 days';
    new.averti_j7_le := null;
    new.averti_j1_le := null;
    return new;
  end if;

  -- Les seuls marquages d'avertissement (cron) ne changent rien d'autre
  if new.titre is not distinct from old.titre
     and new.date_debut is not distinct from old.date_debut
     and new.ville is not distinct from old.ville
     and new.image_url is not distinct from old.image_url
     and new.donnees is not distinct from old.donnees
     and new.organisation_id is not distinct from old.organisation_id then
    return new;
  end if;

  new.updated_at := now();
  new.created_at := old.created_at;
  if new.expiration_mode = 'modification' then
    new.expire_le    := now() + interval '30 days';
    new.averti_j7_le := null;
    new.averti_j1_le := null;
  else
    new.expire_le    := old.created_at + interval '30 days';
  end if;
  return new;
end;
$$;

-- ────────────────────────────────────────────────────────────────────────────
-- 3) Limite : 3 sur le plan gratuit (par organisation, ou par personne sans organisation)
-- ────────────────────────────────────────────────────────────────────────────
create or replace function public.limite_brouillons(p_organisation_id uuid)
returns integer
language sql
stable
set search_path = public
as $$
  -- Plans payants : à brancher ici plus tard (selon l'organisation)
  select 3;
$$;

create or replace function public.brouillon_limite()
returns trigger
language plpgsql
set search_path = public
as $$
declare
  v_nb integer;
begin
  -- Modification sans changement d'organisation : pas de nouveau brouillon
  if tg_op = 'UPDATE' and new.organisation_id is not distinct from old.organisation_id then
    return new;
  end if;
  if new.organisation_id is not null then
    select count(*) into v_nb from public.evenements_brouillons
     where organisation_id = new.organisation_id and id <> new.id;
  else
    select count(*) into v_nb from public.evenements_brouillons
     where user_id = new.user_id and organisation_id is null and id <> new.id;
  end if;
  if v_nb >= public.limite_brouillons(new.organisation_id) then
    raise exception 'Limite de brouillons atteinte' using errcode = 'check_violation';
  end if;
  return new;
end;
$$;

-- Changer un brouillon d'organisation compte aussi dans la limite de la nouvelle organisation
drop trigger if exists trg_brouillon_limite on public.evenements_brouillons;
create trigger trg_brouillon_limite
  before insert or update of organisation_id on public.evenements_brouillons
  for each row execute function public.brouillon_limite();

revoke all on function public.limite_brouillons(uuid) from public, anon, authenticated;
revoke all on function public.brouillon_limite()      from public, anon, authenticated;
revoke all on function public.brouillon_prolonger()   from public, anon, authenticated;

-- ────────────────────────────────────────────────────────────────────────────
-- 4) Vérification : doit renvoyer expiration_mode | creation
-- ────────────────────────────────────────────────────────────────────────────
-- select column_name, column_default from information_schema.columns
-- where table_name = 'evenements_brouillons' and column_name = 'expiration_mode';
