-- ============================================================================
-- LOTBO · Failles de données trouvées par l'audit du 20 déc. 2026
-- À exécuter par le fondateur dans Supabase › SQL Editor, bloc par bloc.
-- Rien n'est supprimé : on retire seulement des droits de lecture au public.
-- (Les routes serveur de l'app utilisent la clé service_role et ne sont pas touchées.)
-- ============================================================================


-- ----------------------------------------------------------------------------
-- 0. DIAGNOSTIC (lecture seule) : à lancer avant, pour voir l'état actuel
-- ----------------------------------------------------------------------------
select visibilite, count(*) from public.evenements group by visibilite order by 2 desc;

select policyname, permissive, roles, cmd, qual
from pg_policies
where schemaname = 'public' and tablename in ('evenements', 'enqueteurs', 'organisations')
order by tablename, policyname;


-- ----------------------------------------------------------------------------
-- 1. C1 · Événements privés et discrets lisibles par tout le monde
--    Une politique RESTRICTIVE s'ajoute aux politiques existantes sans les
--    remplacer : un événement « prive » ou « discret » n'est plus lisible que
--    par son auteur et par les admins. Les événements publics ne changent pas.
--    (select …) : calculé une seule fois par requête, pas à chaque ligne.
-- ----------------------------------------------------------------------------
drop policy if exists evenements_visibilite_restreinte on public.evenements;
create policy evenements_visibilite_restreinte on public.evenements
  as restrictive
  for select
  to anon, authenticated
  using (
    visibilite is null
    or visibilite = 'public'
    or user_id = (select auth.uid())
    or (select public.est_admin())
  );


-- ----------------------------------------------------------------------------
-- 2. C2 · E-mails (et dates de consentement) des enquêteurs lisibles par tous
--    On retire la lecture de la table entière, puis on rend la lecture des
--    seules colonnes sans donnée personnelle sensible.
--    Toutes les lectures de l'app côté navigateur nomment leurs colonnes
--    (vérifié dans le code) : rien ne casse.
--    ATTENTION pour plus tard : une NOUVELLE colonne ajoutée à enqueteurs ne sera
--    pas lisible par le navigateur tant qu'on ne l'ajoute pas à ce GRANT.
-- ----------------------------------------------------------------------------
do $$
declare
  colonnes text;
begin
  select string_agg(quote_ident(column_name), ', ' order by ordinal_position)
    into colonnes
  from information_schema.columns
  where table_schema = 'public'
    and table_name = 'enqueteurs'
    and column_name not in (
      'email',
      'consent_page_publique_at', 'consent_photo_at',
      'consent_revue_at', 'consent_revue_due', 'renouvellement_notifie_le',
      'masque_le', 'anonymise_le'
    );

  execute 'revoke select on public.enqueteurs from anon, authenticated';
  execute format('grant select (%s) on public.enqueteurs to anon, authenticated', colonnes);
end $$;


-- ----------------------------------------------------------------------------
-- 3. Même faille, prévention · Jeton de vérification de l'e-mail d'une
--    organisation lisible par tous (vide aujourd'hui, mais dès qu'une
--    organisation demande une vérification, n'importe qui pourrait lire le
--    jeton et valider l'adresse à sa place).
--    Seule la route serveur /api/organisation/verifier-email lit ce jeton.
-- ----------------------------------------------------------------------------
do $$
declare
  colonnes text;
begin
  select string_agg(quote_ident(column_name), ', ' order by ordinal_position)
    into colonnes
  from information_schema.columns
  where table_schema = 'public'
    and table_name = 'organisations'
    and column_name not in ('email_contact_verifie_token', 'email_contact_verifie_token_expire_le');

  execute 'revoke select on public.organisations from anon, authenticated';
  execute format('grant select (%s) on public.organisations to anon, authenticated', colonnes);
end $$;


-- ----------------------------------------------------------------------------
-- 4. VÉRIFICATION (lecture seule) : à lancer après
--    Attendu : les 3 lignes de droits sensibles = false ; la politique existe.
-- ----------------------------------------------------------------------------
select
  has_column_privilege('anon', 'public.enqueteurs', 'email', 'select')                                   as anon_lit_email_enqueteur,
  has_column_privilege('authenticated', 'public.enqueteurs', 'email', 'select')                          as membre_lit_email_enqueteur,
  has_column_privilege('anon', 'public.organisations', 'email_contact_verifie_token', 'select')          as anon_lit_jeton_orga,
  has_column_privilege('anon', 'public.enqueteurs', 'nom_affichage', 'select')                           as anon_lit_nom_enqueteur_attendu_true,
  has_column_privilege('anon', 'public.organisations', 'nom', 'select')                                  as anon_lit_nom_orga_attendu_true,
  exists (select 1 from pg_policies where tablename = 'evenements' and policyname = 'evenements_visibilite_restreinte') as politique_evenements_ok;


-- ----------------------------------------------------------------------------
-- 5. RETOUR ARRIÈRE (seulement en cas de problème, ne pas lancer sinon)
-- ----------------------------------------------------------------------------
-- drop policy if exists evenements_visibilite_restreinte on public.evenements;
-- grant select on public.enqueteurs to anon, authenticated;
-- grant select on public.organisations to anon, authenticated;
