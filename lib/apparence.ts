/**
 * Apparence de l'app (écran Réglages, maquette validée le 19 déc. 2026).
 * Gardée sur l'appareil (localStorage) et, pour les membres connectés, dans profiles.preferences_apparence.
 *
 * - sombre : null = suit le téléphone (premier lancement), puis true/false dès que le membre touche l'interrupteur
 * - accent : 5 couleurs de la famille LOTBO (jamais de vert). Le logo, les pins et les e-mails restent brique.
 * - taille : taille du texte (90 / 100 / 115 / 130 %)
 * - style  : coins des cartes et boutons (Arrondi = actuel, Doux, Net)
 *
 * Appliquée sur <html> : classe lb-sombre, attributs data-lb-accent / data-lb-taille / data-lb-style.
 * Les couleurs et tailles elles-mêmes sont dans app/globals.css (variables --lb-*).
 */

export type AccentId = 'brique' | 'orange' | 'or' | 'terre' | 'indigo'
export type TailleTexte = 'petit' | 'normal' | 'grand' | 'tresGrand'
export type StyleInterface = 'arrondi' | 'doux' | 'net'

export type Apparence = {
  sombre: boolean | null
  accent: AccentId
  taille: TailleTexte
  style: StyleInterface
}

export const ACCENTS: { id: AccentId; couleur: string }[] = [
  { id: 'brique', couleur: '#C8431A' },
  { id: 'orange', couleur: '#E8620A' },
  { id: 'or', couleur: '#D4A820' },
  { id: 'terre', couleur: '#8C5A40' },
  { id: 'indigo', couleur: '#4F46A8' },
]
export const TAILLES: { id: TailleTexte; echelle: number; apercu: number }[] = [
  { id: 'petit', echelle: 0.9, apercu: 13 },
  { id: 'normal', echelle: 1, apercu: 15 },
  { id: 'grand', echelle: 1.15, apercu: 18 },
  { id: 'tresGrand', echelle: 1.3, apercu: 21 },
]
export const STYLES: { id: StyleInterface; rayon: number; apercu: number }[] = [
  { id: 'arrondi', rayon: 1, apercu: 13 },
  { id: 'doux', rayon: 0.625, apercu: 7 },
  { id: 'net', rayon: 0.25, apercu: 2 },
]

export const APPARENCE_DEFAUT: Apparence = { sombre: null, accent: 'brique', taille: 'normal', style: 'arrondi' }

export const CLE_APPARENCE = 'lotbo_apparence'
export const EVT_APPARENCE = 'lotbo:apparence'

/** Garde uniquement les valeurs connues (le JSON vient du localStorage ou de la base). */
export function nettoyerApparence(brut: unknown): Apparence {
  const p = (brut && typeof brut === 'object' ? brut : {}) as Partial<Record<keyof Apparence, unknown>>
  const d = APPARENCE_DEFAUT
  return {
    sombre: typeof p.sombre === 'boolean' ? p.sombre : null,
    accent: ACCENTS.some(a => a.id === p.accent) ? (p.accent as AccentId) : d.accent,
    taille: TAILLES.some(t => t.id === p.taille) ? (p.taille as TailleTexte) : d.taille,
    style: STYLES.some(s => s.id === p.style) ? (p.style as StyleInterface) : d.style,
  }
}

export function lireApparence(): Apparence {
  if (typeof window === 'undefined') return { ...APPARENCE_DEFAUT }
  try { return nettoyerApparence(JSON.parse(localStorage.getItem(CLE_APPARENCE) || '{}')) } catch { return { ...APPARENCE_DEFAUT } }
}

/** Le téléphone est en mode sombre. */
export function appareilSombre(): boolean {
  if (typeof window === 'undefined') return false
  return !!window.matchMedia?.('(prefers-color-scheme: dark)').matches
}

/** Mode sombre réellement affiché. */
export function estSombre(a: Apparence): boolean {
  return a.sombre === null ? appareilSombre() : a.sombre
}

/** Pose l'apparence sur <html> (sert aussi d'aperçu en direct, avant l'enregistrement). */
export function appliquerApparence(a: Apparence) {
  if (typeof document === 'undefined') return
  const html = document.documentElement
  html.classList.toggle('lb-sombre', estSombre(a))
  html.dataset.lbAccent = a.accent
  html.dataset.lbTaille = a.taille
  html.dataset.lbStyle = a.style
}

export function enregistrerApparence(a: Apparence) {
  try { localStorage.setItem(CLE_APPARENCE, JSON.stringify(a)) } catch { /* stockage indisponible */ }
  appliquerApparence(a)
  window.dispatchEvent(new CustomEvent(EVT_APPARENCE, { detail: a }))
}

/** Script à placer dans <head> : pose l'apparence avant le premier rendu, sans clignement. */
export const SCRIPT_APPARENCE = `try{var a=JSON.parse(localStorage.getItem('${CLE_APPARENCE}')||'{}'),h=document.documentElement,s=typeof a.sombre==='boolean'?a.sombre:!!(window.matchMedia&&matchMedia('(prefers-color-scheme: dark)').matches);if(s)h.classList.add('lb-sombre');if(a.accent)h.dataset.lbAccent=a.accent;if(a.taille)h.dataset.lbTaille=a.taille;if(a.style)h.dataset.lbStyle=a.style}catch(e){}`
