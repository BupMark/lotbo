-- Brouillons d'événements (backlog Organisations, point 3c) — 2 déc. 2026
-- À exécuter par Handgod dans Supabase › SQL Editor. Idempotent.
--
-- Choix :
--  • Table à part (pas un statut dans « evenements ») : un brouillon n'apparaît
--    jamais sur la carte, dans les compteurs, le plan du site, les doublons des
--    scrapers ni les classements, sans toucher à toutes ces requêtes.
--  • Toutes les écritures passent par des routes serveur (clé service) qui
--    vérifient l'auteur ou le rôle dans l'organisation (owner, admin, éditeur).
--    Navigateur : aucun accès direct, sauf lecture par les admins LOTBO.
--  • Expiration : 30 jours après la DERNIÈRE modification (chaque
--    enregistrement repousse la date et remet les avertissements à zéro).
--  • Avertissements : J-7 et J-1 (notification dans l'app + e-mail aux
--    gestionnaires), puis suppression automatique par un cron quotidien.
--  • Publier un brouillon = le flux normal de /ajouter (statut « en_attente »,
--    modération inchangée), puis suppression du brouillon.

-- ────────────────────────────────────────────────────────────────────────────
-- 1) Table
-- ────────────────────────────────────────────────────────────────────────────
create table if not exists public.evenements_brouillons (
  id               uuid primary key default gen_random_uuid(),
  user_id          uuid not null references auth.users(id) on delete cascade,
  organisation_id  uuid references public.organisations(id) on delete cascade,
  -- Copie des champs utiles pour les listes ; le formulaire complet est dans « donnees »
  titre            text check (titre is null or char_length(titre) <= 300),
  date_debut       date,
  ville            text,
  image_url        text,
  donnees          jsonb not null default '{}'::jsonb
                   check (pg_column_size(donnees) <= 65536),
  created_at       timestamptz not null default now(),
  updated_at       timestamptz not null default now(),
  expire_le        timestamptz not null default (now() + interval '30 days'),
  averti_j7_le     timestamptz,
  averti_j1_le     timestamptz
);

create index if not exists evenements_brouillons_user_idx
  on public.evenements_brouillons (user_id, updated_at desc);
create index if not exists evenements_brouillons_org_idx
  on public.evenements_brouillons (organisation_id, updated_at desc)
  where organisation_id is not null;
create index if not exists evenements_brouillons_expire_idx
  on public.evenements_brouillons (expire_le);

comment on table public.evenements_brouillons is
  'Brouillons d''événements, supprimés 30 jours après la dernière modification (avertissements J-7 et J-1).';

-- ────────────────────────────────────────────────────────────────────────────
-- 2) Chaque modification repousse l'expiration de 30 jours
-- ────────────────────────────────────────────────────────────────────────────
create or replace function public.brouillon_prolonger()
returns trigger
language plpgsql
set search_path = public
as $$
begin
  -- Les seuls marquages d'avertissement (cron) ne prolongent pas le brouillon
  if tg_op = 'UPDATE'
     and new.titre is not distinct from old.titre
     and new.date_debut is not distinct from old.date_debut
     and new.ville is not distinct from old.ville
     and new.image_url is not distinct from old.image_url
     and new.donnees is not distinct from old.donnees
     and new.organisation_id is not distinct from old.organisation_id then
    return new;
  end if;
  new.updated_at   := now();
  new.expire_le    := now() + interval '30 days';
  new.averti_j7_le := null;
  new.averti_j1_le := null;
  return new;
end;
$$;

drop trigger if exists trg_brouillon_prolonger on public.evenements_brouillons;
create trigger trg_brouillon_prolonger
  before insert or update on public.evenements_brouillons
  for each row execute function public.brouillon_prolonger();

-- ────────────────────────────────────────────────────────────────────────────
-- 3) Limite : 50 brouillons par personne
-- ────────────────────────────────────────────────────────────────────────────
create or replace function public.brouillon_limite()
returns trigger
language plpgsql
set search_path = public
as $$
begin
  if (select count(*) from public.evenements_brouillons where user_id = new.user_id) >= 50 then
    raise exception 'Limite de 50 brouillons atteinte' using errcode = 'check_violation';
  end if;
  return new;
end;
$$;

drop trigger if exists trg_brouillon_limite on public.evenements_brouillons;
create trigger trg_brouillon_limite
  before insert on public.evenements_brouillons
  for each row execute function public.brouillon_limite();

-- ────────────────────────────────────────────────────────────────────────────
-- 4) Sécurité : aucun accès direct depuis le navigateur, lecture admin LOTBO
-- ────────────────────────────────────────────────────────────────────────────
alter table public.evenements_brouillons enable row level security;

revoke all on public.evenements_brouillons from anon;
revoke insert, update, delete on public.evenements_brouillons from authenticated;

drop policy if exists evenements_brouillons_lecture_admin on public.evenements_brouillons;
create policy evenements_brouillons_lecture_admin on public.evenements_brouillons
  for select to authenticated using (public.est_admin());

revoke all on function public.brouillon_prolonger() from public, anon, authenticated;
revoke all on function public.brouillon_limite()    from public, anon, authenticated;

-- ────────────────────────────────────────────────────────────────────────────
-- 5) Vérification (à lancer après) : doit renvoyer 1 ligne, rls = true
-- ────────────────────────────────────────────────────────────────────────────
-- select relname, relrowsecurity as rls
-- from pg_class where relname = 'evenements_brouillons';
