-- 30 nov. 2026 — Les 234 événements « México · Mexique » : la capitale, ou ailleurs au Mexique ?
-- On tranche par la position : à moins de 40 km du Zócalo (19.4326, -99.1332) = Ciudad de México.

-- 1) Aperçu (lecture seule)
select
  count(*) filter (where d <= 40)                as dans_la_capitale,
  count(*) filter (where d > 40)                 as ailleurs,
  count(*) filter (where d is null)              as sans_gps
from (
  select 2 * 6371 * asin(sqrt(
           power(sin(radians(latitude - 19.4326) / 2), 2) +
           cos(radians(19.4326)) * cos(radians(latitude)) * power(sin(radians(longitude + 99.1332) / 2), 2)
         )) as d
  from evenements
  where ville = 'México' and pays = 'Mexique'
) x;

-- Les plus éloignés, pour voir où ils sont
select titre, latitude, longitude, round((2 * 6371 * asin(sqrt(
         power(sin(radians(latitude - 19.4326) / 2), 2) +
         cos(radians(19.4326)) * cos(radians(latitude)) * power(sin(radians(longitude + 99.1332) / 2), 2)
       )))::numeric) as km
from evenements
where ville = 'México' and pays = 'Mexique' and latitude is not null
order by km desc
limit 10;
