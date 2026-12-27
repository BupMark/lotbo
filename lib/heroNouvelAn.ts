// Héros de l'accueil Événements et d'Ansanm pour le Nouvel An 2027 (27 déc. 2026).
// L'animation « 2027 » remplace le héro (et, sur Ansanm, passe devant la scène d'hiver) les 31 décembre 2026 et 1er janvier 2027,
// à la date locale du téléphone. Le héro habituel revient seul le 2 janvier à minuit.
// Aperçu hors période : /?hero=2027 et /ansanm?hero=2027

const DEBUT = new Date(2026, 11, 31).getTime()
const FIN = new Date(2027, 0, 2).getTime()

export function heroNouvelAnActif(maintenant: number = Date.now(), apercu: string | null = null): boolean {
  return apercu === '2027' || (maintenant >= DEBUT && maintenant < FIN)
}

/** Délai avant le prochain changement de héro (début ou fin), ou null s'il n'y en a plus. */
export function delaiProchainHero(maintenant: number = Date.now()): number | null {
  if (maintenant < DEBUT) return DEBUT - maintenant
  return maintenant < FIN ? FIN - maintenant : null
}
