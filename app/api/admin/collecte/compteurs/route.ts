import { NextResponse } from 'next/server'
import { makeAdminClient, verifierAdmin } from '../../../../../lib/adminAuth'

// Agent de collecte : compteurs du menu (fiches par statut, dépôts en échec, dépôts en cours).
export async function GET(request: Request) {
  const acces = await verifierAdmin(request)
  if (!acces.ok) return NextResponse.json({ error: 'Non autorisé' }, { status: 401 })
  const admin = makeAdminClient()
  const fiches = async (statut: string) =>
    (await admin.from('collecte_evenements').select('id', { count: 'exact', head: true }).eq('statut', statut)).count ?? 0
  const depots = async (statuts: string[]) =>
    (await admin.from('collecte_depots').select('id', { count: 'exact', head: true }).in('statut', statuts)).count ?? 0
  const taches = async (statut: string) =>
    (await admin.from('collecte_taches').select('id', { count: 'exact', head: true }).eq('statut', statut)).count ?? 0
  const [pret, a_completer, doublon, publie, echec, en_cours, a_transferer, scraper_demande, verif_juridique] = await Promise.all([
    fiches('pret'), fiches('a_completer'), fiches('doublon'), fiches('publie'), depots(['echec']), depots(['en_attente', 'en_cours']),
    taches('a_transferer'), taches('scraper_demande'), taches('verif_juridique'),
  ])
  return NextResponse.json({ pret, a_completer, doublon, publie, echec, en_cours, a_transferer, scraper_demande, verif_juridique })
}
