import { NextResponse } from 'next/server'
import { createClient } from '@supabase/supabase-js'
import { verifierAdmin } from '../../../lib/adminAuth'

/**
 * Appelée par l'admin à chaque approbation / publication d'un événement.
 *
 * 16 déc. 2026 — plus d'envoi par événement (e-mail, notification, push) : il partait
 * vers tous les membres, quelles que soient leurs villes. Les villes suivies reçoivent
 * maintenant un résumé groupé le lundi (« Cette semaine ») et le jeudi (« Ce week-end ») :
 * app/api/cron/resume-villes-suivies. Cette route ne fait plus que noter l'événement
 * comme annoncé (une seule fois, même s'il est réapprouvé).
 */

function makeAdminClient() {
  return createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_ROLE_KEY!,
    { auth: { autoRefreshToken: false, persistSession: false } }
  )
}

interface Body {
  id: string
}

export async function POST(request: Request) {
  const acces = await verifierAdmin(request)
  if (!acces.ok) {
    return NextResponse.json({ error: 'Non autorisé' }, { status: 401 })
  }

  try {
    const { id } = await request.json() as Body
    if (!id || typeof id !== 'string') {
      return NextResponse.json({ error: 'Données manquantes' }, { status: 400 })
    }

    const admin = makeAdminClient()

    // L'événement est relu en base (on ne fait pas confiance au corps)
    const { data: ev } = await admin.from('evenements').select('id, statut').eq('id', id).single()
    if (!ev || (ev as { statut: string | null }).statut !== 'approuve') {
      return NextResponse.json({ error: 'Événement introuvable ou non approuvé' }, { status: 404 })
    }

    // Un événement n'est annoncé qu'UNE fois. Clé primaire = evenement_id.
    const { error: errAnnonce } = await admin.from('annonces_evenements').insert([{ evenement_id: id }])
    if (errAnnonce) {
      if (errAnnonce.code === '23505') {
        return NextResponse.json({ success: true, deja_annonce: true })
      }
      console.error('[NotifyAbonnes] annonces_evenements :', errAnnonce.message)
    }

    return NextResponse.json({ success: true, regroupe: true })
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Erreur inconnue'
    console.error('[NotifyAbonnes] Erreur:', err)
    return NextResponse.json({ error: message }, { status: 500 })
  }
}
