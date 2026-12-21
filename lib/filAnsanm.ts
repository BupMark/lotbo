// Fil Ansanm mélangé (maquette validée le 12 déc. 2026, 17 h 42).
// Filtres, score de chaque carte et ordre « comme Facebook » : fraîcheur + ce qui me concerne
// + une petite part de hasard, jamais deux cartes du même type à la suite.

export type FiltreAnsanm = 'tout' | 'evenements' | 'suivis' | 'badges' | 'anniversaires' | 'enqueteurs'
export const FILTRES_ANSANM: FiltreAnsanm[] = ['tout', 'evenements', 'suivis', 'badges', 'anniversaires', 'enqueteurs']
export const CLE_FILTRE_ANSANM = 'lotbo_ansanm_filtre'

/** Auteur d'une annonce personnalisée (une personne que je suis). */
export interface AuteurAnnonce { id: string; nom: string; photo_url: string | null; verifie?: boolean }

/** Entrée minimale du fil utilisée pour filtrer et classer. */
export interface EntreeClassable {
  type: string
  ville: string | null
  derniere_activite: string
  highlight: boolean
  personnel?: boolean
  suivi?: boolean
}

const TYPES_BADGES = new Set(['badge_debloque', 'palier_anciennete', 'ville_top_changee', 'partage_palier'])

export function filtreDe(type: string): Exclude<FiltreAnsanm, 'tout' | 'suivis'> | null {
  // Partages volontaires (19 déc. 2026) : « Je serai là » avec les événements, palier avec les badges
  if (type === 'evenement_approuve' || type === 'partage_serai_la') return 'evenements'
  if (TYPES_BADGES.has(type)) return 'badges'
  if (type === 'anniversaire') return 'anniversaires'
  if (type === 'objectif_enqueteur') return 'enqueteurs'
  return null
}

export function correspond(e: EntreeClassable, filtre: FiltreAnsanm): boolean {
  if (filtre === 'tout') return true
  if (filtre === 'suivis') return !!(e.personnel || e.suivi)
  return filtreDe(e.type) === filtre
}

export function compter<T extends EntreeClassable>(entrees: T[]): Record<FiltreAnsanm, number> {
  const n = { tout: entrees.length, evenements: 0, suivis: 0, badges: 0, anniversaires: 0, enqueteurs: 0 }
  for (const e of entrees) {
    const f = filtreDe(e.type)
    if (f) n[f]++
    if (e.personnel || e.suivi) n.suivis++
  }
  return n
}

const sansAccents = (s: string) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().trim()

/**
 * Score d'une carte : fraîcheur (demi-valeur après 6 h) + personnes suivies + mes villes + mise en avant
 * + hasard (tirage fait une fois par visite, passé en paramètre pour garder le rendu pur).
 */
export function score(e: EntreeClassable, maintenant: number, mesVilles: Set<string>, hasard: number): number {
  const heures = Math.max(0, (maintenant - new Date(e.derniere_activite).getTime()) / 3600000)
  let s = 100 / (1 + heures / 6)
  if (e.personnel) s += 45
  else if (e.suivi) s += 30
  if (e.ville && mesVilles.has(sansAccents(e.ville))) s += 25
  if (e.highlight) s += 10
  return s + hasard * 15
}

/**
 * Ordonne le fil. « Tout » : par score, puis jamais deux cartes du même type à la suite quand c'est possible.
 * Un filtre : du plus récent au plus ancien.
 */
export function ordonner<T extends EntreeClassable>(entrees: T[], filtre: FiltreAnsanm, maintenant: number,
  villes: string[], tirages: Map<T, number>): T[] {
  const choisies = entrees.filter(e => correspond(e, filtre))
  if (filtre !== 'tout') return [...choisies].sort((a, b) => b.derniere_activite.localeCompare(a.derniere_activite))
  const mesVilles = new Set(villes.map(sansAccents))
  const restantes = choisies
    .map(e => ({ e, s: score(e, maintenant, mesVilles, tirages.get(e) ?? 0) }))
    .sort((a, b) => b.s - a.s)
  const ordre: T[] = []
  while (restantes.length) {
    const dernier = ordre[ordre.length - 1]
    const i = dernier ? restantes.findIndex(r => r.e.type !== dernier.type) : 0
    ordre.push(restantes.splice(i === -1 ? 0 : i, 1)[0].e)
  }
  return ordre
}

/** « il y a 12 min » dans la langue de l'interface. */
export function ilYa(iso: string, maintenant: number, langue: string): string {
  const min = Math.max(1, Math.round((maintenant - new Date(iso).getTime()) / 60000))
  const h = Math.round(min / 60), j = Math.round(min / 1440)
  // Le créole n'est pas connu des navigateurs : formule écrite à la main
  if (langue === 'ht') return min < 60 ? `sa gen ${min} minit` : h < 24 ? `sa gen ${h} è` : `sa gen ${j} jou`
  const rtf = new Intl.RelativeTimeFormat(langue, { numeric: 'auto' })
  return min < 60 ? rtf.format(-min, 'minute') : h < 24 ? rtf.format(-h, 'hour') : rtf.format(-j, 'day')
}
