import { normaliserVille } from '../../lib/normalisation'
import { BASE, lireParPages, lireTable, reponsePlan, type EntreePlan } from '../../lib/planDuSite'

// 19 déc. 2026 — Plan du site des villes : toutes les villes qui ont au moins un événement
// approuvé (leur page /ville/[nom] existe et est indexable), plus celles qui ont une fiche
// villes_infos. Avant, seules les ~230 villes à fiche étaient listées sur ~2 600.
//
// Lire la colonne « ville » de tous les événements approuvés (~45 000 lignes, 9 requêtes) coûte
// plus cher que le plan principal : la réponse est gardée 24 h dans le cache Cloudflare
// (worker.ts), la base n'est donc lue qu'une fois par jour.

export const dynamic = 'force-dynamic'

const UN_JOUR = 86400

export async function GET(): Promise<Response> {
  const [evenements, fiches] = await Promise.all([
    lireParPages<{ ville: string }>(
      `evenements?statut=eq.approuve&ville=not.is.null&select=ville&order=id.asc`, 200000),
    lireTable<{ ville: string }>(`villes_infos?statut=neq.introuvable&select=ville&limit=5000`),
  ])

  // La page d'une ville cherche les événements par nom normalisé (normaliserVille) :
  // un nom qui change à la normalisation (« Bollate (Milano) ») donnerait une page vide, non indexée.
  const villes = new Set<string>()
  for (const { ville } of [...(fiches ?? []), ...(evenements ?? [])]) {
    if (ville && normaliserVille(ville) === ville) villes.add(ville)
  }

  const entrees: EntreePlan[] = Array.from(villes).sort((a, b) => a.localeCompare(b, 'fr')).map(v => ({
    url: `${BASE}/ville/${encodeURIComponent(v)}`, changeFrequency: 'daily', priority: 0.8,
  }))

  return reponsePlan(entrees, UN_JOUR, evenements !== null && fiches !== null)
}
