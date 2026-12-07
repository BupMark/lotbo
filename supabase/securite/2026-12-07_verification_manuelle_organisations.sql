-- Badge « vérifié » des organisations : la vérification cochée par un admin reste en place (7 déc. 2026)
-- Le calcul de chaque nuit (app/api/cron/badge-verifie-orga) donne le badge si les 4 critères sont remplis
-- OU si un admin l'a coché à la main ; « Retirer la vérification » efface aussi le choix manuel.
-- À exécuter AVANT la mise en ligne du code (le code lit cette colonne).

alter table public.organisations
  add column if not exists verifie_manuellement boolean not null default false;

comment on column public.organisations.verifie_manuellement is
  'true si un admin a coché « Marquer vérifiée » : le calcul automatique ne retire plus le badge';

-- Contrôle (lecture seule) : la colonne existe, toutes les organisations à false
select count(*) as organisations, count(*) filter (where verifie_manuellement) as verifiees_a_la_main
from public.organisations;
