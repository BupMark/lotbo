-- Comptes non confirmés (backlog n° 10) — MESURE, LECTURE SEULE (7 déc. 2026)
-- Ne modifie et ne supprime rien. Une seule requête (l'éditeur n'affiche que le dernier résultat).
-- SMTP Supabase en panne jusqu'au 28 nov. 2026 (réparé ce jour-là) : date de début inconnue.
with nc as (
  select u.id, u.created_at, u.confirmation_sent_at
  from auth.users u
  where u.email_confirmed_at is null and u.deleted_at is null
)
select '1_total' as bloc, 'comptes non confirmés : ' || count(*) as detail from nc
union all
select '2_par_mois', to_char(date_trunc('month', created_at), 'YYYY-MM') || ' : ' || count(*)
from nc group by date_trunc('month', created_at)
union all
select '3_age', tranche || ' : ' || count(*)
from (select case when created_at >= now() - interval '7 days' then 'a) moins de 7 jours'
                  when created_at >= now() - interval '30 days' then 'b) 7 à 30 jours'
                  else 'c) plus de 30 jours' end as tranche
      from nc) t
group by tranche
union all
select '4_inscrits_avant_reparation_smtp', 'créés avant le 28 nov. 2026 : ' || count(*) from nc where created_at < '2026-11-28'
union all
select '5_donnees_liees', 'avec événements : ' || count(*) filter (where exists (select 1 from public.evenements e where e.user_id = nc.id))
       || ' · avec brouillons : ' || count(*) filter (where exists (select 1 from public.evenements_brouillons b where b.user_id = nc.id))
       || ' · avec participations : ' || count(*) filter (where exists (select 1 from public.participations p where p.user_id = nc.id))
       || ' · propriétaires d''organisation : ' || count(*) filter (where exists (select 1 from public.organisations o where o.owner_id = nc.id))
from nc
union all
select '6_dernier_envoi_confirmation', coalesce(to_char(max(confirmation_sent_at), 'YYYY-MM-DD'), 'aucun') || ' (le plus récent) · sans envoi enregistré : '
       || count(*) filter (where confirmation_sent_at is null)
from nc
order by 1, 2;
