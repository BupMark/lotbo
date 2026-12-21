import { NextResponse } from 'next/server'
import { createClient } from '@supabase/supabase-js'

export const dynamic = 'force-dynamic'
export const maxDuration = 60

/**
 * CRON — Anonymisation des vues et des clics (politique de confidentialité 3.2, section 7)
 * Après 13 mois, une vue ou un clic n'est plus lié ni à un compte ni à une session :
 * seuls les totaux restent (statistiques des organisateurs et usage mensuel).
 * Déclenché par GitHub Actions chaque semaine (.github/workflows/cron-anonymiser-vues-clics.yml).
 */

const DELAI_MOIS = 13

function makeAdminClient() {
  return createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_ROLE_KEY!,
    { auth: { autoRefreshToken: false, persistSession: false } }
  )
}

export async function GET(request: Request) {
  const secret = request.headers.get('x-internal-secret')
  if (secret !== process.env.INTERNAL_API_SECRET) {
    return NextResponse.json({ error: 'Non autorisé' }, { status: 401 })
  }

  const admin = makeAdminClient()
  const limite = new Date()
  limite.setMonth(limite.getMonth() - DELAI_MOIS)
  const seuil = limite.toISOString()

  const vuesCompte = await admin
    .from('vues_evenements')
    .update({ user_id: null })
    .lt('created_at', seuil)
    .not('user_id', 'is', null)
    .select('evenement_id')
  if (vuesCompte.error) return NextResponse.json({ error: vuesCompte.error.message }, { status: 500 })

  const vuesSession = await admin
    .from('vues_evenements')
    .update({ session_id: null })
    .lt('created_at', seuil)
    .not('session_id', 'is', null)
    .select('evenement_id')
  if (vuesSession.error) return NextResponse.json({ error: vuesSession.error.message }, { status: 500 })

  const clics = await admin
    .from('clics_sortants')
    .update({ session_id: null })
    .lt('created_at', seuil)
    .not('session_id', 'is', null)
    .select('evenement_id')
  if (clics.error) return NextResponse.json({ error: clics.error.message }, { status: 500 })

  return NextResponse.json({
    success: true,
    seuil,
    vues_detachees_compte: vuesCompte.data?.length ?? 0,
    vues_detachees_session: vuesSession.data?.length ?? 0,
    clics_detaches: clics.data?.length ?? 0,
  })
}
