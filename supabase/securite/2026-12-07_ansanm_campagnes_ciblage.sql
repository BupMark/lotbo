-- Campagnes Ansanm (n° 13) — ciblage géographique (décision de Handgod, 7 déc. 2026)
--   monde      : tout le monde (par défaut)
--   monde_sauf : tout le monde sauf les pays listés (ex. Noël, pas à la même date partout)
--   pays       : seulement les pays listés (ex. Indépendance d'Haïti : HT, + diaspora US, CA, FR…)
--   villes     : seulement les villes listées (ex. Marathon du Livre : Petit-Goâve, Jacmel…)
-- Pays en codes ISO à 2 lettres (HT, US, FR…), comme les fournit Vercel à partir de l'adresse IP du visiteur
-- (rien n'est enregistré). Ville du visiteur : celle qu'il a déjà partagée dans Ansanm, ou ses villes suivies.
-- Visiteur dont on ne connaît ni le pays ni la ville : il voit les campagnes « monde » et « monde sauf… ».
-- Tout le script s'exécute d'un bloc : à la moindre erreur, rien n'est appliqué.

alter table public.ansanm_campagnes
  add column if not exists ciblage        text   not null default 'monde',
  add column if not exists ciblage_pays   text[] not null default '{}',
  add column if not exists ciblage_villes text[] not null default '{}';

alter table public.ansanm_campagnes drop constraint if exists ansanm_campagnes_ciblage;
alter table public.ansanm_campagnes add constraint ansanm_campagnes_ciblage check (
  (ciblage = 'monde')
  or (ciblage in ('monde_sauf', 'pays') and cardinality(ciblage_pays) > 0)
  or (ciblage = 'villes' and cardinality(ciblage_villes) > 0)
);

comment on column public.ansanm_campagnes.ciblage is
  'monde | monde_sauf (sauf ciblage_pays) | pays (seulement ciblage_pays) | villes (seulement ciblage_villes)';

-- Contrôle (lecture seule)
select 'colonnes de ciblage' as controle,
       (select count(*) from information_schema.columns where table_schema = 'public' and table_name = 'ansanm_campagnes'
          and column_name in ('ciblage', 'ciblage_pays', 'ciblage_villes'))::text as resultat
union all
select 'campagnes en « monde »', (select count(*) from public.ansanm_campagnes where ciblage = 'monde')::text;
