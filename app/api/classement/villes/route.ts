import { NextResponse } from 'next/server'
import { createClient } from '@supabase/supabase-js'
import { CHAMPS_CREDIT, creditDepuisFiche, type FicheCredit } from '../../../../lib/creditCommons'

// GET /api/classement/villes — villes classées par nombre d'événements à venir (30 nov. 2026)
// Réponse mise en cache une heure (s-maxage, gardée par le cache Cloudflare dans worker.ts). Photo : fiche villes_infos (bucket « villes »).

// Dynamique : avec le cache en lecture seule (open-next.config.ts), une route ISR
// resterait figée sur la valeur du build.
export const dynamic = 'force-dynamic'

export async function GET() {
  const admin = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!,
    { auth: { autoRefreshToken: false, persistSession: false } })
  const aujourdhui = new Date().toISOString().slice(0, 10)

  const compte = new Map<string, { ville: string; pays: string | null; n: number }>()
  for (let debut = 0; debut < 50000; debut += 1000) {
    const { data, error } = await admin.from('evenements').select('ville, pays')
      .eq('statut', 'approuve').is('annule_at', null).gte('date_debut', aujourdhui).not('ville', 'is', null)
      .range(debut, debut + 999)
    if (error) return NextResponse.json({ error: error.message }, { status: 500 })
    const lot = (data ?? []) as { ville: string; pays: string | null }[]
    for (const e of lot) {
      const v = e.ville.trim()
      if (!v) continue
      const c = compte.get(v) ?? { ville: v, pays: e.pays, n: 0 }
      c.n++
      compte.set(v, c)
    }
    if (lot.length < 1000) break
  }

  const villes = [...compte.values()].sort((a, b) => b.n - a.n)
  const top = villes.slice(0, 50)
  const { data: fiches } = await admin.from('villes_infos').select(`ville, image_url, ${CHAMPS_CREDIT}`)
    .in('ville', top.map(v => v.ville)).not('image_url', 'is', null).limit(200)
  const lignes = (fiches ?? []) as ({ ville: string; image_url: string } & FicheCredit)[]
  const photos = new Map(lignes.map(f => [f.ville, f.image_url]))
  const credits = new Map(lignes.map(f => [f.ville, creditDepuisFiche(f.ville, f)]))

  return NextResponse.json({
    total: villes.length,
    villes: top.map(v => ({ ville: v.ville, pays: v.pays, evenements: v.n, photo: photos.get(v.ville) ?? null, credit: credits.get(v.ville) ?? null })),
  }, { headers: { 'Cache-Control': 'public, s-maxage=3600, stale-while-revalidate=600' } })
}
