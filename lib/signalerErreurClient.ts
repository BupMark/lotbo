// Envoie une erreur du navigateur à /api/erreurs-client, qui l'écrit dans les
// journaux du Worker Cloudflare (Workers Logs, gratuit). Aucune donnée
// personnelle : ni identifiant, ni e-mail, seulement le message, la page et la pile.

const LIMITE_PAR_PAGE = 5
let envoyees = 0

export type OrigineErreur = 'boundary' | 'global' | 'window' | 'promesse'

export function signalerErreurClient(erreur: unknown, origine: OrigineErreur, digest?: string): void {
  if (typeof window === 'undefined' || envoyees >= LIMITE_PAR_PAGE) return
  envoyees += 1

  const e = erreur instanceof Error ? erreur : null
  const corps = JSON.stringify({
    origine,
    message: (e?.message ?? String(erreur)).slice(0, 500),
    pile: (e?.stack ?? '').slice(0, 2000),
    digest: digest ?? null,
    page: window.location.pathname.slice(0, 200),
    navigateur: navigator.userAgent.slice(0, 200),
  })

  try {
    if (navigator.sendBeacon) {
      navigator.sendBeacon('/api/erreurs-client', new Blob([corps], { type: 'application/json' }))
      return
    }
    void fetch('/api/erreurs-client', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: corps,
      keepalive: true,
    }).catch(() => {})
  } catch {
    // Le suivi des erreurs ne doit jamais casser la page.
  }
}
