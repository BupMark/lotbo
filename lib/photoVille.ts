// Photos des villes hébergées dans le bucket Supabase « villes » (serveur uniquement).
// Une copie par photo, nom de fichier nouveau à chaque version (pas d'ancienne image
// gardée en cache par les navigateurs), ancien fichier supprimé.

import type { SupabaseClient } from '@supabase/supabase-js'

export const BUCKET_VILLES = 'villes'
const UA = 'LOTBO/1.0 (https://lotbo.app; admin@lotbo.app)'
export const TAILLE_MAX_PHOTO = 8 * 1024 * 1024
export const TYPES_PHOTO: Record<string, string> = { 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp' }

const MARQUE_BUCKET = `/storage/v1/object/public/${BUCKET_VILLES}/`

export function estHebergee(url: string | null | undefined): boolean {
  return !!url && url.includes(MARQUE_BUCKET)
}

function slug(t: string): string {
  return t.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase()
    .replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 40) || 'ville'
}

/** Télécharge une image distante (Commons) ; null si échec, type non accepté ou trop lourde. */
export async function telechargerImage(url: string): Promise<{ octets: ArrayBuffer, type: string } | null> {
  for (let essai = 0; essai < 2; essai++) {
    try {
      const res = await fetch(url, { headers: { 'User-Agent': UA, 'Api-User-Agent': UA }, redirect: 'follow', signal: AbortSignal.timeout(20000) })
      if (!res.ok) continue
      const type = (res.headers.get('content-type') ?? '').split(';')[0].trim().toLowerCase()
      if (!TYPES_PHOTO[type]) return null
      const octets = await res.arrayBuffer()
      if (octets.byteLength === 0 || octets.byteLength > TAILLE_MAX_PHOTO) return null
      return { octets, type }
    } catch { /* nouvel essai */ }
  }
  return null
}

/** Dépose l'image dans le bucket et renvoie son adresse publique. */
export async function deposerImage(
  admin: SupabaseClient, ville: string, pays: string, octets: ArrayBuffer, type: string
): Promise<string | null> {
  const chemin = `${slug(ville)}-${slug(pays)}-${Date.now()}-${Math.random().toString(36).slice(2, 7)}.${TYPES_PHOTO[type]}`
  const { error } = await admin.storage.from(BUCKET_VILLES).upload(chemin, octets, {
    contentType: type, cacheControl: '31536000', upsert: false,
  })
  if (error) return null
  return admin.storage.from(BUCKET_VILLES).getPublicUrl(chemin).data.publicUrl
}

/** Supprime une ancienne copie si elle est dans notre bucket (sinon ne fait rien). */
export async function supprimerImage(admin: SupabaseClient, url: string | null | undefined): Promise<void> {
  if (!url || !estHebergee(url)) return
  const chemin = decodeURIComponent(url.split(MARQUE_BUCKET)[1]?.split('?')[0] ?? '')
  if (chemin) await admin.storage.from(BUCKET_VILLES).remove([chemin])
}

/** Copie une photo Commons dans le bucket ; renvoie l'adresse hébergée ou null. */
export async function copierDepuisCommons(
  admin: SupabaseClient, ville: string, pays: string, urlCommons: string
): Promise<string | null> {
  const img = await telechargerImage(urlCommons)
  if (!img) return null
  return deposerImage(admin, ville, pays, img.octets, img.type)
}
