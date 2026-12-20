import { NextResponse } from 'next/server'
import { verifierAdmin, makeAdminClient } from '../../../../lib/adminAuth'
import type { NextRequest } from 'next/server'

// Usage mois par mois (fonction SQL usage_mensuel, clé service seulement) :
// événements créés, publiés par des membres, nouveaux membres, vues,
// visiteurs distincts, partages et clics vers les billetteries.

export type LigneUsageMensuel = {
  mois: string
  evenements_crees: number
  evenements_membres: number
  nouveaux_membres: number
  vues: number
  visiteurs: number
  partages: number
  clics_billetterie: number
}

export async function GET(request: NextRequest) {
  const acces = await verifierAdmin(request)
  if (!acces.ok) {
    return NextResponse.json({ error: 'Non autorisé' }, { status: 401 })
  }

  const demande = Number(request.nextUrl.searchParams.get('mois') ?? '12')
  const nbMois = Number.isFinite(demande) ? Math.min(Math.max(Math.round(demande), 1), 24) : 12

  const admin = makeAdminClient()
  const { data, error } = await admin.rpc('usage_mensuel', { nb_mois: nbMois })
  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 })
  }

  const lignes: LigneUsageMensuel[] = ((data ?? []) as Record<string, unknown>[]).map(r => ({
    mois: String(r.mois),
    evenements_crees: Number(r.evenements_crees),
    evenements_membres: Number(r.evenements_membres),
    nouveaux_membres: Number(r.nouveaux_membres),
    vues: Number(r.vues),
    visiteurs: Number(r.visiteurs),
    partages: Number(r.partages),
    clics_billetterie: Number(r.clics_billetterie),
  }))

  return NextResponse.json({ lignes }, { headers: { 'Cache-Control': 'private, max-age=300' } })
}
