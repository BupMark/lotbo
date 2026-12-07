import { NextResponse } from 'next/server'
import { makeAdminClient, verifierAdmin } from '../../../../lib/adminAuth'
import { MOTIFS_MODERATION, notifierDecisionModeration, type MotifModeration } from '../../../../lib/moderation'

// Admin › Organisations (Phase 2, 30 nov. 2026)
// GET : toutes les organisations, avec leur nombre d'événements et le nom du propriétaire.
// PATCH : vérifier / retirer la vérification / suspendre / réactiver.

export const dynamic = 'force-dynamic'

interface LigneOrg {
  id: string
  slug: string | null
  nom: string
  ville: string | null
  pays: string | null
  verified: boolean | null
  suspendue: boolean | null
  suspendue_raison: string | null
  owner_id: string | null
  logo_url: string | null
}

export async function GET(request: Request) {
  const acces = await verifierAdmin(request)
  if (!acces.ok) return NextResponse.json({ error: 'Non autorisé' }, { status: 401 })
  const admin = makeAdminClient()

  const { data: orgs, error } = await admin
    .from('organisations')
    .select('id, slug, nom, ville, pays, verified, suspendue, suspendue_raison, owner_id, logo_url')
    .order('nom', { ascending: true })
    .limit(2000)
  if (error) return NextResponse.json({ error: error.message }, { status: 500 })
  const liste = (orgs ?? []) as LigneOrg[]

  // Nombre d'événements par organisation (par pages de 1 000)
  const nbParOrg: Record<string, number> = {}
  for (let debut = 0; debut < 20000; debut += 1000) {
    const { data } = await admin
      .from('evenements')
      .select('organisation_id')
      .not('organisation_id', 'is', null)
      .range(debut, debut + 999)
    const lot = (data ?? []) as { organisation_id: string }[]
    for (const e of lot) nbParOrg[e.organisation_id] = (nbParOrg[e.organisation_id] ?? 0) + 1
    if (lot.length < 1000) break
  }

  // Nom des propriétaires
  const ids = [...new Set(liste.map(o => o.owner_id).filter((x): x is string => !!x))]
  const noms: Record<string, string> = {}
  for (let i = 0; i < ids.length; i += 200) {
    const { data } = await admin.from('profiles').select('id, nom').in('id', ids.slice(i, i + 200))
    for (const p of (data ?? []) as { id: string; nom: string | null }[]) if (p.nom) noms[p.id] = p.nom
  }

  return NextResponse.json({
    organisations: liste.map(o => ({
      ...o,
      verified: !!o.verified,
      suspendue: !!o.suspendue,
      nb_evenements: nbParOrg[o.id] ?? 0,
      proprietaire: o.owner_id ? (noms[o.owner_id] ?? null) : null,
    })),
  })
}

type Action = 'verifier' | 'retirer_verification' | 'suspendre' | 'reactiver'

export async function PATCH(request: Request) {
  const acces = await verifierAdmin(request)
  if (!acces.ok) return NextResponse.json({ error: 'Non autorisé' }, { status: 401 })

  let corps: unknown
  try { corps = await request.json() } catch { return NextResponse.json({ error: 'Corps invalide' }, { status: 400 }) }
  const { id, action, motif, precision } = (corps ?? {}) as { id?: unknown; action?: unknown; motif?: unknown; precision?: unknown }
  const actions: Action[] = ['verifier', 'retirer_verification', 'suspendre', 'reactiver']
  if (typeof id !== 'string' || typeof action !== 'string' || !actions.includes(action as Action)) {
    return NextResponse.json({ error: 'Paramètres invalides' }, { status: 400 })
  }

  const maj: Record<string, unknown> =
    // Choix manuel conservé par le calcul de la nuit (7 déc. 2026)
    action === 'verifier' ? { verified: true, verifie_manuellement: true }
    : action === 'retirer_verification' ? { verified: false, verifie_manuellement: false }
    : action === 'suspendre' ? { suspendue: true, suspendue_le: new Date().toISOString(), suspendue_raison: 'admin' }
    : { suspendue: false, suspendue_le: null, suspendue_raison: null }

  const admin = makeAdminClient()
  const { error } = await admin.from('organisations').update(maj).eq('id', id)
  if (error) return NextResponse.json({ error: error.message }, { status: 500 })

  // N° 15 : le propriétaire est prévenu (motif, durée, recours) ; le signalant n'est jamais nommé
  if (action === 'suspendre') {
    const { data: org } = await admin.from('organisations').select('nom, slug, owner_id').eq('id', id).maybeSingle()
    if (org?.owner_id) {
      await notifierDecisionModeration(admin, {
        destinataire: org.owner_id as string, objet: 'organisation', objetId: id, decision: 'suspendu',
        titreObjet: org.nom as string, motif: (MOTIFS_MODERATION as readonly string[]).includes(String(motif)) ? motif as MotifModeration : 'autre',
        precision: typeof precision === 'string' ? precision : null, duree: { type: 'definitive' },
        lien: `/organisation/${org.slug as string}`, acteur: acces.userId,
      })
    }
  }
  return NextResponse.json({ ok: true })
}
