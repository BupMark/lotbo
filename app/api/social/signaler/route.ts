import { NextResponse } from 'next/server'
import { contexteSocial } from '../../../../lib/socialServeur'
import { CIBLES_SOCIALES, MOTIFS_SIGNALEMENT_SOCIAL, type CibleSociale } from '../../../../lib/social'

// Signaler un profil, une félicitation reçue ou une relation de suivi (n° 16).
// POST { cible_type, cible_id, motif, detail? }. Va dans la file Admin › Modération › Signalements.
// L'identité de la personne qui signale n'est jamais communiquée à la personne visée.

export async function POST(request: Request) {
  const ctx = await contexteSocial(request)
  if (!ctx.ok) return ctx.reponse
  const { db, userId } = ctx
  const corps = (await request.json().catch(() => null)) as { cible_type?: unknown; cible_id?: unknown; motif?: unknown; detail?: unknown } | null
  const cibleType = (CIBLES_SOCIALES as readonly string[]).includes(String(corps?.cible_type)) ? corps?.cible_type as CibleSociale : null
  const cibleId = typeof corps?.cible_id === 'string' ? corps.cible_id : ''
  const motif = (MOTIFS_SIGNALEMENT_SOCIAL as readonly string[]).includes(String(corps?.motif)) ? String(corps?.motif) : null
  if (!cibleType || !cibleId || !motif) return NextResponse.json({ error: 'REQUETE' }, { status: 400 })
  const detail = typeof corps?.detail === 'string' ? corps.detail.trim().slice(0, 500) : ''

  // La cible doit exister et concerner la personne qui signale (félicitation reçue, suivi qui la concerne)
  if (cibleType === 'profil') {
    if (cibleId === userId) return NextResponse.json({ error: 'SOI' }, { status: 400 })
    const { data } = await db.from('profiles').select('id').eq('id', cibleId).maybeSingle()
    if (!data) return NextResponse.json({ error: 'INTROUVABLE' }, { status: 404 })
  } else if (cibleType === 'felicitation') {
    const { data } = await db.from('felicitations').select('id').eq('id', cibleId).eq('destinataire_id', userId).maybeSingle()
    if (!data) return NextResponse.json({ error: 'INTROUVABLE' }, { status: 404 })
  } else {
    const { data } = await db.from('suivis_utilisateurs').select('id').eq('id', cibleId)
      .or(`suiveur_id.eq.${userId},suivi_id.eq.${userId}`).maybeSingle()
    if (!data) return NextResponse.json({ error: 'INTROUVABLE' }, { status: 404 })
  }

  // Un seul signalement ouvert par personne et par cible
  const { count } = await db.from('signalements').select('id', { count: 'exact', head: true })
    .eq('user_id', userId).eq('cible_type', cibleType).eq('cible_id', cibleId).is('traite_le', null)
  if ((count ?? 0) > 0) return NextResponse.json({ ok: true })

  const { error } = await db.from('signalements').insert({
    cible_type: cibleType, cible_id: cibleId, user_id: userId,
    raison: detail ? `${motif} : ${detail}` : motif,
  })
  if (error) return NextResponse.json({ error: 'ENREGISTREMENT' }, { status: 500 })
  return NextResponse.json({ ok: true })
}
