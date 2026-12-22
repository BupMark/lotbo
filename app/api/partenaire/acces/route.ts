import { NextResponse } from 'next/server'
import { aUnEspaceOuvert } from '../../../../lib/partenairesServeur'

/**
 * Le profil affiche-t-il le lien « Espace partenaires » ?
 * GET /api/partenaire/acces → { espace: boolean }
 */
export async function GET(request: Request) {
  const entete = request.headers.get('authorization') ?? ''
  const jeton = entete.startsWith('Bearer ') ? entete.slice(7) : ''
  if (!jeton) return NextResponse.json({ espace: false }, { status: 401 })
  try {
    return NextResponse.json({ espace: await aUnEspaceOuvert(jeton) }, { headers: { 'Cache-Control': 'private, no-store' } })
  } catch (e: unknown) {
    console.error('[partenaire] accès illisible :', e instanceof Error ? e.message : e)
    return NextResponse.json({ espace: false }, { status: 500 })
  }
}
