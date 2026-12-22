import { NextResponse } from 'next/server'
import { makeAdminClient, verifierAdminOuEnqueteur } from '../../../../../lib/adminAuth'
import { requeteFichesSansNom } from '../../../../../lib/fichesTerrain'

// GET — progression des enquêteurs actifs et fiches terrain reçues sans nom
export async function GET(request: Request) {
  const auth = await verifierAdminOuEnqueteur(request)
  if (!auth.ok) return NextResponse.json({ error: 'Non autorisé' }, { status: 401 })

  const admin = makeAdminClient()
  const [enqueteurs, fiches] = await Promise.all([
    admin
      .from('enqueteurs')
      .select('id, nom_affichage, ville, fiches_total, photo_url')
      .eq('statut', 'actif')
      .not('nom_affichage', 'is', null)
      .order('fiches_total', { ascending: false })
      .limit(500),
    requeteFichesSansNom(admin).order('created_at', { ascending: false }).limit(500),
  ])
  if (enqueteurs.error || fiches.error) {
    console.error('[enqueteurs/suivi]', enqueteurs.error ?? fiches.error)
    return NextResponse.json({ error: 'Lecture impossible' }, { status: 500 })
  }
  return NextResponse.json({ enqueteurs: enqueteurs.data ?? [], fichesSansNom: fiches.data ?? [] })
}
