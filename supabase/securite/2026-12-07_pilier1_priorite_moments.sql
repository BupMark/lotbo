-- Pilier 1 (n° 12, 7 déc. 2026) : moments de la journée au même niveau que les saisons (priorité 2)
-- Avec la règle « événement d'abord, puis meilleure priorité », la saison (2) gagnerait toujours sur
-- les moments (3) : matin, après-midi, soir et nuit ne s'afficheraient plus. Choix (a), décidé par Handgod.
update public.ansanm_contextes
   set priorite = 2
 where type = 'moment_journee' and priorite <> 2;

-- Contrôle (lecture seule)
select type, priorite, count(*) as nombre
from public.ansanm_contextes
where actif
group by type, priorite
order by priorite, type;
