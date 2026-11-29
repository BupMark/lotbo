import { NextResponse } from 'next/server'
import { createClient } from '@supabase/supabase-js'
import { verifierAdmin } from '../../../../lib/adminAuth'
import { codeVersNomPays, normaliserVille } from '../../../../lib/normalisation'

// 29 nov. 2026 — Complète ville / pays manquants à partir des coordonnées GPS
// (géocodage inverse Mapbox, nom de ville en anglais). Ne remplit que les
// champs vides. Ignore les matchs « sports » (outil dédié) et les points
// partagés par plusieurs événements (souvent un centre de pays par défaut).
// Corps JSON : { apercu?: boolean (défaut true), limite?: number (1-100) }

export const maxDuration = 60

interface Ligne {
  id: string, titre: string, source: string | null,
  ville: string | null, pays: string | null,
  latitude: number | null, longitude: number | null,
}
interface ContexteMapbox { id: string, text: string, short_code?: string }
interface FeatureMapbox { text?: string, place_type?: string[], properties?: { short_code?: string }, context?: ContexteMapbox[] }

async function geocodageInverse(lat: number, lng: number): Promise<{ ville: string | null, paysIso: string | null } | null> {
  const token = process.env.NEXT_PUBLIC_MAPBOX_TOKEN
  if (!token) return null
  const url = `https://api.mapbox.com/geocoding/v5/mapbox.places/${lng},${lat}.json?access_token=${token}&types=place,country&language=en`
  const res = await fetch(url)
  if (!res.ok) return null
  const data = await res.json() as { features?: FeatureMapbox[] }
  const place = data.features?.find(f => f.place_type?.includes('place'))
  const pays = data.features?.find(f => f.place_type?.includes('country'))
  const iso = pays?.properties?.short_code
    ?? place?.context?.find(c => c.id.startsWith('country.'))?.short_code
  return { ville: place?.text ?? null, paysIso: iso ? iso.toUpperCase() : null }
}

const vide = (v: string | null) => !v || !v.trim()

export async function POST(request: Request) {
  const secret = request.headers.get('x-internal-secret')
  if (!(secret && secret === process.env.INTERNAL_API_SECRET)) {
    const acces = await verifierAdmin(request)
    if (!acces.ok) return NextResponse.json({ error: 'Non autorisé' }, { status: 401 })
  }
  const corps = await request.json().catch(() => ({})) as { apercu?: boolean, limite?: number }
  const apercu = corps.apercu !== false
  const limite = Math.min(Math.max(Number(corps.limite) || 100, 1), 100)

  const admin = createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_ROLE_KEY!,
    { auth: { autoRefreshToken: false, persistSession: false } }
  )

  const { data, error } = await admin.from('evenements')
    .select('id, titre, source, ville, pays, latitude, longitude')
    .eq('statut', 'approuve')
    .neq('source', 'sports')
    .not('latitude', 'is', null).not('longitude', 'is', null)
    .or('ville.is.null,ville.eq.,pays.is.null,pays.eq.')
    .order('id', { ascending: true })
    .limit(limite)
  if (error) return NextResponse.json({ error: error.message }, { status: 500 })
  const lignes = (data || []) as Ligne[]

  // Points partagés par 3 événements ou plus : probablement un point par défaut
  const parPoint = new Map<string, number>()
  for (const l of lignes) {
    const cle = `${Number(l.latitude).toFixed(4)},${Number(l.longitude).toFixed(4)}`
    parPoint.set(cle, (parPoint.get(cle) || 0) + 1)
  }

  const resultats: { titre: string, source: string | null, gps: string, ville: string | null, pays: string | null, statut: string }[] = []
  let corriges = 0
  for (const l of lignes) {
    const lat = Number(l.latitude), lng = Number(l.longitude)
    const gps = `${lat.toFixed(4)},${lng.toFixed(4)}`
    if ((lat === 0 && lng === 0) || (parPoint.get(gps) || 0) >= 3) {
      resultats.push({ titre: l.titre, source: l.source, gps, ville: null, pays: null, statut: 'point_suspect' })
      continue
    }
    const geo = await geocodageInverse(lat, lng)
    if (!geo || (!geo.ville && !geo.paysIso)) {
      resultats.push({ titre: l.titre, source: l.source, gps, ville: null, pays: null, statut: 'introuvable' })
      continue
    }
    const ville = vide(l.ville) ? (geo.ville ? normaliserVille(geo.ville) : null) : l.ville
    const pays = vide(l.pays) ? (geo.paysIso ? codeVersNomPays(geo.paysIso) : null) : l.pays
    resultats.push({ titre: l.titre, source: l.source, gps, ville, pays, statut: apercu ? 'apercu' : 'corrige' })
    if (!apercu) {
      const { error: e } = await admin.from('evenements').update({ ville, pays }).eq('id', l.id)
      if (e) { resultats[resultats.length - 1].statut = `erreur: ${e.message}`; continue }
      corriges++
    }
  }
  return NextResponse.json({ apercu, traites: lignes.length, corriges, resultats })
}
