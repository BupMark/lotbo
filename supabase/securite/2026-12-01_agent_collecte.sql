-- Agent de collecte (admin) — v2, intègre l'avis juridique du 1er déc. 2026
-- (circulaire Conseiller : règles 2.3, 2.1, 2.2, 2.4 ; point 7 indexation_interdite)
-- À exécuter par Handgod dans Supabase › SQL Editor. Idempotent.
-- Écritures : routes serveur seulement (clé service, après verifierAdmin()).
-- Navigateur de l'admin : lecture seule (compteurs, file en direct).
--
-- Règles juridiques portées par ce schéma :
--  2.3  fichiers sources supprimés au plus tard 72 h après validation ou rejet ;
--       texte WhatsApp : seule une version masquée est stockée, effacée dès l'extraction ;
--       aucune donnée personnelle non publiée dans les fiches (masquage avant insertion).
--  2.1  catégorie de source A / B / C ; C (Facebook, Instagram, LinkedIn) = « À transférer »,
--       rien n'est lu ni stocké hormis l'adresse ; B = suspendu jusqu'à lecture des CGU par l'admin.
--  2.2  l'image source n'est jamais republiée : pas de copie vers le bucket « evenements » ;
--       mention « Source : [nom] · importé par l'équipe LOTBO ».
--  2.4  analyse préliminaire IA ≠ avis juridique ; décision humaine journalisée (journal_admin).

-- ────────────────────────────────────────────────────────────────────────────
-- 1) Dépôts
-- ────────────────────────────────────────────────────────────────────────────
create table if not exists public.collecte_depots (
  id                 uuid primary key default gen_random_uuid(),
  cree_par           uuid not null references auth.users(id) on delete cascade,
  type               text not null check (type in ('image', 'pdf', 'lien', 'texte')),
  -- fichier (bucket privé « collecte »), supprimé ≤ 72 h après décision
  fichier_chemin     text,
  fichier_nom        text,
  fichier_mime       text,
  fichier_supprime_le timestamptz,
  -- lien
  url                text,
  domaine            text,
  categorie_source   text check (categorie_source in ('A', 'B', 'C')),
  -- texte WhatsApp : version masquée uniquement, remise à null dès l'extraction
  texte_masque       text,
  -- traitement
  statut             text not null default 'en_attente'
                     check (statut in ('en_attente', 'en_cours', 'traite', 'echec', 'suspendu', 'a_transferer')),
  essais             smallint not null default 0 check (essais between 0 and 3),
  prochain_essai     timestamptz not null default now(),
  verrou_jusqu_a     timestamptz,
  raison             text,      -- page_vide, sans_date, source_interdite, cgu_a_verifier, connexion_requise, page_js, erreur_ia…
  nb_evenements      smallint not null default 0,
  decide_le          timestamptz,  -- dernière fiche publiée ou écartée : départ du délai de 72 h
  cree_le            timestamptz not null default now(),
  traite_le          timestamptz,
  constraint collecte_depots_contenu_chk check (
       (type in ('image', 'pdf') and (fichier_chemin is not null or fichier_supprime_le is not null))
    or (type = 'lien'  and url is not null)
    or (type = 'texte')
  )
);

create index if not exists collecte_depots_statut_idx  on public.collecte_depots (statut, prochain_essai);
create index if not exists collecte_depots_purge_idx   on public.collecte_depots (decide_le)
  where fichier_chemin is not null and fichier_supprime_le is null;
create index if not exists collecte_depots_cree_le_idx on public.collecte_depots (cree_le desc);

-- ────────────────────────────────────────────────────────────────────────────
-- 2) Fiches extraites (plusieurs par dépôt)
-- ────────────────────────────────────────────────────────────────────────────
create table if not exists public.collecte_evenements (
  id               uuid primary key default gen_random_uuid(),
  depot_id         uuid not null references public.collecte_depots(id) on delete cascade,
  rang             smallint not null default 1,
  statut           text not null default 'a_completer'
                   check (statut in ('pret', 'a_completer', 'doublon', 'publie', 'ecarte')),
  titre            text,
  description      text,
  date_debut       date,
  date_fin         date,
  heure_debut      text,
  lieu             text,
  ville            text,
  pays             text,
  latitude         numeric,
  longitude        numeric,
  prix             text,
  acces            text,
  lien             text,
  organisateur     text,
  categorie        text,
  source_nom       text,          -- « Source : [nom] · importé par l'équipe LOTBO »
  image_url        text,          -- image de remplacement (jamais l'affiche source)
  champs_sources   jsonb not null default '{}'::jsonb,   -- origine par champ : source | ia | places | web | admin
  champs_manquants text[] not null default '{}',
  nb_masquages     smallint not null default 0,          -- compteur seul, aucun journal du contenu masqué
  doublon_id       uuid references public.evenements(id) on delete set null,
  similarite       numeric,
  evenement_id     uuid references public.evenements(id) on delete set null,
  publie_par       uuid references auth.users(id) on delete set null,
  publie_le        timestamptz,
  cree_le          timestamptz not null default now(),
  modifie_le       timestamptz not null default now(),
  unique (depot_id, rang)
);

create index if not exists collecte_evenements_statut_idx on public.collecte_evenements (statut, cree_le desc);

-- ────────────────────────────────────────────────────────────────────────────
-- 3) Tâches par site (sources « À transférer » ou « suspendues »)
-- ────────────────────────────────────────────────────────────────────────────
create table if not exists public.collecte_taches (
  id               uuid primary key default gen_random_uuid(),
  domaine          text not null unique,
  categorie_source text check (categorie_source in ('A', 'B', 'C')),
  statut           text not null default 'a_transferer'
                   check (statut in ('a_transferer', 'scraper_demande', 'verif_juridique', 'terminee')),
  raison           text,
  analyse_ia       text,          -- « Analyse préliminaire générée par IA, pas un avis juridique »
  decision         text check (decision in ('autorisee', 'refusee', 'scraper_demande')),
  decide_par       uuid references auth.users(id) on delete set null,
  decide_le        timestamptz,
  nb_depots        integer not null default 0,
  envoye_le        timestamptz,
  asana_tache_id   text,
  note             text,
  cree_le          timestamptz not null default now(),
  modifie_le       timestamptz not null default now()
);

-- ────────────────────────────────────────────────────────────────────────────
-- 4) Réglages par source (point 7 + T-JURIDIQUE-5)
--    Une ligne par valeur de evenements.source. indexation_interdite = exclue du
--    sitemap et pages en noindex. Sert aussi de registre de l'audit des CGU.
-- ────────────────────────────────────────────────────────────────────────────
create table if not exists public.sources_reglages (
  source               text primary key,          -- valeur de evenements.source
  nom                  text,
  site                 text,
  cgu_url              text,
  robots_url           text,
  audit_statut         text not null default 'a_faire'
                       check (audit_statut in ('a_faire', 'conforme', 'a_risque', 'interdite')),
  audit_note           text,
  audit_le             timestamptz,
  indexation_interdite boolean not null default false,
  modifie_le           timestamptz not null default now()
);

-- ────────────────────────────────────────────────────────────────────────────
-- 5) modifie_le automatique + journal des décisions (journal_admin, lot 9)
-- ────────────────────────────────────────────────────────────────────────────
create or replace function public.collecte_maj_modifie_le()
returns trigger language plpgsql set search_path = public as $$
begin
  new.modifie_le := now();
  return new;
end $$;

drop trigger if exists trg_collecte_evenements_maj on public.collecte_evenements;
create trigger trg_collecte_evenements_maj before update on public.collecte_evenements
  for each row execute function public.collecte_maj_modifie_le();

drop trigger if exists trg_collecte_taches_maj on public.collecte_taches;
create trigger trg_collecte_taches_maj before update on public.collecte_taches
  for each row execute function public.collecte_maj_modifie_le();

drop trigger if exists trg_sources_reglages_maj on public.sources_reglages;
create trigger trg_sources_reglages_maj before update on public.sources_reglages
  for each row execute function public.collecte_maj_modifie_le();

drop trigger if exists trg_journal_collecte_evenements on public.collecte_evenements;
create trigger trg_journal_collecte_evenements after update on public.collecte_evenements
  for each row execute function public.journaliser_action('statut');

drop trigger if exists trg_journal_collecte_taches on public.collecte_taches;
create trigger trg_journal_collecte_taches after update on public.collecte_taches
  for each row execute function public.journaliser_action('statut', 'decision');

drop trigger if exists trg_journal_sources_reglages on public.sources_reglages;
create trigger trg_journal_sources_reglages after update on public.sources_reglages
  for each row execute function public.journaliser_action('audit_statut', 'indexation_interdite');

-- ────────────────────────────────────────────────────────────────────────────
-- 6) RLS : lecture admin seulement ; aucune écriture depuis le navigateur
-- ────────────────────────────────────────────────────────────────────────────
alter table public.collecte_depots     enable row level security;
alter table public.collecte_evenements enable row level security;
alter table public.collecte_taches     enable row level security;
alter table public.sources_reglages    enable row level security;

revoke all on public.collecte_depots, public.collecte_evenements, public.collecte_taches, public.sources_reglages from anon;
revoke insert, update, delete on public.collecte_depots, public.collecte_evenements, public.collecte_taches, public.sources_reglages from authenticated;
grant select on public.collecte_depots, public.collecte_evenements, public.collecte_taches, public.sources_reglages to authenticated;

drop policy if exists collecte_depots_lecture_admin on public.collecte_depots;
create policy collecte_depots_lecture_admin on public.collecte_depots
  for select to authenticated using (public.est_admin());

drop policy if exists collecte_evenements_lecture_admin on public.collecte_evenements;
create policy collecte_evenements_lecture_admin on public.collecte_evenements
  for select to authenticated using (public.est_admin());

drop policy if exists collecte_taches_lecture_admin on public.collecte_taches;
create policy collecte_taches_lecture_admin on public.collecte_taches
  for select to authenticated using (public.est_admin());

drop policy if exists sources_reglages_lecture_admin on public.sources_reglages;
create policy sources_reglages_lecture_admin on public.sources_reglages
  for select to authenticated using (public.est_admin());

-- ────────────────────────────────────────────────────────────────────────────
-- 7) Bucket privé « collecte » : 15 Mo, images et PDF, sans politique Storage
--    (envoi et lecture par URL signée côté serveur ; purge à 72 h par le cron)
-- ────────────────────────────────────────────────────────────────────────────
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('collecte', 'collecte', false, 15728640,
        array['image/jpeg', 'image/png', 'image/webp', 'image/heic', 'application/pdf'])
on conflict (id) do update
  set public = false,
      file_size_limit = excluded.file_size_limit,
      allowed_mime_types = excluded.allowed_mime_types;

-- ────────────────────────────────────────────────────────────────────────────
-- 8) Sources en production (T-JURIDIQUE-5) — audit « à faire » ; CGU à renseigner
-- ────────────────────────────────────────────────────────────────────────────
insert into public.sources_reglages (source, nom, site, robots_url)
select s.source, s.nom, s.site, s.site || '/robots.txt'
from (values
  ('ticketmaster',  'Ticketmaster (API Discovery)', 'https://www.ticketmaster.com'),
  ('thesportsdb',   'TheSportsDB (API)',            'https://www.thesportsdb.com'),
  ('eventbrite',    'Eventbrite',                    'https://www.eventbrite.com'),
  ('allevents',     'AllEvents.in',                  'https://allevents.in'),
  ('tikerama',      'Tikerama',                      'https://tikerama.com'),
  ('buzzmag',       'Buzzmag Martinique',            'https://www.buzzmagmartinique.com'),
  ('sortirdanslaube','Sortir dans l''Aube',          'https://sortirdanslaube.com'),
  ('lalondelesmaures','Ville de La Londe-les-Maures','https://www.ville-lalondelesmaures.fr'),
  ('liguehaitienne','Ligue haïtienne',               'https://www.liguehaitienne.com')
) as s(source, nom, site)
on conflict (source) do nothing;

-- ────────────────────────────────────────────────────────────────────────────
-- 9) Contrôles
-- ────────────────────────────────────────────────────────────────────────────
-- a) 4 tables avec RLS, 4 politiques, bucket privé
select
  (select count(*) from pg_tables where schemaname = 'public'
     and tablename in ('collecte_depots','collecte_evenements','collecte_taches','sources_reglages')
     and rowsecurity)                                              as tables_rls,
  (select count(*) from pg_policies where schemaname = 'public'
     and tablename in ('collecte_depots','collecte_evenements','collecte_taches','sources_reglages')) as politiques,
  (select public from storage.buckets where id = 'collecte')       as bucket_public;

-- b) Vraies valeurs de evenements.source, pour aligner la colonne « source » ci-dessus
select source, count(*) as nb, (select count(*) from public.sources_reglages r where r.source = e.source) as reglage
from public.evenements e
group by source order by nb desc limit 40;
