// Liens d'événement lisibles : /evenement/fete-patronale-de-jacmel-<uuid>
// L'identifiant reste à la fin, donc les anciens liens /evenement/<uuid> marchent toujours.

const UUID_FIN = /([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})$/i

export const URL_APP = 'https://app.lotbo.app'

export function slugTitre(titre: string | null | undefined): string {
  return (titre ?? '')
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 70)
    .replace(/-+$/g, '')
}

/** Segment d'URL d'un événement : « titre-en-slug-<uuid> » (ou l'uuid seul si titre vide). */
export function segmentEvenement(id: string, titre?: string | null): string {
  const slug = slugTitre(titre)
  return slug ? `${slug}-${id}` : id
}

/** Chemin relatif : /evenement/<slug>-<uuid> */
export function cheminEvenement(id: string, titre?: string | null): string {
  return `/evenement/${segmentEvenement(id, titre)}`
}

/** URL absolue à partager. */
export function urlEvenement(id: string, titre?: string | null): string {
  return `${URL_APP}${cheminEvenement(id, titre)}`
}

/** Retrouve l'uuid dans un segment « slug-uuid » ; renvoie le segment tel quel sinon. */
export function idDepuisSegment(segment: string | string[] | undefined): string {
  const brut = decodeURIComponent(Array.isArray(segment) ? segment[0] ?? '' : segment ?? '')
  const m = brut.match(UUID_FIN)
  return m ? m[1].toLowerCase() : brut
}
