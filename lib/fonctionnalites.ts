// Interrupteurs de fonctionnalités (7 déc. 2026) : une fonctionnalité prête mais pas encore ouverte
// reste invisible au public tant qu'un admin ne l'active pas (Admin › Paramètres › Fonctionnalités).
// Quand elle est désactivée, les admins LOTBO la voient quand même, pour la vérifier en production.
import type { SupabaseClient } from '@supabase/supabase-js'

export const FONCTIONNALITES = ['avis_organisations', 'social_leger', 'compte_verifie', 'import_mokilievent'] as const
export type CleFonctionnalite = typeof FONCTIONNALITES[number]

export async function fonctionnaliteActive(db: SupabaseClient, cle: CleFonctionnalite): Promise<boolean> {
  const { data } = await db.from('fonctionnalites').select('active').eq('cle', cle).maybeSingle()
  return !!(data as { active: boolean } | null)?.active
}

export async function estAdminLotbo(db: SupabaseClient, userId: string | undefined): Promise<boolean> {
  if (!userId) return false
  const { data } = await db.from('profiles').select('role').eq('id', userId).maybeSingle()
  return (data as { role: string | null } | null)?.role === 'admin'
}

/** Visible pour ce compte : fonctionnalité activée, ou compte admin LOTBO (aperçu en production). */
export async function fonctionnaliteVisible(db: SupabaseClient, cle: CleFonctionnalite, userId: string | undefined): Promise<{ visible: boolean; active: boolean }> {
  const active = await fonctionnaliteActive(db, cle)
  return { visible: active || await estAdminLotbo(db, userId), active }
}
