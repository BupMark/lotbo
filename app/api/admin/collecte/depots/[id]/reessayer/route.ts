import { NextResponse, after } from 'next/server'
import { makeAdminClient, verifierAdmin } from '../../../../../../../lib/adminAuth'
import { traiterDepot } from '../../../../../../../lib/collecte/traitement'

// Agent de collecte : relancer un dépôt en échec (fichier encore présent seulement).
export const maxDuration = 60

export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const acces = await verifierAdmin(request)
  if (!acces.ok) return NextResponse.json({ error: 'Non autorisé' }, { status: 401 })
  const { id } = await params
  const admin = makeAdminClient()
  const { data } = await admin.from('collecte_depots')
    .update({ statut: 'en_attente', essais: 0, raison: null, prochain_essai: new Date().toISOString(), verrou_jusqu_a: null })
    .eq('id', id).eq('statut', 'echec').in('type', ['image', 'pdf'])
    .not('fichier_chemin', 'is', null).is('fichier_supprime_le', null)
    .select('id').maybeSingle()
  if (!data) return NextResponse.json({ error: 'Impossible de réessayer ce dépôt' }, { status: 409 })
  after(async () => { await traiterDepot(makeAdminClient(), id) })
  return NextResponse.json({ success: true })
}
