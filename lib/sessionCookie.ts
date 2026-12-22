// Lit, sans appeler Supabase, si le cookie de session doit être renouvelé par le serveur.
// Utilisé par worker.ts : une page fixe peut sortir du cache sauf dans ce cas, où le
// middleware doit renouveler le cookie (posé par le serveur, il garde la connexion plus
// longtemps que celui posé en JavaScript, limité à 7 jours sur Safari).

export interface CookieRequete { name: string; value: string }

// Cookie de session Supabase, entier ou découpé (.0, .1…). Exclut « -code-verifier ».
const COOKIE_SESSION = /^sb-.+-auth-token(?:\.(\d+))?$/

// Même marge que supabase-js (renouvelle le jeton 90 s avant sa fin)
const MARGE_S = 90

// Vrai si une session existe et que son jeton est périmé, sur le point de l'être, ou illisible.
export function sessionARenouveler(cookies: CookieRequete[], maintenantS = Date.now() / 1000): boolean {
  const morceaux = cookies
    .map(c => ({ valeur: c.value, rang: COOKIE_SESSION.exec(c.name) }))
    .filter(c => c.rang !== null)
    .sort((a, b) => Number(a.rang?.[1] ?? -1) - Number(b.rang?.[1] ?? -1))
  if (morceaux.length === 0) return false
  try {
    const brut = morceaux.map(m => m.valeur).join('')
    const json = brut.startsWith('base64-')
      ? atob(brut.slice(7).replace(/-/g, '+').replace(/_/g, '/'))
      : brut
    const expiration = /"expires_at":\s*(\d+)/.exec(json)
    return !expiration || Number(expiration[1]) - MARGE_S <= maintenantS
  } catch {
    return true
  }
}
