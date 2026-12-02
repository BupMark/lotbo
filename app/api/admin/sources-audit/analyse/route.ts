import { NextResponse } from 'next/server'
import { verifierAdmin } from '../../../../../lib/adminAuth'
import { analyserSite } from '../../../../../lib/collecte/analyseSite'
import { domaineDe } from '../../../../../lib/collecte/sources'

// Analyse préliminaire IA d'une source (robots.txt + conditions d'utilisation seulement).
// Résultat affiché à l'admin, jamais enregistré comme décision : l'analyse IA n'est pas un avis juridique.

export const maxDuration = 60

export async function POST(request: Request) {
  const acces = await verifierAdmin(request)
  if (!acces.ok) return NextResponse.json({ error: 'Non autorisé' }, { status: 401 })
  const c = await request.json().catch(() => null) as { site?: string } | null
  const domaine = typeof c?.site === 'string' ? domaineDe(/^https?:\/\//i.test(c.site) ? c.site : `https://${c.site}`) : null
  if (!domaine) return NextResponse.json({ error: 'Site manquant' }, { status: 400 })
  // Jamais d'adresse IP ni de nom interne (la lecture se fait depuis le serveur)
  if (/^[\d.]+$/.test(domaine) || domaine.includes(':') || /(^|\.)(localhost|local|internal)$/.test(domaine)) {
    return NextResponse.json({ error: 'Site invalide' }, { status: 400 })
  }
  const r = await analyserSite(domaine)
  return NextResponse.json({ domaine, interdit: r.categorie === 'C', analyse: r.analyse })
}
