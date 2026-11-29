import { NextResponse } from 'next/server'
import { createClient } from '@supabase/supabase-js'
import { verifierAdmin } from '../../../../lib/adminAuth'
import { codeVersNomPays, normaliserVille } from '../../../../lib/normalisation'
import { geocoderStade } from '../../../../lib/geocodageStade'

// 29 nov. 2026 — Corrige les matchs importés par l'ancien scraper sports :
// coordonnées fausses (géocodage sans filtre pays) et ville/pays vides.
// Traite un lot par appel ; relancer jusqu'à restants = 0.
// Corps JSON : { limite?: number (1-50, défaut 25), apercu?: boolean }

const ISO_EMOJI: [string, string][] = [
  ['🇪🇸', 'es'], ['🇩🇪', 'de'], ['🇮🇹', 'it'], ['🇫🇷', 'fr'], ['🇹🇷', 'tr'],
  ['🏴', 'gb'], ['🏀', 'us,ca'], ['⚾', 'us,ca'], ['🏒', 'us,ca'], ['🏈', 'us'], ['🥊', 'us'],
]

interface Ligne { id: string, titre: string, lieu: string | null, pays: string | null }

function isoDepuisTitre(titre: string): string | null {
  for (const [emoji, iso] of ISO_EMOJI) if (titre.startsWith(emoji)) return iso
  return null
}

export async function POST(request: Request) {
  const secret = request.headers.get('x-internal-secret')
  if (!(secret && secret === process.env.INTERNAL_API_SECRET)) {
    const acces = await verifierAdmin(request)
    if (!acces.ok) return NextResponse.json({ error: 'Non autorisé' }, { status: 401 })
  }

  const corps = await request.json().catch(() => ({})) as { limite?: number, apercu?: boolean }
  const limite = Math.min(Math.max(Number(corps.limite) || 25, 1), 50)
  const apercu = corps.apercu === true

  const admin = createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_ROLE_KEY!,
    { auth: { autoRefreshToken: false, persistSession: false } }
  )

  const { data, error } = await admin.from('evenements')
    .select('id, titre, lieu, pays')
    .eq('statut', 'approuve').eq('source', 'sports')
    .or('ville.is.null,ville.eq.')
    .order('date_debut', { ascending: false })
    .limit(limite)
  if (error) return NextResponse.json({ error: error.message }, { status: 500 })

  const resultats: { titre: string, ville: string | null, pays: string | null, statut: string }[] = []
  let corriges = 0
  let introuvables = 0

  for (const ev of (data || []) as Ligne[]) {
    const morceaux = (ev.lieu || '').split(',').map(m => m.trim()).filter(Boolean)
    const stade = morceaux[0] || ''
    const villeLieu = morceaux.length > 1 ? morceaux[morceaux.length - 1] : ''
    const geo = await geocoderStade(stade, villeLieu, isoDepuisTitre(ev.titre))
    if (!geo || !geo.ville) {
      introuvables++
      resultats.push({ titre: ev.titre, ville: null, pays: null, statut: 'introuvable' })
      continue
    }
    const ville = normaliserVille(geo.ville)
    const pays = ev.pays || (geo.paysIso ? codeVersNomPays(geo.paysIso) : null)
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

  return NextResponse.json({ apercu, traites: resultats.length, corriges, introuvables, restants: count ?? null, resultats })
}
