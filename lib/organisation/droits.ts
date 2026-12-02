// Droits d'un compte sur une organisation (côté serveur, clé service).
import type { SupabaseClient } from '@supabase/supabase-js'

export type RoleGestion = 'owner' | 'admin' | 'editeur'

/** Rôle de gestion (propriétaire, admin, éditeur) ou null pour un simple membre, un abonné ou un inconnu. */
export async function roleGestion(admin: SupabaseClient, orgId: string, userId: string): Promise<RoleGestion | null> {
  const { data: org } = await admin.from('organisations').select('owner_id').eq('id', orgId).maybeSingle()
  if (!org) return null
  if (org.owner_id === userId) return 'owner'
  const { data: m } = await admin.from('organisation_membres').select('role').eq('org_id', orgId).eq('user_id', userId).maybeSingle()
  const r = m?.role as string | undefined
  return r === 'owner' || r === 'admin' || r === 'editeur' ? r : null
}
