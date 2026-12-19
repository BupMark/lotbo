// 19 déc. 2026 — Outils communs des plans du site (/sitemap.xml et /sitemap-villes.xml).
//
// Les plans du site sont des routes (route.ts) et non des fichiers sitemap.ts : une route peut
// renvoyer « Cache-Control: s-maxage », que worker.ts garde dans le cache Cloudflare. Ainsi la
// base n'est lue et le XML n'est construit qu'une fois par période, pas à chaque passage d'un robot
// (limite de CPU du Worker gratuit, Disk IO Supabase).

export const BASE = 'https://app.lotbo.app'

export type Frequence = 'always' | 'hourly' | 'daily' | 'weekly' | 'monthly' | 'yearly' | 'never'

export interface EntreePlan {
  url: string
  changeFrequency: Frequence
  priority: number
}

/** Lit une table Supabase (clé anonyme). null si la lecture échoue. */
export async function lireTable<T>(chemin: string): Promise<T[] | null> {
  try {
    const res = await fetch(`${process.env.NEXT_PUBLIC_SUPABASE_URL}/rest/v1/${chemin}`, {
      headers: {
        apikey: process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ?? '',
        Authorization: `Bearer ${process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ?? ''}`,
      },
      cache: 'no-store',
    })
    if (!res.ok) return null
    const d: unknown = await res.json()
    return Array.isArray(d) ? (d as T[]) : null
  } catch {
    return null
  }
}

/**
 * Lit une table par pages de 5 000 lignes (limite Supabase par requête), au plus `max` lignes.
 * `requete` doit contenir un « order » stable. null si une page échoue.
 */
export async function lireParPages<T>(requete: string, max: number): Promise<T[] | null> {
  const tous: T[] = []
  for (let debut = 0; debut < max; debut += 5000) {
    const page = await lireTable<T>(`${requete}&offset=${debut}&limit=5000`)
    if (!page) return null
    tous.push(...page)
    if (page.length < 5000) break
  }
  return tous
}

function echapper(s: string): string {
  return s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&apos;')
}

/**
 * Réponse XML du plan du site. `complet` faux (une lecture a échoué) : la réponse n'est pas
 * mise en cache, pour qu'un plan incomplet ne reste pas servi toute la période.
 */
export function reponsePlan(entrees: EntreePlan[], dureeCache: number, complet: boolean): Response {
  const lastmod = new Date().toISOString()
  const morceaux: string[] = ['<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n']
  for (const e of entrees) {
    morceaux.push(`<url><loc>${echapper(e.url)}</loc><lastmod>${lastmod}</lastmod><changefreq>${e.changeFrequency}</changefreq><priority>${e.priority}</priority></url>\n`)
  }
  morceaux.push('</urlset>\n')
  return new Response(morceaux.join(''), {
    headers: {
      'Content-Type': 'application/xml; charset=utf-8',
      'Cache-Control': complet
        ? `public, s-maxage=${dureeCache}, stale-while-revalidate=600`
        : 'no-store',
    },
  })
}
