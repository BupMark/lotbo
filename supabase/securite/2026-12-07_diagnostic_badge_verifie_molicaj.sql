-- Diagnostic (lecture seule) : pourquoi MOLICAJ n'a pas le badge « vérifié »
-- Reprend les 4 critères du calcul automatique (app/api/cron/badge-verifie-orga, chaque jour à 04 h UTC)
select
  o.nom,
  o.slug,
  o.verified                                         as badge_actuel,
  (o.logo_url is not null)                           as a_logo,
  (coalesce(trim(o.description), '') <> '')          as a_description,
  coalesce(o.email_contact_verifie, false)           as email_verifie,
  (coalesce(trim(o.site_web), '') <> '')             as a_site_web,
  (select count(*) from evenements e
     where e.organisation_id = o.id and e.statut = 'approuve')            as nb_evenements_approuves,  -- il en faut 3
  o.created_at::date                                 as creee_le,
  (o.created_at < now() - interval '30 days')        as plus_de_30_jours,
  (select count(*) from signalements s
     where s.organisation_id = o.id and s.statut = 'nouveau')             as signalements_ouverts       -- il en faut 0
from organisations o
where o.nom ilike '%molicaj%' or o.slug ilike '%molicaj%';
