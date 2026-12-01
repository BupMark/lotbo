import type { MetadataRoute } from 'next'
import { urlEvenement } from '../lib/lienEvenement'

// 1er déc. 2026 — Plan du site : pages publiques, événements approuvés à venir et récents,
// villes ayant une fiche, organisations actives. Régénéré toutes les heures.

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

  const [evenements, villes, organisations] = await Promise.all([
    lire<{ id: string, titre: string | null, date: string | null }>(
      `evenements?statut=eq.approuve&date=gte.${depuis}&select=id,titre,date&order=date.asc&limit=20000`),
    lire<{ ville: string }>(`villes_infos?statut=neq.introuvable&select=ville&limit=5000`),
    lire<{ slug: string }>(`organisations?suspendue=not.is.true&slug=not.is.null&select=slug&limit=5000`),
  ])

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
