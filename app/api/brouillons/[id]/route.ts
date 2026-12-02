import { NextResponse } from 'next/server'
import { makeAdminClient, verifierUtilisateurConnecte } from '../../../../lib/adminAuth'
import { COLONNES_BROUILLON, peutModifierBrouillon, supprimerImageSiOrpheline, type Brouillon } from '../../../../lib/brouillons'

const UUID = /^[0-9a-f-]{36}$/i

async function charger(request: Request, id: string) {
  const acces = await verifierUtilisateurConnecte(request)
  if (!acces.ok || !acces.userId) return { erreur: NextResponse.json({ error: 'Non connecté' }, { status: 401 }) }
  if (!UUID.test(id)) return { erreur: NextResponse.json({ error: 'Brouillon introuvable' }, { status: 404 }) }
  const admin = makeAdminClient()
  const { data } = await admin.from('evenements_brouillons').select(COLONNES_BROUILLON).eq('id', id).maybeSingle()
  const b = data as Brouillon | null
  if (!b) return { erreur: NextResponse.json({ error: 'Brouillon introuvable' }, { status: 404 }) }
  if (!(await peutModifierBrouillon(admin, b, acces.userId))) return { erreur: NextResponse.json({ error: 'Non autorisé' }, { status: 403 }) }
  return { admin, b }
}

export async function GET(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  const r = await charger(request, id)
  if ('erreur' in r) return r.erreur
  return NextResponse.json({ brouillon: r.b })
}

// Suppression (par la personne, ou après publication depuis /ajouter)
export async function DELETE(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  const r = await charger(request, id)
  if ('erreur' in r) return r.erreur
  const { error } = await r.admin.from('evenements_brouillons').delete().eq('id', id)
  if (error) return NextResponse.json({ error: 'Suppression impossible' }, { status: 500 })
  await supprimerImageSiOrpheline(r.admin, r.b.image_url, id)
  return NextResponse.json({ ok: true })
}
