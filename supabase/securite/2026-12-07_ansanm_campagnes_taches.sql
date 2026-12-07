-- Campagnes Ansanm (n° 13) — tâches et alertes admin (demande de Handgod, 7 déc. 2026)
-- Chaque brouillon automatique devient une tâche « à traiter » dans l'admin (accueil, résumé du matin,
-- cloche des admins). L'admin peut : l'ignorer, programmer son activation automatique à une date,
-- ou se faire rappeler de l'activer à la main à une date.
-- « Programmer » = actif + date de début choisie : la campagne apparaît seule ce jour-là (règle de lecture publique déjà en place).
-- Tout le script s'exécute d'un bloc : à la moindre erreur, rien n'est appliqué.

alter table public.ansanm_campagnes
  add column if not exists a_traiter  boolean not null default false,
  add column if not exists ignoree_le timestamptz,
  add column if not exists rappel_le  date;

comment on column public.ansanm_campagnes.a_traiter is
  'Tâche admin ouverte (brouillon automatique pas encore traité)';
comment on column public.ansanm_campagnes.ignoree_le is
  'Brouillon ignoré par un admin (masqué de la liste « à traiter », jamais recréé)';
comment on column public.ansanm_campagnes.rappel_le is
  'Rappel d''activation manuelle : la tâche revient « à traiter » ce jour-là';

create index if not exists ansanm_campagnes_a_traiter_idx
  on public.ansanm_campagnes (a_traiter, rappel_le) where not actif;

-- Contrôle (lecture seule)
select 'colonnes de tâche' as controle,
       (select count(*) from information_schema.columns where table_schema = 'public' and table_name = 'ansanm_campagnes'
          and column_name in ('a_traiter', 'ignoree_le', 'rappel_le'))::text as resultat;
