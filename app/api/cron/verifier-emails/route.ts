import { NextResponse } from 'next/server'
import { createClient } from '@supabase/supabase-js'

export const maxDuration = 30

// Phase 2 (29 nov. 2026) — Surveillance quotidienne des e-mails d'authentification.
// Le 28 nov., on a découvert que Supabase ne pouvait plus envoyer AUCUN e-mail
// (SMTP Brevo : « 535 Authentication failed ») depuis une date inconnue :
// réinitialisations et confirmations d'inscription bloquées, sans alerte.
//
// Chaque jour : demande de réinitialisation pour un compte de surveillance
// dédié (SURVEILLANCE_EMAIL). Si Supabase refuse (500 = SMTP en panne), on
// prévient l'admin par l'API Brevo (canal indépendant du SMTP) et par une
// notification in-app, et la route répond 500 pour que le workflow échoue.

const ADMIN_UUID   = 'ff21f2e0-135d-4996-9713-4a0e20c38fe1'
const ADMIN_EMAIL  = 'admin@lotbo.app'

async function alerter(detail: string): Promise<void> {
  const titre = '⚠️ LOTBO : les e-mails de connexion ne partent plus'
  const corps = `Le test quotidien d'envoi d'e-mail de Supabase a échoué : ${detail}. ` +
    `Conséquence : inscriptions et « mot de passe oublié » bloqués. ` +
    `À vérifier : Supabase → Logs → Auth, puis Authentication → Emails → SMTP (clé SMTP Brevo xsmtpsib- du compte lotboapp@gmail.com).`

  try {
    await fetch('https://api.brevo.com/v3/smtp/email', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'api-key': process.env.BREVO_API_KEY ?? '' },
      body: JSON.stringify({
        sender: { name: 'LOTBO Surveillance', email: 'hello@lotbo.app' },
        to: [{ email: ADMIN_EMAIL }],
        subject: titre,
        textContent: corps,
      }),
    })
  } catch (e) {
    console.error('[verifier-emails] alerte e-mail impossible', e)
  }

  try {
    const admin = createClient(
      process.env.NEXT_PUBLIC_SUPABASE_URL!,
      process.env.SUPABASE_SERVICE_ROLE_KEY!,
      { auth: { autoRefreshToken: false, persistSession: false } }
    )
    await admin.from('notifications').insert([{
      user_id: ADMIN_UUID, type: 'alerte_technique', titre, message: corps.slice(0, 280), lien: '/admin', lu: false,
    }])
  } catch (e) {
    console.error('[verifier-emails] notification impossible', e)
  }
}

export async function GET(request: Request) {
  const secret = request.headers.get('x-internal-secret')
  if (!process.env.INTERNAL_API_SECRET || secret !== process.env.INTERNAL_API_SECRET) {
    return NextResponse.json({ error: 'Non autorisé' }, { status: 401 })
  }

  const email = process.env.SURVEILLANCE_EMAIL
  if (!email) {
    return NextResponse.json({ error: 'SURVEILLANCE_EMAIL non configuré' }, { status: 500 })
  }

  const res = await fetch(`${process.env.NEXT_PUBLIC_SUPABASE_URL}/auth/v1/recover`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      apikey: process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ?? '',
    },
    body: JSON.stringify({ email }),
  })

  if (res.ok) {
    return NextResponse.json({ success: true, envoi: 'ok' })
  }

  // 429 = limite d'envoi atteinte (pas une panne) ; tout le reste = alerte
  const texte = (await res.text()).slice(0, 300)
  if (res.status === 429) {
    return NextResponse.json({ success: true, envoi: 'limite', detail: texte })
  }
  await alerter(`HTTP ${res.status} — ${texte}`)
  return NextResponse.json({ success: false, status: res.status, detail: texte }, { status: 500 })
}
