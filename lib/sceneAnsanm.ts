// Scènes de fête du héro d'Ansanm (25 déc. 2026).
// Aux temps forts, la vidéo d'en-tête habituelle laisse la place à une scène de la fête, à la date locale du téléphone.
// Les dates se calculent à partir de Pâques : elles reviennent seules chaque année.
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

/**
 * Scène à jouer aujourd'hui, ou null (vidéo habituelle).
 * Kanaval Jakmèl : le dimanche qui précède le dimanche gras (56 jours avant Pâques), dès le vendredi.
 * Kanaval Ayiti : dimanche, lundi et mardi gras (49 à 47 jours avant Pâques).
 */
export function sceneDuJour(maintenant: Date = new Date(), apercu: string | null = null): SceneAnsanm | null {
  if (apercu && Object.hasOwn(SCENES, apercu)) return SCENES[apercu as IdScene]
  const p = paques(maintenant.getFullYear())
  const jour = (avant: number) => new Date(p.getFullYear(), p.getMonth(), p.getDate() - avant)
  if (maintenant >= jour(58) && maintenant < jour(55)) return SCENES['kanaval-jakmel']
  if (maintenant >= jour(49) && maintenant < jour(46)) return SCENES['kanaval-ayiti']
  return null
}

/** Fichier de l'en-tête : celui de la scène, sinon l'en-tête habituel. */
export function fichierEntete(scene: SceneAnsanm | null, large: boolean, ext: 'mp4' | 'webp'): string {
  const format = large ? 'large' : 'mobile'
  return scene ? `/ansanm/scenes/${scene.id}-${format}.${ext}` : `/ansanm/entete-${format}.${ext}`
}
