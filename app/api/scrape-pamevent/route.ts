import { NextResponse } from 'next/server'
import { createClient } from '@supabase/supabase-js'
import { verifierAdmin } from '../../../lib/adminAuth'
import { verifierDoublon } from '../../../lib/deduplication'
import { normaliserVille } from '../../../lib/normalisation'
import { geocode } from '../../../lib/geocodage'

// Pamevent (Haïti). Rewritten 12 Dec 2026: event pages no longer carry the
// Google Calendar location link nor a category link, so every event fell back
// to the same Port-au-Prince coordinates and to 'Célébration communautaire'.
// Now reads the JSON-LD (venue + address), geocodes it with the shared chain,
// sends unplaceable events to manual geo review, and derives the category
// from the title and description.

export const maxDuration = 60

const HEADERS = {
  'User-Agent': 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
  'Accept-Language': 'fr-FR,fr;q=0.9,en;q=0.8',
}

const NB_PAGES_MAX = 6              // listing pages read (about 12 events each)
const MAX_FICHES_PAR_APPEL = 25
const BUDGET_MS = 45_000

interface JsonLdPamevent {
  '@type'?: string
  name?: string
  startDate?: string
  endDate?: string
  image?: string
  description?: string
  location?: { name?: string; address?: string | { streetAddress?: string; addressLocality?: string } }
  offers?: { price?: string | number; lowPrice?: string | number } | { price?: string | number; lowPrice?: string | number }[]
}

const MOTS_FESTIVAL = /\b(festival|fest|carnaval|kanaval|rara|fete patronale)\b/
const MOTS_EXPO = /\b(expo|exposition|foire|vernissage|galerie|musee|livre|livres|ecrivain|litterature|artisanat|salon)\b/
const MOTS_SPECTACLE = /\b(concert|spectacle|show|live|theatre|teyat|danse|dance|ballet|chorale|gospel|jazz|konpa|kompa|compas|rasin|twoubadou|slam|poesie|powezi|conte|humour|comedie|stand up|cinema|cine|film|projection|musique|music|mizik|fanfare|orchestre|recital|opera|culture|culturel|art|bal|matinee)\b/
const MOTS_SPORT = /\b(match|tournoi|football|foot|basket|marathon|course)\b/
const MOTS_FORMATION = /\b(formation|seminaire|atelier|workshop|conference|webinaire|masterclass)\b/

function sansAccents(s: string): string {
  return s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase()
}

function decoderEntites(s: string): string {
  // og:title is double-encoded ("d&amp;#039;amour"): decode &amp; first
  return s
    .replace(/&amp;/g, '&')
    .replace(/&#0?39;/g, '\'')
    .replace(/&quot;/g, '"')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&nbsp;/g, ' ')
}

function categorieDepuisTexte(titre: string, description: string): string {
  const t = sansAccents(titre).replace(/[^a-z0-9' ]+/g, ' ')
  const d = sansAccents(description).replace(/[^a-z0-9' ]+/g, ' ')
  for (const texte of [t, d]) {
    if (MOTS_FESTIVAL.test(texte)) return 'Festival'
    if (MOTS_SPORT.test(texte)) return 'Tournoi / Compétition'
    if (MOTS_FORMATION.test(texte)) return 'Formation / Séminaire'
    if (MOTS_EXPO.test(texte)) return 'Foire / Exposition'
    if (MOTS_SPECTACLE.test(texte)) return 'Concert / Spectacle'
  }
  return 'Célébration communautaire'
}

function extraireJsonLd(html: string): JsonLdPamevent | null {
  const regex = /<script type="application\/ld\+json">([\s\S]*?)<\/script>/g
  let m: RegExpExecArray | null
  while ((m = regex.exec(html)) !== null) {
    try {
      const parsed = JSON.parse(m[1]) as { '@graph'?: JsonLdPamevent[] } & JsonLdPamevent
      const items: JsonLdPamevent[] = Array.isArray(parsed['@graph']) ? parsed['@graph'] : [parsed]
      for (const item of items) {
        if (item.name && item.startDate) return item
      }
    } catch {
      continue
    }
  }
  return null
}

function adresseTexte(loc: JsonLdPamevent['location']): string {
  if (!loc?.address) return ''
  if (typeof loc.address === 'string') return loc.address.trim()
  return [loc.address.streetAddress, loc.address.addressLocality].filter(Boolean).join(', ')
}

function prixDe(ev: JsonLdPamevent, html: string): 'gratuit' | 'payant' {
  const offers = Array.isArray(ev.offers) ? ev.offers : ev.offers ? [ev.offers] : []
  if (offers.length > 0) {
    const v = offers[0].lowPrice ?? offers[0].price
    const n = typeof v === 'number' ? v : parseFloat(String(v ?? ''))
    if (!isNaN(n)) return n === 0 ? 'gratuit' : 'payant'
  }
  return /\$\s?\d+(\.\d{2})?\b/.test(html) ? 'payant' : 'gratuit'
}

export async function GET(request: Request) {
  const debut = Date.now()
  // SEC E5 — secret interne (GitHub Actions) ou session admin, comme les autres scrapers
  const secret = request.headers.get('x-internal-secret')
  if (!process.env.INTERNAL_API_SECRET || secret !== process.env.INTERNAL_API_SECRET) {
    const acces = await verifierAdmin(request)
    if (!acces.ok) {
      return NextResponse.json({ error: 'Non autorisé' }, { status: 401 })
    }
  }

  const supabase = createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_ROLE_KEY!
  )

  let imported = 0, skipped = 0, doublons = 0, errors = 0, aReviser = 0, passes = 0, illisibles = 0
  const results: { titre: string; ville: string; date: string; categorie: string }[] = []

  // 1. Known ids for this source (imported, in geo review, or blocked after deletion)
  const [evts, revisions, bloques] = await Promise.all([
    supabase.from('evenements').select('source_id').eq('source', 'pamevent').limit(5000),
    supabase.from('revision_geolocalisation').select('source_id').eq('source', 'pamevent').limit(5000),
    supabase.from('suppression_sources_bloquees').select('source_id').eq('source', 'pamevent').limit(5000),
  ])
  const connus = new Set<string>()
  for (const r of [evts.data, revisions.data, bloques.data]) {
    for (const row of (r ?? []) as { source_id: string | null }[]) {
      if (row.source_id) connus.add(row.source_id)
    }
  }

  // 2. Listing pages
  const liens = new Map<string, string>() // eventId → url
  let pagesLues = 0
  for (let page = 1; page <= NB_PAGES_MAX; page++) {
    try {
      const res = await fetch(`https://pamevent.com/events?page=${page}`, { headers: HEADERS, cache: 'no-store', signal: AbortSignal.timeout(12_000) })
      if (!res.ok) break
      const html = await res.text()
      pagesLues++
      const avant = liens.size
      for (const m of html.matchAll(/href="(https:\/\/pamevent\.com\/event\/[^"\/]+\/(\d+))"/g)) {
        if (!liens.has(m[2])) liens.set(m[2], m[1])
      }
      if (liens.size === avant || !html.includes(`page=${page + 1}`)) break
    } catch {
      break
    }
  }

  const nouveaux = [...liens.entries()].filter(([id]) => !connus.has(`pamevent-${id}`))
  skipped = liens.size - nouveaux.length
  const aujourdHui = new Date().toISOString().slice(0, 10)
  const cacheGeocode = new Map<string, { longitude: number; latitude: number } | null>()

  // 3. Event pages, sequentially (geocoding fallback is rate-limited), within the time budget
  let traites = 0
  for (const [eventId, eventUrl] of nouveaux.slice(0, MAX_FICHES_PAR_APPEL)) {
    if (Date.now() - debut > BUDGET_MS) break
    traites++
    const sourceId = `pamevent-${eventId}`
    try {
      const res = await fetch(eventUrl, { headers: HEADERS, cache: 'no-store', signal: AbortSignal.timeout(10_000) })
      if (!res.ok) { illisibles++; continue }
      const html = await res.text()
      const ev = extraireJsonLd(html)
      if (!ev) { illisibles++; continue }

      // The JSON-LD name is cut at ~30 characters ("…inn..."): prefer og:title
      const ogTitre = html.match(/property="og:title"\s+content="([^"]+)"/)?.[1]
      const titre = decoderEntites(ogTitre || ev.name || '').trim().slice(0, 300)
      const startRaw = ev.startDate ?? ''
      const dateDebut = startRaw.slice(0, 10)
      if (!titre || !/^\d{4}-\d{2}-\d{2}$/.test(dateDebut)) { illisibles++; continue }
      const heureDebut = /T\d{2}:\d{2}/.test(startRaw) ? startRaw.slice(11, 16) : null
      const endRaw = ev.endDate ?? ''
      const finJour = endRaw.slice(0, 10)
      const dateFin = /^\d{4}-\d{2}-\d{2}$/.test(finJour) && finJour !== dateDebut ? finJour : null
      const heureFin = /T\d{2}:\d{2}/.test(endRaw) ? endRaw.slice(11, 16) : null
      if ((dateFin ?? dateDebut) < aujourdHui) { passes++; continue }

      const description = decoderEntites(ev.description ?? '').trim().slice(0, 1000)
      const categorie = categorieDepuisTexte(titre, description)
      const nomLieu = decoderEntites(ev.location?.name ?? '').trim()
      const adresse = decoderEntites(adresseTexte(ev.location))
      // "Pétionville, Ouest, Haiti" → first part is the city
      const villeBrute = adresse.split(',')[0]?.trim() || ''
      const imageUrl = ev.image || null
      const prix = prixDe(ev, html)

      const donneesEvenement = {
        titre, description: description || null, image_url: imageUrl,
        date_debut: dateDebut, date_fin: dateFin, heure_debut: heureDebut,
        categorie, prix, acces: 'public', lien: eventUrl, venue_name: nomLieu || null,
      }

      const requete = [nomLieu, adresse].filter(Boolean).join(', ')
      let coords: { longitude: number; latitude: number } | null = null
      if (villeBrute && requete) {
        const cache = cacheGeocode.get(requete)
        if (cache !== undefined) {
          coords = cache
        } else {
          coords = await geocode(supabase, requete, normaliserVille(villeBrute), 'ht', 'Haïti')
          cacheGeocode.set(requete, coords)
        }
      }

      if (!coords) {
        // No usable place: manual geo review instead of default Port-au-Prince coordinates
        const { error } = await supabase.from('revision_geolocalisation').insert([{
          source: 'pamevent',
          source_id: sourceId,
          titre,
          ville_brute: villeBrute || null,
          adresse_brute: requete || null,
          lien_source: eventUrl,
          date_expiration: dateFin || dateDebut,
          donnees_evenement: donneesEvenement,
          pays_brut: 'Haïti',
          code_pays: 'ht',
        }])
        if (error) { errors++ } else { aReviser++ }
        continue
      }

      const dedup = await verifierDoublon(supabase, {
        titre, date: dateDebut, latitude: coords.latitude, longitude: coords.longitude, source_id: sourceId,
      })
      if (dedup.estDoublon) { doublons++; continue }

      const ville = normaliserVille(villeBrute)
      const { error } = await supabase.from('evenements').insert([{
        titre,
        lieu: nomLieu || ville,
        ville,
        pays: 'Haïti',
        date: dateDebut,
        date_debut: dateDebut,
        date_fin: dateFin,
        heure_debut: heureDebut,
        heure_fin: heureFin,
        description: description || null,
        longitude: coords.longitude,
        latitude: coords.latitude,
        categorie,
        image_url: imageUrl,
        prix,
        acces: 'public',
        statut: 'approuve',
        visibilite: 'public',
        source: 'pamevent',
        source_id: sourceId,
        lien: eventUrl,
      }])
      if (error) { errors++ } else {
        imported++
        results.push({ titre, ville, date: dateDebut, categorie })
      }
      await new Promise(r => setTimeout(r, 300))
    } catch {
      errors++
    }
  }

  return NextResponse.json({
    success: true,
    pages_lues: pagesLues,
    events_found: liens.size,
    skipped,
    fiches_traitees: traites,
    restants: nouveaux.length - traites,
    imported, a_reviser: aReviser, doublons, passes,
    fiches_illisibles: illisibles, errors,
    duree_ms: Date.now() - debut,
    events: results,
  })
}
