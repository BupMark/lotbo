-- Disk IO, diagnostic n° 2 : écritures et requêtes les plus gourmandes — 13 déc. 2026
-- LECTURE SEULE : aucune modification. À coller en entier dans Supabase › SQL Editor, puis « Run ».
-- Le n° 1 a montré que les lectures viennent presque toutes de la mémoire :
-- on regarde donc ce qui ÉCRIT sur le disque, et ce qui parcourt la table evenements en entier.

with
ecritures as (         -- A. Les 12 requêtes qui écrivent le plus (journal WAL + pages modifiées + fichiers temporaires)
  select 'A écrit beaucoup'::text as rubrique,
         left(regexp_replace(s.query, '\s+', ' ', 'g'), 220) as detail,
         s.calls::text                                         as a_appels,
         pg_size_pretty(s.wal_bytes)                           as b_journal_ecrit,
         s.shared_blks_dirtied::text                           as c_pages_modifiees,
         s.temp_blks_written::text                             as d_temp_ecrit,
         s.rows::text                                          as e_lignes
  from pg_stat_statements s
  order by (s.wal_bytes + 8192 * (s.shared_blks_dirtied + s.temp_blks_written)) desc
  limit 12
),
parcours as (          -- B. Les 12 requêtes qui manipulent le plus de pages (souvent : table lue en entier)
  select 'B lit beaucoup',
         left(regexp_replace(s.query, '\s+', ' ', 'g'), 220),
         s.calls::text,
         (s.shared_blks_hit + s.shared_blks_read)::text,
         round(s.total_exec_time)::text,
         round(s.mean_exec_time::numeric, 1)::text,
         s.rows::text
  from pg_stat_statements s
  order by (s.shared_blks_hit + s.shared_blks_read) desc
  limit 12
),
tables_ecrites as (    -- C. Les tables les plus modifiées, et leurs lignes mortes à nettoyer
  select 'C table modifiée',
         t.relname,
         (t.n_tup_ins + t.n_tup_upd + t.n_tup_del)::text,
         t.n_tup_upd::text,
         t.n_dead_tup::text,
         (t.autovacuum_count + t.vacuum_count)::text,
         coalesce(t.last_autovacuum, t.last_vacuum)::text
  from pg_stat_user_tables t
  order by (t.n_tup_ins + t.n_tup_upd + t.n_tup_del) desc
  limit 12
),
base as (              -- D. Fichiers temporaires et compteurs généraux
  select 'D base', 'fichiers temporaires',
         d.temp_files::text, pg_size_pretty(d.temp_bytes), d.stats_reset::text, null::text, null::text
  from pg_stat_database d
  where d.datname = current_database()
)
select * from ecritures
union all select * from parcours
union all select * from tables_ecrites
union all select * from base;
