-- Photos des villes hébergées chez LOTBO (bucket Supabase « villes »)
-- image_source  : 'commons' (photo Wikidata/Commons) ou 'manuelle' (déposée par un admin, jamais écrasée)
-- image_commons : adresse Commons d'origine de la copie (sert à détecter un changement de photo)

-- 1) Bucket public en lecture, 8 Mo max, images seulement.
--    Écriture réservée au serveur (clé service) : aucune politique d'écriture à créer.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('villes', 'villes', true, 8388608, array['image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do nothing;

-- 2) Colonnes
alter table villes_infos add column if not exists image_source  text;
alter table villes_infos add column if not exists image_commons text;

do $$ begin
  alter table villes_infos add constraint villes_infos_image_source_chk
    check (image_source is null or image_source in ('commons', 'manuelle'));
exception when duplicate_object then null; end $$;

-- 3) Les 113 photos actuelles viennent de Commons
update villes_infos
set image_source = 'commons', image_commons = image_url
where image_url like 'https://commons.wikimedia.org/wiki/Special:FilePath/%'
  and image_source is null;

-- 4) Contrôle
select (select count(*) from storage.buckets where id = 'villes') as bucket_ok,
       count(*) filter (where image_source = 'commons') as commons,
       count(*) filter (where image_url is not null and image_source is null) as sans_origine
from villes_infos;
