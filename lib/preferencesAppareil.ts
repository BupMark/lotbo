/**
 * Préférences propres à cet appareil (n° 18), gardées dans le localStorage.
 * Aucune donnée en base : chaque appareil garde ses propres réglages.
 *
 * - messagesSpontanes : l'Assistant IA LOTBO parle de lui-même (bonjour, bravo, conseils). Oui par défaut.
 * - sonMessages       : petit bip quand l'Assistant parle. Non par défaut.
 * - reduireAnimations : affichage sans mouvement (classe html.lb-sans-anim). Non par défaut,
 *                       toujours actif quand l'appareil le demande (prefers-reduced-motion).
 * - horloge           : petite horloge à l'heure du téléphone dans l'en-tête de l'accueil. Oui par défaut.
 */

export type PreferencesAppareil = {
  messagesSpontanes: boolean
  sonMessages: boolean
  reduireAnimations: boolean
  horloge: boolean
}

export const CLE_PREFERENCES_APPAREIL = 'lotbo_preferences_appareil'
export const EVT_PREFERENCES_APPAREIL = 'lotbo:preferences_appareil'
export const CLASSE_SANS_ANIM = 'lb-sans-anim'

const DEFAUTS: PreferencesAppareil = { messagesSpontanes: true, sonMessages: false, reduireAnimations: false, horloge: true }

export function lirePreferencesAppareil(): PreferencesAppareil {
  if (typeof window === 'undefined') return { ...DEFAUTS }
  try {
    const brut = localStorage.getItem(CLE_PREFERENCES_APPAREIL)
    if (!brut) return { ...DEFAUTS }
    const p = JSON.parse(brut) as Partial<PreferencesAppareil>
    return {
      messagesSpontanes: typeof p.messagesSpontanes === 'boolean' ? p.messagesSpontanes : DEFAUTS.messagesSpontanes,
      sonMessages: typeof p.sonMessages === 'boolean' ? p.sonMessages : DEFAUTS.sonMessages,
      reduireAnimations: typeof p.reduireAnimations === 'boolean' ? p.reduireAnimations : DEFAUTS.reduireAnimations,
      horloge: typeof p.horloge === 'boolean' ? p.horloge : DEFAUTS.horloge,
    }
  } catch {
    return { ...DEFAUTS }
  }
}

export function enregistrerPreferenceAppareil<K extends keyof PreferencesAppareil>(cle: K, valeur: PreferencesAppareil[K]): PreferencesAppareil {
  const suivantes = { ...lirePreferencesAppareil(), [cle]: valeur }
  try { localStorage.setItem(CLE_PREFERENCES_APPAREIL, JSON.stringify(suivantes)) } catch { /* stockage indisponible */ }
  appliquerAnimations(suivantes)
  window.dispatchEvent(new CustomEvent(EVT_PREFERENCES_APPAREIL, { detail: suivantes }))
  return suivantes
}

/** Enregistre toutes les préférences d'un coup (bouton « Enregistrer » de l'écran Réglages). */
export function enregistrerPreferencesAppareil(p: PreferencesAppareil): PreferencesAppareil {
  try { localStorage.setItem(CLE_PREFERENCES_APPAREIL, JSON.stringify(p)) } catch { /* stockage indisponible */ }
  appliquerAnimations(p)
  window.dispatchEvent(new CustomEvent(EVT_PREFERENCES_APPAREIL, { detail: p }))
  return p
}

/** L'appareil demande lui-même moins de mouvement. */
export function appareilDemandeCalme(): boolean {
  if (typeof window === 'undefined') return false
  return !!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
}

/** Vrai quand les animations doivent être coupées (choix du membre ou demande de l'appareil). */
export function animationsReduites(): boolean {
  if (typeof window === 'undefined') return false
  return document.documentElement.classList.contains(CLASSE_SANS_ANIM) || appareilDemandeCalme()
}

export function appliquerAnimations(p: PreferencesAppareil = lirePreferencesAppareil()) {
  if (typeof document === 'undefined') return
  document.documentElement.classList.toggle(CLASSE_SANS_ANIM, p.reduireAnimations)
}

export function messagesSpontanesActifs(): boolean {
  return lirePreferencesAppareil().messagesSpontanes
}

export function sonMessagesActif(): boolean {
  return lirePreferencesAppareil().sonMessages
}

/** Script à placer dans <head> : pose la classe avant le premier rendu, sans clignement. */
export const SCRIPT_PREFERENCES_APPAREIL = `try{var p=JSON.parse(localStorage.getItem('${CLE_PREFERENCES_APPAREIL}')||'{}');if(p&&p.reduireAnimations===true)document.documentElement.classList.add('${CLASSE_SANS_ANIM}')}catch(e){}`
