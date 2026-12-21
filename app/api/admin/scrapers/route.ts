import { NextResponse } from 'next/server'
import { makeAdminClient, verifierAdmin } from '../../../../lib/adminAuth'

// Admin › Import et scrapers › État (Phase 2, 30 nov. 2026)
// GET  : chaque workflow GitHub Actions du dépôt avec son dernier passage, + ajouts des 24 h par source.
// POST : { fichier } → relance un scraper (workflow_dispatch). Réservé aux scrapers :
//        les tâches automatiques (newsletter, suppressions…) ne se lancent pas d'ici.
// Jeton : GITHUB_ACTIONS_TOKEN (serveur uniquement, droits Actions sur BupMark/lotbo).

export const dynamic = 'force-dynamic'
export const maxDuration = 30

const DEPOT = 'BupMark/lotbo'
const API = `https://api.github.com/repos/${DEPOT}/actions`

type Categorie = 'scraper' | 'correction' | 'tache'

function categorie(fichier: string): Categorie {
  if (/scrap|import/.test(fichier)) return 'scraper'
  if (/regeocoder|completer|villes-infos/.test(fichier)) return 'correction'
  return 'tache'
}

// User-Agent obligatoire pour l'API GitHub : Node l'ajoutait tout seul sur Vercel,
// le fetch de Cloudflare Workers non (sinon GitHub répond 403).
function entetes(jeton: string): HeadersInit {
  return { 'User-Agent': 'lotbo-app', Authorization: `Bearer ${jeton}`, Accept: 'application/vnd.github+json', 'X-GitHub-Api-Version': '2022-11-28' }
}

interface Workflow { id: number; name: string; path: string; state: string }
interface Run { status: string; conclusion: string | null; created_at: string; updated_at: string; html_url: string; event: string }

export async function GET(request: Request) {
  const acces = await verifierAdmin(request)
  if (!acces.ok) return NextResponse.json({ error: 'Non autorisé' }, { status: 401 })
  const jeton = process.env.GITHUB_ACTIONS_TOKEN
  if (!jeton) return NextResponse.json({ error: 'GITHUB_ACTIONS_TOKEN manquant côté serveur' }, { status: 503 })

  const rep = await fetch(`${API}/workflows?per_page=100`, { headers: entetes(jeton), cache: 'no-store' })
  if (!rep.ok) return NextResponse.json({ error: `GitHub ${rep.status}` }, { status: 502 })
  const { workflows } = await rep.json() as { workflows: Workflow[] }

  const lignes = await Promise.all(workflows.map(async w => {
    const fichier = w.path.split('/').pop() ?? w.path
    const r = await fetch(`${API}/workflows/${w.id}/runs?per_page=1`, { headers: entetes(jeton), cache: 'no-store' })
    const dernier = r.ok ? ((await r.json()) as { workflow_runs: Run[] }).workflow_runs[0] ?? null : null
    return {
      fichier,
      nom: w.name,
      actif: w.state === 'active',
      categorie: categorie(fichier),
      dernier: dernier ? {
        etat: dernier.status === 'completed' ? (dernier.conclusion ?? 'inconnu') : dernier.status,
        le: dernier.created_at,
        duree_s: Math.max(0, Math.round((new Date(dernier.updated_at).getTime() - new Date(dernier.created_at).getTime()) / 1000)),
        declencheur: dernier.event,
        lien: dernier.html_url,
      } : null,
    }
  }))

  // Ajouts des dernières 24 h par source (base)
  const admin = makeAdminClient()
  const depuis = new Date(Date.now() - 24 * 3600 * 1000).toISOString()
  const parSource: Record<string, number> = {}
  for (let debut = 0; debut < 20000; debut += 1000) {
    const { data } = await admin.from('evenements').select('source').gte('created_at', depuis).range(debut, debut + 999)
    for (const e of (data ?? []) as { source: string | null }[]) {
      const s = e.source || 'formulaire'
      parSource[s] = (parSource[s] ?? 0) + 1
    }
    if (!data || data.length < 1000) break
  }

  return NextResponse.json({
    workflows: lignes.sort((a, b) => a.categorie.localeCompare(b.categorie) || a.nom.localeCompare(b.nom, 'fr')),
    ajouts24h: Object.entries(parSource).map(([source, nb]) => ({ source, nb })).sort((a, b) => b.nb - a.nb),
  })
}

export async function POST(request: Request) {
  const acces = await verifierAdmin(request)
  if (!acces.ok) return NextResponse.json({ error: 'Non autorisé' }, { status: 401 })
  const jeton = process.env.GITHUB_ACTIONS_TOKEN
  if (!jeton) return NextResponse.json({ error: 'GITHUB_ACTIONS_TOKEN manquant côté serveur' }, { status: 503 })

  const corps = await request.json().catch(() => ({})) as { fichier?: unknown }
  const fichier = typeof corps.fichier === 'string' ? corps.fichier : ''
  if (!/^[a-z0-9-]+\.ya?ml$/.test(fichier)) return NextResponse.json({ error: 'Fichier invalide' }, { status: 400 })
  if (categorie(fichier) !== 'scraper') return NextResponse.json({ error: 'Seuls les scrapers se lancent depuis l’admin' }, { status: 403 })

  const rep = await fetch(`${API}/workflows/${fichier}/dispatches`, {
    method: 'POST',
    headers: { ...entetes(jeton), 'Content-Type': 'application/json' },
    body: JSON.stringify({ ref: 'main' }),
  })
  if (rep.status !== 204) {
    const texte = await rep.text()
    return NextResponse.json({ error: `GitHub ${rep.status} : ${texte.slice(0, 200)}` }, { status: 502 })
  }
  return NextResponse.json({ ok: true })
}
