import { NextResponse } from 'next/server'
import tzLookup from '@photostructure/tz-lookup'

// 30 nov. 2026 — Météo et fuseau horaire d'une ville (en-tête de la page ville).
// Météo : MET Norway (api.met.no), gratuite y compris en usage commercial,
// à condition de citer la source (CC BY 4.0) et de mettre les réponses en cache.
// Fuseau : déduit des coordonnées hors ligne (@photostructure/tz-lookup, CC0).
// Coordonnées arrondies à 2 décimales (~1 km) : une seule requête par ville
// toutes les 30 minutes, quel que soit le nombre de visiteurs.

const UA = 'LOTBO/1.0 https://lotbo.app lotbo@bup-mark.com'
const CACHE_S = 1800

interface Pas {
  time: string
  data: {
    instant: { details: { air_temperature?: number, relative_humidity?: number, wind_speed?: number } }
    next_1_hours?: { summary?: { symbol_code?: string } }
    next_6_hours?: { summary?: { symbol_code?: string } }
  }
}

export interface PrevisionMeteo { heure: string, symbole: string | null, temperature: number | null }
export interface ReponseMeteo {
  fuseau: string | null
  meteo: {
    temperature: number | null
    ressenti: number | null
    symbole: string | null
    previsions: PrevisionMeteo[]
  } | null
}

// Température ressentie (formule du Bureau of Meteorology australien) : humidité et vent
function ressenti(t?: number, h?: number, v?: number): number | null {
  if (typeof t !== 'number' || typeof h !== 'number' || typeof v !== 'number') return null
  const e = (h / 100) * 6.105 * Math.exp((17.27 * t) / (237.7 + t))
  return Math.round(t + 0.33 * e - 0.7 * v - 4)
}

const symbole = (p?: Pas): string | null =>
  p?.data.next_1_hours?.summary?.symbol_code ?? p?.data.next_6_hours?.summary?.symbol_code ?? null

export async function GET(request: Request) {
  const params = new URL(request.url).searchParams
  const lat = Number(params.get('lat'))
  const lng = Number(params.get('lng'))
  if (!Number.isFinite(lat) || !Number.isFinite(lng) || Math.abs(lat) > 90 || Math.abs(lng) > 180) {
    return NextResponse.json({ error: 'Coordonnées invalides' }, { status: 400 })
  }
  const la = Math.round(lat * 100) / 100
  const lo = Math.round(lng * 100) / 100

  let fuseau: string | null = null
  try { fuseau = tzLookup(la, lo) } catch { fuseau = null }

  let meteo: ReponseMeteo['meteo'] = null
  try {
    const res = await fetch(`https://api.met.no/weatherapi/locationforecast/2.0/compact?lat=${la}&lon=${lo}`, {
      headers: { 'User-Agent': UA },
      next: { revalidate: CACHE_S },
      signal: AbortSignal.timeout(6000),
    })
    if (res.ok) {
      const d = await res.json() as { properties?: { timeseries?: Pas[] } }
      const serie = (d.properties?.timeseries ?? []).filter(p => Date.parse(p.time) >= Date.now() - 3600_000)
      const actuel = serie[0]
      if (actuel) {
        const det = actuel.data.instant.details
        // Trois prochains créneaux, toutes les 3 heures
        const previsions: PrevisionMeteo[] = []
        for (const decalage of [3, 6, 9]) {
          const cible = Date.parse(actuel.time) + decalage * 3600_000
          const p = serie.find(s => Date.parse(s.time) >= cible)
          if (p) previsions.push({
            heure: p.time,
            symbole: symbole(p),
            temperature: typeof p.data.instant.details.air_temperature === 'number' ? Math.round(p.data.instant.details.air_temperature) : null,
          })
        }
        meteo = {
          temperature: typeof det.air_temperature === 'number' ? Math.round(det.air_temperature) : null,
          ressenti: ressenti(det.air_temperature, det.relative_humidity, det.wind_speed),
          symbole: symbole(actuel),
          previsions,
        }
      }
    }
  } catch {
    meteo = null                                   // la page affiche quand même l'heure locale
  }

  const corps: ReponseMeteo = { fuseau, meteo }
  return NextResponse.json(corps, {
    headers: { 'Cache-Control': `public, s-maxage=${meteo ? CACHE_S : 300}, stale-while-revalidate=600` },
  })
}
