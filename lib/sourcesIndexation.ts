// Point 7 de la circulaire du 1er déc. 2026 : les événements dont la source est marquée
// « indexation_interdite » (table sources_reglages) sont exclus du plan du site et servis en noindex.
// Serveur uniquement : sources_reglages n'est lisible qu'avec la clé service.

export async function sourcesIndexationInterdite(): Promise<Set<string>> {
  const cle = process.env.SUPABASE_SERVICE_ROLE_KEY
  if (!cle) return new Set()
  try {
    const res = await fetch(
      `${process.env.NEXT_PUBLIC_SUPABASE_URL}/rest/v1/sources_reglages?indexation_interdite=is.true&select=source`,
      { headers: { apikey: cle, Authorization: `Bearer ${cle}` }, next: { revalidate: 600 } },
    )
    if (!res.ok) return new Set()
    const d: unknown = await res.json()
    return new Set(Array.isArray(d) ? (d as { source: string }[]).map(r => r.source) : [])
  } catch {
    return new Set()
  }
}
