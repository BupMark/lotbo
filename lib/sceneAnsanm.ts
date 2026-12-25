// Scènes de fête du héro d'Ansanm (25 déc. 2026).
// Aux temps forts, la vidéo d'en-tête habituelle laisse la place à une scène de la fête, à la date locale du téléphone.
// Les dates se calculent (Pâques, ou « 1er lundi d'août ») : elles reviennent seules chaque année.
// Aperçu hors période : /ansanm?scene=kanaval-jakmel ou /ansanm?scene=kanaval-ayiti

export type IdScene = 'kanaval-jakmel' | 'kanaval-ayiti'

export interface SceneAnsanm {
  id: IdScene
  /** Nom du contexte (ansanm_contextes.nom sans l'année) dont le bandeau reprendrait la même image. */
  contexte: string
}

const SCENES: Record<IdScene, SceneAnsanm> = {
  'kanaval-jakmel': { id: 'kanaval-jakmel', contexte: 'kanaval_jakmel' },
  'kanaval-ayiti': { id: 'kanaval-ayiti', contexte: 'kanaval_haiti' },
}

/** Dimanche de Pâques (calendrier grégorien, algorithme de Meeus). */
function paques(annee: number): Date {
  const a = annee % 19
  const b = Math.floor(annee / 100)
  const c = annee % 100
  const d = Math.floor(b / 4)
  const e = b % 4
  const g = Math.floor((8 * b + 13) / 25)
  const h = (19 * a + b - d - g + 15) % 30
  const i = Math.floor(c / 4)
  const k = c % 4
  const l = (32 + 2 * e + 2 * i - h - k) % 7
  const m = Math.floor((a + 11 * h + 22 * l) / 451)
  const total = h + l - 7 * m + 114
  return new Date(annee, Math.floor(total / 31) - 1, (total % 31) + 1)
}

/** Le n-ième lundi d'août. */
function lundiAout(annee: number, n: number): Date {
  const premier = 1 + ((8 - new Date(annee, 7, 1).getDay()) % 7)
  return new Date(annee, 7, premier + 7 * (n - 1))
}

/**
 * Carnavals de la Caraïbe hors février : montrés seulement dans le pays, d'après le fuseau du téléphone.
 * Ils reprennent la scène Kanaval Ayiti (char, tambours, foule), qui ne porte aucun signe propre à Haïti.
 */
const CARNAVALS_PAYS: Record<string, (annee: number) => { debut: Date; jours: number }> = {
  // Road March : le dimanche après Pâques
  'America/Jamaica': annee => {
    const p = paques(annee)
    return { debut: new Date(annee, p.getMonth(), p.getDate() + 7), jours: 1 }
  },
  // Crop Over, Grand Kadooment : 1er lundi d'août
  'America/Barbados': annee => ({ debut: lundiAout(annee, 1), jours: 1 }),
  // Spicemas : 2e lundi d'août et le mardi
  'America/Grenada': annee => ({ debut: lundiAout(annee, 2), jours: 2 }),
}

/**
 * Scène à jouer aujourd'hui, ou null (vidéo habituelle).
 * Kanaval Jakmèl : le dimanche qui précède le dimanche gras (56 jours avant Pâques), dès le vendredi.
 * Kanaval Ayiti : dimanche, lundi et mardi gras (49 à 47 jours avant Pâques).
 * Puis les carnavals de CARNAVALS_PAYS, seulement dans leur pays.
 */
export function sceneDuJour(
  maintenant: Date = new Date(),
  apercu: string | null = null,
  fuseau: string = Intl.DateTimeFormat().resolvedOptions().timeZone
): SceneAnsanm | null {
  if (apercu && Object.hasOwn(SCENES, apercu)) return SCENES[apercu as IdScene]
  const p = paques(maintenant.getFullYear())
  const jour = (avant: number) => new Date(p.getFullYear(), p.getMonth(), p.getDate() - avant)
  if (maintenant >= jour(58) && maintenant < jour(55)) return SCENES['kanaval-jakmel']
  if (maintenant >= jour(49) && maintenant < jour(46)) return SCENES['kanaval-ayiti']
  if (Object.hasOwn(CARNAVALS_PAYS, fuseau)) {
    const { debut, jours } = CARNAVALS_PAYS[fuseau](maintenant.getFullYear())
    const fin = new Date(debut.getFullYear(), debut.getMonth(), debut.getDate() + jours)
    if (maintenant >= debut && maintenant < fin) return SCENES['kanaval-ayiti']
  }
  return null
}

/** Fichier de l'en-tête : celui de la scène, sinon l'en-tête habituel. */
export function fichierEntete(scene: SceneAnsanm | null, large: boolean, ext: 'mp4' | 'webp'): string {
  const format = large ? 'large' : 'mobile'
  return scene ? `/ansanm/scenes/${scene.id}-${format}.${ext}` : `/ansanm/entete-${format}.${ext}`
}
