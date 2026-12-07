-- 7 déc. 2026 — n° 14 Avis et étoiles sur les organisations + interrupteurs de fonctionnalités
-- Maquette validée par Handgod. Cadre Juridique du 2 déc. (7 conditions).
-- Tout passe par des routes serveur (clé service) : aucune écriture directe depuis le navigateur.

-- 1. Interrupteurs de fonctionnalités (admin › Fonctionnalités) -------------------------------
create table if not exists public.fonctionnalites (
  cle          text primary key,
  active       boolean not null default false,
  description  text,
  modifie_le   timestamptz not null default now(),
  modifie_par  uuid references auth.users(id) on delete set null
);
alter table public.fonctionnalites enable row level security;
drop policy if exists fonctionnalites_lecture on public.fonctionnalites;
create policy fonctionnalites_lecture on public.fonctionnalites
  for select to anon, authenticated using (true);
drop policy if exists fonctionnalites_admin on public.fonctionnalites;
create policy fonctionnalites_admin on public.fonctionnalites
  for all to authenticated using (public.est_admin()) with check (public.est_admin());

insert into public.fonctionnalites (cle, active, description) values
  ('avis_organisations', false, 'Avis et étoiles sur les pages des organisations (attend la clause CGU v3)')
on conflict (cle) do nothing;

-- 2. Avis ------------------------------------------------------------------------------------
create table if not exists public.avis_organisations (
  id               uuid primary key default gen_random_uuid(),
  organisation_id  uuid not null references public.organisations(id) on delete cascade,
  user_id          uuid not null references auth.users(id) on delete cascade,
  note             smallint not null check (note between 1 and 5),
  texte            text check (texte is null or char_length(texte) <= 1000),
  created_at       timestamptz not null default now(),
  modifie_le       timestamptz,
  -- Réponse unique de l'organisation (disparaît avec l'avis)
  reponse_texte    text check (reponse_texte is null or char_length(reponse_texte) <= 1000),
  reponse_le       timestamptz,
  reponse_par      uuid references auth.users(id) on delete set null,
  -- Suppression douce (retrait par l'admin ou par l'auteur), effacement physique à 90 jours
  supprime_le      timestamptz,
  supprime_motif   text,
  unique (organisation_id, user_id)
);
create index if not exists avis_organisations_org_idx
  on public.avis_organisations (organisation_id, created_at desc) where supprime_le is null;
create index if not exists avis_organisations_purge_idx
  on public.avis_organisations (supprime_le) where supprime_le is not null;

alter table public.avis_organisations enable row level security;
-- Lecture et écriture par les routes serveur seulement ; l'admin LOTBO peut tout lire.
drop policy if exists avis_admin_lecture on public.avis_organisations;
create policy avis_admin_lecture on public.avis_organisations
  for select to authenticated using (public.est_admin());

-- 3. Signalements d'avis ou de réponses ----------------------------------------------------------
create table if not exists public.avis_organisations_signalements (
  id          uuid primary key default gen_random_uuid(),
  avis_id     uuid not null references public.avis_organisations(id) on delete cascade,
  cible       text not null check (cible in ('avis', 'reponse')),
  signale_par uuid references auth.users(id) on delete set null,
  par_organisation boolean not null default false,
  motif       text not null check (motif in ('faux_avis', 'insulte', 'donnees_personnelles', 'hors_sujet', 'autre')),
  detail      text check (detail is null or char_length(detail) <= 500),
  created_at  timestamptz not null default now(),
  traite_le   timestamptz,
  decision    text check (decision is null or decision in ('retire', 'garde')),
  traite_par  uuid references auth.users(id) on delete set null,
  unique (avis_id, cible, signale_par)
);
create index if not exists avis_signalements_a_traiter_idx
  on public.avis_organisations_signalements (created_at) where traite_le is null;
alter table public.avis_organisations_signalements enable row level security;
drop policy if exists avis_signalements_admin on public.avis_organisations_signalements;
create policy avis_signalements_admin on public.avis_organisations_signalements
  for select to authenticated using (public.est_admin());

comment on table public.avis_organisations is
  'Avis (1 par membre et par organisation, modifiable 15 jours). Nom du profil affiché. Retrait = supprime_le, effacement à J+90.';

-- Contrôle
select 'tables créées' as controle,
       (select count(*) from information_schema.tables where table_schema = 'public'
          and table_name in ('fonctionnalites', 'avis_organisations', 'avis_organisations_signalements'))::text as resultat
union all
select 'interrupteur avis', (select case when active then 'activé' else 'désactivé' end from public.fonctionnalites where cle = 'avis_organisations');
