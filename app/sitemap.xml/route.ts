import { urlEvenement } from '../../lib/lienEvenement'
import { sourcesIndexationInterdite } from '../../lib/sourcesIndexation'
import { BASE, lireParPages, lireTable, reponsePlan, type EntreePlan } from '../../lib/planDuSite'

// 1er déc. 2026 — Plan du site : pages publiques, événements approuvés à venir et récents,
// organisations actives. Sans les événements des sources marquées « indexation_interdite »
// (sources_reglages).
// 19 déc. 2026 — Route au lieu de sitemap.ts, mise en cache une heure (s-maxage, gardée par
// worker.ts) : avant, chaque passage d'un robot relisait ~13 000 lignes. Les villes sont
// dans /sitemap-villes.xml (toutes celles qui ont des événements, cache plus long).

export const dynamic = 'force-dynamic'

const UNE_HEURE = 3600

export async function GET(): Promise<Response> {
  // Événements depuis 60 jours (les pages passées restent utiles) et tous ceux à venir (40 000 au plus)
  const depuis = new Date(Date.now() - 60 * 86400000).toISOString().slice(0, 10)

  const [tousEvenements, organisations, interdites] = await Promise.all([
    lireParPages<{ id: string, titre: string | null, source: string | null }>(
      `evenements?statut=eq.approuve&date=gte.${depuis}&select=id,titre,source&order=date.asc,id.asc`, 40000),
    lireTable<{ slug: string }>(`organisations?suspendue=not.is.true&slug=not.is.null&select=slug&limit=5000`),
    sourcesIndexationInterdite(),
  ])
  // Point 7 de la circulaire : sources dont l'indexation est interdite exclues du plan du site
  const evenements = (tousEvenements ?? []).filter(ev => !ev.source || !interdites.has(ev.source))

  const statiques: EntreePlan[] = [
    { url: BASE, changeFrequency: 'hourly', priority: 1 },
    { url: `${BASE}/ansanm`, changeFrequency: 'daily', priority: 0.7 },
    { url: `${BASE}/classement`, changeFrequency: 'daily', priority: 0.6 },
    { url: `${BASE}/organisations`, changeFrequency: 'daily', priority: 0.7 },
    { url: `${BASE}/ajouter`, changeFrequency: 'monthly', priority: 0.6 },
    { url: `${BASE}/apropos`, changeFrequency: 'monthly', priority: 0.5 },
    { url: `${BASE}/aide`, changeFrequency: 'monthly', priority: 0.5 },
    { url: `${BASE}/inscription`, changeFrequency: 'monthly', priority: 0.4 },
    { url: `${BASE}/contributeur/charte`, changeFrequency: 'yearly', priority: 0.3 },
    { url: `${BASE}/charte-organisateurs`, changeFrequency: 'yearly', priority: 0.3 },
    { url: `${BASE}/cgu`, changeFrequency: 'yearly', priority: 0.2 },
    { url: `${BASE}/politique-confidentialite`, changeFrequency: 'yearly', priority: 0.2 },
  ]

  const pagesOrganisations: EntreePlan[] = (organisations ?? []).map(o => ({
    url: `${BASE}/organisation/${encodeURIComponent(o.slug)}`, changeFrequency: 'weekly', priority: 0.6,
  }))

  const pagesEvenements: EntreePlan[] = evenements.map(ev => ({
    url: urlEvenement(ev.id, ev.titre), changeFrequency: 'weekly', priority: 0.7,
  }))

  return reponsePlan(
    [...statiques, ...pagesOrganisations, ...pagesEvenements],
    UNE_HEURE,
    tousEvenements !== null && organisations !== null,
  )
}
