import { NextResponse } from 'next/server'
import { makeAdminClient, verifierAdminOuEnqueteur } from '../../../../../lib/adminAuth'
import { ANCIENS_NOMS, enListe, type FicheStat } from '../../../../../lib/fichesTerrain'

const PAGE = 1000
const PAGES_MAX = 10

interface Ligne {
  created_at: string
  date: string | null
  type: string | null
  enqueteur: string | null
  enqueteur_id: string | null
  zone: string | null
  ville: string | null
  profil: string | null
  a1: unknown
  a2: unknown
  a3: number | null
  a4: unknown
  a6: unknown
  a7: unknown
}

// GET — fiches terrain et questionnaire public, sans contact, note ni citation.
// Les calculs se font dans le navigateur (limite CPU du Worker).
export async function GET(request: Request) {
  const auth = await verifierAdminOuEnqueteur(request)
  if (!auth.ok) return NextResponse.json({ error: 'Non autorisé' }, { status: 401 })

  const admin = makeAdminClient()
  const lignes: Ligne[] = []
  for (let page = 0; page < PAGES_MAX; page++) {
    const { data, error } = await admin
      .from('enquetes_terrain')
      .select('created_at, date, type, enqueteur, enqueteur_id, zone, ville, profil, a1, a2, a3, a4, a6, a7')
      .order('created_at', { ascending: false })
      .order('id')
      .range(page * PAGE, (page + 1) * PAGE - 1)
    if (error) {
      console.error('[enqueteurs/statistiques]', error)
      return NextResponse.json({ error: 'Lecture impossible' }, { status: 500 })
    }
    lignes.push(...(data ?? []) as Ligne[])
    if ((data ?? []).length < PAGE) break
  }

  const { data: enqueteurs, error } = await admin.from('enqueteurs').select('id, nom_affichage').limit(500)
  if (error) {
    console.error('[enqueteurs/statistiques]', error)
    return NextResponse.json({ error: 'Lecture impossible' }, { status: 500 })
  }

  const parAncienNom = new Map(Object.entries(ANCIENS_NOMS).map(([id, nom]) => [nom, id]))
  const fiches: FicheStat[] = lignes.map(l => ({
    date: l.date ?? l.created_at.slice(0, 10),
    source: l.type === 'public' ? 'public' : 'terrain',
    enqueteurId: l.enqueteur_id ?? (l.enqueteur ? parAncienNom.get(l.enqueteur) ?? null : null),
    nom: l.enqueteur,
    lieu: l.zone ?? l.ville,
    profil: l.profil,
    canaux: enListe(l.a1),
    rate: enListe(l.a2),
    interet: l.a3,
    freins: enListe(l.a4),
    telephone: enListe(l.a6),
    langues: enListe(l.a7),
  }))
  return NextResponse.json({ fiches, enqueteurs: enqueteurs ?? [] })
}
