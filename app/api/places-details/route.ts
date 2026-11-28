import { NextResponse } from 'next/server'
import type { NextRequest } from 'next/server'
import { consommerQuota } from '../../../lib/quota'

export async function GET(request: NextRequest) {
  const place_id = request.nextUrl.searchParams.get('place_id')
  if (!place_id) return NextResponse.json({ error: 'place_id requis' })

  // SEC M3 — quota journalier par IP (hachée)
  const quota = await consommerQuota(request, 'places', null)
  if (!quota.autorise) {
    return NextResponse.json({ status: 'OVER_QUERY_LIMIT', error: 'Limite quotidienne atteinte' }, { status: 429 })
  }

  const key = process.env.GOOGLE_PLACES_KEY
  const url = `https://maps.googleapis.com/maps/api/place/details/json?place_id=${encodeURIComponent(place_id)}&fields=name,geometry,formatted_address,address_components&key=${key}&language=fr`

  const res = await fetch(url)
  const data = await res.json()
  return NextResponse.json(data)
}
