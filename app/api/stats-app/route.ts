import { NextResponse } from 'next/server'
import { createClient } from '@supabase/supabase-js'

// Chiffres de la page d'accueil (fonction stats_app : total, villes, pays).
// Disk IO (13 déc. 2026) : stats_app compte toute la table des événements
// (≈ 0,4 s et des fichiers temporaires à chaque appel) et était appelée à chaque
// visite. Servie ici depuis le cache de Vercel : un calcul toutes les 10 minutes.

export const dynamic = 'force-dynamic'

export async function GET() {
  const supabase = createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    { auth: { autoRefreshToken: false, persistSession: false } }
  )
  const { data, error } = await supabase.rpc('stats_app')
  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500, headers: { 'Cache-Control': 'no-store' } })
  }
  return NextResponse.json(
    { stats: data ?? [] },
    { headers: { 'Cache-Control': 'public, s-maxage=600, stale-while-revalidate=1800' } }
  )
}
