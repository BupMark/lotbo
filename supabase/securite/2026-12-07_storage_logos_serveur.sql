-- 7 déc. 2026 (exécuté par Handgod ; contrôle : seule logos_organisations_lecture_publique reste)
-- Logos d'organisation : écriture seulement par le serveur (/api/organisation/[id]/logo, clé service).
-- « upload logos organisations » permettait à tout utilisateur connecté d'écrire n'importe où dans le bucket public.
drop policy if exists "upload logos organisations" on storage.objects;
drop policy if exists "logos_organisations_insert_owner" on storage.objects;
drop policy if exists "logos_organisations_update_owner" on storage.objects;
-- Doublon de la lecture publique (logos_organisations_lecture_publique est conservée)
drop policy if exists "lecture publique logos organisations" on storage.objects;
