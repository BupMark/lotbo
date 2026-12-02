import { NextResponse } from 'next/server'
import { makeAdminClient, verifierAdmin } from '../../../../../lib/adminAuth'

// Agent de collecte : tâches par site (À transférer, Scrapers demandés, Vérif. juridique, Terminées).
const VUES = ['a_transferer', 'scraper_demande', 'verif_juridique', 'terminee'] as const

export async function GET(request: Request) {
  const acces = await verifierAdmin(request)
  if (!acces.ok) return NextResponse.json({ error: 'Non autorisé' }, { status: 401 })
  const vue = new URL(request.url).searchParams.get('vue') ?? 'a_transferer'
  if (!VUES.includes(vue as typeof VUES[number])) return NextResponse.json({ error: 'Vue inconnue' }, { status: 400 })
  const { data, error } = await makeAdminClient().from('collecte_taches')
    .select('id, domaine, categorie_source, statut, raison, analyse_ia, decision, decide_le, nb_depots, envoye_le, note, cree_le, modifie_le')
    .eq('statut', vue).order('modifie_le', { ascending: false }).limit(200)
  if (error) return NextResponse.json({ error: 'Lecture impossible' }, { status: 500 })
  return NextResponse.json({ taches: data ?? [] })
}
