import { NextResponse } from 'next/server'
import { makeAdminClient, verifierAdmin } from '../../../../../lib/adminAuth'
import { publierFiche, type ResultatPublication } from '../../../../../lib/collecte/fiches'

// Agent de collecte : publier une fiche ou un lot (seules les fiches « Prêtes » passent).
export const maxDuration = 60
const MAX_LOT = 50

export async function POST(request: Request) {
  const acces = await verifierAdmin(request)
  if (!acces.ok) return NextResponse.json({ error: 'Non autorisé' }, { status: 401 })
  const brut: unknown = await request.json().catch(() => null)
  const ids = typeof brut === 'object' && brut !== null && Array.isArray((brut as { ids?: unknown }).ids)
    ? ((brut as { ids: unknown[] }).ids.filter((v): v is string => typeof v === 'string')).slice(0, MAX_LOT)
    : []
  if (!ids.length) return NextResponse.json({ error: 'Aucune fiche' }, { status: 400 })

  const admin = makeAdminClient()
  const resultats: ResultatPublication[] = []
  for (const id of ids) resultats.push(await publierFiche(admin, id, acces.userId))
  return NextResponse.json({ resultats })
}
