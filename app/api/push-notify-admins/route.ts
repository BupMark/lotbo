import { NextResponse } from 'next/server'
import { createClient } from '@supabase/supabase-js'
import webpush from 'web-push'
import { verifierUtilisateurConnecte } from '../../../lib/adminAuth'

webpush.setVapidDetails(
  process.env.VAPID_EMAIL!,
  process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY!,
  process.env.VAPID_PRIVATE_KEY!
)

export async function POST(request: Request) {
  const acces = await verifierUtilisateurConnecte(request)
  if (!acces.ok) {
    return NextResponse.json({ error: 'Non autorisé' }, { status: 401 })
  }

  try {
    const { titre, lieu } = await request.json()

    if (!titre) {
      return NextResponse.json({ error: 'Données manquantes' }, { status: 400 })
    }

    const supabase = createClient(
      process.env.NEXT_PUBLIC_SUPABASE_URL!,
      process.env.SUPABASE_SERVICE_ROLE_KEY!
    )

    const { data: admins } = await supabase
      .from('profiles')
      .select('id')
      .eq('role', 'admin')

    if (!admins || admins.length === 0) {
      return NextResponse.json({ success: true, envoyes: 0, raison: 'Aucun admin trouvé' })
    }

    // Paramètres admin › Alertes : on respecte ceux qui ont coupé ce push (activé par défaut)
    const { data: prefs } = await supabase.from('preferences_admin').select('user_id, preferences').in('user_id', admins.map(a => a.id))
    const coupes = new Set((prefs ?? [])
      .filter(p => (p.preferences as { pushEnAttente?: unknown } | null)?.pushEnAttente === false)
      .map(p => p.user_id as string))
    const adminIds = admins.map(a => a.id).filter(id => !coupes.has(id))
    if (adminIds.length === 0) {
      return NextResponse.json({ success: true, envoyes: 0, raison: 'Push coupé par tous les admins' })
    }

    const { data: subscriptions } = await supabase
      .from('push_subscriptions')
      .select('endpoint, p256dh, auth')
      .in('user_id', adminIds)

    if (!subscriptions || subscriptions.length === 0) {
      return NextResponse.json({ success: true, envoyes: 0, raison: 'Aucun admin abonné aux push' })
    }

    const payload = JSON.stringify({
      title: `🆕 Nouvel événement à modérer`,
      body: `${titre}${lieu ? ' — 📍 ' + lieu : ''}`,
      url: 'https://app.lotbo.app/admin',
    })

    let envoyes = 0
    for (const sub of subscriptions) {
      try {
        await webpush.sendNotification(
          { endpoint: sub.endpoint, keys: { p256dh: sub.p256dh, auth: sub.auth } },
          payload
        )
        envoyes++
      } catch {
        await supabase.from('push_subscriptions').delete().eq('endpoint', sub.endpoint)
      }
    }

    return NextResponse.json({ success: true, envoyes })
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Erreur inconnue'
    return NextResponse.json({ error: message }, { status: 500 })
  }
}
