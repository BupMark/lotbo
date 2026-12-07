import { NextResponse } from 'next/server'
import { makeAdminClient, verifierAdmin } from '../../../../lib/adminAuth'

// Admin › Modération › Avis : signalements à traiter (délai 72 h) et décision.
// GET → { signalements }   ·   PATCH { avisId, cible, decision: 'retire' | 'garde' }
// « retire » : avis → suppression douce (effacement à 90 jours) ; réponse → effacée. L'auteur est prévenu,
// le signalant n'est jamais nommé.

export interface SignalementAvisAdmin {
  avis_id: string
  cible: 'avis' | 'reponse'
  motifs: string[]
  details: string[]
  nb: number
  par_organisation: boolean
  premier_le: string
  note: number
  texte: string | null
  reponse_texte: string | null
  auteur: string
  organisation: { nom: string; slug: string }
}

export async function GET(request: Request) {
  const acces = await verifierAdmin(request)
  if (!acces.ok) return NextResponse.json({ error: 'Non autorisé' }, { status: 401 })
  const db = makeAdminClient()
  const { data } = await db.from('avis_organisations_signalements')
    .select('avis_id, cible, motif, detail, par_organisation, created_at, avis_organisations(note, texte, reponse_texte, user_id, supprime_le, organisations(nom, slug))')
    .is('traite_le', null).order('created_at', { ascending: true }).limit(500)
  type Brut = {
    avis_id: string; cible: 'avis' | 'reponse'; motif: string; detail: string | null; par_organisation: boolean; created_at: string
    avis_organisations: { note: number; texte: string | null; reponse_texte: string | null; user_id: string; supprime_le: string | null; organisations: { nom: string; slug: string } | null } | null
  }
  const groupes = new Map<string, SignalementAvisAdmin & { user_id: string }>()
  for (const s of (data ?? []) as unknown as Brut[]) {
    const a = s.avis_organisations
    if (!a || a.supprime_le) continue
    const cle = `${s.avis_id}:${s.cible}`
    const g = groupes.get(cle)
    if (g) {
      g.nb++; g.par_organisation ||= s.par_organisation
      if (!g.motifs.includes(s.motif)) g.motifs.push(s.motif)
      if (s.detail) g.details.push(s.detail)
    } else {
      groupes.set(cle, {
        avis_id: s.avis_id, cible: s.cible, motifs: [s.motif], details: s.detail ? [s.detail] : [], nb: 1,
        par_organisation: s.par_organisation, premier_le: s.created_at, note: a.note, texte: a.texte,
        reponse_texte: a.reponse_texte, auteur: '', user_id: a.user_id, organisation: a.organisations ?? { nom: '?', slug: '' },
      })
    }
  }
  const liste = [...groupes.values()]
  const ids = [...new Set(liste.map(g => g.user_id))]
  const { data: profils } = ids.length ? await db.from('profiles').select('id, nom').in('id', ids) : { data: [] }
  const noms = new Map(((profils ?? []) as { id: string; nom: string | null }[]).map(p => [p.id, p.nom ?? '']))
  const signalements: SignalementAvisAdmin[] = liste.map(({ user_id, ...g }) => ({ ...g, auteur: noms.get(user_id) ?? '' }))
  return NextResponse.json({ signalements })
}

export async function PATCH(request: Request) {
  const acces = await verifierAdmin(request)
  if (!acces.ok) return NextResponse.json({ error: 'Non autorisé' }, { status: 401 })
  const corps = (await request.json().catch(() => null)) as { avisId?: unknown; cible?: unknown; decision?: unknown } | null
  const decision = corps?.decision === 'retire' ? 'retire' : corps?.decision === 'garde' ? 'garde' : null
  const cible = corps?.cible === 'reponse' ? 'reponse' : 'avis'
  if (typeof corps?.avisId !== 'string' || !decision) return NextResponse.json({ error: 'REQUETE' }, { status: 400 })
  const db = makeAdminClient()
  const maintenant = new Date().toISOString()

  const { data: avis } = await db.from('avis_organisations').select('user_id, reponse_par, organisations(nom)').eq('id', corps.avisId).maybeSingle()
  if (!avis) return NextResponse.json({ error: 'INTROUVABLE' }, { status: 404 })

  if (decision === 'retire') {
    const maj = cible === 'avis'
      ? { supprime_le: maintenant, supprime_motif: 'moderation' }
      : { reponse_texte: null, reponse_le: null, reponse_par: null }
    const { error } = await db.from('avis_organisations').update(maj).eq('id', corps.avisId)
    if (error) return NextResponse.json({ error: 'ENREGISTREMENT' }, { status: 500 })
    const destinataire = cible === 'avis' ? avis.user_id as string : avis.reponse_par as string | null
    const org = (avis.organisations as unknown as { nom: string } | null)?.nom ?? ''
    if (destinataire) {
      await db.from('notifications').insert({
        user_id: destinataire, type: 'moderation_avis', lu: false,
        titre: cible === 'avis' ? `Ton avis sur ${org} a été retiré` : `Ta réponse à un avis sur ${org} a été retirée`,
        message: 'Il ne respectait pas les règles des avis LOTBO. Pour contester cette décision : contact@lotbo.app (30 jours).',
        lien: '/cgu',
      })
    }
  }
  await db.from('avis_organisations_signalements')
    .update({ traite_le: maintenant, decision, traite_par: acces.userId })
    .eq('avis_id', corps.avisId).eq('cible', cible).is('traite_le', null)
  return NextResponse.json({ ok: true })
}
