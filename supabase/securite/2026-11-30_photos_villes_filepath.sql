-- Photos des villes : adresses Commons stables (Special:FilePath, largeur standard 1280)
-- Avant : miniatures renvoyées par l'API (thumb.wikimedia.org) qui ne s'affichaient pas.

-- 1) Aperçu (lecture seule)
select ville,
       left(image_url, 50) as avant,
       'https://commons.wikimedia.org/wiki/Special:FilePath/'
         || substring(image_page from '/wiki/File:(.+)$') || '?width=1280' as apres
from villes_infos
where image_page ~ '^https://commons\.wikimedia\.org/wiki/File:.+'
order by ville
limit 20;

-- 2) Mise à jour
update villes_infos
set image_url = 'https://commons.wikimedia.org/wiki/Special:FilePath/'
                  || substring(image_page from '/wiki/File:(.+)$') || '?width=1280'
where image_page ~ '^https://commons\.wikimedia\.org/wiki/File:.+'
  and image_url is distinct from
      'https://commons.wikimedia.org/wiki/Special:FilePath/'
        || substring(image_page from '/wiki/File:(.+)$') || '?width=1280';

-- 3) Contrôle
select count(*) filter (where image_url like 'https://commons.wikimedia.org/wiki/Special:FilePath/%') as filepath,
       count(*) filter (where image_url like 'https://thumb.wikimedia.org/%')                        as thumb_restants,
       count(*) filter (where image_url is not null and image_page is null)                          as sans_page
from villes_infos;

-- 4) Diagnostic : villes du fil sans fiche à l'identique → fiche sous une autre graphie ?
--    (comparaison sans accents, majuscules, tirets ni espaces)
with fil as (
  select distinct ville from activite_communautaire
  where ville is not null and created_at > now() - interval '30 days'
    and type in ('evenement_approuve', 'ville_top_changee')
),
cle as (
  select ville, lower(regexp_replace(translate(ville,
    'àâäáãåçéèêëíìîïñóòôöõúùûüýÿÀÂÄÁÃÅÇÉÈÊËÍÌÎÏÑÓÒÔÖÕÚÙÛÜÝ',
    'aaaaaaceeeeiiiinooooouuuuyyAAAAAACEEEEIIIINOOOOOUUUUY'), '[^A-Za-z0-9]', '', 'g')) as k
  from fil
)
select c.ville as nom_dans_le_fil, vi2.ville as fiche_existante, vi2.image_url is not null as photo
from cle c
left join villes_infos vi on vi.ville = c.ville
left join villes_infos vi2 on lower(regexp_replace(translate(vi2.ville,
    'àâäáãåçéèêëíìîïñóòôöõúùûüýÿÀÂÄÁÃÅÇÉÈÊËÍÌÎÏÑÓÒÔÖÕÚÙÛÜÝ',
    'aaaaaaceeeeiiiinooooouuuuyyAAAAAACEEEEIIIINOOOOOUUUUY'), '[^A-Za-z0-9]', '', 'g')) = c.k
where vi.ville is null
order by c.ville;
