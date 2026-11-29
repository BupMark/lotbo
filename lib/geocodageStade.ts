// Géocodage des stades (scraper sports + correction des anciens imports).
// Bug corrigé le 29 nov. 2026 : sans filtre pays, Mapbox renvoyait n'importe
// quel point au monde (ex. toute la Liga espagnole placée à Kyabram, Australie).

export const ISO_LIGUE: Record<string, string> = {
  Angleterre: 'gb', Espagne: 'es', Allemagne: 'de', Italie: 'it', France: 'fr',
  USA: 'us,ca', Turquie: 'tr',
}

export const ISO_ANGLAIS: Record<string, string> = {
  England: 'gb', Scotland: 'gb', Wales: 'gb', 'United Kingdom': 'gb', Spain: 'es',
  Germany: 'de', Italy: 'it', France: 'fr', Portugal: 'pt', Netherlands: 'nl',
  Belgium: 'be', Turkey: 'tr', Austria: 'at', Switzerland: 'ch', Greece: 'gr',
  'United States': 'us', USA: 'us', Canada: 'ca', Mexico: 'mx', Brazil: 'br',
  Argentina: 'ar', Australia: 'au', Japan: 'jp', Qatar: 'qa', 'Saudi Arabia': 'sa',
  Monaco: 'mc', Hungary: 'hu', Azerbaijan: 'az', Singapore: 'sg',
  'United Arab Emirates': 'ae', Bahrain: 'bh', China: 'cn', 'Czech Republic': 'cz',
  Denmark: 'dk',
}

export interface ResultatGeoStade {
  longitude: number
  latitude: number
  ville: string | null
  /** Code pays ISO en majuscules (ex. 'ES'), d'après Mapbox */
  paysIso: string | null
}

interface ContexteMapbox { id: string, text: string, short_code?: string }
interface FeatureMapbox {
  center: [number, number]
  place_type?: string[]
  text?: string
  properties?: { short_code?: string }
  context?: ContexteMapbox[]
}

async function interrogerMapbox(texte: string, iso: string | null): Promise<ResultatGeoStade | null> {
  const token = process.env.NEXT_PUBLIC_MAPBOX_TOKEN
  if (!texte.trim() || !token) return null
  const filtre = iso ? `&country=${iso}` : ''
  const url = `https://api.mapbox.com/geocoding/v5/mapbox.places/${encodeURIComponent(texte)}.json?access_token=${token}&limit=1${filtre}`
  const res = await fetch(url)
  if (!res.ok) return null
  const data = await res.json() as { features?: FeatureMapbox[] }
  const f = data.features?.[0]
  if (!f) return null
  const ville = f.place_type?.includes('place') ? f.text ?? null
    : f.context?.find(c => c.id.startsWith('place.'))?.text ?? null
  const pays = f.context?.find(c => c.id.startsWith('country.'))?.short_code
    ?? (f.place_type?.includes('country') ? f.properties?.short_code : undefined)
  return {
    longitude: f.center[0], latitude: f.center[1], ville,
    paysIso: pays ? pays.toUpperCase() : null,
  }
}

/**
 * Géocode un stade, limité au pays quand il est connu.
 * Essais : « stade, ville » → « ville » → « stade ». Renvoie null si rien
 * n'est trouvé : mieux vaut pas de point qu'un point faux.
 */
export async function geocoderStade(stade: string, ville: string, iso: string | null): Promise<ResultatGeoStade | null> {
  const essais = [[stade, ville].filter(Boolean).join(', '), ville, iso ? stade : '']
  for (const texte of essais) {
    try {
      const r = await interrogerMapbox(texte, iso)
      if (r) return r
    } catch {
      // essai suivant
    }
  }
  return null
}
