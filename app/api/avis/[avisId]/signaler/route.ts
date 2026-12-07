import { NextResponse } from 'next/server'
import { makeAdminClient, verifierUtilisateurConnecte } from '../../../../../lib/adminAuth'
import { roleGestion } from '../../../../../lib/organisation/droits'
import { MOTIFS_SIGNALEMENT_AVIS, type MotifSignalementAvis } from '../../../../../lib/avisOrganisations'

// Signaler un avis ou la réponse de l'organisation (membres connectés et organisation concernée).
// POST { cible: 'avis' | 'reponse', motif, detail? }. Traité par l'admin sous 72 h (Admin › Modération › Avis).

export async function POST(request: Request, { params }: { params: Promise<{ avisId: string }> }) {
  const { avisId } = await params
  const acces = await verifierUtilisateurConnecte(request)
  if (!acces.ok || !acces.userId) return NextResponse.json({ error: 'CONNEXION' }, { status: 401 })
  const corps = (await request.json().catch(() => null)) as { cible?: unknown; motif?: unknown; detail?: unknown } | null
  const cible = corps?.cible === 'reponse' ? 'reponse' : 'avis'
  const motif = (MOTIFS_SIGNALEMENT_AVIS as readonly string[]).includes(String(corps?.motif)) ? corps?.motif as MotifSignalementAvis : null
  if (!motif) return NextResponse.json({ error: 'MOTIF' }, { status: 400 })
  const detail = typeof corps?.detail === 'string' ? corps.detail.trim().slice(0, 500) || null : null

  const db = makeAdminClient()
  const { data: avis } = await db.from('avis_organisations').select('organisation_id, reponse_texte').eq('id', avisId).is('supprime_le', null).maybeSingle()
  if (!avis) return NextResponse.json({ error: 'INTROUVABLE' }, { status: 404 })
  if (cible === 'reponse' && !avis.reponse_texte) return NextResponse.json({ error: 'INTROUVABLE' }, { status: 404 })
  const parOrganisation = !!(await roleGestion(db, avis.organisation_id as string, acces.userId))

  const { error } = await db.from('avis_organisations_signalements').upsert(
    { avis_id: avisId, cible, signale_par: acces.userId, par_organisation: parOrganisation, motif, detail },
    { onConflict: 'avis_id,cible,signale_par', ignoreDuplicates: true },
  )
  if (error) return NextResponse.json({ error: 'ENREGISTREMENT' }, { status: 500 })
  return NextResponse.json({ ok: true })
}
