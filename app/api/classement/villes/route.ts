import { NextResponse } from 'next/server'
import { createClient } from '@supabase/supabase-js'
import { calculerClassementVilles } from '../../../../lib/classementVilles'
import { CHAMPS_CREDIT, creditDepuisFiche, type FicheCredit } from '../../../../lib/creditCommons'

// GET /api/classement/villes — villes classées par nombre d'événements à venir ou en cours.
// Calcul commun à tous les écrans (lib/classementVilles.ts, 19 déc. 2026).
// Réponse mise en cache une heure (s-maxage, gardée par le cache Cloudflare dans worker.ts). Photo : fiche villes_infos (bucket « villes »).

// Dynamique : avec le cache en lecture seule (open-next.config.ts), une route ISR
// resterait figée sur la valeur du build.
export const dynamic = 'force-dynamic'

export async function GET() {
  const admin = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!,
    { auth: { autoRefreshToken: false, persistSession: false } })
  const { villes, erreur } = await calculerClassementVilles(admin)
  if (erreur) return NextResponse.json({ error: erreur }, { status: 500 })

  const top = villes.slice(0, 50)
  const { data: fiches } = await admin.from('villes_infos').select(`ville, image_url, ${CHAMPS_CREDIT}`)
    .in('ville', top.map(v => v.ville)).not('image_url', 'is', null).limit(200)
  const lignes = (fiches ?? []) as ({ ville: string; image_url: string } & FicheCredit)[]
  const photos = new Map(lignes.map(f => [f.ville, f.image_url]))
  const credits = new Map(lignes.map(f => [f.ville, creditDepuisFiche(f.ville, f)]))

  return NextResponse.json({
    total: villes.length,
    villes: top.map(v => ({ ville: v.ville, pays: v.pays, evenements: v.evenements, photo: photos.get(v.ville) ?? null, credit: credits.get(v.ville) ?? null })),
  }, { headers: { 'Cache-Control': 'public, s-maxage=3600, stale-while-revalidate=600' } })
}
