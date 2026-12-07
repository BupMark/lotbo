-- Supprimer son propre événement (backlog n° 11, maquette validée le 7 déc. 2026) — SQL
-- « Annuler » : l'événement reste visible avec « Annulé » (annule_at renseigné), message facultatif
--   aux participants, hors classement des villes ; passe en « Retiré » (statut 'retire') au bout de 24 mois.
-- « Retirer de LOTBO » : mécanisme du n° 9 déjà en place (suppression_demandee → statut 'retire', J+90).
-- « Supprimer définitivement » : fait par le serveur (aucun changement de schéma).
-- Les écritures passent par le serveur (clé service) après contrôle des droits : aucune politique RLS à ajouter.
-- Tout le script s'exécute d'un bloc : à la moindre erreur, rien n'est appliqué.

-- 1. Annulation
alter table public.evenements
  add column if not exists annule_at timestamptz,
  add column if not exists annule_message text;

alter table public.evenements
  drop constraint if exists evenements_annule_message_longueur;
alter table public.evenements
  add constraint evenements_annule_message_longueur
  check (annule_message is null or char_length(annule_message) <= 500);

comment on column public.evenements.annule_at is
  'Date d''annulation par l''auteur (n° 11) : visible avec « Annulé », hors classement des villes, « Retiré » après 24 mois';
comment on column public.evenements.annule_message is
  'Message facultatif de l''organisateur aux participants (500 caractères au plus)';

create index if not exists evenements_annule_idx
  on public.evenements (annule_at) where annule_at is not null;

-- 2. La purge de chaque nuit passe aussi les annulations de plus de 24 mois en « Retiré »
create or replace function public.purger_evenements_retires()
returns integer
language plpgsql
security definer
set search_path = public
as $$
declare v_nb integer;
begin
  update public.evenements
     set statut = 'retire'
   where annule_at is not null
     and annule_at < now() - interval '24 months'
     and statut <> 'retire';

  delete from public.evenements
  where suppression_demandee
    and suppression_demandee_at < now() - interval '90 days';
  get diagnostics v_nb = row_count;
  return v_nb;
end;
$$;

revoke all on function public.purger_evenements_retires() from public, anon, authenticated;
grant execute on function public.purger_evenements_retires() to service_role;

-- 3. Contrôle (lecture seule)
select 'colonnes annule_at et annule_message' as controle,
       (select count(*) from information_schema.columns
         where table_schema = 'public' and table_name = 'evenements'
           and column_name in ('annule_at', 'annule_message'))::text as resultat
union all
select 'contrainte 500 caractères',
       (exists (select 1 from pg_constraint where conname = 'evenements_annule_message_longueur'))::text
union all
select 'événements annulés', (select count(*) from public.evenements where annule_at is not null)::text;
