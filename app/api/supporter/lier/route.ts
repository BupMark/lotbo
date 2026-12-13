import { NextResponse } from 'next/server'
import { createClient } from '@supabase/supabase-js'
import { lierSupporterSiEmailCorrespond } from '../../../../lib/supporterLink'

// Supporteurs Fondateurs : relie le compte connecté à son soutien (même e-mail que le
// paiement Stripe) et renvoie son palier. Idempotent ; annonce le badge une seule fois.
async function lier(request: Request) {
  const authHeader = request.headers.get('authorization') ?? ''
  const token = authHeader.startsWith('Bearer ') ? authHeader.slice(7) : ''
  if (!token) return NextResponse.json({ error: 'Non autorisé' }, { status: 401 })

  const admin = createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_ROLE_KEY!,
    { auth: { autoRefreshToken: false, persistSession: false } }
  )

  const { data: { user }, error } = await admin.auth.getUser(token)
  if (error || !user || !user.email) {
    return NextResponse.json({ error: 'Non autorisé' }, { status: 401 })
  }

  const resultat = await lierSupporterSiEmailCorrespond(admin, user.id, user.email)
  return NextResponse.json(resultat, { headers: { 'Cache-Control': 'private, no-store' } })
}

export const GET = lier
export const POST = lier
