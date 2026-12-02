import { NextResponse } from 'next/server'
import { makeAdminClient, verifierUtilisateurConnecte } from '../../../lib/adminAuth'
import { roleGestion } from '../../../lib/organisation/droits'
import { COLONNES_BROUILLON, peutModifierBrouillon } from '../../../lib/brouillons'

// Brouillons d'événements : liste (les miens, ou ceux d'une organisation que je gère) et enregistrement.

const UUID = /^[0-9a-f-]{36}$/i
const DATE = /^\d{4}-\d{2}-\d{2}$/

export async function GET(request: Request) {
  const acces = await verifierUtilisateurConnecte(request)
  if (!acces.ok || !acces.userId) return NextResponse.json({ error: 'Non connecté' }, { status: 401 })
  const orgId = new URL(request.url).searchParams.get('organisation_id')
  const admin = makeAdminClient()

  let q = admin.from('evenements_brouillons')
    .select('id, user_id, organisation_id, titre, date_debut, ville, image_url, updated_at, expire_le')
    .order('updated_at', { ascending: false }).limit(100)
  if (orgId) {
    if (!UUID.test(orgId) || !(await roleGestion(admin, orgId, acces.userId))) return NextResponse.json({ error: 'Non autorisé' }, { status: 403 })
    q = q.eq('organisation_id', orgId)
  } else {
    q = q.eq('user_id', acces.userId)
  }
  const { data, error } = await q
  if (error) return NextResponse.json({ error: 'Lecture impossible' }, { status: 500 })
  return NextResponse.json({ brouillons: data ?? [] })
}

interface Corps {
  id?: string
  organisation_id?: string | null
  titre?: string | null
  date_debut?: string | null
  ville?: string | null
  image_url?: string | null
  donnees?: Record<string, unknown>
}

export async function POST(request: Request) {
  const acces = await verifierUtilisateurConnecte(request)
  if (!acces.ok || !acces.userId) return NextResponse.json({ error: 'Non connecté' }, { status: 401 })
  const corps = await request.json().catch(() => null) as Corps | null
  if (!corps || typeof corps.donnees !== 'object' || corps.donnees === null || Array.isArray(corps.donnees)) {
    return NextResponse.json({ error: 'Données manquantes' }, { status: 400 })
  }
  if (JSON.stringify(corps.donnees).length > 60000) return NextResponse.json({ error: 'Brouillon trop volumineux' }, { status: 413 })

  const admin = makeAdminClient()
  const orgId = corps.organisation_id && UUID.test(corps.organisation_id) ? corps.organisation_id : null
  if (orgId && !(await roleGestion(admin, orgId, acces.userId))) return NextResponse.json({ error: 'Non autorisé' }, { status: 403 })

  const image = typeof corps.image_url === 'string' && /^https:\/\//.test(corps.image_url) ? corps.image_url.slice(0, 1000) : null
  const valeurs = {
    organisation_id: orgId,
    titre: typeof corps.titre === 'string' ? corps.titre.trim().slice(0, 300) || null : null,
    date_debut: typeof corps.date_debut === 'string' && DATE.test(corps.date_debut) ? corps.date_debut : null,
    ville: typeof corps.ville === 'string' ? corps.ville.trim().slice(0, 120) || null : null,
    image_url: image,
    donnees: corps.donnees,
  }

  if (corps.id) {
    if (!UUID.test(corps.id)) return NextResponse.json({ error: 'Brouillon inconnu' }, { status: 404 })
    const { data: b } = await admin.from('evenements_brouillons').select('user_id, organisation_id').eq('id', corps.id).maybeSingle()
    if (!b) return NextResponse.json({ error: 'Brouillon introuvable' }, { status: 404 })
    if (!(await peutModifierBrouillon(admin, b, acces.userId))) return NextResponse.json({ error: 'Non autorisé' }, { status: 403 })
    const { data, error } = await admin.from('evenements_brouillons').update(valeurs).eq('id', corps.id).select(COLONNES_BROUILLON).single()
    if (error) return NextResponse.json({ error: 'Enregistrement impossible' }, { status: 500 })
    return NextResponse.json({ brouillon: data })
  }

  const { data, error } = await admin.from('evenements_brouillons').insert({ ...valeurs, user_id: acces.userId }).select(COLONNES_BROUILLON).single()
  if (error) {
    const limite = error.message.includes('Limite')
    return NextResponse.json({ error: limite ? 'limite' : 'Enregistrement impossible' }, { status: limite ? 409 : 500 })
  }
  return NextResponse.json({ brouillon: data })
}
