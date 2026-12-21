// Villes ouvertes par un membre (badge « Premier à publier », 19 déc. 2026).
// Lisible depuis le navigateur : la RLS de villes_ouvertes ne montre au membre que ses propres villes.

import type { SupabaseClient } from '@supabase/supabase-js'

/** Points gagnés par ville ouverte */
export const POINTS_VILLE_OUVERTE = 5

export interface VilleOuverte {
  ville: string
  ouverte_le: string
}

/** De la plus récente à la plus ancienne. */
export async function villesOuvertesDe(db: SupabaseClient, userId: string): Promise<VilleOuverte[]> {
  const { data, error } = await db.from('villes_ouvertes').select('ville, ouverte_le').eq('user_id', userId)
    .order('ouverte_le', { ascending: false }).limit(500)
  if (error) return []
  return (data ?? []) as VilleOuverte[]
}
