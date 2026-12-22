// Plateformes partenaires dont LOTBO référence les événements avec leur accord.
// Clé = valeur de evenements.source. Pour ces sources, la fiche affiche la mention
// « Source : … » et le bouton de réservation nomme la plateforme.
export interface Partenaire {
  nom: string
  site: string
}

const PARTENAIRES: Record<string, Partenaire> = {
  // Accord de principe du 16 déc. 2026 (pilote de 3 mois, gratuit, non exclusif)
  mokilievent: { nom: 'MokiliEvent', site: 'https://mokilievent.com' },
}

export function partenaireDe(source: string | null | undefined): Partenaire | null {
  return source ? PARTENAIRES[source] ?? null : null
}

/**
 * Adresse ouverte par le bouton : la page exacte de l'événement chez le partenaire,
 * avec des repères UTM pour qu'il voie dans ses statistiques les visites venues de LOTBO.
 * Le lien enregistré en base reste sans repères.
 */
export function lienPartenaire(lien: string): string {
  try {
    const url = new URL(lien)
    url.searchParams.set('utm_source', 'lotbo')
    url.searchParams.set('utm_medium', 'referral')
    url.searchParams.set('utm_campaign', 'pilote')
    return url.toString()
  } catch {
    return lien
  }
}
