import { NextResponse } from 'next/server'
import { makeAdminClient, verifierAdmin } from '../../../../../../lib/adminAuth'
import { BUCKET_COLLECTE } from '../../../../../../lib/collecte/traitement'

// Agent de collecte : lien temporaire (5 min) vers l'affiche source d'un dépôt, pour vérification seulement.
// L'affiche n'est jamais publiée (avis juridique, règle 2.2).

export async function GET(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const acces = await verifierAdmin(request)
  if (!acces.ok) return NextResponse.json({ error: 'Non autorisé' }, { status: 401 })
  const { id } = await params
  const admin = makeAdminClient()
  const { data } = await admin.from('collecte_depots').select('fichier_chemin, fichier_supprime_le').eq('id', id).maybeSingle()
  if (!data?.fichier_chemin || data.fichier_supprime_le) return NextResponse.json({ error: 'Affiche indisponible' }, { status: 404 })
  const { data: signe, error } = await admin.storage.from(BUCKET_COLLECTE).createSignedUrl(data.fichier_chemin as string, 300)
  if (error || !signe) return NextResponse.json({ error: 'Lien impossible' }, { status: 500 })
  return NextResponse.json({ url: signe.signedUrl })
}
