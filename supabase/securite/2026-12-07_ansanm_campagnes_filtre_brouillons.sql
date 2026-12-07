-- Campagnes Ansanm (n° 13) — complément du 7 déc. 2026, décisions de Handgod :
--   • filtre : le bouton peut ouvrir la liste de l'accueil déjà filtrée (ville, catégorie, mot-clé) ;
--   • texte du bouton personnalisable (5 langues, « Voir les événements » par défaut) ;
--   • création : manuelle (a) ET brouillons automatiques désactivés (b), préparés chaque nuit
--     avant les grandes dates du calendrier de l'Assistant et quand une ville devient n° 1.
-- Tout le script s'exécute d'un bloc : à la moindre erreur, rien n'est appliqué.

alter table public.ansanm_campagnes
  add column if not exists bouton           jsonb not null default '{}'::jsonb,
  add column if not exists filtre_ville     text,
  add column if not exists filtre_categorie text,
  add column if not exists filtre_mot_cle   text,
  add column if not exists origine          text not null default 'manuelle',
  add column if not exists cle_auto         text;

alter table public.ansanm_campagnes drop constraint if exists ansanm_campagnes_origine;
alter table public.ansanm_campagnes add constraint ansanm_campagnes_origine
  check (origine in ('manuelle', 'auto_calendrier', 'auto_ville_n1'));

-- Un brouillon automatique n'est créé qu'une fois (même si l'admin le supprime ensuite)
create unique index if not exists ansanm_campagnes_cle_auto_unique
  on public.ansanm_campagnes (cle_auto) where cle_auto is not null;

-- Mémoire des brouillons automatiques déjà proposés (pour ne pas les recréer après suppression)
create table if not exists public.ansanm_campagnes_cles_vues (
  cle_auto   text primary key,
  created_at timestamptz not null default now()
);
alter table public.ansanm_campagnes_cles_vues enable row level security;
-- Aucune politique : lue et écrite seulement par le serveur (clé service)

comment on column public.ansanm_campagnes.origine is
  'manuelle | auto_calendrier (avant une grande date de ansanm_contextes) | auto_ville_n1 (ville devenue n° 1)';
comment on column public.ansanm_campagnes.cle_auto is
  'Identifiant du brouillon automatique (ex. calendrier:noel:2026-12-24, ville_n1:Jacmel:2026-12-07)';

-- Contrôle (lecture seule)
select 'nouvelles colonnes' as controle,
       (select count(*) from information_schema.columns where table_schema = 'public' and table_name = 'ansanm_campagnes'
          and column_name in ('bouton', 'filtre_ville', 'filtre_categorie', 'filtre_mot_cle', 'origine', 'cle_auto'))::text as resultat
union all
select 'table des brouillons déjà proposés', (to_regclass('public.ansanm_campagnes_cles_vues') is not null)::text;
