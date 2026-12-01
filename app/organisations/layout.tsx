import type { Metadata } from 'next'
import { metaPage } from '../../lib/seo'

export const metadata: Metadata = metaPage({
  titre: "Organisations et organisateurs d'événements",
  description: 'Découvre les organisations qui publient leurs événements sur Lotbo : associations, salles, festivals, institutions culturelles, partout dans le monde.',
  chemin: '/organisations',
})

export default function Layout({ children }: { children: React.ReactNode }) {
  return children
}
