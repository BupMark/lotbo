import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@supabase/supabase-js'

export const dynamic = 'force-dynamic'
export const maxDuration = 60

/**
 * CRON — Comptes jamais confirmés (backlog n° 10, décision Juridique, 7 déc. 2026)
 * Un compte dont l'e-mail n'a jamais été confirmé est supprimé sans bruit 30 jours après
 * le DERNIER envoi de l'e-mail de confirmation (ou après l'inscription s'il n'y a pas d'envoi).
 * Jamais supprimé s'il a laissé du contenu : événements, brouillons ou organisation dont il est propriétaire
 * (il est alors seulement signalé dans le rapport).
 * ?simulation=1 : rapport seul, rien n'est supprimé.
 * Déclenché par GitHub Actions chaque nuit (.github/workflows/cron-comptes-non-confirmes.yml).
 */

const DELAI_JOURS = 30

interface CompteAuth {
  id: string
  created_at: string
  email_confirmed_at?: string | null
  confirmation_sent_at?: string | null
}

export async function GET(request: NextRequest) {
  const secret = request.headers.get('x-internal-secret')
  if (secret !== process.env.INTERNAL_API_SECRET) {
    return NextResponse.json({ error: 'Non autorisé' }, { status: 401 })
  }
  const simulation = new URL(request.url).searchParams.get('simulation') === '1'

  const admin = createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_ROLE_KEY!,
    { auth: { autoRefreshToken: false, persistSession: false } }
  )

  // 1. Comptes non confirmés dont le délai est écoulé
  const limite = Date.now() - DELAI_JOURS * 24 * 60 * 60 * 1000
  const echus: CompteAuth[] = []
  for (let page = 1; page <= 50; page++) {
    const { data, error } = await admin.auth.admin.listUsers({ page, perPage: 1000 })
    if (error) return NextResponse.json({ error: error.message }, { status: 500 })
    const comptes = data.users as CompteAuth[]
    for (const c of comptes) {
      if (c.email_confirmed_at) continue
      const depart = Math.max(new Date(c.created_at).getTime(), c.confirmation_sent_at ? new Date(c.confirmation_sent_at).getTime() : 0)
      if (depart < limite) echus.push(c)
    }
    if (comptes.length < 1000) break
  }

  // 2. Suppression, sauf si le compte a laissé du contenu
  let supprimes = 0
  let gardesAvecContenu = 0
  let erreurs = 0
  for (const c of echus) {
    const [ev, br, org] = await Promise.all([
      admin.from('evenements').select('id', { count: 'exact', head: true }).eq('user_id', c.id),
      admin.from('evenements_brouillons').select('id', { count: 'exact', head: true }).eq('user_id', c.id),
      admin.from('organisations').select('id', { count: 'exact', head: true }).eq('owner_id', c.id),
    ])
    if ((ev.count ?? 0) + (br.count ?? 0) + (org.count ?? 0) > 0) { gardesAvecContenu++; continue }
    if (simulation) continue

    const { error: rpcErreur } = await admin.rpc('supprimer_compte_utilisateur', { p_user_id: c.id })
    if (rpcErreur) { erreurs++; console.error('[CRON comptes non confirmés] données :', rpcErreur.message); continue }
    const { error: authErreur } = await admin.auth.admin.deleteUser(c.id)
    if (authErreur) { erreurs++; console.error('[CRON comptes non confirmés] compte :', authErreur.message); continue }
    supprimes++
  }

  return NextResponse.json({ success: true, simulation, echus: echus.length, supprimes, gardesAvecContenu, erreurs })
}
