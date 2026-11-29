import { NextResponse } from 'next/server'
import { createClient } from '@supabase/supabase-js'
import { verifierAdmin } from '../../../../lib/adminAuth'
import { codeVersNomPays, normaliserVille } from '../../../../lib/normalisation'
import { lireEvenementSportsDb, villeDuMatch, geocoderVille } from '../../../../lib/geocodageStade'

// 29 nov. 2026 — Corrige les matchs importés par l'ancien scraper sports :
// coordonnées fausses (géocodage sans filtre pays) et ville/pays vides.
// Traite un lot par appel ; relancer jusqu'à restants = 0.
// Ville relue chez TheSportsDB (événement → stade), puis géocodage de la VILLE.
// Corps JSON : { limite?: number (1-15, défaut 10), apercu?: boolean, depart?: number }

interface Ligne { id: string, titre: string, source_id: string | null, pays: string | null }

const pause = (ms: number) => new Promise(r => setTimeout(r, ms))

export const maxDuration = 60

export async function POST(request: Request) {
  const secret = request.headers.get('x-internal-secret')
  if (!(secret && secret === process.env.INTERNAL_API_SECRET)) {
    const acces = await verifierAdmin(request)
    if (!acces.ok) return NextResponse.json({ error: 'Non autorisé' }, { status: 401 })
  }

  const corps = await request.json().catch(() => ({})) as { limite?: number, apercu?: boolean, depart?: number }
  const limite = Math.min(Math.max(Number(corps.limite) || 3, 1), 6)
  const depart = Math.max(Number(corps.depart) || 0, 0)
  const apercu = corps.apercu === true

  const admin = createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_ROLE_KEY!,
    { auth: { autoRefreshToken: false, persistSession: false } }
  )

  const { data, error } = await admin.from('evenements')
    .select('id, titre, source_id, pays')
    .eq('statut', 'approuve').eq('source', 'sports')
    .or('ville.is.null,ville.eq.')
    .order('date_debut', { ascending: false })
    .order('id', { ascending: true })
    .range(depart, depart + limite - 1)
  if (error) return NextResponse.json({ error: error.message }, { status: 500 })

  const resultats: { titre: string, ville: string | null, pays: string | null, statut: string }[] = []
  const lignes = (data || []) as Ligne[]
  let corriges = 0
  let introuvables = 0

  for (const ev of lignes) {
    // TheSportsDB gratuit : ~30 requêtes/min — on espace les appels
    const evSdb = ev.source_id ? await lireEvenementSportsDb(ev.source_id) : null
    await pause(2000)
    const lieuMatch = evSdb ? await villeDuMatch(evSdb) : null
    if (evSdb?.idVenue) await pause(2000)
    const geo = lieuMatch ? await geocoderVille(lieuMatch.ville, lieuMatch.paysAnglais) : null
    if (!geo) {
      introuvables++
      resultats.push({ titre: ev.titre, ville: lieuMatch?.ville ?? null, pays: null, statut: evSdb ? 'introuvable' : 'evenement_absent_sportsdb' })
      continue
    }
    const ville = normaliserVille(geo.ville)
    // Pays du géocodage d'abord : l'ancien import mettait « USA » aux matchs de Toronto
    const pays = geo.paysIso ? codeVersNomPays(geo.paysIso) : ev.pays
    resultats.push({ titre: ev.titre, ville, pays, statut: apercu ? 'apercu' : 'corrige' })
    if (!apercu) {
      const { error: errMaj } = await admin.from('evenements')
        .update({ latitude: geo.latitude, longitude: geo.longitude, ville, pays })
        .eq('id', ev.id)
      if (errMaj) { resultats[resultats.length - 1].statut = `erreur: ${errMaj.message}`; continue }
      corriges++
    }
  }

  const { count } = await admin.from('evenements')
    .select('id', { count: 'exact', head: true })
    .eq('statut', 'approuve').eq('source', 'sports')
    .or('ville.is.null,ville.eq.')

  return NextResponse.json({ apercu, depart, traites: resultats.length, corriges, introuvables, restants: count ?? null, resultats })
}
