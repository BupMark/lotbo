-- Lot « suppressions » (backlog n° 9) — ÉTAPE 1 : vérification, LECTURE SEULE (7 déc. 2026)
-- Ne modifie rien. Une seule requête : l'éditeur SQL de Supabase n'affiche que le dernier résultat.
select 'A_evenements_colonne' as bloc,
       column_name || ' · ' || data_type || ' · défaut ' || coalesce(column_default, '—') || ' · null ' || is_nullable as detail
from information_schema.columns
where table_schema = 'public' and table_name = 'evenements'
  and column_name in ('suppression_demandee', 'suppression_demandee_at', 'user_id', 'statut', 'source', 'organisation_id', 'soumis_en_tant_que')
union all
select 'B_participations_cle',
       tc.constraint_name || ' · ' || kcu.column_name || ' → ' || ccu.table_schema || '.' || ccu.table_name || ' · ON DELETE ' || rc.delete_rule
from information_schema.table_constraints tc
join information_schema.key_column_usage kcu on kcu.constraint_name = tc.constraint_name and kcu.table_schema = tc.table_schema
join information_schema.referential_constraints rc on rc.constraint_name = tc.constraint_name and rc.constraint_schema = tc.table_schema
join information_schema.constraint_column_usage ccu on ccu.constraint_name = tc.constraint_name and ccu.constraint_schema = tc.table_schema
where tc.table_schema = 'public' and tc.table_name = 'participations' and tc.constraint_type = 'FOREIGN KEY'
union all
select 'C_participations_colonne', column_name || ' · ' || data_type || ' · null ' || is_nullable
from information_schema.columns
where table_schema = 'public' and table_name = 'participations'
union all
select 'D_fonction_compte',
       p.proname || ' · supprime les participations : ' || (position('participations' in pg_get_functiondef(p.oid)) > 0)::text
from pg_proc p join pg_namespace n on n.oid = p.pronamespace
where n.nspname = 'public' and p.proname = 'supprimer_compte_utilisateur'
union all
select 'E_volumes',
       'evenements ' || (select count(*) from evenements) || ' · participations ' || (select count(*) from participations)
       || ' · participations anonymes ' || (select count(*) from participations where user_id is null)
order by 1, 2;
