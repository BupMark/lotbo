-- 30 nov. 2026 — Buenos Aires : les variantes (CABA, Ciudad Autónoma…, Capital Federal) rejoignent
-- « Buenos Aires ». Aperçu fait : 65 événements, tous à moins de 10 km de l'Obelisco.

begin;

update evenements set ville = 'Buenos Aires'
where pays = 'Argentine'
  and lower(ville) in ('ciudad autónoma de buenos aires', 'ciudad autonoma de buenos aires', 'caba', 'c.a.b.a.',
                       'capital federal', 'ciudad de buenos aires', 'ciudad autonoma buenos aires');

update villes_suivies s set ville = 'Buenos Aires'
where lower(s.ville) in ('ciudad autónoma de buenos aires', 'ciudad autonoma de buenos aires', 'caba', 'capital federal', 'ciudad de buenos aires', 'ciudad autonoma buenos aires')
  and not exists (select 1 from villes_suivies d where d.user_id = s.user_id and d.ville = 'Buenos Aires');
delete from villes_suivies
where lower(ville) in ('ciudad autónoma de buenos aires', 'ciudad autonoma de buenos aires', 'caba', 'capital federal', 'ciudad de buenos aires', 'ciudad autonoma buenos aires');

update classement_villes_historique set ville = 'Buenos Aires'
where lower(ville) in ('ciudad autónoma de buenos aires', 'ciudad autonoma de buenos aires', 'caba', 'capital federal', 'ciudad de buenos aires', 'ciudad autonoma buenos aires');

commit;

-- Vérification : doit renvoyer une seule ligne, Buenos Aires · 731
select ville, count(*) from evenements
where pays = 'Argentine' and (lower(ville) like '%buenos aires%' or lower(ville) in ('caba', 'capital federal'))
group by ville;
