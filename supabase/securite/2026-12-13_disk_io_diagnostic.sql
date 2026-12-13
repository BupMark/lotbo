-- Disk IO : qu'est-ce qui lit le disque ? — 13 déc. 2026
-- LECTURE SEULE : aucune modification. À coller en entier dans Supabase › SQL Editor, puis « Run ».
-- Un seul tableau en sortie (colonne « rubrique ») : l'exporter (CSV) ou en faire des captures,
-- et le renvoyer à Claude.

with
requetes as (          -- 1. Les 15 requêtes qui ont lu le plus de blocs sur le disque
  select '1 requête lourde'::text as rubrique,
         left(regexp_replace(s.query, '\s+', ' ', 'g'), 220) as detail,
         s.calls::text                                         as a_appels,
         s.shared_blks_read::text                              as b_blocs_lus_disque,
         round(s.total_exec_time)::text                        as c_ms_total,
         round(s.mean_exec_time::numeric, 1)::text             as d_ms_moyen,
         s.rows::text                                          as e_lignes
  from pg_stat_statements s
  order by s.shared_blks_read desc
  limit 15
),
tables_lues as (       -- 2. Les tables parcourues en entier le plus souvent (seq scan)
  select '2 table parcourue',
         t.relname,
         t.seq_scan::text,
         t.seq_tup_read::text,
         coalesce(t.idx_scan, 0)::text,
         t.n_live_tup::text,
         pg_size_pretty(pg_total_relation_size(t.relid))
  from pg_stat_user_tables t
  order by t.seq_tup_read desc
  limit 15
),
cache as (             -- 3. Part des lectures servies par la mémoire (idéal : > 99 %)
  select '3 cache mémoire',
         'tables',
         round(100.0 * sum(heap_blks_hit) / nullif(sum(heap_blks_hit) + sum(heap_blks_read), 0), 2)::text || ' %',
         sum(heap_blks_read)::text, null, null, null
  from pg_statio_user_tables
  union all
  select '3 cache mémoire',
         'index',
         round(100.0 * sum(idx_blks_hit) / nullif(sum(idx_blks_hit) + sum(idx_blks_read), 0), 2)::text || ' %',
         sum(idx_blks_read)::text, null, null, null
  from pg_statio_user_indexes
),
taille as (            -- 4. Taille de la base
  select '4 taille base', pg_size_pretty(pg_database_size(current_database())),
         null::text, null::text, null::text, null::text, null::text
),
index_existants as (   -- 5. Index déjà présents sur les tables les plus sollicitées
  select '5 index existant',
         i.indexdef,
         i.tablename::text,
         coalesce(st.idx_scan, 0)::text,
         pg_size_pretty(pg_relation_size(st.indexrelid)),
         null::text, null::text
  from pg_indexes i
  left join pg_stat_user_indexes st on st.schemaname = i.schemaname and st.indexrelname = i.indexname
  where i.schemaname = 'public'
    and i.tablename in ('evenements', 'favoris', 'commentaires', 'notifications', 'vues_evenements',
                        'partages_evenements', 'participations', 'suppression_sources_bloquees',
                        'revision_geolocalisation', 'profiles', 'activite_communautaire')
),
temps_reel as (        -- 6. Abonnements temps réel ouverts (cloche des notifications)
  select '6 temps réel', 'abonnements ouverts', count(*)::text, null::text, null::text, null::text, null::text
  from realtime.subscription
),
depuis as (            -- 7. Depuis quand ces compteurs sont relevés
  select '7 compteurs depuis', 'pg_stat_statements', stats_reset::text, null::text, null::text, null::text, null::text
  from pg_stat_statements_info
)
select * from requetes
union all select * from tables_lues
union all select * from cache
union all select * from taille
union all select * from index_existants
union all select * from temps_reel
union all select * from depuis;
