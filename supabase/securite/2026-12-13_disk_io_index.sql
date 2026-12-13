-- Disk IO : index pour éviter de relire des tables entières — 13 déc. 2026
-- À NE LANCER qu'après le diagnostic (2026-12-13_disk_io_diagnostic.sql) et l'accord de Handgod :
-- Claude retire de cette liste les index qui existent déjà sous un autre nom.
--
-- Ce que ça fait : ajoute des « index » (comme l'index alphabétique d'un livre) pour que
-- la base trouve les lignes demandées sans lire toute la table sur le disque.
-- Aucune donnée n'est modifiée ni supprimée. « if not exists » : relancer ne fait rien de plus.
-- Durée : quelques secondes ; pendant la création d'un index, les écritures sur sa table attendent.
--
-- Retour arrière (si besoin) : drop index if exists public.<nom_de_l_index>;  (un par ligne)

-- Scrapers : « cet événement existe-t-il déjà ? » (source + source_id), des centaines de fois par passage
create index if not exists evenements_source_id_idx       on public.evenements (source_id);
create index if not exists sources_bloquees_source_idx    on public.suppression_sources_bloquees (source, source_id);

-- Carte et liste de la page d'accueil : événements approuvés à venir
create index if not exists evenements_approuve_debut_idx  on public.evenements (date_debut) where statut = 'approuve';
create index if not exists evenements_approuve_fin_idx    on public.evenements (date_fin)   where statut = 'approuve';

-- Détection des doublons (date + position) et statistiques admin (date de création)
create index if not exists evenements_date_idx            on public.evenements (date);
create index if not exists evenements_created_at_idx      on public.evenements (created_at);

-- Pages organisation et profil : « les événements de cette organisation / de ce membre »
create index if not exists evenements_organisation_idx    on public.evenements (organisation_id);
create index if not exists evenements_user_idx            on public.evenements (user_id);

-- Tableaux de bord stats (organisateur) : vues, partages, favoris, participations, commentaires par événement
create index if not exists vues_evenements_evt_date_idx      on public.vues_evenements (evenement_id, created_at);
create index if not exists partages_evenements_evt_date_idx  on public.partages_evenements (evenement_id, created_at);
create index if not exists favoris_evenement_idx             on public.favoris (evenement_id);
create index if not exists favoris_user_idx                  on public.favoris (user_id);
create index if not exists participations_evenement_idx      on public.participations (evenement_id);
create index if not exists commentaires_evenement_idx        on public.commentaires (evenement_id);

-- Cloche des notifications : « mes 20 dernières notifications »
create index if not exists notifications_user_date_idx    on public.notifications (user_id, cree_le desc);

-- Mettre à jour les statistiques de la base pour qu'elle utilise tout de suite ces index
analyze public.evenements;
