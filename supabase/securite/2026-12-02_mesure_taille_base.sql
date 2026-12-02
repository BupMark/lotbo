-- Mesure de la base et du stockage (Finance : décision Supabase du 15 déc.) — 2 déc. 2026
-- LECTURE SEULE : aucune modification. À exécuter par Handgod dans Supabase › SQL Editor.
-- Lancer chaque bloc séparément et me renvoyer les résultats.
-- Le trafic sortant (egress) ne se lit pas en SQL : Supabase › Settings › Usage (ou Organization › Usage).

-- 1) Taille totale de la base (plan gratuit : 500 Mo ; Pro : 8 Go inclus)
select pg_size_pretty(pg_database_size(current_database())) as taille_base,
       pg_database_size(current_database())                 as octets;

-- 2) Les 15 tables les plus lourdes (données + index), tous schémas
select n.nspname                                     as schema,
       c.relname                                     as table_,
       pg_size_pretty(pg_total_relation_size(c.oid)) as taille_totale,
       pg_size_pretty(pg_relation_size(c.oid))       as donnees,
       pg_size_pretty(pg_indexes_size(c.oid))        as index_,
       c.reltuples::bigint                           as lignes_estimees
from pg_class c
join pg_namespace n on n.oid = c.relnamespace
where c.relkind = 'r' and n.nspname not in ('pg_catalog', 'information_schema')
order by pg_total_relation_size(c.oid) desc
limit 15;

-- 3) Stockage de fichiers par bucket (plan gratuit : 1 Go ; Pro : 100 Go inclus)
select bucket_id,
       count(*)                                                        as fichiers,
       pg_size_pretty(coalesce(sum((metadata->>'size')::bigint), 0))   as taille,
       coalesce(sum((metadata->>'size')::bigint), 0)                   as octets
from storage.objects
group by bucket_id
order by octets desc;

-- 4) Total du stockage de fichiers
select pg_size_pretty(coalesce(sum((metadata->>'size')::bigint), 0)) as stockage_total
from storage.objects;
