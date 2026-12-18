import type { MetadataRoute } from 'next'
import { urlEvenement } from '../lib/lienEvenement'
import { sourcesIndexationInterdite } from '../lib/sourcesIndexation'

// 1er déc. 2026 — Plan du site : pages publiques, événements approuvés à venir et récents,
// villes ayant une fiche, organisations actives. Régénéré toutes les heures.
// Sans les événements des sources marquées « indexation_interdite » (sources_reglages).

// Dynamique : sur Cloudflare, le cache des pages est en lecture seule (open-next.config.ts) ;
// un plan du site rendu au build resterait figé.
export const dynamic = 'force-dynamic'

const BASE = 'https://app.lotbo.app'

async function lire<T>(chemin: string): Promise<T[]> {
  try {
    const res = await fetch(`${process.env.NEXT_PUBLIC_SUPABASE_URL}/rest/v1/${chemin}`, {
      headers: {
        apikey: process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ?? '',
        Authorization: `Bearer ${process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ?? ''}`,
      },
      next: { revalidate: 3600 },
    })
    if (!res.ok) return []
    const d: unknown = await res.json()
    return Array.isArray(d) ? (d as T[]) : []
  } catch {
    return []
  }
}

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const maintenant = new Date()
  // Événements depuis 60 jours (les pages passées restent utiles) et tous ceux à venir
  const depuis = new Date(Date.now() - 60 * 86400000).toISOString().slice(0, 10)

  // Supabase renvoie au plus 5 000 lignes par requête : on lit les événements par pages (40 000 au plus)
  const lireEvenements = async () => {
    const tous: { id: string, titre: string | null, source: string | null }[] = []
    for (let debut = 0; debut < 40000; debut += 5000) {
      const page = await lire<{ id: string, titre: string | null, source: string | null }>(
        `evenements?statut=eq.approuve&date=gte.${depuis}&select=id,titre,source&order=date.asc,id.asc&offset=${debut}&limit=5000`)
      tous.push(...page)
      if (page.length < 5000) break
    }
    return tous
  }

  const [tousEvenements, villes, organisations, interdites] = await Promise.all([
    lireEvenements(),
    lire<{ ville: string }>(`villes_infos?statut=neq.introuvable&select=ville&limit=5000`),
    lire<{ slug: string }>(`organisations?suspendue=not.is.true&slug=not.is.null&select=slug&limit=5000`),
    sourcesIndexationInterdite(),
  ])
  // Point 7 de la circulaire : sources dont l'indexation est interdite exclues du plan du site
  const evenements = tousEvenements.filter(ev => !ev.source || !interdites.has(ev.source))

  const statiques: MetadataRoute.Sitemap = [
    { url: BASE, lastModified: maintenant, changeFrequency: 'hourly', priority: 1 },
    { url: `${BASE}/ansanm`, lastModified: maintenant, changeFrequency: 'daily', priority: 0.7 },
    { url: `${BASE}/classement`, lastModified: maintenant, changeFrequency: 'daily', priority: 0.6 },
    { url: `${BASE}/organisations`, lastModified: maintenant, changeFrequency: 'daily', priority: 0.7 },
    { url: `${BASE}/ajouter`, lastModified: maintenant, changeFrequency: 'monthly', priority: 0.6 },
    { url: `${BASE}/apropos`, lastModified: maintenant, changeFrequency: 'monthly', priority: 0.5 },
    { url: `${BASE}/aide`, lastModified: maintenant, changeFrequency: 'monthly', priority: 0.5 },
    { url: `${BASE}/inscription`, lastModified: maintenant, changeFrequency: 'monthly', priority: 0.4 },
    { url: `${BASE}/contributeur/charte`, lastModified: maintenant, changeFrequency: 'yearly', priority: 0.3 },
    { url: `${BASE}/charte-organisateurs`, lastModified: maintenant, changeFrequency: 'yearly', priority: 0.3 },
    { url: `${BASE}/cgu`, lastModified: maintenant, changeFrequency: 'yearly', priority: 0.2 },
    { url: `${BASE}/politique-confidentialite`, lastModified: maintenant, changeFrequency: 'yearly', priority: 0.2 },
  ]

  const pagesVilles: MetadataRoute.Sitemap = Array.from(new Set(villes.map(v => v.ville))).map(v => ({
    url: `${BASE}/ville/${encodeURIComponent(v)}`, lastModified: maintenant, changeFrequency: 'daily', priority: 0.8,
  }))

  const pagesOrganisations: MetadataRoute.Sitemap = organisations.map(o => ({
    url: `${BASE}/organisation/${encodeURIComponent(o.slug)}`, lastModified: maintenant, changeFrequency: 'weekly', priority: 0.6,
  }))

  const pagesEvenements: MetadataRoute.Sitemap = evenements.map(ev => ({
    url: urlEvenement(ev.id, ev.titre),
    lastModified: maintenant,
    changeFrequency: 'weekly',
    priority: 0.7,
  }))

  return [...statiques, ...pagesVilles, ...pagesOrganisations, ...pagesEvenements]
}
