import { NextResponse } from 'next/server'
import { createClient } from '@supabase/supabase-js'
import { lireUtilisateurOptionnel } from '../../../lib/quota'

export async function POST(request: Request) {
  try {
    const { endpoint, p256dh, auth } = await request.json()

    if (!endpoint || !p256dh || !auth) {
      return NextResponse.json({ error: 'Données manquantes' }, { status: 400 })
    }
    if (typeof endpoint !== 'string' || !endpoint.startsWith('https://') || endpoint.length > 1000) {
      return NextResponse.json({ error: 'Endpoint invalide' }, { status: 400 })
    }

    // SEC E4 — l'abonnement est lié au compte de la session, jamais à un
    // user_id fourni par le navigateur (anonyme si pas de session)
    const user_id = await lireUtilisateurOptionnel(request)

    const supabase = createClient(
      process.env.NEXT_PUBLIC_SUPABASE_URL!,
      process.env.SUPABASE_SERVICE_ROLE_KEY!
    )

    const { error } = await supabase
      .from('push_subscriptions')
      .upsert(
        [{ endpoint, p256dh, auth, user_id: user_id || null }],
        { onConflict: 'endpoint' }
      )

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 })
    }

    return NextResponse.json({ success: true })
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Erreur inconnue'
    return NextResponse.json({ error: message }, { status: 500 })
  }
}