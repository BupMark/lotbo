import { NextResponse } from 'next/server'

// Pays du visiteur (code ISO à 2 lettres) d'après son adresse IP, fourni par Vercel.
// Sert uniquement à choisir les campagnes Ansanm à afficher (n° 13) : rien n'est enregistré.
export const dynamic = 'force-dynamic'

export function GET(request: Request) {
  const pays = (request.headers.get('x-vercel-ip-country') ?? '').toUpperCase()
  return NextResponse.json({ pays: /^[A-Z]{2}$/.test(pays) ? pays : null }, { headers: { 'Cache-Control': 'private, no-store' } })
}
