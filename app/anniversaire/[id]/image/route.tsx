import { chargerAnniversaire, imageCarte, type FormatCarte } from '../../../../lib/carteAnniversaire'
import { libellePalier } from '../../../../lib/textesAnniversaire'

// Image de la carte d'anniversaire : ?format=portrait | story | og ; &telecharger=1 → fichier
export const runtime = 'nodejs'

export async function GET(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  const a = await chargerAnniversaire(id)
  if (!a) return new Response('Introuvable', { status: 404 })
  const url = new URL(request.url)
  const f = url.searchParams.get('format')
  const format: FormatCarte = f === 'story' || f === 'og' ? f : 'portrait'
  const image = await imageCarte(a, format)
  if (url.searchParams.get('telecharger') === '1') {
    const nom = `lotbo-${libellePalier(a.palier, a.langue).replace(/\s+/g, '-')}-${format}.png`
    image.headers.set('Content-Disposition', `attachment; filename="${nom}"`)
  }
  return image
}
