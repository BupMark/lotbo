-- Disk IO : index pour éviter de relire des tables entières — 13 déc. 2026
-- À NE LANCER qu'après le diagnostic (2026-12-13_disk_io_diagnostic.sql) et l'accord de Handgod :
-- Liste ajustée d'après les diagnostics n° 1 et n° 2 (13 déc.).
--
-- Ce que ça fait : ajoute des « index » (comme l'index alphabétique d'un livre) pour que
-- la base trouve les lignes demandées sans lire toute la table sur le disque.
-- Aucune donnée n'est modifiée ni supprimée. « if not exists » : relancer ne fait rien de plus.
-- Durée : quelques secondes ; pendant la création d'un index, les écritures sur sa table attendent.
--
-- Retour arrière (si besoin) : drop index if exists public.<nom_de_l_index>;  (un par ligne)

-- Déjà présents dans la base (diagnostic du 13 déc.), donc retirés de cette liste :
-- evenements (source_id), suppression_sources_bloquees (source, source_id),
-- notifications (user_id, cree_le), favoris (user_id, evenement_id),
-- participations (evenement_id, user_id), vues_evenements (evenement_id, …).
-- Petites tables (moins de 100 lignes : commentaires, partages…) : un index n'y changerait rien.

-- Carte et liste de la page d'accueil : événements approuvés à venir
create index if not exists evenements_approuve_debut_idx  on public.evenements (date_debut) where statut = 'approuve';
create index if not exists evenements_approuve_fin_idx    on public.evenements (date_fin)   where statut = 'approuve';

-- Page d'un événement : « événements similaires » (même catégorie, à venir) — 0,7 s par appel sans index
create index if not exists evenements_approuve_categorie_date_idx on public.evenements (categorie, date) where statut = 'approuve';

-- Page d'une ville : événements approuvés à venir de cette ville — 0,3 s par appel sans index
create index if not exists evenements_approuve_ville_debut_idx    on public.evenements (ville, date_debut) where statut = 'approuve';

-- Détection des doublons (date + position) et liste de l'admin triée par date de création.
-- Sans index, ce tri recopiait toute la table dans des fichiers temporaires sur le disque.
create index if not exists evenements_date_idx            on public.evenements (date);
create index if not exists evenements_created_at_idx      on public.evenements (created_at);

-- Pages organisation et profil : « les événements de cette organisation / de ce membre »
create index if not exists evenements_organisation_idx    on public.evenements (organisation_id);
create index if not exists evenements_user_idx            on public.evenements (user_id);

-- Mettre à jour les statistiques de la base pour qu'elle utilise tout de suite ces index
analyze public.evenements;
