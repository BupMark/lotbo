// Paliers des Supporteurs Fondateurs (campagne de mai 2026) : partagé entre le navigateur et le serveur.

export const PALIERS_SUPPORTEUR = ['graine', 'bouquet', 'lotbo_fam', 'batisseur', 'platine'] as const
export type PalierSupporteur = typeof PALIERS_SUPPORTEUR[number]

export const NOM_PALIER: Record<PalierSupporteur, string> = {
  graine: 'Graine', bouquet: 'Bouquet', lotbo_fam: 'Lotbo Fam', batisseur: 'Bâtisseur', platine: 'Platine',
}

export function estPalierSupporteur(v: unknown): v is PalierSupporteur {
  return typeof v === 'string' && (PALIERS_SUPPORTEUR as readonly string[]).includes(v)
}

/** Médaillon du palier (public/paliers, repris des visuels de la campagne de mai 2026) */
export function imagePalier(p: PalierSupporteur): string {
  return `/paliers/${p}.webp`
}
