import type { SupabaseClient } from '@supabase/supabase-js'

// Tous les source_id déjà en base pour une source, page par page.
// Une requête Supabase rend au plus 1 000 lignes : avant le 20 déc. 2026, les
// scrapers Buzzmag (2 538 événements) et Sortir dans l'Aube (2 139) ne
// préchargeaient que les 1 000 premiers, retraitaient tout le reste à chaque
// passage (géocodage + recherche de doublons) et dépassaient le délai.
const TAILLE_PAGE = 1000

export async function chargerSourceIdsExistants(
  db: SupabaseClient,
  table: 'evenements' | 'revision_geolocalisation',
  source: string
): Promise<Set<string>> {
  const ids = new Set<string>()
  for (let debut = 0; ; debut += TAILLE_PAGE) {
    const { data, error } = await db
      .from(table)
      .select('source_id')
      .eq('source', source)
      .order('source_id', { ascending: true })
      .range(debut, debut + TAILLE_PAGE - 1)
    if (error) throw new Error(`Préchargement ${table}/${source} : ${error.message}`)
    const lignes = (data ?? []) as { source_id: string | null }[]
    for (const l of lignes) if (l.source_id) ids.add(l.source_id)
    if (lignes.length < TAILLE_PAGE) break
  }
  return ids
}
