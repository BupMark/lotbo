import { NextResponse } from 'next/server'
import { makeAdminClient, verifierAdmin } from '../../../../../lib/adminAuth'
import { BUCKET_COLLECTE } from '../../../../../lib/collecte/traitement'

// Agent de collecte : URL signée d'envoi vers le bucket privé « collecte » (admin seulement).
// Le fichier va directement du navigateur au stockage ; il est supprimé ≤ 72 h après décision.

const TYPES: Record<string, string> = {
  'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp', 'image/heic': 'heic', 'application/pdf': 'pdf',
}
const TAILLE_MAX = 15 * 1024 * 1024

export async function POST(request: Request) {
  const acces = await verifierAdmin(request)
  if (!acces.ok) return NextResponse.json({ error: 'Non autorisé' }, { status: 401 })

  const corps: unknown = await request.json().catch(() => null)
  const mime = typeof corps === 'object' && corps !== null && 'mime' in corps ? String((corps as { mime: unknown }).mime) : ''
  const taille = typeof corps === 'object' && corps !== null && 'taille' in corps ? Number((corps as { taille: unknown }).taille) : 0
  const ext = TYPES[mime]
  if (!ext) return NextResponse.json({ error: 'Type de fichier non accepté' }, { status: 400 })
  if (!Number.isFinite(taille) || taille <= 0 || taille > TAILLE_MAX) return NextResponse.json({ error: 'Fichier trop lourd (15 Mo max.)' }, { status: 400 })

  const chemin = `${Date.now()}-${Math.random().toString(36).slice(2, 10)}.${ext}`
  const { data, error } = await makeAdminClient().storage.from(BUCKET_COLLECTE).createSignedUploadUrl(chemin)
  if (error || !data) return NextResponse.json({ error: 'Envoi impossible' }, { status: 500 })
  return NextResponse.json({ chemin, token: data.token })
}
