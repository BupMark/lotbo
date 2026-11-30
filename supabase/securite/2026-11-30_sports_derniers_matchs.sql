-- 30 nov. 2026 — Les 4 derniers matchs sportifs à corriger à la main
-- 3 matchs sans ville après 3 passes du régéocodage, plus 1 mauvaise ville (Watkinsville au lieu d'Atlanta).
-- Coordonnées : le stade de chaque club.

-- 1) Aperçu (lecture seule)
select id, titre, ville, pays, latitude, longitude, date_debut
from evenements
where source = 'sports' and statut = 'approuve'
  and (
    titre ilike '%Detroit Red Wings vs Winnipeg Jets%'
    or titre ilike '%Espanyol vs Elche%'
    or titre ilike '%Lens vs Lorient%'
    or (titre ilike '%Atlanta Braves vs Tampa Bay Rays%' and ville = 'Watkinsville')
  )
order by titre;

-- 2) Corrections
begin;

-- Little Caesars Arena, Detroit
update evenements set ville = 'Detroit', pays = 'USA', latitude = 42.3411, longitude = -83.0553
where source = 'sports' and statut = 'approuve' and titre ilike '%Detroit Red Wings vs Winnipeg Jets%'
  and (ville is null or ville = '');

-- RCDE Stadium (Stage Front Stadium), Cornellà de Llobregat
update evenements set ville = 'Cornellà de Llobregat', pays = 'Espagne', latitude = 41.3479, longitude = 2.0756
where source = 'sports' and statut = 'approuve' and titre ilike '%Espanyol vs Elche%'
  and (ville is null or ville = '' or ville = 'Stage Front Stadium');

-- Stade Bollaert-Delelis, Lens
update evenements set ville = 'Lens', pays = 'France', latitude = 50.4329, longitude = 2.8150
where source = 'sports' and statut = 'approuve' and titre ilike '%Lens vs Lorient%'
  and (ville is null or ville = '');

-- Truist Park (Atlanta Braves), rattaché à Atlanta comme les autres matchs des Braves
update evenements set ville = 'Atlanta', pays = 'USA', latitude = 33.8907, longitude = -84.4677
where source = 'sports' and statut = 'approuve' and titre ilike '%Atlanta Braves vs Tampa Bay Rays%'
  and ville = 'Watkinsville';

commit;

-- 3) Vérification : doit renvoyer sports_sans_ville = 0 et watkinsville = 0
select
  count(*) filter (where ville is null or ville = '') as sports_sans_ville,
  count(*) filter (where ville = 'Watkinsville')        as watkinsville
from evenements
where source = 'sports' and statut = 'approuve';
