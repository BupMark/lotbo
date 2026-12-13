// N° 17 : choix des cookies (maquette validée le 12 déc. 2026).
// Nécessaires : toujours actifs. Mesure d'audience (Amplitude) et publicité (Pixel Meta) : séparées,
// éteintes par défaut, rien n'est chargé avant le choix. Le choix est redemandé si le texte change
// (VERSION_COOKIES) et au plus tard après 13 mois.

export type ChoixCookies = { audience: boolean; publicite: boolean; version: number; le: string }

export const VERSION_COOKIES = 1
export const CLE_CHOIX_COOKIES = 'lotbo_cookies_choix'
/** Ancienne clé (bandeau d'avant), encore lue par AmplitudeInit : tenue à jour avec la mesure d'audience. */
const CLE_ANCIENNE = 'lotbo_analytics_consent'
const DUREE_MS = 395 * 24 * 60 * 60 * 1000

/** Ouvre la page « Gérer mes cookies » (écoutée par BandeauCookies). */
export const EVT_GERER_COOKIES = 'lotbo:gerer_cookies'
/** Émis après chaque enregistrement, avec le nouveau choix. */
export const EVT_COOKIES_CHANGES = 'lotbo:cookies_changes'

function valide(c: unknown): c is ChoixCookies {
  if (!c || typeof c !== 'object') return false
  const x = c as Record<string, unknown>
  return typeof x.audience === 'boolean' && typeof x.publicite === 'boolean' && typeof x.version === 'number' && typeof x.le === 'string'
}

/** Choix en cours, ou null s'il faut demander (jamais choisi, expiré, ou texte changé). */
export function lireChoixCookies(): ChoixCookies | null {
  if (typeof window === 'undefined') return null
  try {
    const brut = localStorage.getItem(CLE_CHOIX_COOKIES)
    if (brut) {
      const c: unknown = JSON.parse(brut)
      if (valide(c) && c.version === VERSION_COOKIES && Date.now() - new Date(c.le).getTime() < DUREE_MS) return c
      // Expiré ou ancien texte : on redemande, et rien ne se charge d'ici là
      localStorage.removeItem(CLE_CHOIX_COOKIES)
      localStorage.removeItem(CLE_ANCIENNE)
      return null
    }
    // Ancien bandeau : « oui » devient oui aux deux, « non » devient non aux deux
    const ancien = localStorage.getItem(CLE_ANCIENNE)
    if (ancien === 'true' || ancien === 'false') {
      const c: ChoixCookies = { audience: ancien === 'true', publicite: ancien === 'true', version: VERSION_COOKIES, le: new Date().toISOString() }
      localStorage.setItem(CLE_CHOIX_COOKIES, JSON.stringify(c))
      return c
    }
  } catch {
    return null
  }
  return null
}

export function publiciteAcceptee(): boolean {
  return !!lireChoixCookies()?.publicite
}

type FenetreMeta = Window & { fbq?: (...args: unknown[]) => void }

export function enregistrerChoixCookies(audience: boolean, publicite: boolean): ChoixCookies {
  const avant = lireChoixCookies()
  const c: ChoixCookies = { audience, publicite, version: VERSION_COOKIES, le: new Date().toISOString() }
  try {
    localStorage.setItem(CLE_CHOIX_COOKIES, JSON.stringify(c))
    localStorage.setItem(CLE_ANCIENNE, audience ? 'true' : 'false')
  } catch { /* navigation privée : le choix vaut pour cette page */ }

  if (audience && !avant?.audience) window.dispatchEvent(new Event('lotbo:analytics_consent_granted'))
  if (!audience && avant?.audience) window.dispatchEvent(new Event('lotbo:analytics_consent_refused'))
  if (publicite && !avant?.publicite) window.dispatchEvent(new Event('lotbo:publicite_consent_granted'))
  if (!publicite && avant?.publicite) {
    try { (window as FenetreMeta).fbq?.('consent', 'revoke') } catch { /* Pixel absent */ }
  }
  window.dispatchEvent(new CustomEvent<ChoixCookies>(EVT_COOKIES_CHANGES, { detail: c }))
  return c
}

export function ouvrirGestionCookies() {
  window.dispatchEvent(new Event(EVT_GERER_COOKIES))
}
