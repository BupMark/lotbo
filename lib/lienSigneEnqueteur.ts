// Liens signés des e-mails enquêteurs (renouveler / masquer une fiche).
// Avant le 20 déc. 2026, ces liens ne portaient que l'identifiant de la fiche,
// qui est public (/api/enqueteurs-publics) : n'importe qui pouvait masquer une
// fiche ou « renouveler » le consentement d'un enquêteur à sa place.
// Le lien porte maintenant une date d'expiration et une signature HMAC-SHA256
// calculée côté serveur avec INTERNAL_API_SECRET (jamais envoyé au navigateur).
// Web Crypto : fonctionne sur Cloudflare Workers comme sur Node.

export type ActionEnqueteur = 'renouveler' | 'masquer'

const DUREE_VALIDITE_JOURS = 90
const BASE = 'https://app.lotbo.app/api/enqueteur'

function cleSecrete(): string {
  const secret = process.env.INTERNAL_API_SECRET
  if (!secret) throw new Error('INTERNAL_API_SECRET manquant')
  return secret
}

function enBase64Url(octets: ArrayBuffer): string {
  const tableau = new Uint8Array(octets)
  let binaire = ''
  for (const o of tableau) binaire += String.fromCharCode(o)
  return btoa(binaire).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')
}

async function signer(action: ActionEnqueteur, id: string, expire: number): Promise<string> {
  const encodeur = new TextEncoder()
  const cle = await crypto.subtle.importKey(
    'raw',
    encodeur.encode(cleSecrete()),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign']
  )
  const signature = await crypto.subtle.sign('HMAC', cle, encodeur.encode(`enqueteur:${action}:${id}:${expire}`))
  return enBase64Url(signature)
}

function egaliteConstante(a: string, b: string): boolean {
  if (a.length !== b.length) return false
  let diff = 0
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i)
  return diff === 0
}

/** Lien à mettre dans un e-mail : valable 90 jours, pour une seule fiche et une seule action. */
export async function creerLienEnqueteur(action: ActionEnqueteur, id: string): Promise<string> {
  const expire = Math.floor(Date.now() / 1000) + DUREE_VALIDITE_JOURS * 24 * 60 * 60
  const signature = await signer(action, id, expire)
  const chemin = action === 'renouveler' ? 'renouveler' : 'masquer-fiche'
  const params = new URLSearchParams({ id, e: String(expire), s: signature })
  return `${BASE}/${chemin}?${params.toString()}`
}

export type VerificationLien =
  | { valide: true; id: string; expire: string; signature: string }
  | { valide: false; raison: 'incomplet' | 'expire' | 'signature' }

/** Vérifie id + e (expiration, secondes) + s (signature) lus dans l'URL ou le formulaire. */
export async function verifierLienEnqueteur(
  action: ActionEnqueteur,
  id: string | null,
  expire: string | null,
  signature: string | null
): Promise<VerificationLien> {
  if (!id || !expire || !signature || !/^\d+$/.test(expire)) return { valide: false, raison: 'incomplet' }
  if (Number(expire) < Math.floor(Date.now() / 1000)) return { valide: false, raison: 'expire' }
  const attendue = await signer(action, id, Number(expire))
  if (!egaliteConstante(attendue, signature)) return { valide: false, raison: 'signature' }
  return { valide: true, id, expire, signature }
}

function echapper(texte: string): string {
  return texte.replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c] as string))
}

/** Page HTML simple aux couleurs LOTBO (fond crème, titre brique). */
export function pageEnqueteur(titre: string, message: string, formulaire?: { action: string; bouton: string; champs: Record<string, string> }): string {
  const champs = formulaire
    ? Object.entries(formulaire.champs).map(([k, v]) => `<input type="hidden" name="${echapper(k)}" value="${echapper(v)}">`).join('')
    : ''
  const bloc = formulaire
    ? `<form method="POST" action="${echapper(formulaire.action)}" style="margin-top:20px">${champs}<button type="submit" style="background:#C8431A;color:#F7F2E8;border:0;padding:12px 22px;border-radius:8px;font-size:15px;font-weight:bold;cursor:pointer">${echapper(formulaire.bouton)}</button></form>`
    : ''
  return `<!DOCTYPE html><html lang="fr"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex"><title>${echapper(titre)}</title></head><body style="font-family:Arial,sans-serif;background:#F7F2E8;padding:40px 20px;text-align:center"><div style="max-width:480px;margin:0 auto;background:white;border-radius:12px;padding:32px 24px"><h1 style="color:#C8431A;font-size:20px">${echapper(titre)}</h1><p style="color:#1A1410;font-size:14px;line-height:1.5">${echapper(message)}</p>${bloc}<a href="https://lotbo.app/enqueteurs" style="display:inline-block;margin-top:20px;color:#C8431A;font-size:13px">← Retour à lotbo.app</a></div></body></html>`
}

export function reponseHtml(html: string, status: number): Response {
  return new Response(html, {
    status,
    headers: { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store', 'X-Robots-Tag': 'noindex' },
  })
}

export const MESSAGE_LIEN_INVALIDE =
  'Ce lien est incomplet, expiré ou ne correspond pas à ta fiche. Écris-nous à privacy@lotbo.app et nous ferons le changement pour toi.'
