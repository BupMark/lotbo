// Localisation des matchs (scraper sports + correction des anciens imports).
//
// 29 nov. 2026 : géocoder le NOM DU STADE avec Mapbox est peu fiable
// (Valencia → Huelva, Everton → îles Caïmans). On procède désormais ainsi :
// 1. la ville vient de TheSportsDB (strCity de l'événement, sinon strLocation
//    du stade via lookupvenue) ;
// 2. Mapbox ne géocode que cette VILLE (types=place), limitée au pays, nom
//    en anglais (Valencia et non València, comme les autres sources).
// Sans ville fiable : aucun point, plutôt qu'un point faux.

export const ISO_ANGLAIS: Record<string, string> = {
  England: 'gb', Scotland: 'gb', Wales: 'gb', 'United Kingdom': 'gb', Spain: 'es',
  Germany: 'de', Italy: 'it', France: 'fr', Portugal: 'pt', Netherlands: 'nl',
  Belgium: 'be', Turkey: 'tr', Austria: 'at', Switzerland: 'ch', Greece: 'gr',
  'United States': 'us', USA: 'us', Canada: 'ca', Mexico: 'mx', Brazil: 'br',
  Argentina: 'ar', Australia: 'au', Japan: 'jp', Qatar: 'qa', 'Saudi Arabia': 'sa',
  Monaco: 'mc', Hungary: 'hu', Azerbaijan: 'az', Singapore: 'sg',
  'United Arab Emirates': 'ae', Bahrain: 'bh', China: 'cn', 'Czech Republic': 'cz',
  Denmark: 'dk', Norway: 'no', Sweden: 'se', Poland: 'pl',
  Ukraine: 'ua', Croatia: 'hr', Serbia: 'rs', Cyprus: 'cy', Israel: 'il',
}

export interface ResultatGeoVille {
  longitude: number
  latitude: number
  ville: string
  /** Code pays ISO en majuscules (ex. 'ES'), d'après Mapbox */
  paysIso: string | null
}

const CLE_SPORTSDB = () => process.env.THESPORTSDB_API_KEY || '123'

const attendre = (ms: number) => new Promise(r => setTimeout(r, ms))

/** Appel TheSportsDB avec nouvelle tentative si la limite de débit est atteinte (429) */
async function appelSportsDb(url: string): Promise<Response | null> {
  for (let essai = 0; essai < 2; essai++) {
    const res = await fetch(url)
    if (res.status !== 429) return res
    await attendre(5000)
  }
  return null
}

interface VenueSportsDb { strLocation?: string | null, strCountry?: string | null }
const cacheStades = new Map<string, VenueSportsDb | null>()

/** Localité d'un stade TheSportsDB (mise en cache pour la durée de l'appel) */
export async function lireStade(idVenue: string | null | undefined): Promise<VenueSportsDb | null> {
  if (!idVenue) return null
  if (cacheStades.has(idVenue)) return cacheStades.get(idVenue) ?? null
  try {
    const res = await appelSportsDb(`https://www.thesportsdb.com/api/v1/json/${CLE_SPORTSDB()}/lookupvenue.php?id=${idVenue}`)
    const data = res?.ok ? await res.json() as { venues?: VenueSportsDb[] | null } : null
    const v = data?.venues?.[0] ?? null
    cacheStades.set(idVenue, v)
    return v
  } catch {
    return null
  }
}

export interface EvenementSportsDb {
  idEvent?: string
  idVenue?: string | null
  strVenue?: string | null
  strCity?: string | null
  strCountry?: string | null
}

/** Relit un événement TheSportsDB par son identifiant */
export async function lireEvenementSportsDb(idEvent: string): Promise<EvenementSportsDb | null> {
  try {
    const res = await appelSportsDb(`https://www.thesportsdb.com/api/v1/json/${CLE_SPORTSDB()}/lookupevent.php?id=${idEvent}`)
    if (!res?.ok) return null
    const data = await res.json() as { events?: EvenementSportsDb[] | null }
    return data.events?.[0] ?? null
  } catch {
    return null
  }
}

/** Ville et pays (anglais) d'un match, d'après TheSportsDB */
export async function villeDuMatch(ev: EvenementSportsDb): Promise<{ ville: string, paysAnglais: string } | null> {
  let ville = (ev.strCity || '').trim()
  let pays = (ev.strCountry || '').trim()
  if (!ville || !pays) {
    const stade = await lireStade(ev.idVenue)
    // strLocation : « Valencia » ou « Valencia, Spain » ou « London, England »
    const loc = (stade?.strLocation || '').split(',').map(s => s.trim()).filter(Boolean)
    // Toute la localité (« Aston, Birmingham ») : Mapbox trouve le quartier
    // puis on remonte à la ville (voir geocoderVille)
    if (!ville && loc.length) ville = loc.slice(0, 2).join(', ')
    if (!pays) pays = (stade?.strCountry || '').trim()
  }
  return ville ? { ville, paysAnglais: pays } : null
}

interface ContexteMapbox { id: string, text: string, short_code?: string }
interface FeatureMapbox {
  center: [number, number]
  place_type?: string[]
  text?: string
  context?: ContexteMapbox[]
}

/** Géocode une VILLE (pas un stade), limitée au pays si connu */
export async function geocoderVille(ville: string, paysAnglais: string): Promise<ResultatGeoVille | null> {
  const token = process.env.NEXT_PUBLIC_MAPBOX_TOKEN
  if (!ville.trim() || !token) return null
  const iso = ISO_ANGLAIS[paysAnglais] || null
  const filtre = iso ? `&country=${iso}` : ''
  const url = `https://api.mapbox.com/geocoding/v5/mapbox.places/${encodeURIComponent(ville)}.json?access_token=${token}&limit=1&types=place,locality&language=en${filtre}`
  try {
    const res = await fetch(url)
    if (!res.ok) return null
    const data = await res.json() as { features?: FeatureMapbox[] }
    const f = data.features?.[0]
    if (!f) return null
    const paysCtx = f.context?.find(c => c.id.startsWith('country.'))?.short_code
    // Quartier (locality) : on garde la ville qui le contient
    // (Puente de Vallecas → Madrid, Bronx → New York, Aston → Birmingham)
    const villeCtx = f.context?.find(c => c.id.startsWith('place.'))?.text
    const estQuartier = f.place_type?.includes('locality') && !f.place_type?.includes('place')
    return {
      longitude: f.center[0], latitude: f.center[1],
      ville: (estQuartier && villeCtx) ? villeCtx : (f.text || ville),
      paysIso: paysCtx ? paysCtx.toUpperCase() : (iso && !iso.includes(',') ? iso.toUpperCase() : null),
    }
  } catch {
    return null
  }
}
