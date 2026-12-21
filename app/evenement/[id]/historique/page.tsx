import type { Metadata } from 'next'
import HistoriqueClient from './HistoriqueClient'
import { metaPrivee } from '../../../../lib/seo'

// Historique public des modifications (comme « Voir l'historique » sur Wikipédia).
// Visible par tous, mais pas indexé : la page de l'événement reste la seule référence.
export const metadata: Metadata = metaPrivee('Historique des modifications')

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  return <HistoriqueClient segment={id} />
}
