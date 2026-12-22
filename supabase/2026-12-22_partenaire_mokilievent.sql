-- ============================================================================
-- LOTBO · Partenaire MokiliEvent (22 déc. 2026) : pilote de 3 mois
-- À exécuter dans Supabase › SQL Editor après la fusion de la PR.
-- Ajoute deux lignes de réglage ; ne touche à aucun événement. Réexécutable.
-- ============================================================================

-- 1. Interrupteur, fermé : l'import tourne à blanc tant qu'il n'est pas activé
--    dans Admin › Paramètres › Fonctionnalités.
insert into public.fonctionnalites (cle, active, description) values
  ('import_mokilievent', false, 'Import des événements publics de MokiliEvent (partenariat, pilote de 3 mois)')
on conflict (cle) do nothing;

-- 2. Registre des sources (Admin › Audit des sources)
insert into public.sources_reglages (source, nom, site, robots_url, audit_statut, audit_note, audit_le) values
  ('mokilievent', 'MokiliEvent (partenaire)', 'https://mokilievent.com', 'https://mokilievent.com/robots.txt', 'conforme',
   'Accord de principe reçu par e-mail le 16 déc. 2026 : gratuit, non exclusif, pilote de 3 mois. Conditions : mention « Source : MokiliEvent », bouton vers la fiche exacte, visuels pour la promotion seulement, mise à jour si modification ou annulation, données publiques seulement, retrait sous 48 h.',
   now())
on conflict (source) do nothing;

-- 3. Contrôle : deux lignes attendues
select 'interrupteur' as quoi, cle as valeur, active::text as etat from public.fonctionnalites where cle = 'import_mokilievent'
union all
select 'source', source, audit_statut from public.sources_reglages where source = 'mokilievent';

-- ── Bilan du pilote (lecture seule, à lancer quand on veut) ──────────────────
-- select e.titre, e.date, count(c.id) as clics
-- from public.evenements e
-- left join public.clics_sortants c on c.evenement_id = e.id
-- where e.source = 'mokilievent'
-- group by e.id, e.titre, e.date order by clics desc;
