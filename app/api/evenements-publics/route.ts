import { NextResponse } from 'next/server'
import type { NextRequest } from 'next/server'
import { createClient } from '@supabase/supabase-js'
import { lireEvenementsPublics, type ModeEvenementsPublics } from '../../../lib/evenementsPublics'

// Événements de la carte (mode=carte) et de la liste (mode=liste) de la page d'accueil.
// Mis en cache par Vercel 5 minutes (puis resservi pendant la mise à jour) :
// la base n'est lue qu'une fois par période, quel que soit le nombre de visiteurs.
// Clé anonyme : mêmes règles d'accès (RLS) que la lecture directe depuis le navigateur.

export async function GET(request: NextRequest) {
  const modeDemande = request.nextUrl.searchParams.get('mode')
  if (modeDemande !== 'carte' && modeDemande !== 'liste') {
    return NextResponse.json({ error: 'mode attendu : carte ou liste' }, { status: 400 })
  }
  const mode: ModeEvenementsPublics = modeDemande

  const supabase = createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    { auth: { autoRefreshToken: false, persistSession: false } }
  )

  const { donnees, erreur } = await lireEvenementsPublics(supabase, mode)
  if (erreur) {
    return NextResponse.json({ error: erreur }, { status: 500, headers: { 'Cache-Control': 'no-store' } })
  }

  return NextResponse.json(
    { evenements: donnees },
    { headers: { 'Cache-Control': 'public, s-maxage=300, stale-while-revalidate=900' } }
  )
}
