// Limite quotidienne de Scan & Publie (membres connectés), avec hausse
// temporaire datée. Module pur, sans dépendance serveur : lu par la route
// /api/scan-event (via lib/quota.ts) et par la page /ajouter pour l'affichage.
//
// Les jours sont comptés en UTC, comme le compteur SQL (current_date).
// Passé la date de fin, la limite revient d'elle-même à LIMITE_SCAN_NORMALE :
// aucune intervention n'est nécessaire.

export const LIMITE_SCAN_NORMALE = 20

interface HausseTemporaire {
  /** Dernier jour inclus de la hausse, au format AAAA-MM-JJ (UTC) */
  jusquAu: string
  limite: number
}

// Période des fêtes 2026-2027 : limite doublée jusqu'au 15 janvier 2027 inclus
const HAUSSES_SCAN: readonly HausseTemporaire[] = [
  { jusquAu: '2027-01-15', limite: 40 },
]

/** Limite de scans par jour pour un membre connecté, à la date donnée. */
export function limiteScanDuJour(maintenant: Date = new Date()): number {
  const jour = maintenant.toISOString().slice(0, 10)
  const hausse = HAUSSES_SCAN.find(h => jour <= h.jusquAu)
  return hausse ? hausse.limite : LIMITE_SCAN_NORMALE
}

/** Remplace {limite} dans un texte traduit par la limite du jour. */
export function texteAvecLimiteScan(texte: string, maintenant: Date = new Date()): string {
  return texte.replace('{limite}', String(limiteScanDuJour(maintenant)))
}
