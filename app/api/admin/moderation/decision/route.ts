import { NextResponse } from 'next/server'
import { makeAdminClient, verifierAdmin } from '../../../../../lib/adminAuth'
import { getTraductions, type Langue } from '../../../../../lib/i18n'
import {
  MOTIFS_MODERATION, notifierDecisionModeration,
  type DecisionModeration, type DureeModeration, type MotifModeration,
} from '../../../../../lib/moderation'

// N° 15 : notifier l'auteur d'un événement refusé ou mis hors ligne (motif, durée, recours).
// Le serveur trouve lui-même le destinataire ; le navigateur ne choisit ni la personne ni le texte.
// POST { evenementId, decision: 'refuse' | 'hors_ligne' | 'maintenu', motif, precision?, signalantId? }
// 'maintenu' (signalement sans suite) : seule la personne qui a signalé est prévenue.
// signalantId : la personne qui a signalé reçoit seulement « Ton signalement a été traité ».

export async function POST(request: Request) {
  const acces = await verifierAdmin(request)
  if (!acces.ok) return NextResponse.json({ error: 'Non autorisé' }, { status: 401 })
  const corps = (await request.json().catch(() => null)) as Record<string, unknown> | null
  const decision = corps?.decision === 'refuse' ? 'refuse' : corps?.decision === 'hors_ligne' ? 'hors_ligne' : corps?.decision === 'maintenu' ? 'maintenu' : null
  const motif = (MOTIFS_MODERATION as readonly string[]).includes(String(corps?.motif)) ? corps?.motif as MotifModeration : null
  if (typeof corps?.evenementId !== 'string' || !decision || (!motif && decision !== 'maintenu')) return NextResponse.json({ error: 'REQUETE' }, { status: 400 })

  const db = makeAdminClient()
  const { data: ev } = await db.from('evenements').select('id, titre, user_id').eq('id', corps.evenementId).maybeSingle()
  if (!ev) return NextResponse.json({ error: 'INTROUVABLE' }, { status: 404 })

  if (ev.user_id && motif && decision !== 'maintenu') {
    const duree: DureeModeration = { type: 'correction' }
    await notifierDecisionModeration(db, {
      destinataire: ev.user_id as string, objet: 'evenement', objetId: ev.id as string, decision: decision as DecisionModeration,
      titreObjet: ev.titre as string, motif, precision: typeof corps.precision === 'string' ? corps.precision : null,
      duree, lien: `/evenement/${ev.id as string}/modifier`, acteur: acces.userId,
    })
  }

  if (typeof corps.signalantId === 'string' && corps.signalantId !== ev.user_id) {
    const { data: p } = await db.from('profiles').select('langue_preference').eq('id', corps.signalantId).maybeSingle()
    const l = (p as { langue_preference: string | null } | null)?.langue_preference ?? 'fr'
    const t = getTraductions((['fr', 'en', 'es', 'pt', 'ht'].includes(l) ? l : 'fr') as Langue).moderation as { signalementTraiteTitre: string; signalementTraite: string }
    await db.from('notifications').insert({ user_id: corps.signalantId, type: 'moderation', lu: false, titre: t.signalementTraiteTitre, message: t.signalementTraite, lien: null })
  }
  return NextResponse.json({ ok: true })
}
