// Crédit des photos de villes (Wikimedia Commons) : auteur, licence et page de la photo.
// Mêmes champs que la page ville (villes_infos.image_auteur / image_licence / image_page).

export interface CreditPhoto {
  ville: string
  auteur: string | null
  licence: string | null
  page: string | null
}

export const CHAMPS_CREDIT = 'image_auteur, image_licence, image_page, image_source'

export interface FicheCredit { image_auteur?: string | null; image_licence?: string | null; image_page?: string | null; image_source?: string | null }

/** Crédit Commons de la photo, ou null pour une photo ajoutée à la main par l'admin (image_source = 'manuelle'). */
export function creditDepuisFiche(ville: string, f: FicheCredit): CreditPhoto | null {
  if (f.image_source === 'manuelle') return null
  if (!f.image_auteur && !f.image_licence && !f.image_page) return null
  return { ville, auteur: f.image_auteur ?? null, licence: f.image_licence ?? null, page: f.image_page ?? null }
}

/** « Auteur · Licence » (sans le nom de la ville) */
export function texteCredit(c: CreditPhoto): string {
  return [c.auteur, c.licence].filter(Boolean).join(' · ')
}

export function lienCommons(c: CreditPhoto): string {
  return c.page && /^https:\/\/commons\.wikimedia\.org\//.test(c.page) ? c.page : 'https://commons.wikimedia.org'
}
