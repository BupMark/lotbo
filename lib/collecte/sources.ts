// Agent de collecte — catégories de sources (avis juridique du 1er déc. 2026, règle 2.1).
// C : interdites par leurs conditions d'utilisation → « À transférer », rien n'est lu ni stocké.
// B : à vérifier → suspendu jusqu'à lecture des CGU par l'admin.
// A : autorisées (audit conforme dans sources_reglages). La lecture des pages n'est pas
//     encore codée (attente de l'audit T-JURIDIQUE-5) : A est classée mais reste suspendue.

export type CategorieSource = 'A' | 'B' | 'C'

const DOMAINES_INTERDITS = [
  'facebook.com', 'fb.com', 'fb.me', 'fb.watch', 'messenger.com',
  'instagram.com', 'instagr.am',
  'linkedin.com', 'lnkd.in',
  'whatsapp.com', 'wa.me',
]

/** « https://www.m.facebook.com/events/1 » → « facebook.com » ; null si l'adresse est invalide. */
export function domaineDe(url: string): string | null {
  try {
    const u = new URL(/^https?:\/\//i.test(url) ? url : `https://${url}`)
    if (u.protocol !== 'https:' && u.protocol !== 'http:') return null
    const hote = u.hostname.toLowerCase().replace(/^(www|m|mobile|web)\./, '')
    return hote.includes('.') ? hote : null
  } catch {
    return null
  }
}

export function estDomaineInterdit(domaine: string): boolean {
  return DOMAINES_INTERDITS.some(d => domaine === d || domaine.endsWith(`.${d}`))
}
