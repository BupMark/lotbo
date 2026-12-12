import { NextResponse } from 'next/server'
import { makeAdminClient, verifierUtilisateurConnecte } from '../../../../lib/adminAuth'
import { fonctionnaliteVisible } from '../../../../lib/fonctionnalites'

// Le social léger (n° 16) est-il visible pour ce compte ? Sert à afficher les liens vers les pages membres.
export async function GET(request: Request) {
  const acces = await verifierUtilisateurConnecte(request)
  const { visible } = await fonctionnaliteVisible(makeAdminClient(), 'social_leger', acces.ok ? acces.userId : undefined)
  return NextResponse.json({ visible }, { headers: { 'Cache-Control': 'private, no-store' } })
}
