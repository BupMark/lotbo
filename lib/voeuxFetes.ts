// Vœux de fêtes de l'Assistant LOTBO (24 déc. 2026).
// L'Assistant souhaite la fête à chaque visiteur, une seule fois par période et par appareil,
// à la date locale du téléphone. Les périodes reviennent seules chaque année.
// Textes : app/messages/*.json, section « loyita », clés voeu_*.

import type { IdFete } from './periodesFetes'

export type IdVoeu = 'noel' | 'fetes' | 'reveillon' | 'nouvel_an' | 'nouvel_an_haiti'

export interface Voeu {
  id: IdVoeu
  /** Période déjà souhaitée ou non (« nouvel_an_2026 ») : l'année est celle de décembre. */
  periode: string
  /** Filtre de l'accueil ouvert par le bouton : /?fete=… */
  fete: IdFete
}

const CLE_VOEUX_VUS = 'lotbo_voeux_vus'
const FUSEAU_HAITI = 'America/Port-au-Prince'

export function voeuDuJour(maintenant: Date = new Date(), fuseau: string = Intl.DateTimeFormat().resolvedOptions().timeZone): Voeu | null {
  const mois = maintenant.getMonth() + 1
  const jour = maintenant.getDate()
  const annee = maintenant.getFullYear()

  if (mois === 12) {
    if (jour === 24 || jour === 25) return { id: 'noel', periode: `noel_${annee}`, fete: 'noel' }
    if (jour >= 26 && jour <= 30) return { id: 'fetes', periode: `fetes_${annee}`, fete: 'nouvel-an' }
    if (jour === 31) return { id: 'reveillon', periode: `reveillon_${annee}`, fete: 'nouvel-an' }
  }
  if (mois === 1 && jour <= 3) {
    // 1er janvier en Haïti : le Nouvel An est aussi la fête de l'Indépendance.
    const id: IdVoeu = jour === 1 && fuseau === FUSEAU_HAITI ? 'nouvel_an_haiti' : 'nouvel_an'
    return { id, periode: `nouvel_an_${annee - 1}`, fete: 'nouvel-an' }
  }
  return null
}

/** Dernière période souhaitée sur cet appareil. Sans stockage, on se tait plutôt que de répéter. */
export function voeuDejaVu(voeu: Voeu): boolean {
  try { return localStorage.getItem(CLE_VOEUX_VUS) === voeu.periode } catch { return true }
}

export function marquerVoeuVu(voeu: Voeu): void {
  try { localStorage.setItem(CLE_VOEUX_VUS, voeu.periode) } catch { /* stockage indisponible */ }
}
