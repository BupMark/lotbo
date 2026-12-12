import { NextResponse } from 'next/server'
import { createClient, SupabaseClient } from '@supabase/supabase-js'
import { verifierDoublon } from '../../../lib/deduplication'
import { normaliserVille } from '../../../lib/normalisation'

// AllEvents — Haïti et Afrique francophone, événements culturels uniquement.
// Same source / source_id format as import-allevents-asie ('allevents',
// 'allevents-<eid>') so cross-zone deduplication keeps working.

export const maxDuration = 60

const HEADERS = {
  'User-Agent':      'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
  'Accept':          'text/html,application/xhtml+xml,application/xml;q=0.9,image/avif,image/webp,*/*;q=0.8',
  'Accept-Language': 'fr-FR,fr;q=0.9,en;q=0.8',
  'Cache-Control':   'no-cache',
  'Pragma':          'no-cache',
}

interface Zone {
  slug: string          // AllEvents city slug (allevents.in/<slug>)
  ville: string
  pays: string          // value stored in evenements.pays
  codePays: string
  paysAlias: string[]   // normalised country names accepted from the event page
  lat: number
  lon: number
}

// Slugs checked on allevents.in on 12 Dec 2026. Cap-Haïtien has no city page:
// its events appear under port-au-prince and keep their own city from the event page.
const ZONES: Record<string, Zone> = {
  'port-au-prince': { slug: 'port-au-prince', ville: 'Port-au-Prince', pays: 'Haïti',          codePays: 'ht', paysAlias: ['haiti'],                              lat: 18.5944, lon: -72.3074 },
  'jacmel':         { slug: 'jacmel',         ville: 'Jacmel',         pays: 'Haïti',          codePays: 'ht', paysAlias: ['haiti'],                              lat: 18.2430, lon: -72.5264 },
  'cotonou':        { slug: 'cotonou',        ville: 'Cotonou',        pays: 'Bénin',          codePays: 'bj', paysAlias: ['benin'],                              lat: 6.3703,  lon: 2.3912 },
  'porto-novo':     { slug: 'porto-novo',     ville: 'Porto-Novo',     pays: 'Bénin',          codePays: 'bj', paysAlias: ['benin'],                              lat: 6.4969,  lon: 2.6289 },
  'abidjan':        { slug: 'abidjan',        ville: 'Abidjan',        pays: "Côte d'Ivoire",  codePays: 'ci', paysAlias: ['cote d\'ivoire', 'ivory coast'],      lat: 5.3600,  lon: -4.0083 },
  'dakar':          { slug: 'dakar',          ville: 'Dakar',          pays: 'Sénégal',        codePays: 'sn', paysAlias: ['senegal'],                            lat: 14.6670, lon: -17.4330 },
  'douala':         { slug: 'douala',         ville: 'Douala',         pays: 'Cameroun',       codePays: 'cm', paysAlias: ['cameroon', 'cameroun'],               lat: 4.0511,  lon: 9.7679 },
  'yaounde':        { slug: 'yaounde',        ville: 'Yaoundé',        pays: 'Cameroun',       codePays: 'cm', paysAlias: ['cameroon', 'cameroun'],               lat: 3.8480,  lon: 11.5021 },
  'lome':           { slug: 'lome-tg',        ville: 'Lomé',           pays: 'Togo',           codePays: 'tg', paysAlias: ['togo'],                               lat: 6.1256,  lon: 1.2254 },
  'ouagadougou':    { slug: 'ouagadougou',    ville: 'Ouagadougou',    pays: 'Burkina Faso',   codePays: 'bf', paysAlias: ['burkina faso', 'burkina'],            lat: 12.3714, lon: -1.5197 },
  'kinshasa':       { slug: 'kinsasa',        ville: 'Kinshasa',       pays: 'Congo (RDC)',    codePays: 'cd', paysAlias: ['congo', 'drc', 'rdc'],                lat: -4.3217, lon: 15.3125 },
}

// City listing pages read for each zone: the home page plus the cultural categories.
// A category that does not exist redirects to the global search page and is ignored.
const PAGES_CATEGORIES = ['', 'music', 'concerts', 'festivals', 'dance', 'comedy', 'art', 'theatre']

const MAX_FICHES_PAR_APPEL = 30     // event pages fetched per call
const BUDGET_MS = 42_000            // stop fetching event pages after this (maxDuration 60 s)
const CONCURRENCE = 4
const RAYON_MAX_KM = 250            // event must be this close to the zone centre

const CATEGORIE_CONCERT = 'Concert / Spectacle'
const CATEGORIE_FESTIVAL = 'Festival'
const CATEGORIE_EXPO = 'Foire / Exposition'

// schema.org @type on the event page → LOTBO category (cultural types only)
const TYPES_CULTURELS: Record<string, string> = {
  MusicEvent:       CATEGORIE_CONCERT,
  TheaterEvent:     CATEGORIE_CONCERT,
  DanceEvent:       CATEGORIE_CONCERT,
  ComedyEvent:      CATEGORIE_CONCERT,
  ScreeningEvent:   CATEGORIE_CONCERT,
  Festival:         CATEGORIE_FESTIVAL,
  VisualArtsEvent:  CATEGORIE_EXPO,
  ExhibitionEvent:  CATEGORIE_EXPO,
  LiteraryEvent:    CATEGORIE_EXPO,
}

// Types never kept, even with a cultural word in the title
const TYPES_EXCLUS = new Set(['BusinessEvent', 'EducationEvent', 'SportsEvent', 'Hackathon', 'CourseInstance'])

// Generic types (Event, SocialEvent…) are kept only with a cultural word in the title
const MOTS_FESTIVAL = /\b(festival|fest|carnaval|kanaval|rara|fespaco|masca|biennale)\b/
const MOTS_EXPO = /\b(expo|exposition|vernissage|galerie|musee|salon du livre|foire du livre|livre|livres|ecrivain|ecrivains|litterature|litteraire|artisanat)\b/
const MOTS_SPECTACLE = /\b(concert|concerts|spectacle|show|live|showcase|theatre|danse|dance|ballet|chorale|choral|gospel|jazz|konpa|kompa|compas|zouglou|coupe decale|afrobeat|rumba|ndombolo|mbalax|slam|poesie|conte|contes|humour|stand up|comedie|cinema|cine|projection|film|musique|music|fanfare|orchestre|symphonique|recital|opera|culture|culturel|culturelle|patrimoine|defile de mode|fashion)\b/

interface JsonLdEvent {
  '@type'?: string | string[]
  name?: string
  url?: string
  image?: string | string[]
  description?: string
  startDate?: string
  endDate?: string
  eventStatus?: string
  eventAttendanceMode?: string
  location?: {
    name?: string
    address?: {
      streetAddress?: string
      addressLocality?: string
      addressCountry?: string | { name?: string }
    }
    geo?: { latitude?: number | string; longitude?: number | string }
  }
  offers?: { lowPrice?: string | number; price?: string | number } | { lowPrice?: string | number; price?: string | number }[]
}

interface Candidat {
  eid: string
  url: string
  depuisCategorie: boolean   // found on a cultural category page, not only on the home page
}

function sansAccents(s: string): string {
  return s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[’`]/g, '\'')
}

function toNumber(v: number | string | undefined): number | null {
  if (v === undefined || v === null) return null
  const n = typeof v === 'number' ? v : parseFloat(v)
  return isNaN(n) ? null : n
}

function distanceKm(lat1: number, lon1: number, lat2: number, lon2: number): number {
  const R = 6371
  const dLat = (lat2 - lat1) * Math.PI / 180
  const dLon = (lon2 - lon1) * Math.PI / 180
  const a = Math.sin(dLat / 2) ** 2 + Math.cos(lat1 * Math.PI / 180) * Math.cos(lat2 * Math.PI / 180) * Math.sin(dLon / 2) ** 2
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a))
}

function premierType(t: JsonLdEvent['@type']): string {
  if (Array.isArray(t)) return t[0] ?? ''
  return t ?? ''
}

function categorieDepuisTexte(texte: string): string | null {
  const t = sansAccents(texte).replace(/[^a-z0-9' ]+/g, ' ')
  if (MOTS_FESTIVAL.test(t)) return CATEGORIE_FESTIVAL
  if (MOTS_EXPO.test(t)) return CATEGORIE_EXPO
  if (MOTS_SPECTACLE.test(t)) return CATEGORIE_CONCERT
  return null
}

// Returns the LOTBO category, or null when the event is not cultural
function categorieCulturelle(ev: JsonLdEvent): string | null {
  const type = premierType(ev['@type'])
  if (TYPES_EXCLUS.has(type)) return null
  if (TYPES_CULTURELS[type]) return TYPES_CULTURELS[type]
  return categorieDepuisTexte(ev.name ?? '')
}

// Title words from the event URL (allevents.in/<city>/<title-slug>/<eid>)
function texteDuLien(url: string): string {
  const parts = url.split('/')
  const slug = parts[parts.length - 2] ?? ''
  try { return decodeURIComponent(slug).replace(/-/g, ' ') } catch { return slug.replace(/-/g, ' ') }
}

// Event links of one city listing page. The city segment of event links can differ
// from the page slug (lome-tg lists /lome/… events), so any city segment is accepted:
// the country and distance checks on the event page keep out events from elsewhere.
function extraireCandidats(html: string, depuisCategorie: boolean): Candidat[] {
  const regex = /https:\/\/allevents\.in\/[a-z0-9-]+\/[^"'\s<>?#]+\/(\d{10,})/g
  const out: Candidat[] = []
  let m: RegExpExecArray | null
  while ((m = regex.exec(html)) !== null) {
    out.push({ eid: m[1], url: m[0], depuisCategorie })
  }
  return out
}

async function lirePage(url: string): Promise<string | null> {
  try {
    const res = await fetch(url, { headers: HEADERS, redirect: 'follow', cache: 'no-store', signal: AbortSignal.timeout(12_000) })
    if (!res.ok) return null
    // Unknown city or category: AllEvents redirects to its global search page
    if (/allevents\.in\/events(\?|$)/.test(res.url)) return null
    return await res.text()
  } catch {
    return null
  }
}

// Single event page: one JSON-LD object whose @type ends with "Event" or is "Festival"
function extraireFiche(html: string): JsonLdEvent | null {
  const regex = /<script type="application\/ld\+json">([\s\S]*?)<\/script>/g
  let m: RegExpExecArray | null
  while ((m = regex.exec(html)) !== null) {
    try {
      const parsed = JSON.parse(m[1]) as unknown
      const items = Array.isArray(parsed) ? parsed : [parsed]
      for (const item of items) {
        const ev = item as JsonLdEvent
        const type = premierType(ev['@type'])
        if ((type.endsWith('Event') || type === 'Festival') && ev.name && ev.startDate) return ev
      }
    } catch {
      continue
    }
  }
  return null
}

function nomPays(c: string | { name?: string } | undefined): string | null {
  if (!c) return null
  if (typeof c === 'string') return c
  return c.name ?? null
}

function prixDe(ev: JsonLdEvent): 'gratuit' | 'payant' {
  const offers = Array.isArray(ev.offers) ? ev.offers : ev.offers ? [ev.offers] : []
  if (offers.length === 0) return 'payant'
  const p = toNumber(offers[0].lowPrice ?? offers[0].price)
  return p === 0 ? 'gratuit' : 'payant'
}

async function idsDejaConnus(supabase: SupabaseClient, ids: string[]): Promise<Set<string>> {
  const connus = new Set<string>()
  if (ids.length === 0) return connus
  const [evts, revisions, bloques] = await Promise.all([
    supabase.from('evenements').select('source_id').in('source_id', ids).limit(5000),
    supabase.from('revision_geolocalisation').select('source_id').in('source_id', ids).limit(5000),
    supabase.from('suppression_sources_bloquees').select('source_id').eq('source', 'allevents').in('source_id', ids).limit(5000),
  ])
  for (const r of [evts.data, revisions.data, bloques.data]) {
    for (const row of (r ?? []) as { source_id: string | null }[]) {
      if (row.source_id) connus.add(row.source_id)
    }
  }
  return connus
}

export async function GET(request: Request) {
  const debut = Date.now()
  const secret = request.headers.get('x-internal-secret')
  if (secret !== process.env.INTERNAL_API_SECRET) {
    return NextResponse.json({ error: 'Non autorisé' }, { status: 401 })
  }
  const { searchParams } = new URL(request.url)
  const zoneKey = searchParams.get('zone')
  if (!zoneKey || !ZONES[zoneKey]) {
    return NextResponse.json({
      success: false, error: 'Paramètre "zone" requis ou invalide',
      zones_valides: Object.keys(ZONES),
    }, { status: 400 })
  }
  const zone = ZONES[zoneKey]

  const supabase = createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_ROLE_KEY!
  )

  let imported = 0, doublons = 0, errors = 0, aReviser = 0
  let horsZone = 0, passes = 0, fichesIllisibles = 0

  // 1. Listing pages (home + cultural categories), fetched in parallel
  const pages = await Promise.all(
    PAGES_CATEGORIES.map(cat => lirePage(`https://allevents.in/${zone.slug}${cat ? `/${cat}` : ''}`))
  )
  const pagesLues = pages.filter((p): p is string => p !== null)
  if (pages[0] === null || pagesLues.length === 0) {
    // 200 so that one unreachable city does not stop the whole workflow
    return NextResponse.json({ success: false, zone: zoneKey, error: 'Aucune page AllEvents lisible' })
  }

  const parEid = new Map<string, Candidat>()
  pages.forEach((html, i) => {
    if (!html) return
    for (const c of extraireCandidats(html, i > 0)) {
      const deja = parEid.get(c.eid)
      if (!deja) parEid.set(c.eid, c)
      else if (c.depuisCategorie) deja.depuisCategorie = true
    }
  })
  const tous = [...parEid.values()]

  // 2. Drop what is already known (imported, pending geo review, or blocked)
  const connus = await idsDejaConnus(supabase, tous.map(c => `allevents-${c.eid}`))
  const inconnus = tous.filter(c => !connus.has(`allevents-${c.eid}`))
  const skipped = tous.length - inconnus.length
  // Pre-filter without fetching: home-page-only links need a cultural word in their URL.
  // Category-page links go first.
  const nouveaux = inconnus
    .filter(c => c.depuisCategorie || categorieDepuisTexte(texteDuLien(c.url)) !== null)
    .sort((a, b) => Number(b.depuisCategorie) - Number(a.depuisCategorie))
  let nonCulturels = inconnus.length - nouveaux.length
  const aTraiter = nouveaux.slice(0, MAX_FICHES_PAR_APPEL)
  const aujourdHui = new Date().toISOString().slice(0, 10)

  // 3. Event pages, a few at a time, within the time budget
  let index = 0
  let traites = 0
  const traiter = async (c: Candidat): Promise<void> => {
    const sourceId = `allevents-${c.eid}`
    const html = await lirePage(c.url)
    const ev = html ? extraireFiche(html) : null
    if (!ev) { fichesIllisibles++; return }

    if (ev.eventAttendanceMode?.includes('OnlineEvent')) { nonCulturels++; return }
    if (ev.eventStatus === 'https://schema.org/EventCancelled') { passes++; return }

    const categorie = categorieCulturelle(ev)
    if (!categorie) { nonCulturels++; return }

    const startRaw = ev.startDate ?? ''
    const dateDebut = startRaw.slice(0, 10)
    if (!/^\d{4}-\d{2}-\d{2}$/.test(dateDebut)) { fichesIllisibles++; return }
    const finStr = (ev.endDate ?? '').slice(0, 10)
    const dateFin = /^\d{4}-\d{2}-\d{2}$/.test(finStr) && finStr !== dateDebut ? finStr : null
    if ((dateFin ?? dateDebut) < aujourdHui) { passes++; return }
    const heureDebut = startRaw.includes('T') ? startRaw.slice(11, 16) : null

    // Country check: AllEvents city pages sometimes list events from elsewhere
    const pays = nomPays(ev.location?.address?.addressCountry)
    // addressCountry is either a name ("Cote D'ivoire") or an ISO code ("CM")
    if (pays) {
      const p = sansAccents(pays).trim()
      if (p !== zone.codePays && !zone.paysAlias.some(a => p.includes(a))) { horsZone++; return }
    }

    const lat = toNumber(ev.location?.geo?.latitude)
    const lon = toNumber(ev.location?.geo?.longitude)
    const titre = (ev.name ?? '').trim().slice(0, 300)
    const image = Array.isArray(ev.image) ? (ev.image[0] ?? null) : (ev.image ?? null)
    const description = ev.description ? ev.description.trim().slice(0, 3000) : null
    const lieu = ev.location?.name?.trim() || null
    const villeBrute = ev.location?.address?.addressLocality?.trim() || null
    const lien = (ev.url ?? c.url).split('?')[0]
    const prix = prixDe(ev)

    if (lat === null || lon === null) {
      // No coordinates: manual geo review, as for the Asia scraper
      const { error } = await supabase.from('revision_geolocalisation').insert([{
        source: 'allevents',
        source_id: sourceId,
        titre,
        ville_brute: villeBrute || zone.ville,
        adresse_brute: ev.location?.address?.streetAddress || lieu,
        lien_source: lien,
        date_expiration: dateFin || dateDebut,
        donnees_evenement: {
          titre, description, image_url: image,
          date_debut: dateDebut, date_fin: dateFin, heure_debut: heureDebut,
          categorie, prix, acces: 'public', lien, venue_name: lieu,
        },
        pays_brut: zone.pays,
        code_pays: zone.codePays,
      }])
      if (error) { errors++ } else { aReviser++ }
      return
    }

    if (distanceKm(lat, lon, zone.lat, zone.lon) > RAYON_MAX_KM) { horsZone++; return }

    const dedup = await verifierDoublon(supabase, {
      titre, date: dateDebut, latitude: lat, longitude: lon, source_id: sourceId,
    })
    if (dedup.estDoublon) { doublons++; return }

    const ville = villeBrute ? normaliserVille(villeBrute) : zone.ville
    const { error } = await supabase.from('evenements').insert([{
      titre, lieu: lieu || ville, ville,
      pays: zone.pays,
      date: dateDebut, date_debut: dateDebut, date_fin: dateFin,
      heure_debut: heureDebut, description,
      latitude: lat, longitude: lon,
      categorie, image_url: image,
      prix, acces: 'public', statut: 'approuve', visibilite: 'public',
      source: 'allevents', source_id: sourceId, lien,
    }])
    if (error) { errors++ } else { imported++ }
  }

  const travailleur = async (): Promise<void> => {
    while (index < aTraiter.length && Date.now() - debut < BUDGET_MS) {
      const c = aTraiter[index++]
      traites++
      await traiter(c)
      await new Promise(r => setTimeout(r, 250))
    }
  }
  await Promise.all(Array.from({ length: CONCURRENCE }, travailleur))

  return NextResponse.json({
    success: true,
    zone: zoneKey,
    pages_lues: pagesLues.length,
    events_found: tous.length,
    skipped,
    fiches_traitees: traites,
    restants: nouveaux.length - traites,
    imported, a_reviser: aReviser, doublons,
    non_culturels: nonCulturels, hors_zone: horsZone, passes,
    fiches_illisibles: fichesIllisibles, errors,
    duree_ms: Date.now() - debut,
  })
}
