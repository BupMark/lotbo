-- Campagnes Ansanm (n° 13) — correctif du 7 déc. 2026 : adresse des photos
-- LOTBO affiche les photos Commons par l'adresse stable « Special:FilePath » (commons.wikimedia.org),
-- comme pour les photos de villes : les miniatures upload.wikimedia.org ne s'affichaient pas sur LOTBO.
-- On accepte donc les deux formes d'adresse Wikimedia.
alter table public.ansanm_campagnes drop constraint if exists ansanm_campagnes_image_url_wikimedia_check;
alter table public.ansanm_campagnes add constraint ansanm_campagnes_image_url_wikimedia_check
  check (image_url_wikimedia is null
         or image_url_wikimedia ~ '^https://upload\.wikimedia\.org/'
         or image_url_wikimedia ~ '^https://commons\.wikimedia\.org/wiki/Special:FilePath/');

-- Contrôle (lecture seule)
select conname as contrainte, pg_get_constraintdef(oid) as definition
from pg_constraint
where conrelid = 'public.ansanm_campagnes'::regclass and conname like '%image_url%';
