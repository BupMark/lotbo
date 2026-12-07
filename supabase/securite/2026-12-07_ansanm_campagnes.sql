-- Campagnes visuelles Ansanm (backlog n° 13, FEAT-ANSANM-CAMPAGNES-1) — 7 déc. 2026
-- Une campagne = une grande carte illustrée dans Ansanm (photo Wikimedia Commons, titre, texte, lien),
-- visible entre date_debut et date_fin, gérée depuis l'admin.
-- 5 types (spec) : conquete_ville · grand_evenement · fete_nationale · partenaire · saison_evenementielle.
-- Photos : lien direct vers upload.wikimedia.org, aucun stockage chez LOTBO ; auteur, licence et lien
-- de la page Commons affichés (exigence de crédit vérifiée par le Conseiller le 1er déc.).
-- Textes en 5 langues (jsonb {fr, en, es, pt, ht}), comme ansanm_contextes.messages.
-- Lecture publique : seulement les campagnes actives et en cours. Écriture : admins seulement.
-- Tout le script s'exécute d'un bloc : à la moindre erreur, rien n'est appliqué.

create table if not exists public.ansanm_campagnes (
  id                  uuid primary key default gen_random_uuid(),
  type                text not null
                      check (type in ('conquete_ville', 'grand_evenement', 'fete_nationale', 'partenaire', 'saison_evenementielle')),
  titre               jsonb not null default '{}'::jsonb,
  description         jsonb not null default '{}'::jsonb,
  image_url_wikimedia text check (image_url_wikimedia is null or image_url_wikimedia ~ '^https://upload\.wikimedia\.org/'),
  lien_source         text check (lien_source is null or lien_source ~ '^https://commons\.wikimedia\.org/'),
  credit_auteur       text,
  licence             text,
  lien                text,          -- destination du clic (page ville, événement, site partenaire…), facultatif
  actif               boolean not null default false,
  date_debut          date not null default current_date,
  date_fin            date,
  ordre               integer not null default 0,   -- plus petit = affiché en premier
  created_at          timestamptz not null default now(),
  updated_at          timestamptz not null default now(),
  constraint ansanm_campagnes_titre_fr check (coalesce(titre ->> 'fr', '') <> ''),
  constraint ansanm_campagnes_dates check (date_fin is null or date_fin >= date_debut),
  constraint ansanm_campagnes_credit check (image_url_wikimedia is null or (coalesce(credit_auteur, '') <> '' and coalesce(licence, '') <> '' and lien_source is not null))
);

comment on table public.ansanm_campagnes is
  'Campagnes visuelles Ansanm (n° 13) : photo Commons créditée, textes 5 langues, période d''affichage, gérées par les admins';

create index if not exists ansanm_campagnes_en_cours_idx
  on public.ansanm_campagnes (actif, date_debut, date_fin);

-- Mise à jour automatique de updated_at
create or replace function public.maj_updated_at_campagne()
returns trigger language plpgsql set search_path = public as $$
begin
  new.updated_at := now();
  return new;
end;
$$;
drop trigger if exists trg_maj_updated_at_campagne on public.ansanm_campagnes;
create trigger trg_maj_updated_at_campagne
  before update on public.ansanm_campagnes
  for each row execute function public.maj_updated_at_campagne();

-- Sécurité (RLS)
alter table public.ansanm_campagnes enable row level security;

drop policy if exists campagnes_lecture_publique on public.ansanm_campagnes;
create policy campagnes_lecture_publique on public.ansanm_campagnes
  for select to anon, authenticated
  using (actif and date_debut <= current_date and (date_fin is null or date_fin >= current_date));

drop policy if exists campagnes_admin on public.ansanm_campagnes;
create policy campagnes_admin on public.ansanm_campagnes
  for all to authenticated
  using (public.est_admin())
  with check (public.est_admin());

-- Contrôle (lecture seule)
select 'table créée' as controle, (to_regclass('public.ansanm_campagnes') is not null)::text as resultat
union all
select 'RLS activée', (select relrowsecurity from pg_class where oid = 'public.ansanm_campagnes'::regclass)::text
union all
select 'politiques', (select count(*) from pg_policies where tablename = 'ansanm_campagnes')::text
union all
select 'campagnes', (select count(*) from public.ansanm_campagnes)::text;
