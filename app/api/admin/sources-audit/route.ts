import { NextResponse } from 'next/server'
import { makeAdminClient, verifierAdmin } from '../../../../lib/adminAuth'

// T-JURIDIQUE-5 — audit des sources (table sources_reglages) : liste et décision.
// La décision est seulement marquée (aucun scraper n'est bloqué) ; chaque changement de statut
// ou d'indexation est journalisé par le déclencheur journaliser_action (journal_admin).

const STATUTS = ['a_faire', 'conforme', 'a_risque', 'interdite'] as const
type Statut = typeof STATUTS[number]

export interface SourceAudit {
  source: string
  nom: string | null
  site: string | null
  cgu_url: string | null
  robots_url: string | null
  audit_statut: Statut
  audit_note: string | null
  audit_le: string | null
  indexation_interdite: boolean
  modifie_le: string
  evenements: number
}

export async function GET(request: Request) {
  const acces = await verifierAdmin(request)
  if (!acces.ok) return NextResponse.json({ error: 'Non autorisé' }, { status: 401 })
  const admin = makeAdminClient()
  // Compteur du sous-menu : sources encore à auditer
  if (new URL(request.url).searchParams.get('compteur') === '1') {
    const { count } = await admin.from('sources_reglages').select('source', { count: 'exact', head: true }).eq('audit_statut', 'a_faire')
    return NextResponse.json({ a_faire: count ?? 0 })
  }
  const { data, error } = await admin.from('sources_reglages')
    .select('source, nom, site, cgu_url, robots_url, audit_statut, audit_note, audit_le, indexation_interdite, modifie_le')
    .order('source').limit(500)
  if (error) return NextResponse.json({ error: 'Lecture impossible' }, { status: 500 })
  const lignes = (data ?? []) as Omit<SourceAudit, 'evenements'>[]
  const comptes = await Promise.all(lignes.map(l =>
    admin.from('evenements').select('id', { count: 'exact', head: true }).eq('source', l.source).then(r => r.count ?? 0)))
  const sources: SourceAudit[] = lignes.map((l, i) => ({ ...l, evenements: comptes[i] }))
  sources.sort((a, b) => b.evenements - a.evenements)
  return NextResponse.json({ sources })
}

interface Corps {
  source?: string
  cgu_url?: string | null
  robots_url?: string | null
  audit_statut?: string
  audit_note?: string | null
  indexation_interdite?: boolean
}

const url = (v: unknown): string | null => {
  if (typeof v !== 'string' || !v.trim()) return null
  const s = v.trim().slice(0, 500)
  return /^https?:\/\//i.test(s) ? s : null
}

export async function PATCH(request: Request) {
  const acces = await verifierAdmin(request)
  if (!acces.ok) return NextResponse.json({ error: 'Non autorisé' }, { status: 401 })
  const c = await request.json().catch(() => null) as Corps | null
  if (!c?.source || typeof c.source !== 'string') return NextResponse.json({ error: 'Source manquante' }, { status: 400 })
  if (!STATUTS.includes(c.audit_statut as Statut)) return NextResponse.json({ error: 'Statut inconnu' }, { status: 400 })

  const maj = {
    cgu_url: url(c.cgu_url),
    robots_url: url(c.robots_url),
    audit_statut: c.audit_statut as Statut,
    audit_note: typeof c.audit_note === 'string' ? c.audit_note.trim().slice(0, 4000) || null : null,
    indexation_interdite: c.indexation_interdite === true,
    audit_le: c.audit_statut === 'a_faire' ? null : new Date().toISOString(),
  }
  const { data, error } = await makeAdminClient().from('sources_reglages').update(maj).eq('source', c.source)
    .select('source, nom, site, cgu_url, robots_url, audit_statut, audit_note, audit_le, indexation_interdite, modifie_le').maybeSingle()
  if (error) return NextResponse.json({ error: 'Enregistrement impossible' }, { status: 500 })
  if (!data) return NextResponse.json({ error: 'Source introuvable' }, { status: 404 })
  return NextResponse.json({ source: data })
}
