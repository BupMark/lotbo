import { NextResponse } from 'next/server'
import { makeAdminClient, verifierAdminOuEnqueteur } from '../../../../../lib/adminAuth'
import { DEBUT_LIEN_ENQUETEUR, MAX_ATTRIBUTION } from '../../../../../lib/fichesTerrain'

const UUID = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i
const estUuid = (v: unknown): v is string => typeof v === 'string' && UUID.test(v)

// POST { enqueteurId, ficheIds } — donne des fiches sans nom à un enquêteur et met son
// compteur à jour. Une fiche qui a déjà un nom n'est jamais reprise.
export async function POST(request: Request) {
  const auth = await verifierAdminOuEnqueteur(request)
  if (!auth.ok) return NextResponse.json({ error: 'Non autorisé' }, { status: 401 })

  const corps = await request.json().catch(() => null) as { enqueteurId?: unknown; ficheIds?: unknown } | null
  const enqueteurId = corps?.enqueteurId
  const ficheIds = Array.isArray(corps?.ficheIds) ? [...new Set(corps.ficheIds)] : []
  if (!estUuid(enqueteurId) || !ficheIds.length || ficheIds.length > MAX_ATTRIBUTION || !ficheIds.every(estUuid)) {
    return NextResponse.json({ error: 'Demande invalide' }, { status: 400 })
  }

  const admin = makeAdminClient()
  const { data: enqueteur } = await admin
    .from('enqueteurs')
    .select('id, nom_affichage')
    .eq('id', enqueteurId)
    .eq('statut', 'actif')
    .maybeSingle()
  if (!enqueteur) return NextResponse.json({ error: 'Enquêteur introuvable' }, { status: 404 })

  // Le filtre « sans nom » est dans la mise à jour : deux admins ne peuvent pas compter
  // la même fiche deux fois.
  const { data: liees, error } = await admin
    .from('enquetes_terrain')
    .update({ enqueteur_id: enqueteur.id, enqueteur: enqueteur.nom_affichage })
    .in('id', ficheIds)
    .is('enqueteur_id', null)
    .is('enqueteur', null)
    .or('type.is.null,type.neq.public')
    .gte('created_at', DEBUT_LIEN_ENQUETEUR)
    .select('id')
  if (error) {
    console.error('[enqueteurs/attribuer]', error)
    return NextResponse.json({ error: 'Attribution impossible' }, { status: 500 })
  }

  // Même fonction que le formulaire terrain, une fois par fiche
  const attribuees: string[] = []
  const aRendre: string[] = []
  await Promise.all((liees ?? []).map(async ({ id }: { id: string }) => {
    const { error: erreurCompteur } = await admin.rpc('increment_fiches_total', { p_enqueteur_id: enqueteur.id })
    if (erreurCompteur) console.error('[enqueteurs/attribuer] compteur', erreurCompteur)
    ;(erreurCompteur ? aRendre : attribuees).push(id)
  }))
  // Une fiche non comptée redevient « sans nom » : le compteur et les fiches restent d'accord
  if (aRendre.length) {
    const { error: erreurRetour } = await admin.from('enquetes_terrain').update({ enqueteur_id: null, enqueteur: null }).in('id', aRendre)
    if (erreurRetour) console.error('[enqueteurs/attribuer] retour', aRendre, erreurRetour)
  }

  if (attribuees.length) {
    const { error: erreurJournal } = await admin.from('journal_admin').insert({
      acteur: auth.userId, origine: 'serveur', table_nom: 'enquetes_terrain', ligne_id: enqueteur.id, action: 'UPDATE',
      avant: { enqueteur_id: null }, apres: { enqueteur_id: enqueteur.id, fiches: attribuees },
    })
    if (erreurJournal) console.error('[enqueteurs/attribuer] journal', erreurJournal)
  }
  return NextResponse.json({ attribuees })
}
