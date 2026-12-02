import { NextResponse } from 'next/server'
import { makeAdminClient } from '../../../../lib/adminAuth'
import { BUCKET_COLLECTE } from '../../../../lib/collecte/traitement'

// Agent de collecte : purge des fichiers sources (avis juridique, règle 2.3).
// Un fichier est supprimé au plus tard 72 h après la décision sur toutes ses fiches
// (publiées ou écartées), ou 72 h après un échec définitif. Aucun stockage permanent.

export const maxDuration = 60
const DELAI_MS = 71 * 3600 * 1000   // passage horaire : suppression avant 72 h
const PAR_PASSAGE = 200

export async function GET(request: Request) {
  if (request.headers.get('x-internal-secret') !== process.env.INTERNAL_API_SECRET) {
    return NextResponse.json({ error: 'Non autorisé' }, { status: 401 })
  }
  const admin = makeAdminClient()
  const limite = new Date(Date.now() - DELAI_MS).toISOString()

  const [decides, echecs] = await Promise.all([
    admin.from('collecte_depots').select('id, fichier_chemin')
      .not('fichier_chemin', 'is', null).is('fichier_supprime_le', null).lt('decide_le', limite).limit(PAR_PASSAGE),
    admin.from('collecte_depots').select('id, fichier_chemin')
      .not('fichier_chemin', 'is', null).is('fichier_supprime_le', null).eq('statut', 'echec').lt('traite_le', limite).limit(PAR_PASSAGE),
  ])
  if (decides.error || echecs.error) return NextResponse.json({ error: 'Lecture impossible' }, { status: 500 })

  // Sécurité : ne jamais purger un dépôt dont une fiche attend encore une décision
  const candidats = [...(decides.data ?? []), ...(echecs.data ?? [])]
  const aPurger: { id: string; chemin: string }[] = []
  for (const d of candidats) {
    const { count } = await admin.from('collecte_evenements').select('id', { count: 'exact', head: true })
      .eq('depot_id', d.id).in('statut', ['pret', 'a_completer', 'doublon'])
    if ((count ?? 0) === 0) aPurger.push({ id: d.id as string, chemin: d.fichier_chemin as string })
  }
  if (!aPurger.length) return NextResponse.json({ success: true, purges: 0 })

  const { error } = await admin.storage.from(BUCKET_COLLECTE).remove(aPurger.map(d => d.chemin))
  if (error) return NextResponse.json({ error: `Suppression impossible : ${error.message}` }, { status: 500 })
  await admin.from('collecte_depots')
    .update({ fichier_chemin: null, fichier_supprime_le: new Date().toISOString(), texte_masque: null })
    .in('id', aPurger.map(d => d.id))
  return NextResponse.json({ success: true, purges: aPurger.length })
}
