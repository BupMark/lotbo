import { NextResponse } from 'next/server'
import { createClient } from '@supabase/supabase-js'

// Rang mondial d'une ville (12 déc. 2026) : même règle que la page /classement › Villes
// (/api/classement/villes : événements approuvés à venir, non annulés), pour que le rang affiché
// corresponde à la position dans la liste.
// GET ?ville=Jacmel → { rang, total } ; rang null si la ville n'a aucun événement à venir.
// Le classement entier est gardé 30 min en mémoire et en cache CDN.

const DUREE_CACHE_MS = 30 * 60 * 1000
const PAGE = 5000
const MAX_PAGES = 20

let cache: { quand: number; rangs: Map<string, number>; total: number } | null = null

async function calculer() {
  if (cache && Date.now() - cache.quand < DUREE_CACHE_MS) return cache
  const db = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!,
    { auth: { autoRefreshToken: false, persistSession: false } })
  const aujourdhui = new Date().toISOString().split('T')[0]
  const compte = new Map<string, number>()
  for (let p = 0; p < MAX_PAGES; p++) {
    const { data, error } = await db.from('evenements').select('ville')
      .eq('statut', 'approuve').is('annule_at', null).not('ville', 'is', null)
      .gte('date_debut', aujourdhui)
      .order('id', { ascending: true }).range(p * PAGE, (p + 1) * PAGE - 1)
    if (error) throw error
    for (const e of (data ?? []) as { ville: string | null }[]) if (e.ville) compte.set(e.ville, (compte.get(e.ville) ?? 0) + 1)
    if (!data || data.length < PAGE) break
  }
  const tri = [...compte.entries()].sort((a, b) => b[1] - a[1])
  const rangs = new Map<string, number>()
  tri.forEach(([ville], i) => rangs.set(ville, i + 1))
  cache = { quand: Date.now(), rangs, total: tri.length }
  return cache
}

export async function GET(request: Request) {
  const ville = (new URL(request.url).searchParams.get('ville') ?? '').trim()
  if (!ville) return NextResponse.json({ rang: null, total: 0 })
  try {
    const { rangs, total } = await calculer()
    return NextResponse.json({ rang: rangs.get(ville) ?? null, total },
      { headers: { 'Cache-Control': 'public, s-maxage=1800, stale-while-revalidate=3600' } })
  } catch {
    return NextResponse.json({ rang: null, total: 0 }, { status: 500 })
  }
}
