import { NextResponse } from 'next/server'
import { makeAdminClient, verifierAdmin } from '../../../../../../lib/adminAuth'

// Agent de collecte : décision humaine sur une tâche (avis juridique, règle 2.4).
// Chaque décision est enregistrée dans journal_admin : site, analyse, décision, auteur, date.

type Action = 'refuser' | 'scraper_demande' | 'verif_juridique' | 'terminer' | 'envoyee'

const EFFETS: Record<Exclude<Action, 'envoyee'>, { statut: string; decision: string | null }> = {
  refuser: { statut: 'terminee', decision: 'refusee' },
  scraper_demande: { statut: 'scraper_demande', decision: 'scraper_demande' },
  verif_juridique: { statut: 'verif_juridique', decision: null },
  terminer: { statut: 'terminee', decision: null },
}

export async function PATCH(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const acces = await verifierAdmin(request)
  if (!acces.ok) return NextResponse.json({ error: 'Non autorisé' }, { status: 401 })
  const { id } = await params
  const brut: unknown = await request.json().catch(() => null)
  const corps = (typeof brut === 'object' && brut !== null ? brut : {}) as { action?: Action; note?: unknown }
  const note = typeof corps.note === 'string' ? corps.note.trim().slice(0, 2000) : undefined

  const admin = makeAdminClient()
  const { data: tache } = await admin.from('collecte_taches').select('id, domaine, categorie_source, statut, analyse_ia, decision').eq('id', id).maybeSingle()
  if (!tache) return NextResponse.json({ error: 'Introuvable' }, { status: 404 })

  const maj: Record<string, unknown> = {}
  if (note !== undefined) maj.note = note || null
  if (corps.action === 'envoyee') maj.envoye_le = new Date().toISOString()
  else if (corps.action && corps.action in EFFETS) {
    const effet = EFFETS[corps.action]
    maj.statut = effet.statut
    if (effet.decision) maj.decision = effet.decision
    maj.decide_par = acces.userId
    maj.decide_le = new Date().toISOString()
  }
  if (!Object.keys(maj).length) return NextResponse.json({ error: 'Rien à faire' }, { status: 400 })

  const { error } = await admin.from('collecte_taches').update(maj).eq('id', id)
  if (error) return NextResponse.json({ error: 'Enregistrement impossible' }, { status: 500 })

  if (corps.action) {
    await admin.from('journal_admin').insert({
      acteur: acces.userId, origine: 'serveur', table_nom: 'collecte_taches', ligne_id: id, action: 'UPDATE',
      avant: { statut: tache.statut, decision: tache.decision },
      apres: { domaine: tache.domaine, categorie: tache.categorie_source, action: corps.action, analyse_ia: tache.analyse_ia, ...maj },
    })
  }
  return NextResponse.json({ success: true })
}
