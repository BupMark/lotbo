import { NextResponse } from 'next/server'
import { createClient } from '@supabase/supabase-js'

function makeAdminClient() {
  return createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_ROLE_KEY!,
    { auth: { autoRefreshToken: false, persistSession: false } }
  )
}

type Periode = 'jour' | 'semaine' | 'mois' | 'tous'
type Granularite = 'heure' | 'jour' | 'mois'

// Fenêtres de temps (heure du serveur, comme avant).
// - debut : début de la période en cours ; precedent : même durée, une période plus tôt
//   (comparaison « à la même heure la semaine dernière », pour ne pas comparer une semaine
//   entamée à une semaine entière) ; avantDebut : début de la période précédente entière,
//   pour la courbe de comparaison du graphique.
interface Fenetres {
  debut: string | null
  avantDebut: string | null
  avantFinComparable: string | null
  granularite: Granularite
  cases: Date[]          // début de chaque barre de la période en cours
  casesAvant: Date[]     // début de chaque barre de la période précédente (même nombre)
}

function calculerFenetres(periode: Periode): Fenetres {
  const now = new Date()
  if (periode === 'jour') {
    const debut = new Date(now); debut.setHours(0, 0, 0, 0)
    const avant = new Date(debut); avant.setDate(avant.getDate() - 1)
    const cases = Array.from({ length: 24 }, (_, h) => { const d = new Date(debut); d.setHours(h); return d })
    const casesAvant = Array.from({ length: 24 }, (_, h) => { const d = new Date(avant); d.setHours(h); return d })
    return { debut: debut.toISOString(), avantDebut: avant.toISOString(), avantFinComparable: new Date(now.getTime() - 86400000).toISOString(), granularite: 'heure', cases, casesAvant }
  }
  if (periode === 'semaine') {
    const debut = new Date(now); debut.setDate(now.getDate() - now.getDay()); debut.setHours(0, 0, 0, 0)
    const avant = new Date(debut); avant.setDate(avant.getDate() - 7)
    const cases = Array.from({ length: 7 }, (_, j) => { const d = new Date(debut); d.setDate(d.getDate() + j); return d })
    const casesAvant = Array.from({ length: 7 }, (_, j) => { const d = new Date(avant); d.setDate(d.getDate() + j); return d })
    return { debut: debut.toISOString(), avantDebut: avant.toISOString(), avantFinComparable: new Date(now.getTime() - 7 * 86400000).toISOString(), granularite: 'jour', cases, casesAvant }
  }
  if (periode === 'mois') {
    const debut = new Date(now.getFullYear(), now.getMonth(), 1)
    const avant = new Date(now.getFullYear(), now.getMonth() - 1, 1)
    const nbJours = new Date(now.getFullYear(), now.getMonth() + 1, 0).getDate()
    const cases = Array.from({ length: nbJours }, (_, j) => new Date(now.getFullYear(), now.getMonth(), j + 1))
    const casesAvant = Array.from({ length: nbJours }, (_, j) => new Date(now.getFullYear(), now.getMonth() - 1, j + 1))
    // Même moment le mois dernier (borné à la fin du mois dernier)
    const finComparable = new Date(Math.min(new Date(now.getFullYear(), now.getMonth() - 1, now.getDate(), now.getHours(), now.getMinutes()).getTime(), debut.getTime()))
    return { debut: debut.toISOString(), avantDebut: avant.toISOString(), avantFinComparable: finComparable.toISOString(), granularite: 'jour', cases, casesAvant }
  }
  // tous : 12 derniers mois, sans comparaison
  const cases = Array.from({ length: 12 }, (_, m) => new Date(now.getFullYear(), now.getMonth() - 11 + m, 1))
  return { debut: null, avantDebut: null, avantFinComparable: null, granularite: 'mois', cases, casesAvant: [] }
}

/** Index de la barre qui contient la date, ou -1. */
function indexCase(cases: Date[], date: Date, granularite: Granularite): number {
  if (cases.length === 0 || date < cases[0]) return -1
  const fin = (d: Date) => {
    const f = new Date(d)
    if (granularite === 'heure') f.setHours(f.getHours() + 1)
    else if (granularite === 'jour') f.setDate(f.getDate() + 1)
    else f.setMonth(f.getMonth() + 1)
    return f
  }
  for (let i = 0; i < cases.length; i++) if (date >= cases[i] && date < fin(cases[i])) return i
  return -1
}

interface Ligne { evenement_id: string; created_at: string; canal?: string | null }

export async function GET(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id: organisationId } = await params
  const url = new URL(request.url)
  const periode = (url.searchParams.get('periode') as Periode) ?? 'tous'
  if (!['jour', 'semaine', 'mois', 'tous'].includes(periode)) {
    return NextResponse.json({ error: 'Période invalide' }, { status: 400 })
  }
  const fen = calculerFenetres(periode)

  const auth = request.headers.get('authorization')
  if (!auth?.startsWith('Bearer ')) {
    return NextResponse.json({ error: 'Non autorisé' }, { status: 401 })
  }
  const bearerToken = auth.replace('Bearer ', '')

  const supabaseAnon = createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
  )
  const { data: { user } } = await supabaseAnon.auth.getUser(bearerToken)
  if (!user) return NextResponse.json({ error: 'Non autorisé' }, { status: 401 })

  const admin = makeAdminClient()

  const { data: org } = await admin
    .from('organisations')
    .select('id, owner_id')
    .eq('id', organisationId)
    .maybeSingle()

  if (!org) return NextResponse.json({ error: 'Organisation introuvable' }, { status: 404 })

  let autorise = org.owner_id === user.id
  if (!autorise) {
    const { data: membre } = await admin
      .from('organisation_membres')
      .select('role')
      .eq('org_id', organisationId)
      .eq('user_id', user.id)
      .maybeSingle()
    autorise = !!membre && ['owner', 'admin'].includes(membre.role)
  }
  if (!autorise) return NextResponse.json({ error: 'Accès refusé' }, { status: 403 })

  const vuesOrg = () => admin.from('vues_organisations').select('id', { count: 'exact', head: true }).eq('organisation_id', organisationId)
  const [{ count: nbVuesOrg }, { count: nbVuesOrgAvant }, { count: nbFollowers }] = await Promise.all([
    fen.debut ? vuesOrg().gte('created_at', fen.debut) : vuesOrg(),
    fen.avantDebut && fen.avantFinComparable
      ? vuesOrg().gte('created_at', fen.avantDebut).lt('created_at', fen.avantFinComparable)
      : Promise.resolve({ count: null }),
    admin.from('organisation_membres').select('user_id', { count: 'exact', head: true }).eq('org_id', organisationId).neq('role', 'owner'),
  ])

  const { data: evenements } = await admin
    .from('evenements')
    .select('id, titre')
    .eq('organisation_id', organisationId)
    .eq('statut', 'approuve')

  const evenementIds = (evenements ?? []).map(e => e.id)

  if (evenementIds.length === 0) {
    return NextResponse.json({
      periode,
      nb_vues_total: 0,
      nb_partages_total: 0,
      nb_favoris_total: 0,
      nb_participations_total: 0,
      nb_commentaires_total: 0,
      nb_vues_organisation: nbVuesOrg ?? 0,
      nb_followers: nbFollowers ?? 0,
      partages_par_canal: {},
      evenements: [],
      precedent: null,
      serie: null,
    })
  }

  // Toutes les lignes depuis le début de la période précédente (ou depuis toujours),
  // par pages de 1000 : la limite de lignes de Supabase couperait sinon les gros volumes.
  const depuis = fen.avantDebut
  const lire = async (table: string, colonnes: string): Promise<Ligne[]> => {
    const lignes: Ligne[] = []
    for (let page = 0; page < 100; page++) {
      let q = admin.from(table).select(colonnes).in('evenement_id', evenementIds).order('created_at', { ascending: true }).range(page * 1000, page * 1000 + 999)
      if (depuis) q = q.gte('created_at', depuis)
      const { data } = await q
      const rangees = (data ?? []) as unknown as Ligne[]
      lignes.push(...rangees)
      if (rangees.length < 1000) break
    }
    return lignes
  }

  const [vues, partages, favoris, participations, commentaires] = await Promise.all([
    lire('vues_evenements', 'evenement_id, created_at'),
    lire('partages_evenements', 'evenement_id, created_at, canal'),
    lire('favoris', 'evenement_id, created_at'),
    lire('participations', 'evenement_id, created_at'),
    lire('commentaires', 'evenement_id, created_at'),
  ])

  const debutMs = fen.debut ? new Date(fen.debut).getTime() : -Infinity
  const avantDebutMs = fen.avantDebut ? new Date(fen.avantDebut).getTime() : 0
  const avantFinMs = fen.avantFinComparable ? new Date(fen.avantFinComparable).getTime() : 0
  const enCours = (l: Ligne) => new Date(l.created_at).getTime() >= debutMs
  const comparable = (l: Ligne) => { const t = new Date(l.created_at).getTime(); return t >= avantDebutMs && t < avantFinMs }

  const vuesEnCours = vues.filter(enCours)
  const partagesEnCours = partages.filter(enCours)
  const favorisEnCours = favoris.filter(enCours)
  const participationsEnCours = participations.filter(enCours)
  const commentairesEnCours = commentaires.filter(enCours)

  const compterPar = (data: Ligne[]): Record<string, number> => {
    const compte: Record<string, number> = {}
    for (const row of data) compte[row.evenement_id] = (compte[row.evenement_id] ?? 0) + 1
    return compte
  }
  const vuesParEvenement = compterPar(vuesEnCours)
  const vuesAvantParEvenement = fen.debut ? compterPar(vues.filter(comparable)) : {}
  const partagesParEvenement = compterPar(partagesEnCours)
  const favorisParEvenement = compterPar(favorisEnCours)
  const participationsParEvenement = compterPar(participationsEnCours)
  const commentairesParEvenement = compterPar(commentairesEnCours)

  const partagesParCanal: Record<string, number> = {}
  for (const p of partagesEnCours) {
    const canal = p.canal || 'autre'
    partagesParCanal[canal] = (partagesParCanal[canal] ?? 0) + 1
  }

  const serie = (data: Ligne[], cases: Date[]): number[] => {
    const valeurs = cases.map(() => 0)
    for (const l of data) {
      const i = indexCase(cases, new Date(l.created_at), fen.granularite)
      if (i >= 0) valeurs[i]++
    }
    return valeurs
  }

  const evenementsAvecStats = (evenements ?? [])
    .map(e => ({
      id: e.id,
      titre: e.titre,
      vues: vuesParEvenement[e.id] ?? 0,
      vues_avant: fen.debut ? (vuesAvantParEvenement[e.id] ?? 0) : null,
      partages: partagesParEvenement[e.id] ?? 0,
      favoris: favorisParEvenement[e.id] ?? 0,
      participations: participationsParEvenement[e.id] ?? 0,
      commentaires: commentairesParEvenement[e.id] ?? 0,
    }))
    .sort((a, b) => b.vues - a.vues)

  return NextResponse.json({
    periode,
    nb_vues_total: vuesEnCours.length,
    nb_partages_total: partagesEnCours.length,
    nb_favoris_total: favorisEnCours.length,
    nb_participations_total: participationsEnCours.length,
    nb_commentaires_total: commentairesEnCours.length,
    nb_vues_organisation: nbVuesOrg ?? 0,
    nb_followers: nbFollowers ?? 0,
    partages_par_canal: partagesParCanal,
    evenements: evenementsAvecStats,
    precedent: fen.debut ? {
      nb_vues_total: vues.filter(comparable).length,
      nb_partages_total: partages.filter(comparable).length,
      nb_favoris_total: favoris.filter(comparable).length,
      nb_participations_total: participations.filter(comparable).length,
      nb_commentaires_total: commentaires.filter(comparable).length,
      nb_vues_organisation: nbVuesOrgAvant ?? 0,
    } : null,
    serie: {
      granularite: fen.granularite,
      cases: fen.cases.map(d => d.toISOString()),
      vues: serie(vues, fen.cases),
      vues_avant: fen.debut ? serie(vues, fen.casesAvant) : null,
      partages: serie(partages, fen.cases),
      favoris: serie(favoris, fen.cases),
      participations: serie(participations, fen.cases),
    },
  })
}
