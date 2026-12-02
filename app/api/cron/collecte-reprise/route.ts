import { NextResponse } from 'next/server'
import { makeAdminClient } from '../../../../lib/adminAuth'
import { traiterDepot, type IssueTraitement } from '../../../../lib/collecte/traitement'

// Agent de collecte : reprise horaire des dépôts en attente (2e et 3e essais, ou after() interrompu).
export const maxDuration = 60
const PAR_PASSAGE = 4

export async function GET(request: Request) {
  if (request.headers.get('x-internal-secret') !== process.env.INTERNAL_API_SECRET) {
    return NextResponse.json({ error: 'Non autorisé' }, { status: 401 })
  }
  const admin = makeAdminClient()
  const maintenant = new Date().toISOString()
  const { data, error } = await admin.from('collecte_depots')
    .select('id')
    .in('statut', ['en_attente', 'en_cours'])
    .lte('prochain_essai', maintenant)
    .or(`verrou_jusqu_a.is.null,verrou_jusqu_a.lt.${maintenant}`)
    .order('cree_le', { ascending: true })
    .limit(PAR_PASSAGE)
  if (error) return NextResponse.json({ error: error.message }, { status: 500 })

  const issues: Record<IssueTraitement, number> = { traite: 0, echec: 0, reessai: 0, ignore: 0 }
  for (const { id } of data ?? []) issues[await traiterDepot(admin, id as string)]++
  return NextResponse.json({ success: true, examines: (data ?? []).length, ...issues })
}
