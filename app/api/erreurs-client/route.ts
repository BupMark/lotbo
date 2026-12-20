import { NextResponse } from 'next/server'
import type { NextRequest } from 'next/server'

// Reçoit les erreurs du navigateur et les écrit dans les journaux du Worker
// (Cloudflare › Workers › lotbo-app › Observabilité). Rien n'est stocké en base.

const TAILLE_MAX = 4000
const ORIGINES = new Set(['boundary', 'global', 'window', 'promesse'])

function texte(valeur: unknown, max: number): string | null {
  return typeof valeur === 'string' && valeur.length > 0 ? valeur.slice(0, max) : null
}

export async function POST(request: NextRequest) {
  try {
    const brut = await request.text()
    if (brut.length === 0 || brut.length > TAILLE_MAX) {
      return new NextResponse(null, { status: 204 })
    }
    const donnees: unknown = JSON.parse(brut)
    if (typeof donnees !== 'object' || donnees === null) {
      return new NextResponse(null, { status: 204 })
    }
    const d = donnees as Record<string, unknown>
    const origine = texte(d.origine, 20)

    console.error(JSON.stringify({
      type: 'erreur_client',
      origine: origine && ORIGINES.has(origine) ? origine : 'inconnue',
      message: texte(d.message, 500),
      pile: texte(d.pile, 2000),
      digest: texte(d.digest, 100),
      page: texte(d.page, 200),
      navigateur: texte(d.navigateur, 200),
      pays: request.headers.get('cf-ipcountry'),
    }))
  } catch {
    // Corps illisible : on l'ignore.
  }
  return new NextResponse(null, { status: 204 })
}
