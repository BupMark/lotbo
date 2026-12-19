-- Partager sur Ansanm (maquette validée le 19 déc. 2026) : un membre publie, par un geste volontaire,
-- un palier d'ancienneté ou sa carte « Je serai là » dans le fil Ansanm.
-- Public choisi à chaque partage : 'abonnes' (mes abonnés) ou 'tous' (tout Ansanm).
-- Aucune image stockée : la carte est redessinée à l'affichage (palier → anniversaires_lotbo.stats,
-- « Je serai là » → l'événement + une des 7 expressions prédéfinies, jamais de texte libre).
-- « Je serai là » expire à la fin de l'événement (expire_le). Retrait par le membre ou l'admin : retire_le.
-- Accès : uniquement par le serveur (clé service), derrière l'interrupteur « social_leger ». RLS activée, aucune politique.

create table if not exists partages_ansanm (
  id               uuid primary key default gen_random_uuid(),
  user_id          uuid not null references auth.users(id) on delete cascade,
  type             text not null check (type in ('palier', 'serai_la')),
  public           text not null default 'abonnes' check (public in ('abonnes', 'tous')),
  anniversaire_id  uuid references anniversaires_lotbo(id) on delete cascade,
  evenement_id     uuid references evenements(id) on delete cascade,
  expression       text check (expression in ('sera_la', 'ecoute', 'regarde', 'lis', 'place', 'passe', 'fete')),
  expire_le        timestamptz,
  retire_le        timestamptz,
  retire_par_admin boolean not null default false,
  created_at       timestamptz not null default now(),
  check (
    (type = 'palier' and anniversaire_id is not null and evenement_id is null)
    or (type = 'serai_la' and evenement_id is not null and expression is not null and anniversaire_id is null)
  )
);

-- Une seule carte par palier et par membre, une seule carte « Je serai là » par événement et par membre
create unique index if not exists partages_ansanm_palier_uidx on partages_ansanm (user_id, anniversaire_id) where type = 'palier';
create unique index if not exists partages_ansanm_serai_la_uidx on partages_ansanm (user_id, evenement_id) where type = 'serai_la';
-- Lecture du fil : partages récents encore en ligne
create index if not exists partages_ansanm_fil_idx on partages_ansanm (created_at desc) where retire_le is null;

alter table partages_ansanm enable row level security;

-- Signalements : nouveau type de cible 'partage'. Si une contrainte limite signalements.cible_type
-- (liste contenant 'suivi'), on y ajoute 'partage' ; sinon rien à faire.
do $$
declare c record; def text;
begin
  for c in
    select con.conname, pg_get_constraintdef(con.oid) as d
    from pg_constraint con
    where con.conrelid = 'public.signalements'::regclass and con.contype = 'c'
      and pg_get_constraintdef(con.oid) like '%cible_type%'
  loop
    if c.d not like '%''partage''%' and c.d like '%''suivi''::text%' then
      def := replace(c.d, '''suivi''::text', '''suivi''::text, ''partage''::text');
      execute format('alter table public.signalements drop constraint %I', c.conname);
      execute format('alter table public.signalements add constraint %I %s', c.conname, def);
    end if;
  end loop;
end $$;

-- Contrôle
select to_regclass('public.partages_ansanm') is not null as table_ok,
       (select relrowsecurity from pg_class where oid = 'public.partages_ansanm'::regclass) as rls_ok,
       (select string_agg(pg_get_constraintdef(oid), ' | ') from pg_constraint
         where conrelid = 'public.signalements'::regclass and contype = 'c' and pg_get_constraintdef(oid) like '%cible_type%') as contrainte_signalements;
