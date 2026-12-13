import { NextResponse } from 'next/server'
import { makeAdminClient } from '../../../../lib/adminAuth'
import { PALIERS_SUPPORTEUR, estPalierSupporteur, type PalierSupporteur } from '../../../../lib/supporteurs'

// Supporteurs Fondateurs reliés à un compte : { user_id: palier }, pour poser le médaillon
// sur les petits avatars (fil Ansanm, commentaires…). Information déjà publique (page membre).
export async function GET() {
  const db = makeAdminClient()
  const { data } = await db.from('supporters').select('user_id, palier').not('user_id', 'is', null)
  const paliers: Record<string, PalierSupporteur> = {}
  for (const s of (data ?? []) as { user_id: string; palier: string | null }[]) {
    if (!estPalierSupporteur(s.palier)) continue
    const deja = paliers[s.user_id]
    if (!deja || PALIERS_SUPPORTEUR.indexOf(s.palier) > PALIERS_SUPPORTEUR.indexOf(deja)) paliers[s.user_id] = s.palier
  }
  return NextResponse.json(paliers, { headers: { 'Cache-Control': 'public, s-maxage=600, stale-while-revalidate=3600' } })
}
