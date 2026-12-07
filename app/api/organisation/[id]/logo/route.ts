import { NextResponse } from 'next/server'
import { makeAdminClient, verifierUtilisateurConnecte } from '../../../../../lib/adminAuth'

// Logo d'une organisation (7 déc. 2026) : envoi côté serveur, droits vérifiés.
// Avant, le navigateur écrivait lui-même dans Storage puis dans la table, avec des noms de fichier
// différents selon la page (org-<slug>, <id>/logo) et sans contrôle du type ni de la taille.
// POST multipart { fichier } → { logo_url }

const TYPES: Record<string, string> = { 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp' }
const TAILLE_MAX = 5 * 1024 * 1024

export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const acces = await verifierUtilisateurConnecte(request)
  if (!acces.ok || !acces.userId) return NextResponse.json({ error: 'NON_CONNECTE' }, { status: 401 })
  const { id } = await params
  const admin = makeAdminClient()

  const { data: org } = await admin.from('organisations').select('id, owner_id').eq('id', id).maybeSingle()
  if (!org) return NextResponse.json({ error: 'INTROUVABLE' }, { status: 404 })
  let autorise = org.owner_id === acces.userId
  if (!autorise) {
    const { data: membre } = await admin.from('organisation_membres').select('role')
      .eq('org_id', id).eq('user_id', acces.userId).maybeSingle()
    autorise = membre?.role === 'owner' || membre?.role === 'admin'
  }
  if (!autorise) return NextResponse.json({ error: 'NON_AUTORISE' }, { status: 403 })

  const form = await request.formData().catch(() => null)
  const fichier = form?.get('fichier')
  if (!(fichier instanceof File)) return NextResponse.json({ error: 'FICHIER' }, { status: 400 })
  const ext = TYPES[fichier.type]
  if (!ext) return NextResponse.json({ error: 'TYPE' }, { status: 400 })
  if (fichier.size > TAILLE_MAX) return NextResponse.json({ error: 'TAILLE' }, { status: 400 })

  // Nom unique (convention LOTBO) : jamais d'ancienne version servie par le cache
  const chemin = `${id}/${Date.now()}-${Math.random().toString(36).slice(2, 8)}.${ext}`
  const { error: errEnvoi } = await admin.storage.from('logos-organisations')
    .upload(chemin, Buffer.from(await fichier.arrayBuffer()), { contentType: fichier.type })
  if (errEnvoi) return NextResponse.json({ error: 'ENVOI' }, { status: 500 })
  const { data: { publicUrl } } = admin.storage.from('logos-organisations').getPublicUrl(chemin)

  const { error } = await admin.from('organisations').update({ logo_url: publicUrl }).eq('id', id)
  if (error) return NextResponse.json({ error: 'ENREGISTREMENT' }, { status: 500 })
  return NextResponse.json({ logo_url: publicUrl })
}
