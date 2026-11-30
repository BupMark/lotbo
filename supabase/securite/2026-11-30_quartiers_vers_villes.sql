-- Quartiers enregistrés comme villes → ville principale (30 nov. 2026)
-- Le quartier reste visible dans le lieu ; seule la colonne ville change.

-- 1) Aperçu
with regles(ancienne, pays, nouvelle) as (values
  ('Botafogo','Brésil','Rio de Janeiro'), ('Leblon','Brésil','Rio de Janeiro'), ('Jardim Botânico','Brésil','Rio de Janeiro'),
  ('Pinheiros','Brésil','São Paulo'), ('Jardim Paulista','Brésil','São Paulo'), ('República','Brésil','São Paulo'),
  ('Palermo','Argentine','Buenos Aires'), ('Villa Crespo','Argentine','Buenos Aires'), ('Retiro','Argentine','Buenos Aires'),
  ('San Nicolás','Argentine','Buenos Aires'), ('Ach','Argentine','Buenos Aires'),
  ('Cuauhtémoc','Mexique','Ciudad de México'), ('Xochimilco','Mexique','Ciudad de México'), ('Centro','Mexique','Ciudad de México'),
  ('Ixelles','Belgique','Bruxelles'), ('Brussels','Belgique','Bruxelles'),
  ('Cayes','Haïti','Les Cayes'),
  ('San Isidro','Pérou','Lima')
)
select r.ancienne, r.pays, r.nouvelle, count(e.id) as evenements
from regles r left join evenements e on e.ville = r.ancienne and e.pays = r.pays
group by 1, 2, 3
union all
select 'Centro', 'Brésil', case when e.latitude < -23.2 then 'São Paulo' else 'Rio de Janeiro' end, count(*)
from evenements e where e.ville = 'Centro' and e.pays = 'Brésil' and e.latitude is not null group by 3
order by 1;

-- 2) Mise à jour
with regles(ancienne, pays, nouvelle) as (values
  ('Botafogo','Brésil','Rio de Janeiro'), ('Leblon','Brésil','Rio de Janeiro'), ('Jardim Botânico','Brésil','Rio de Janeiro'),
  ('Pinheiros','Brésil','São Paulo'), ('Jardim Paulista','Brésil','São Paulo'), ('República','Brésil','São Paulo'),
  ('Palermo','Argentine','Buenos Aires'), ('Villa Crespo','Argentine','Buenos Aires'), ('Retiro','Argentine','Buenos Aires'),
  ('San Nicolás','Argentine','Buenos Aires'), ('Ach','Argentine','Buenos Aires'),
  ('Cuauhtémoc','Mexique','Ciudad de México'), ('Xochimilco','Mexique','Ciudad de México'), ('Centro','Mexique','Ciudad de México'),
  ('Ixelles','Belgique','Bruxelles'), ('Brussels','Belgique','Bruxelles'),
  ('Cayes','Haïti','Les Cayes'),
  ('San Isidro','Pérou','Lima')
)
update evenements e set ville = r.nouvelle
from regles r where e.ville = r.ancienne and e.pays = r.pays;

update evenements set ville = case when latitude < -23.2 then 'São Paulo' else 'Rio de Janeiro' end
where ville = 'Centro' and pays = 'Brésil' and latitude is not null;

-- Fil Ansanm : noms sans ambiguïté seulement (le fil n'a pas de pays)
update activite_communautaire set ville = case ville
  when 'Botafogo' then 'Rio de Janeiro' when 'Leblon' then 'Rio de Janeiro' when 'Jardim Botânico' then 'Rio de Janeiro'
  when 'Pinheiros' then 'São Paulo' when 'Jardim Paulista' then 'São Paulo'
  when 'Villa Crespo' then 'Buenos Aires' when 'Xochimilco' then 'Ciudad de México'
  when 'Ixelles' then 'Bruxelles' when 'Brussels' then 'Bruxelles' when 'Cayes' then 'Les Cayes' end
where ville in ('Botafogo','Leblon','Jardim Botânico','Pinheiros','Jardim Paulista','Villa Crespo','Xochimilco','Ixelles','Brussels','Cayes');

-- 3) Contrôle : il ne doit plus rester d'événement sous ces noms (hors Centro sans coordonnées)
select ville, pays, count(*) from evenements
where (ville, pays) in (('Botafogo','Brésil'),('Leblon','Brésil'),('Jardim Botânico','Brésil'),('Pinheiros','Brésil'),
  ('Jardim Paulista','Brésil'),('República','Brésil'),('Centro','Brésil'),('Palermo','Argentine'),('Villa Crespo','Argentine'),
  ('Retiro','Argentine'),('San Nicolás','Argentine'),('Ach','Argentine'),('Cuauhtémoc','Mexique'),('Xochimilco','Mexique'),
  ('Centro','Mexique'),('Ixelles','Belgique'),('Brussels','Belgique'),('Cayes','Haïti'),('San Isidro','Pérou'))
group by 1, 2;
