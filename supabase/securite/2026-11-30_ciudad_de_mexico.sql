-- 30 nov. 2026 — Une seule ville pour Mexico : « Ciudad de México » (nom local, déjà la forme canonique
-- de lib/normalisation.ts). Les noms affichés par langue (Ville de Mexico, Mexico City, Vil Mexico…)
-- sont gérés dans le code (lib/nomsVilles.ts).

-- 1) Aperçu (lecture seule) : variantes présentes au Mexique
select 'evenements' as table_, ville || ' · ' || coalesce(pays, '-') as ville, count(*) from evenements
where lower(ville) in ('mexico city', 'ciudad de mexico', 'ciudad de méxico', 'cdmx', 'mexico', 'méxico', 'méxico city')
group by ville, pays
union all
select 'villes_infos', ville, count(*) from villes_infos
where pays = 'Mexique' and lower(ville) in ('mexico city', 'ciudad de mexico', 'ciudad de méxico', 'cdmx', 'mexico', 'méxico')
group by ville
union all
select 'villes_suivies', ville, count(*) from villes_suivies
where lower(ville) in ('mexico city', 'ciudad de mexico', 'ciudad de méxico', 'cdmx')
group by ville
union all
select 'classement_villes_historique', ville, count(*) from classement_villes_historique
where lower(ville) in ('mexico city', 'ciudad de mexico', 'ciudad de méxico', 'cdmx')
group by ville
order by 1, 2;

-- 2) Fusion
begin;

update evenements set ville = 'Ciudad de México', pays = 'Mexique'
where coalesce(pays, '') in ('Mexique', 'Mexico', 'México', 'MX', '')
  and lower(ville) in ('mexico city', 'ciudad de mexico', 'ciudad de méxico', 'cdmx', 'méxico city')
  and (ville <> 'Ciudad de México' or pays is distinct from 'Mexique');

-- Fiche : on garde celle de « Mexico City » (Q1489, déjà remplie) sous le nom canonique
delete from villes_infos
where pays = 'Mexique' and ville = 'Ciudad de México'
  and exists (select 1 from villes_infos v2 where v2.pays = 'Mexique' and v2.ville = 'Mexico City' and v2.statut <> 'introuvable');
update villes_infos set ville = 'Ciudad de México'
where pays = 'Mexique' and ville = 'Mexico City';

-- Abonnements à la ville : on déplace sans créer de doublon
update villes_suivies s set ville = 'Ciudad de México'
where lower(s.ville) in ('mexico city', 'ciudad de mexico', 'cdmx')
  and not exists (select 1 from villes_suivies d where d.user_id = s.user_id and d.ville = 'Ciudad de México');
delete from villes_suivies where lower(ville) in ('mexico city', 'ciudad de mexico', 'cdmx');

update classement_villes_historique set ville = 'Ciudad de México'
where lower(ville) in ('mexico city', 'ciudad de mexico', 'cdmx');

commit;

-- 3) Vérification : une seule ligne par table, « Ciudad de México · Mexique »
select 'evenements' as table_, ville || ' · ' || coalesce(pays, '-') as ville, count(*) from evenements
where lower(ville) in ('mexico city', 'ciudad de mexico', 'ciudad de méxico', 'cdmx')
group by ville, pays
union all
select 'villes_infos', ville, count(*) from villes_infos
where pays = 'Mexique' and lower(ville) in ('mexico city', 'ciudad de mexico', 'ciudad de méxico', 'cdmx')
group by ville
order by 1, 2;
