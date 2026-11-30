import { NextResponse } from 'next/server'
import { createClient } from '@supabase/supabase-js'
import { verifierAdmin } from '../../../../lib/adminAuth'
import { nomVersCodePays } from '../../../../lib/normalisation'
import { trouverVille, construireFiche } from '../../../../lib/wikidataVille'

// 29 nov. 2026 — Remplit villes_infos (fiche de ville) depuis Wikidata,
// Wikipédia et Commons, en commençant par les villes qui ont le plus
// d'événements. Garde-fou : si le point Wikidata est à plus de 60 km des
// événements de la ville, rien n'est enregistré (« a_verifier »).
// Corps JSON : { apercu?: boolean (défaut true), limite?: 1-6 (défaut 4),
//                ville?: string, pays?: string, qid?: string (forcer un élément) }

export const maxDuration = 60

// GET (admin) — ?vue=fiches | sans-fiche | a-verifier : listes de l'écran Admin › Villes
export async function GET(request: Request) {
  const acces = await verifierAdmin(request)
  if (!acces.ok) return NextResponse.json({ error: 'Non autorisé' }, { status: 401 })
  const vue = new URL(request.url).searchParams.get('vue') ?? 'fiches'
  const admin = createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_ROLE_KEY!,
    { auth: { autoRefreshToken: false, persistSession: false } }
  )
  if (vue === 'sans-fiche') {
    const { data, error } = await admin.rpc('villes_sans_fiche', { p_limite: 50 })
    if (error) return NextResponse.json({ error: error.message }, { status: 500 })
    return NextResponse.json({ villes: data ?? [] })
  }
  const requete = admin.from('villes_infos')
    .select('ville, pays, wikidata_id, statut, population, image_url, extraits, maj')
    .order('ville', { ascending: true })
    .limit(2000)
  const { data, error } = vue === 'a-verifier' ? await requete.eq('statut', 'introuvable') : await requete.neq('statut', 'introuvable')
  if (error) return NextResponse.json({ error: error.message }, { status: 500 })
  const { count: aVerifier } = await admin.from('villes_infos').select('id', { count: 'exact', head: true }).eq('statut', 'introuvable')
  const { count: fiches } = await admin.from('villes_infos').select('id', { count: 'exact', head: true }).neq('statut', 'introuvable')
  return NextResponse.json({
    villes: (data ?? []).map(v => ({
      ville: v.ville, pays: v.pays, wikidata_id: v.wikidata_id, statut: v.statut, population: v.population,
      photo: !!v.image_url, langues: Object.keys((v.extraits as Record<string, string> | null) ?? {}), maj: v.maj,
    })),
    compteurs: { fiches: fiches ?? 0, aVerifier: aVerifier ?? 0 },
  })
}

interface Cible { ville: string, pays: string, evenements?: number }

function distanceKm(a: { lat: number, lng: number }, b: { lat: number, lng: number }): number {
  const r = Math.PI / 180
  const x = (b.lng - a.lng) * r * Math.cos(((a.lat + b.lat) / 2) * r)
  const y = (b.lat - a.lat) * r
  return Math.sqrt(x * x + y * y) * 6371
}

function mediane(v: number[]): number | null {
  if (!v.length) return null
  const t = [...v].sort((a, b) => a - b)
  return t[Math.floor(t.length / 2)]
}

export async function POST(request: Request) {
  const secret = request.headers.get('x-internal-secret')
  if (!(secret && secret === process.env.INTERNAL_API_SECRET)) {
    const acces = await verifierAdmin(request)
    if (!acces.ok) return NextResponse.json({ error: 'Non autorisé' }, { status: 401 })
  }
  const corps = await request.json().catch(() => ({})) as { apercu?: boolean, limite?: number, ville?: string, pays?: string, qid?: string }
  const apercu = corps.apercu !== false
  const limite = Math.min(Math.max(Number(corps.limite) || 4, 1), 6)
  const qidForce = corps.qid && /^Q\d+$/.test(corps.qid) ? corps.qid : null

  const admin = createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_ROLE_KEY!,
    { auth: { autoRefreshToken: false, persistSession: false } }
  )

  let cibles: Cible[]
  if (corps.ville && corps.pays) {
    cibles = [{ ville: corps.ville, pays: corps.pays }]
  } else {
    const { data, error } = await admin.rpc('villes_sans_fiche', { p_limite: limite })
    if (error) return NextResponse.json({ error: error.message }, { status: 500 })
    cibles = (data || []) as Cible[]
  }

  const resultats: Record<string, unknown>[] = []
  for (const c of cibles) {
    const iso = nomVersCodePays(c.pays)
    // Point de référence : médiane des événements de la ville
    const { data: pts } = await admin.from('evenements').select('latitude, longitude')
      .eq('statut', 'approuve').eq('ville', c.ville).eq('pays', c.pays)
      .not('latitude', 'is', null).limit(500)
    const lat = mediane((pts || []).map(p => Number(p.latitude)).filter(Number.isFinite))
    const lng = mediane((pts || []).map(p => Number(p.longitude)).filter(Number.isFinite))
    const ref = lat !== null && lng !== null ? { lat, lng } : null
    const diagnostic: string[] = []
    const trouve = qidForce ? null : (iso ? await trouverVille(c.ville, iso, ref, diagnostic) : null)
    const qid = qidForce ?? trouve?.qid ?? null
    if (!qid) {
      resultats.push({
        ville: c.ville, pays: c.pays, statut: 'introuvable', iso,
        reference: ref ? `${ref.lat.toFixed(3)},${ref.lng.toFixed(3)} (${(pts || []).length} pts)` : null,
        candidats: diagnostic.slice(0, 8),
      })
      if (!apercu) {
        await admin.from('villes_infos').upsert({ ville: c.ville, pays: c.pays, statut: 'introuvable', maj: new Date().toISOString() }, { onConflict: 'ville,pays' })
      }
      continue
    }
    const fiche = await construireFiche(qid)
    if (!fiche) { resultats.push({ ville: c.ville, pays: c.pays, qid, statut: 'erreur_wikidata' }); continue }

    // Garde-fou de distance avec les événements de la ville
    const km = ref && fiche.latitude !== null && fiche.longitude !== null
      ? Math.round(distanceKm(ref, { lat: fiche.latitude, lng: fiche.longitude }))
      : null
    const suspect = km !== null && km > 60 && !qidForce

    resultats.push({
      ville: c.ville, pays: c.pays, qid, km,
      statut: suspect ? 'a_verifier' : (apercu ? 'apercu' : 'enregistre'),
      population: fiche.population, annee: fiche.population_annee,
      region: fiche.region?.fr ?? fiche.region?.en ?? null,
      description: fiche.descriptions?.fr ?? fiche.descriptions?.en ?? null,
      langues_extrait: Object.keys(fiche.extraits ?? {}),
      photo: fiche.image_url ? `${fiche.image_licence ?? '?'} · ${fiche.image_auteur ?? '?'}` : null,
    })
    if (!apercu && suspect) {
      // Mis de côté (élément candidat conservé pour vérification manuelle)
      await admin.from('villes_infos').upsert({ ville: c.ville, pays: c.pays, wikidata_id: qid, statut: 'introuvable', maj: new Date().toISOString() }, { onConflict: 'ville,pays' })
    }
    if (!apercu && !suspect) {
      const { error } = await admin.from('villes_infos').upsert({
        ville: c.ville, pays: c.pays, ...fiche,
        statut: qidForce ? 'verifie' : 'auto', maj: new Date().toISOString(),
      }, { onConflict: 'ville,pays' })
      if (error) resultats[resultats.length - 1].statut = `erreur: ${error.message}`
    }
  }
  return NextResponse.json({ apercu, traites: cibles.length, resultats })
}
