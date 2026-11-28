import { createClient, SupabaseClient } from '@supabase/supabase-js'

export function makeAdminClient(): SupabaseClient {
  return createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_ROLE_KEY!,
    { auth: { autoRefreshToken: false, persistSession: false } }
  )
}

type VerifierAdminResult = { ok: true; userId: string } | { ok: false }

// Rôles ayant accès complet au panel admin (hors rôles scopés comme admin_enqueteur).
// Ajouter ici tout futur rôle admin à périmètre large (ex: admin_moderation, admin_finance).
const ROLES_ADMIN_COMPLET = ['admin']

// SEC-ADMIN-ROUTES-1 — vérifie le JWT de session Supabase (Authorization: Bearer)
// et confirme le rôle admin côté serveur, plutôt que de faire confiance à un secret
// exposé au navigateur (ancien NEXT_PUBLIC_INTERNAL_API_SECRET, retiré le 28 nov. 2026).
export async function verifierAdmin(request: Request): Promise<VerifierAdminResult> {
  const authHeader = request.headers.get('authorization') ?? ''
  const token = authHeader.startsWith('Bearer ') ? authHeader.slice(7) : ''
  if (!token) return { ok: false }

  const admin = makeAdminClient()
  const { data: { user }, error } = await admin.auth.getUser(token)
  if (error || !user) return { ok: false }

  const { data: prof } = await admin
    .from('profiles')
    .select('role')
    .eq('id', user.id)
    .single()
  if (!prof?.role || !ROLES_ADMIN_COMPLET.includes(prof.role)) return { ok: false }

  return { ok: true, userId: user.id }
}

export async function verifierAdminOuEnqueteur(request: Request): Promise<VerifierAdminResult> {
  const authHeader = request.headers.get('authorization') ?? ''
  const token = authHeader.startsWith('Bearer ') ? authHeader.slice(7) : ''
  if (!token) return { ok: false }

  const admin = makeAdminClient()
  const { data: { user }, error } = await admin.auth.getUser(token)
  if (error || !user) return { ok: false }

  const { data: prof } = await admin
    .from('profiles')
    .select('role')
    .eq('id', user.id)
    .single()
  if (prof?.role !== 'admin' && prof?.role !== 'admin_enqueteur') return { ok: false }

  return { ok: true, userId: user.id }
}

export interface AccesUtilisateur {
  ok: boolean
  userId?: string
  email?: string
}

export async function verifierUtilisateurConnecte(request: Request): Promise<AccesUtilisateur> {
  const authHeader = request.headers.get('authorization') ?? ''
  const token = authHeader.startsWith('Bearer ') ? authHeader.slice(7) : ''
  if (!token) return { ok: false }

  const admin = makeAdminClient()
  const { data: { user }, error } = await admin.auth.getUser(token)
  if (error || !user) return { ok: false }

  return { ok: true, userId: user.id, email: user.email ?? undefined }
}
