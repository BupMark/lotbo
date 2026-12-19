-- Badge « Premier à publier à [ville] » (demande du 16 déc. 2026, règle choisie le 19 déc.) :
-- le membre qui publie le tout premier événement approuvé d'une ville sur LOTBO, toutes sources
-- confondues (collectes automatiques comprises), gagne le badge et +5 points.
--
-- Registre villes_ouvertes : une ligne par ville, la clé de ville en clé primaire, donc un seul
-- « premier » par ville même si deux personnes publient à la même seconde.
-- Clé de ville = nom en minuscules, sans accents, sans espaces ni tirets ni ponctuation
-- (« Port au Prince » = « Port-au-Prince » = « PORT-AU-PRINCE »). Écritures non latines
-- (東京) : le nom tel quel. Les champs « ville » qui sont des pays ou des codes (haiti, us, fr…)
-- sont ignorés, comme dans le classement des villes.
--
-- Un déclencheur sur evenements remplit le registre à chaque événement approuvé (formulaire,
-- validation par l'admin, collectes automatiques). Les points et la notification sont donnés
-- par l'app (/api/points et /api/attributer-points), une seule fois par ville.
--
-- Partie A : à passer avant la fusion. Partie B (rattrapage des points) : facultative.

-- ═══════════════════════════════ PARTIE A ═══════════════════════════════

-- 1. Clé de ville
create or replace function public.cle_ville(v text) returns text
language sql immutable as $$
  select case when x.c = '' then lower(btrim(coalesce(v, ''))) else x.c end
  from (
    select regexp_replace(
      translate(lower(btrim(coalesce(v, ''))),
        'àáâãäåāçćčèéêëēěìíîïīñńòóôõöøōùúûüūýÿžšœæ',
        'aaaaaaaccceeeeeeiiiiinnooooooouuuuuyyzs'),
      '[^a-z0-9]', '', 'g') as c
  ) x
$$;

-- 2. Ville comptable (pas un pays, une région ou un code ISO)
create or replace function public.ville_comptable(k text) returns boolean
language sql immutable as $$
  select length(coalesce(k, '')) >= 2 and not (k = any (array[
    'haiti', 'ht', 'caribbean', 'martinique', 'guadeloupe', 'france', 'usa', 'canada',
    'bresil', 'espagne', 'portugal', 'belgique',
    'us', 'fr', 'ca', 'ng', 'do', 'jm', 'ci', 'sn', 'mq', 'gp', 'ph', 'ch', 'bs',
    'republiquedominicaine', 'dominicanrepublic', 'bahamas', 'thebahamas'
  ]))
$$;

-- 3. Registre
create table if not exists public.villes_ouvertes (
  cle          text primary key,
  ville        text not null,
  pays         text,
  evenement_id uuid references public.evenements(id) on delete set null,
  user_id      uuid references auth.users(id) on delete set null,
  ouverte_le   timestamptz not null default now()
);
create index if not exists villes_ouvertes_user_idx on public.villes_ouvertes (user_id) where user_id is not null;
create index if not exists villes_ouvertes_evenement_idx on public.villes_ouvertes (evenement_id);

alter table public.villes_ouvertes enable row level security;
drop policy if exists "Lire mes villes ouvertes" on public.villes_ouvertes;
create policy "Lire mes villes ouvertes" on public.villes_ouvertes
  for select to authenticated using (user_id = auth.uid());

-- 4. Remplissage avec l'existant : pour chaque ville, le plus ancien événement approuvé
insert into public.villes_ouvertes (cle, ville, pays, evenement_id, user_id, ouverte_le)
select distinct on (e.k) e.k, btrim(e.ville), e.pays, e.id, e.user_id, e.created_at
from (
  select public.cle_ville(ville) as k, id, ville, pays, user_id, created_at
  from public.evenements
  where statut = 'approuve' and ville is not null and btrim(ville) <> ''
) e
where public.ville_comptable(e.k)
order by e.k, e.created_at asc, e.id
on conflict (cle) do nothing;

-- 5. Déclencheur : chaque événement approuvé enregistre sa ville si elle est nouvelle
create or replace function public.enregistrer_ville_ouverte() returns trigger
language plpgsql security definer set search_path = public as $$
declare k text;
begin
  if new.statut is distinct from 'approuve' or new.ville is null or btrim(new.ville) = '' then
    return new;
  end if;
  if tg_op = 'UPDATE' and old.statut = 'approuve' and old.ville is not distinct from new.ville then
    return new;
  end if;
  k := public.cle_ville(new.ville);
  if not public.ville_comptable(k) then
    return new;
  end if;
  insert into public.villes_ouvertes (cle, ville, pays, evenement_id, user_id)
  values (k, btrim(new.ville), new.pays, new.id, new.user_id)
  on conflict (cle) do nothing;
  return new;
end $$;

drop trigger if exists evenements_ville_ouverte on public.evenements;
create trigger evenements_ville_ouverte
  after insert or update of statut, ville on public.evenements
  for each row execute function public.enregistrer_ville_ouverte();

-- 6. Fil Ansanm : nouveau type 'premier_en_ville'. Si une contrainte limite
-- activite_communautaire.type, on l'y ajoute ; sinon rien à faire.
do $$
declare c record; def text;
begin
  for c in
    select con.conname, pg_get_constraintdef(con.oid) as d
    from pg_constraint con
    where con.conrelid = 'public.activite_communautaire'::regclass and con.contype = 'c'
      and pg_get_constraintdef(con.oid) like '%type%'
  loop
    if c.d not like '%''premier_en_ville''%' and c.d like '%''badge_debloque''::text%' then
      def := replace(c.d, '''badge_debloque''::text', '''badge_debloque''::text, ''premier_en_ville''::text');
      execute format('alter table public.activite_communautaire drop constraint %I', c.conname);
      execute format('alter table public.activite_communautaire add constraint %I %s', c.conname, def);
    end if;
  end loop;
end $$;

-- 7. Contrôle
select
  (select count(*) from public.villes_ouvertes) as villes_au_total,
  (select count(*) from public.villes_ouvertes where user_id is not null) as villes_ouvertes_par_un_membre,
  (select count(distinct user_id) from public.villes_ouvertes where user_id is not null) as membres_avec_badge,
  (select count(*) from pg_trigger where tgname = 'evenements_ville_ouverte') = 1 as declencheur_ok,
  public.cle_ville('Port-au-Prince') = public.cle_ville('port au prince') as cle_ok;

-- Les 15 membres qui ont ouvert le plus de villes (pour vérifier qu'aucun compte de collecte n'y figure)
select v.user_id, p.nom, count(*) as villes, string_agg(v.ville, ', ' order by v.ouverte_le) as liste
from public.villes_ouvertes v left join public.profiles p on p.id = v.user_id
where v.user_id is not null
group by v.user_id, p.nom
order by villes desc
limit 15;

-- ═══════════════════ PARTIE B (facultative) : rattrapage des points ═══════════════════
-- +5 points par ville déjà ouverte avant aujourd'hui, sans notification. Ne rien passer
-- de cette partie si le rattrapage se limite au badge. Peut être relancée sans doublon.
/*
with ajout as (
  insert into public.transactions_points (user_id, points, type, description, evenement_id)
  select v.user_id, 5, 'premier_en_ville', 'premier_en_ville:' || v.cle, v.evenement_id
  from public.villes_ouvertes v
  where v.user_id is not null
    and not exists (
      select 1 from public.transactions_points t
      where t.user_id = v.user_id and t.type = 'premier_en_ville' and t.description = 'premier_en_ville:' || v.cle
    )
  returning user_id, points
), par_membre as (
  select user_id, sum(points) as s from ajout group by user_id
)
update public.profiles p set
  points_utilisateur = coalesce(p.points_utilisateur, 0) + m.s,
  points_total       = coalesce(p.points_total, 0) + m.s,
  niveau = case
    when coalesce(p.points_total, 0) + m.s >= 500 then 'legende'
    when coalesce(p.points_total, 0) + m.s >= 251 then 'elite'
    when coalesce(p.points_total, 0) + m.s >= 101 then 'top_contributeur'
    when coalesce(p.points_total, 0) + m.s >= 51  then 'contributeur'
    when coalesce(p.points_total, 0) + m.s >= 21  then 'actif'
    else 'decouvreur' end,
  updated_at = now()
from par_membre m
where p.id = m.user_id
returning p.id, p.nom, m.s as points_ajoutes, p.points_total;
*/
