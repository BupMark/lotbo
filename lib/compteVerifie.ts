// Coche « compte vérifié » des membres (12 déc. 2026), serveur uniquement.
// Construite mais pas publiée : réservée au futur plan payant. Tant que l'interrupteur
// « compte_verifie » est fermé, seuls les admins LOTBO voient la coche (aperçu en production).
import type { SupabaseClient } from '@supabase/supabase-js'
import { fonctionnaliteVisible } from './fonctionnalites'

/** Parmi ces membres, ceux qui ont la coche, si ce visiteur peut la voir. Vide sinon (ou si la colonne manque). */
export async function verifiesParmi(db: SupabaseClient, ids: string[], visiteur: string | undefined): Promise<Set<string>> {
  const uniques = [...new Set(ids.filter(Boolean))]
  if (!uniques.length) return new Set()
  const { visible } = await fonctionnaliteVisible(db, 'compte_verifie', visiteur)
  if (!visible) return new Set()
  const { data, error } = await db.from('profiles').select('id').in('id', uniques).eq('verifie', true)
  if (error) return new Set()
  return new Set(((data ?? []) as { id: string }[]).map(p => p.id))
}
