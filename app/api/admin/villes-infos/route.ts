import { NextResponse } from 'next/server'
import { createClient } from '@supabase/supabase-js'
import { verifierAdmin } from '../../../../lib/adminAuth'
import { nomVersCodePays } from '../../../../lib/normalisation'
import { trouverVille, construireFiche, languesOfficielles } from '../../../../lib/wikidataVille'
import { copierDepuisCommons, estHebergee, supprimerImage } from '../../../../lib/photoVille'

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
    .select('ville, pays, wikidata_id, statut, population, image_url, image_source, image_auteur, image_licence, image_page, extraits, maj')
    .order('ville', { ascending: true })
    .limit(2000)
  const { data, error } = vue === 'a-verifier' ? await requete.eq('statut', 'introuvable') : await requete.neq('statut', 'introuvable')
  if (error) return NextResponse.json({ error: error.message }, { status: 500 })
  const { count: aVerifier } = await admin.from('villes_infos').select('id', { count: 'exact', head: true }).eq('statut', 'introuvable')
  const { count: fiches } = await admin.from('villes_infos').select('id', { count: 'exact', head: true }).neq('statut', 'introuvable')
  const { count: sansLangues } = await admin.from('villes_infos').select('id', { count: 'exact', head: true })
    .neq('statut', 'introuvable').not('wikidata_id', 'is', null).is('langues_officielles', null)
  return NextResponse.json({
    villes: (data ?? []).map(v => ({
      ville: v.ville, pays: v.pays, wikidata_id: v.wikidata_id, statut: v.statut, population: v.population,
      photo: !!v.image_url, image_url: v.image_url, image_source: v.image_source,
      image_hebergee: estHebergee(v.image_url), image_auteur: v.image_auteur, image_licence: v.image_licence, image_page: v.image_page,
      langues: Object.keys((v.extraits as Record<string, string> | null) ?? {}), maj: v.maj,
    })),
    compteurs: { fiches: fiches ?? 0, aVerifier: aVerifier ?? 0 },
    sansLangues: sansLangues ?? 0,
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
  const corps = await request.json().catch(() => ({})) as { action?: string, apercu?: boolean, limite?: number, ville?: string, pays?: string, qid?: string }
  const apercu = corps.apercu !== false
  const limite = Math.min(Math.max(Number(corps.limite) || 4, 1), 6)
  const qidForce = corps.qid && /^Q\d+$/.test(corps.qid) ? corps.qid : null

  const admin = createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_ROLE_KEY!,
    { auth: { autoRefreshToken: false, persistSession: false } }
  )

  // Compléter les langues officielles des fiches existantes, par lots de 20
  if (corps.action === 'langues') {
    const { data, error } = await admin.from('villes_infos').select('id, wikidata_id')
      .neq('statut', 'introuvable').not('wikidata_id', 'is', null).is('langues_officielles', null).limit(20)
    if (error) return NextResponse.json({ error: error.message }, { status: 500 })
    let faites = 0
    for (const f of data ?? []) {
      const langues = await languesOfficielles(f.wikidata_id as string)
      if (!langues) continue                                   // Wikidata injoignable : on réessaiera
      const { error: e } = await admin.from('villes_infos').update({ langues_officielles: langues }).eq('id', f.id)
      if (!e) faites++
    }
    return NextResponse.json({ traitees: (data ?? []).length, faites })
  }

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
      // Photo : une photo manuelle n'est jamais écrasée ; une photo Commons est copiée
      // dans le bucket « villes » (si la copie échoue, l'adresse Commons sert en attendant).
      const { data: existant } = await admin.from('villes_infos')
        .select('image_url, image_source, image_commons').eq('ville', c.ville).eq('pays', c.pays).maybeSingle()
      const ex = existant as { image_url: string | null, image_source: string | null, image_commons: string | null } | null
      const { image_url, image_page, image_auteur, image_licence, ...reste } = fiche
      let photo: Record<string, string | null> = {}
      let copie: string | null = null
      if (ex?.image_source !== 'manuelle') {
        if (image_url && ex?.image_commons === image_url && estHebergee(ex.image_url)) {
          photo = { image_page, image_auteur, image_licence }       // même photo, déjà hébergée
        } else if (image_url) {
          copie = await copierDepuisCommons(admin, c.ville, c.pays, image_url)
          photo = { image_url: copie ?? image_url, image_commons: image_url, image_source: 'commons', image_page, image_auteur, image_licence }
        } else {
          photo = { image_url: null, image_commons: null, image_source: null, image_page: null, image_auteur: null, image_licence: null }
        }
      }
      const { error } = await admin.from('villes_infos').upsert({
        ville: c.ville, pays: c.pays, ...reste, ...photo,
        statut: qidForce ? 'verifie' : 'auto', maj: new Date().toISOString(),
      }, { onConflict: 'ville,pays' })
      if (error) {
        resultats[resultats.length - 1].statut = `erreur: ${error.message}`
        if (copie) await supprimerImage(admin, copie)
      } else if ('image_url' in photo && ex?.image_url !== photo.image_url) {
        await supprimerImage(admin, ex?.image_url)
      }
    }
  }
  return NextResponse.json({ apercu, traites: cibles.length, resultats })
}
