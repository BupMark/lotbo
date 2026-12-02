-- Alignement de sources_reglages sur les vraies valeurs de evenements.source (1er déc. 2026)
-- À exécuter par Handgod dans Supabase › SQL Editor. Idempotent.
-- Sources internes exclues (pas de tiers à auditer) : scan_publie, recurrence, manuel_import, null.

-- 1) Deux identifiants présumés à corriger
update public.sources_reglages set source = 'buzzmag-martinique' where source = 'buzzmag'
  and not exists (select 1 from public.sources_reglages where source = 'buzzmag-martinique');
update public.sources_reglages set source = 'sports', nom = 'TheSportsDB (API, matchs)'
  where source = 'thesportsdb'
  and not exists (select 1 from public.sources_reglages where source = 'sports');

-- 2) Toutes les sources tierces qui ont des événements en base (scrapers actifs ou arrêtés, imports ponctuels)
insert into public.sources_reglages (source, nom, site, robots_url, audit_note)
select s.source, s.nom, s.site, s.site || '/robots.txt', s.note
from (values
  ('mondial_2026',       'Eventbrite (événements Mondial 2026)', 'https://www.eventbrite.com',            'Scraper arrêté le 28 nov.'),
  ('predicthq',          'PredictHQ (API)',                      'https://www.predicthq.com',             'Scraper arrêté le 28 nov.'),
  ('mundial_2026',       'Sites des villes de Monterrey et Guadalajara', 'https://www.monterrey.gob.mx',  'Import ponctuel'),
  ('worldcup2026',       'TheSportsDB (Coupe du monde 2026)',    'https://www.thesportsdb.com',           'Scraper arrêté'),
  ('leaguescup2026',     'TheSportsDB (Leagues Cup 2026)',       'https://www.thesportsdb.com',           'Cron arrêté'),
  ('preseason2026',      'billet-de-match.com',                  'https://en.billet-de-match.com',        'Import annuel (juillet)'),
  ('nuits-afrique',      'Festival Nuits d''Afrique',            'https://www.festivalnuitsdafrique.com', 'Scraper arrêté le 28 nov.'),
  ('pamevent',           'Pamevent',                             'https://pamevent.com',                  'Aucun accord ; aucun développement billetterie (circulaire 1er déc.)'),
  ('lesulis.fr',         'Ville des Ulis',                       'https://www.lesulis.fr',                'Import ponctuel'),
  ('paris-juillet-2026', 'Paris je t''aime et institutions',     'https://parisjetaime.com',              'Import ponctuel'),
  ('paris_2026',         'Sites officiels (Paris 2026)',         'https://www.letour.fr',                 'Import ponctuel, plusieurs sites'),
  ('wikimedia',          'Wikimedia (Meta-Wiki)',                'https://meta.wikimedia.org',            'Import ponctuel'),
  ('devexpo',            'DevExpo Haïti',                        'https://devexpo.ht',                    'Import ponctuel'),
  ('jds_paris',          'JDS (jds.fr)',                         'https://www.jds.fr',                    'Cron arrêté le 28 nov.'),
  ('festizik_cotonou',   'Festizik Cotonou',                     'https://africabarbecue.com',            'Import ponctuel'),
  ('festival_masques',   'Festival des masques (Bénin)',         'https://festivaldesmasques.bj',         'Import ponctuel')
) as s(source, nom, site, note)
on conflict (source) do nothing;

-- 3) Contrôle : toute source tierce avec des événements doit avoir sa ligne (reglage = 1)
select e.source, count(*) as nb,
       (select count(*) from public.sources_reglages r where r.source = e.source) as reglage
from public.evenements e
where e.source is not null and e.source not in ('scan_publie', 'recurrence', 'manuel_import')
group by e.source order by nb desc;

-- 4) Lignes de réglage sans aucun événement (ex. liguehaitienne : scraper actif, 0 événement à ce jour)
select r.source, r.nom from public.sources_reglages r
where not exists (select 1 from public.evenements e where e.source = r.source);
