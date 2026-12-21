import { NextResponse } from 'next/server'
import { createClient } from '@supabase/supabase-js'
import { calculerClassementVilles } from '../../../lib/classementVilles'

// Dynamique : avec le cache en lecture seule (open-next.config.ts), une route ISR
// resterait figée sur la valeur du build. Le cache d'une heure passe par s-maxage.
export const dynamic = 'force-dynamic'

export async function GET() {
  const supabase = createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
  )

  // Top villes : même calcul que la page Classement, l'accueil de l'app et le trophée
  // (à venir ou en cours, non annulés, variantes regroupées — lib/classementVilles.ts).
  // Format inchangé { ville, count } : le site vitrine et la recherche globale le lisent.
  const { villes } = await calculerClassementVilles(supabase)
  const topVilles = villes.slice(0, 5).map(v => ({ ville: v.ville, pays: v.pays, count: v.evenements }))

  // Top catégories
  const { data: cats } = await supabase
    .from('evenements')
    .select('categorie')
    .eq('statut', 'approuve')
    .not('categorie', 'is', null)

  const catsCount: Record<string, number> = {}
  cats?.forEach(e => {
    if (e.categorie) catsCount[e.categorie] = (catsCount[e.categorie] || 0) + 1
  })
  const topCategories = Object.entries(catsCount)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 5)
    .map(([categorie, count]) => ({ categorie, count }))

  return NextResponse.json({ topVilles, topCategories }, {
    headers: {
      'Cache-Control': 'public, s-maxage=3600, stale-while-revalidate=600',
      'Access-Control-Allow-Origin': '*',
    }
  })
}
