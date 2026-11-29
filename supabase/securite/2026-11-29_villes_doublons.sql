-- 29 nov. 2026 — Regrouper les doublons d'écriture des villes (evenements)
-- 48 groupes, 58 écritures en trop (2 697 → 2 639 villes).
-- Même ville = même pays + même nom une fois majuscules, accents, tirets,
-- espaces, points et apostrophes retirés. Écriture retenue : nom officiel.
-- Non traités ici (noms différents, à décider) : México / Ciudad de México,
-- CABA / Ciudad Autónoma de Buenos Aires.

-- ═══ BLOC 1 (lecture seule) : déclencheurs sur evenements, à vérifier avant le bloc 3
SELECT tgname, pg_get_triggerdef(oid) AS definition
FROM pg_trigger
WHERE tgrelid = 'public.evenements'::regclass AND NOT tgisinternal;

-- ═══ BLOC 2 : table de correspondance + aperçu (aucune modification d'événement)
-- Table ordinaire (l'éditeur Supabase ouvre une session par exécution), RLS
-- active sans politique : invisible depuis l'app. Supprimée au bloc 3.
CREATE TABLE public.villes_canon (pays text, cle text, canonique text);
INSERT INTO public.villes_canon VALUES
 ('USA','newyork','New York'),
 ('Mexique','ciudaddemexico','Ciudad de México'),
 ('Martinique','fortdefrance','Fort-de-France'),
 ('USA','dallas','Dallas'),
 ('Canada','montreal','Montréal'),
 ('Mexique','mexico','México'),
 ('Martinique','lestroisilets','Les Trois-Îlets'),
 ('Belgique','bruxelles','Bruxelles'),
 ('France','paris','Paris'),
 ('Haïti','jacmel','Jacmel'),
 ('Haïti','petitgoave','Petit-Goâve'),
 ('Haïti','petionville','Pétion-Ville'),
 ('Royaume-Uni','newcastleupontyne','Newcastle upon Tyne'),
 ('Canada','quebec','Québec'),
 ('Argentine','sannicolas','San Nicolás'),
 ('Argentine','ciudadautonomadebuenosaires','Ciudad Autónoma de Buenos Aires'),
 ('Guadeloupe','legosier','Le Gosier'),
 ('Martinique','rivieresalee','Rivière-Salée'),
 ('Haïti','caphaitien','Cap-Haïtien'),
 ('Mexique','cuauhtemoc','Cuauhtémoc'),
 ('Argentine','caba','CABA'),
 ('Haïti','leogane','Léogâne'),
 ('Haïti','miragoane','Miragoâne'),
 ('Martinique','sainteanne','Sainte-Anne'),
 ('Irlande','codublin','Co. Dublin'),
 ('USA','stpetersburg','St. Petersburg'),
 ('Haïti','jeremie','Jérémie'),
 ('USA','grandprairie','Grand Prairie'),
 ('USA','stlouis','St. Louis'),
 ('Guadeloupe','pointeapitre','Pointe-à-Pitre'),
 ('Côte d''Ivoire','yamoussoukro','Yamoussoukro'),
 ('Côte d''Ivoire','toumodi','Toumodi'),
 ('Canada','stcatharines','St. Catharines'),
 ('USA','johnsoncity','Johnson City'),
 ('Haïti','cayesjacmel','Cayes-Jacmel'),
 ('Canada','gatineau','Gatineau'),
 ('Martinique','rivierepilote','Rivière-Pilote'),
 ('Haïti','portmargot','Port-Margot'),
 ('Haïti','portauciel','Port-au-Ciel'),
 ('Mexique','leon','León'),
 ('Mexique','tlajomulcodezuniga','Tlajomulco de Zúñiga'),
 ('USA','staugustine','St. Augustine'),
 ('Irlande','cocavan','Co. Cavan'),
 ('Martinique','legrosmorne','Le Gros-Morne'),
 ('Argentine','villaortuzar','Villa Ortúzar'),
 ('Côte d''Ivoire','adzope','Adzopé'),
 ('Bénin','azove','Azovè');

ALTER TABLE public.villes_canon ENABLE ROW LEVEL SECURITY;



-- Aperçu
WITH a_corriger AS (
SELECT e.id, e.pays, e.ville AS avant, c.canonique AS apres
FROM public.evenements e
JOIN public.villes_canon c
  ON c.pays = e.pays
 AND c.cle = regexp_replace(translate(lower(trim(e.ville)),
       'àâäáãåçéèêëíìîïñóòôöõúùûüýÿœ','aaaaaaceeeeiiiinooooouuuuyyo'),
       '[^a-z0-9]', '', 'g')
WHERE e.ville IS DISTINCT FROM c.canonique
)
SELECT pays, avant, apres, count(*) AS evenements
FROM a_corriger GROUP BY 1,2,3 ORDER BY 4 DESC;

-- ═══ BLOC 3 : correction, vérification, nettoyage
WITH a_corriger AS (
SELECT e.id, e.pays, e.ville AS avant, c.canonique AS apres
FROM public.evenements e
JOIN public.villes_canon c
  ON c.pays = e.pays
 AND c.cle = regexp_replace(translate(lower(trim(e.ville)),
       'àâäáãåçéèêëíìîïñóòôöõúùûüýÿœ','aaaaaaceeeeiiiinooooouuuuyyo'),
       '[^a-z0-9]', '', 'g')
WHERE e.ville IS DISTINCT FROM c.canonique
)
UPDATE public.evenements e
SET ville = a.apres
FROM a_corriger a
WHERE e.id = a.id;

WITH a_corriger AS (
SELECT e.id, e.pays, e.ville AS avant, c.canonique AS apres
FROM public.evenements e
JOIN public.villes_canon c
  ON c.pays = e.pays
 AND c.cle = regexp_replace(translate(lower(trim(e.ville)),
       'àâäáãåçéèêëíìîïñóòôöõúùûüýÿœ','aaaaaaceeeeiiiinooooouuuuyyo'),
       '[^a-z0-9]', '', 'g')
WHERE e.ville IS DISTINCT FROM c.canonique
)
SELECT count(*) AS restants FROM a_corriger;   -- attendu : 0

DROP TABLE public.villes_canon;
