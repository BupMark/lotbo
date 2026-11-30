import { NextResponse } from 'next/server'
import { makeAdminClient, verifierAdmin } from '../../../../lib/adminAuth'

// Admin › Événements › Doublons (Phase 2, 30 nov. 2026)
// GET  : groupes d'événements à venir au titre très proche, le même jour, à moins de 2 km.
// POST : { action: 'fusionner', garde, autres[] } → fusionner_evenements()
//        { action: 'ignorer', ids[] }            → doublons_ignores (paires)

export const dynamic = 'force-dynamic'
export const maxDuration = 60

interface Ev {
  id: string
  titre: string
  date_debut: string
  latitude: number | null
  longitude: number | null
  ville: string | null
  source: string | null
  statut: string
  created_at: string
  image_url: string | null
  nb_participants: number | null
  heure_debut: string | null
}

const MOTS_VIDES = new Set(['de', 'du', 'des', 'la', 'le', 'les', 'l', 'd', 'et', 'a', 'au', 'aux', 'en', 'the', 'of', 'and', 'vs', 'v', 'y', 'el', 'los', 'las', 'del'])

function mots(titre: string): Set<string> {
  const propre = titre.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '')
    .replace(/[^\p{L}\p{N}\s]/gu, ' ')
  return new Set(propre.split(/\s+/).filter(m => m.length > 1 && !MOTS_VIDES.has(m)))
}

function proches(a: Set<string>, b: Set<string>): boolean {
  if (a.size === 0 || b.size === 0) return false
  let communs = 0
  for (const m of a) if (b.has(m)) communs++
  const union = a.size + b.size - communs
  const petit = Math.min(a.size, b.size)
  return communs / union >= 0.6 || (petit >= 2 && communs === petit)
}

function km(a: Ev, b: Ev): number | null {
  if (a.latitude === null || a.longitude === null || b.latitude === null || b.longitude === null) return null
  const r = Math.PI / 180
  const x = (b.longitude - a.longitude) * r * Math.cos(((a.latitude + b.latitude) / 2) * r)
  const y = (b.latitude - a.latitude) * r
  return Math.sqrt(x * x + y * y) * 6371
}

export async function GET(request: Request) {
  const acces = await verifierAdmin(request)
  if (!acces.ok) return NextResponse.json({ error: 'Non autorisé' }, { status: 401 })
  const admin = makeAdminClient()
  const aujourdhui = new Date().toISOString().slice(0, 10)

  const evs: Ev[] = []
  for (let debut = 0; debut < 40000; debut += 1000) {
    const { data, error } = await admin.from('evenements')
      .select('id, titre, date_debut, latitude, longitude, ville, source, statut, created_at, image_url, nb_participants, heure_debut')
      .in('statut', ['approuve', 'en_attente'])
      .gte('date_debut', aujourdhui)
      .is('parent_id', null)
      .or('est_recurrent.is.null,est_recurrent.eq.false')
      .order('id')
      .range(debut, debut + 999)
    if (error) return NextResponse.json({ error: error.message }, { status: 500 })
    evs.push(...((data ?? []) as Ev[]))
    if (!data || data.length < 1000) break
  }

  const { data: ignores } = await admin.from('doublons_ignores').select('evenement_a, evenement_b').limit(2000)
  const ignorees = new Set((ignores ?? []).map(i => `${i.evenement_a}|${i.evenement_b}`))
  const paire = (a: string, b: string) => (a < b ? `${a}|${b}` : `${b}|${a}`)

  // Regroupement par jour, puis comparaison deux à deux (union-find)
  const parJour = new Map<string, Ev[]>()
  for (const e of evs) {
    if (!e.titre || !e.date_debut) continue
    const l = parJour.get(e.date_debut) ?? []
    l.push(e)
    parJour.set(e.date_debut, l)
  }
  const parent = new Map<string, string>()
  const racine = (x: string): string => { let r = x; while (parent.get(r) && parent.get(r) !== r) r = parent.get(r)!; parent.set(x, r); return r }
  const distances = new Map<string, number>()
  for (const liste of parJour.values()) {
    if (liste.length < 2) continue
    const mm = liste.map(e => mots(e.titre))
    for (let i = 0; i < liste.length; i++) {
      for (let j = i + 1; j < liste.length; j++) {
        const d = km(liste[i], liste[j])
        if (d === null || d > 2) continue
        if (!proches(mm[i], mm[j])) continue
        // Deux séances le même jour à des heures différentes ne sont pas des doublons
        const hi = liste[i].heure_debut?.slice(0, 5), hj = liste[j].heure_debut?.slice(0, 5)
        if (hi && hj && hi !== hj) continue
        if (ignorees.has(paire(liste[i].id, liste[j].id))) continue
        parent.set(liste[i].id, racine(liste[i].id))
        parent.set(liste[j].id, racine(liste[j].id))
        parent.set(racine(liste[j].id), racine(liste[i].id))
        distances.set(paire(liste[i].id, liste[j].id), d)
      }
    }
  }
  const groupesMap = new Map<string, Ev[]>()
  const parId = new Map(evs.map(e => [e.id, e]))
  for (const id of parent.keys()) {
    const r = racine(id)
    const l = groupesMap.get(r) ?? []
    l.push(parId.get(id)!)
    groupesMap.set(r, l)
  }

  // Favoris par événement concerné (pour proposer celui à garder)
  const ids = [...parent.keys()]
  const favoris: Record<string, number> = {}
  for (let i = 0; i < ids.length; i += 300) {
    const { data } = await admin.from('favoris').select('evenement_id').in('evenement_id', ids.slice(i, i + 300)).limit(5000)
    for (const f of (data ?? []) as { evenement_id: string }[]) favoris[f.evenement_id] = (favoris[f.evenement_id] ?? 0) + 1
  }
  const score = (e: Ev) => (favoris[e.id] ?? 0) * 10 + (e.nb_participants ?? 0) * 10
    + (e.image_url ? 3 : 0) + (e.statut === 'approuve' ? 2 : 0) + (e.source === 'scan_publie' || !e.source ? 1 : 0)

  const groupes = [...groupesMap.values()]
    .map(g => {
      const tries = [...g].sort((a, b) => score(b) - score(a) || a.created_at.localeCompare(b.created_at))
      return {
        date: tries[0].date_debut,
        ville: tries.find(e => e.ville)?.ville ?? null,
        garde_propose: tries[0].id,
        evenements: tries.map(e => ({
          id: e.id, titre: e.titre, source: e.source, statut: e.statut, ville: e.ville, heure: e.heure_debut,
          image: !!e.image_url, favoris: favoris[e.id] ?? 0, participants: e.nb_participants ?? 0, cree_le: e.created_at,
        })),
      }
    })
    .sort((a, b) => a.date.localeCompare(b.date))

  return NextResponse.json({ analyses: evs.length, groupes: groupes.slice(0, 300), total: groupes.length })
}

export async function POST(request: Request) {
  const acces = await verifierAdmin(request)
  if (!acces.ok) return NextResponse.json({ error: 'Non autorisé' }, { status: 401 })
  let corps: unknown
  try { corps = await request.json() } catch { return NextResponse.json({ error: 'Corps invalide' }, { status: 400 }) }
  const c = (corps ?? {}) as { action?: unknown; garde?: unknown; autres?: unknown; ids?: unknown }
  const estUuid = (x: unknown): x is string => typeof x === 'string' && /^[0-9a-f-]{36}$/i.test(x)
  const admin = makeAdminClient()

  if (c.action === 'fusionner') {
    const autres = Array.isArray(c.autres) ? c.autres.filter(estUuid) : []
    if (!estUuid(c.garde) || autres.length === 0) return NextResponse.json({ error: 'Paramètres invalides' }, { status: 400 })
    const { data, error } = await admin.rpc('fusionner_evenements', { p_garde: c.garde, p_autres: autres })
    if (error) return NextResponse.json({ error: error.message }, { status: 500 })
    return NextResponse.json({ ok: true, fusionnes: data })
  }

  if (c.action === 'ignorer') {
    const ids = Array.isArray(c.ids) ? [...new Set(c.ids.filter(estUuid))] : []
    if (ids.length < 2) return NextResponse.json({ error: 'Paramètres invalides' }, { status: 400 })
    const lignes: { evenement_a: string; evenement_b: string; marque_par: string }[] = []
    for (let i = 0; i < ids.length; i++) for (let j = i + 1; j < ids.length; j++) {
      const [a, b] = ids[i] < ids[j] ? [ids[i], ids[j]] : [ids[j], ids[i]]
      lignes.push({ evenement_a: a, evenement_b: b, marque_par: acces.userId })
    }
    const { error } = await admin.from('doublons_ignores').upsert(lignes, { onConflict: 'evenement_a,evenement_b', ignoreDuplicates: true })
    if (error) return NextResponse.json({ error: error.message }, { status: 500 })
    return NextResponse.json({ ok: true })
  }

  return NextResponse.json({ error: 'Action inconnue' }, { status: 400 })
}
