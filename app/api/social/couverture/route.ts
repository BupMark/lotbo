import { NextResponse } from 'next/server'
import type { SupabaseClient } from '@supabase/supabase-js'
import { contexteMembre } from '../../../../lib/socialServeur'

// Photo de couverture du profil (n° 16 suite). POST : image WebP recadrée (1 500 × 500) dans le corps ;
// DELETE : retour au dégradé LOTBO. Envoi par le serveur seulement (bucket « covers-profils »).
// Ouverte à tous les membres, même interrupteur « social_leger » fermé (décision du 12 déc. 2026).

const TAILLE_MAX = 3 * 1024 * 1024
const TYPES: Record<string, string> = { 'image/webp': 'webp', 'image/jpeg': 'jpg', 'image/png': 'png' }

export async function POST(request: Request) {
  const ctx = await contexteMembre(request)
  if (!ctx.ok) return ctx.reponse
  const { db, userId } = ctx
  const type = (request.headers.get('content-type') ?? '').split(';')[0].trim()
  const ext = TYPES[type]
  if (!ext) return NextResponse.json({ error: 'FORMAT' }, { status: 400 })
  const image = await request.arrayBuffer()
  if (!image.byteLength || image.byteLength > TAILLE_MAX) return NextResponse.json({ error: 'TAILLE' }, { status: 413 })

  const chemin = `${userId}/${Date.now()}-${Math.random().toString(36).slice(2, 8)}.${ext}`
  const { error } = await db.storage.from('covers-profils').upload(chemin, image, { contentType: type })
  if (error) return NextResponse.json({ error: 'ENVOI' }, { status: 500 })
  const { data: { publicUrl } } = db.storage.from('covers-profils').getPublicUrl(chemin)

  const { data: avant } = await db.from('profiles').select('couverture_url').eq('id', userId).maybeSingle()
  const { error: e2 } = await db.from('profiles').update({ couverture_url: publicUrl }).eq('id', userId)
  if (e2) return NextResponse.json({ error: 'ENREGISTREMENT' }, { status: 500 })
  await supprimerAncienne(db, (avant as { couverture_url: string | null } | null)?.couverture_url ?? null, userId)
  return NextResponse.json({ ok: true, couverture_url: publicUrl })
}

export async function DELETE(request: Request) {
  const ctx = await contexteMembre(request)
  if (!ctx.ok) return ctx.reponse
  const { db, userId } = ctx
  const { data: avant } = await db.from('profiles').select('couverture_url').eq('id', userId).maybeSingle()
  const { error } = await db.from('profiles').update({ couverture_url: null }).eq('id', userId)
  if (error) return NextResponse.json({ error: 'ENREGISTREMENT' }, { status: 500 })
  await supprimerAncienne(db, (avant as { couverture_url: string | null } | null)?.couverture_url ?? null, userId)
  return NextResponse.json({ ok: true })
}

/** Efface l'ancien fichier du membre (seulement dans son propre dossier). */
async function supprimerAncienne(db: SupabaseClient, url: string | null, userId: string) {
  const marque = '/covers-profils/'
  const i = url?.indexOf(marque) ?? -1
  if (!url || i < 0) return
  const chemin = decodeURIComponent(url.slice(i + marque.length))
  if (chemin.startsWith(`${userId}/`)) await db.storage.from('covers-profils').remove([chemin])
}
