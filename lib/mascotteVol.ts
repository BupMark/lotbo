/**
 * Mascotte animée LOTBO (phase 3, maquette validée le 19 déc. 2026).
 *
 * Le guide (pin brique en bas à droite) vole d'un point de l'écran à un autre :
 *   0 → 0,2   décollage : tête qui se dégonfle, pointe qui s'allonge, ailettes qui sortent
 *   0,2 → 0,8 vol fusée : queue de cerf-volant, ailettes, traînées lumineuses
 *   0,8 → 1   atterrissage : ailettes rentrées, queue rétractée, puis petit rebond (côté composant)
 *
 * Ce fichier ne contient que des calculs purs (aucun DOM) et le déclencheur d'événement.
 */

export interface Point {
  x: number
  y: number
}

/** État dessiné à un instant donné. Repère local : centre de la tête en (0,0), pointe vers le bas. */
export interface EtatMascotte {
  x: number
  y: number
  /** Rotation en radians : la queue pointe à l'opposé de la direction du vol. */
  rot: number
  /** 0 au repos → 1 en plein vol. */
  vol: number
  /** Gonflement de la tête (1 = forme d'origine). */
  sx: number
  sy: number
  /** Longueur de la queue de cerf-volant, 0 → 1. */
  queue: number
  /** Ailettes de fusée, 0 → 1. */
  ailes: number
}

export interface Trajet {
  depart: Point
  arrivee: Point
  controle: Point
  dureeMs: number
}

/** Pas deux vols « spontanés » en moins de 10 s (garde-fou de la maquette). */
export const DELAI_MIN_ENTRE_VOLS_MS = 10_000

/** Raisons pour lesquelles une page demande un vol. */
export type RaisonVol = 'ville' | 'badge'

export interface DetailVolMascotte {
  raison: RaisonVol
  /** Nom de la ville, pour la bulle de bienvenue (raison 'ville'). */
  ville?: string
  /** Point d'arrivée (centre de la tête, px écran). Sinon le guide choisit selon la raison. */
  cible?: Point
}

export const EVT_VOL_MASCOTTE = 'lotbo:mascotte_vol'

/** Demande au guide de s'envoler (il peut refuser : garde-fous, mouvement réduit, panneau ouvert…). */
export function envolerMascotte(detail: DetailVolMascotte): void {
  if (typeof window === 'undefined') return
  window.dispatchEvent(new CustomEvent<DetailVolMascotte>(EVT_VOL_MASCOTTE, { detail }))
}

export const borner = (x: number, a = 0, b = 1): number => Math.max(a, Math.min(b, x))
export const adoucir = (t: number): number => t * t * (3 - 2 * t)
const accelererRalentir = (t: number): number => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2)

/** Trajet en arc (courbe de Bézier) : la mascotte monte un peu avant de redescendre sur sa cible. */
export function calculerTrajet(depart: Point, arrivee: Point): Trajet {
  const distance = Math.hypot(arrivee.x - depart.x, arrivee.y - depart.y)
  const milieu = { x: (depart.x + arrivee.x) / 2, y: (depart.y + arrivee.y) / 2 }
  const controle = {
    x: milieu.x + (depart.y - arrivee.y) * 0.35,
    y: milieu.y - Math.max(60, distance * 0.35),
  }
  // Toujours moins d'une seconde : un aller-retour reste sous 1,5 s de vol (hors pause).
  const dureeMs = borner(500 + distance * 1.1, 650, 950)
  return { depart, arrivee, controle, dureeMs }
}

/** État de la mascotte à la progression p (0 → 1) d'un trajet. */
export function etatEnVol(p: number, trajet: Trajet): EtatMascotte {
  const { depart: A, arrivee: B, controle: C } = trajet
  const q = accelererRalentir(borner(p))
  const x = (1 - q) * (1 - q) * A.x + 2 * (1 - q) * q * C.x + q * q * B.x
  const y = (1 - q) * (1 - q) * A.y + 2 * (1 - q) * q * C.y + q * q * B.y
  const dx = 2 * (1 - q) * (C.x - A.x) + 2 * q * (B.x - C.x)
  const dy = 2 * (1 - q) * (C.y - A.y) + 2 * q * (B.y - C.y)
  const montee = adoucir(borner(p / 0.2))
  const descente = 1 - adoucir(borner((p - 0.8) / 0.2))
  const vol = Math.min(montee, descente)
  // Anticipation : petit écrasement juste avant de partir.
  const a = borner(p / 0.12)
  const anticipation = Math.sin(a * Math.PI) * (1 - a * 0.5)
  return {
    x,
    y: y - anticipation * 3,
    rot: Math.atan2(dx, -dy) * vol,
    vol,
    sx: 1 - 0.12 * vol + 0.08 * anticipation,
    sy: 1 - 0.06 * vol - 0.1 * anticipation,
    queue: vol,
    ailes: adoucir(borner((vol - 0.15) / 0.6)),
  }
}

/** Ressort amorti de l'atterrissage : la tête reprend sa forme avec un léger rebond. u en secondes. */
export function rebondAtterrissage(u: number): { sx: number; sy: number; fini: boolean } {
  if (u >= 0.7) return { sx: 1, sy: 1, fini: true }
  const k = Math.exp(-u * 7) * Math.cos(u * 22)
  return { sx: 1 + 0.1 * k, sy: 1 - 0.12 * k, fini: false }
}

/** Points de la queue de cerf-volant (repère local), avec une ondulation qui dépend du temps. */
export function pointsQueue(longueur: number, tempsMs: number): Array<{ x: number; y: number; demiLargeur: number }> {
  const N = 14
  const points: Array<{ x: number; y: number; demiLargeur: number }> = []
  for (let i = 0; i <= N; i++) {
    const u = i / N
    points.push({
      x: Math.sin(u * 5 - tempsMs * 0.012) * 6 * u * borner(longueur / 40),
      y: 17 + u * longueur,
      demiLargeur: 7 * (1 - u) * (1 - u * 0.2) + 0.6,
    })
  }
  return points
}
