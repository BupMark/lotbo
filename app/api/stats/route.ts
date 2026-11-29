import { NextResponse } from 'next/server'
import { createClient } from '@supabase/supabase-js'

function makeAdminClient() {
  return createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_ROLE_KEY!,
    { auth: { autoRefreshToken: false, persistSession: false } }
  )
}

export async function GET() {
  const admin = makeAdminClient()

  // ── total_recu — reçu depuis le début, tous statuts confondus (stratégie mobilisation) ──
  const { count: total_recu } = await admin
    .from('evenements')
    .select('*', { count: 'exact', head: true })

  // Phase 2 (29 nov.) : villes et pays comptés par la base (stats_app), comme
  // l'app et l'admin. L'ancien calcul ne lisait que 2 000 lignes : lotbo.app
  // affichait 293 villes et 24 pays au lieu d'environ 2 600 et 90.
  const { data: statsData } = await admin.rpc('stats_app')
  const ligne = (statsData as { villes: number; pays: number }[] | null)?.[0]
  const villes = Number(ligne?.villes) || 0
  const pays   = Number(ligne?.pays) || 0

  return NextResponse.json(
    { total: total_recu || 0, villes, pays },
    {
      headers: {
        'Cache-Control': 's-maxage=60, stale-while-revalidate=120',
        'Access-Control-Allow-Origin': '*',
      },
    }
  )
}
