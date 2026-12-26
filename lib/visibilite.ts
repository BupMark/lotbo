// Visibilité des événements : public (ou vide), discret, privé.
// Les routes serveur lisent la base avec la clé service, qui contourne la règle de sécurité
// evenements_visibilite_restreinte : elles doivent donc écarter elles-mêmes les événements non publics.

/** À passer à .or() sur la table evenements : seulement les événements publics. */
export const FILTRE_EVENEMENT_PUBLIC = 'visibilite.is.null,visibilite.eq.public'

export function estEvenementPublic(visibilite: string | null | undefined): boolean {
  return !visibilite || visibilite === 'public'
}
