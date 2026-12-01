import type { Metadata } from 'next'
import { metaPage } from '../../lib/seo'

export const metadata: Metadata = metaPage({
  titre: "Classement des contributeurs et des villes",
  description: "Qui fait vivre l'agenda ? Le classement Lotbo des membres qui publient le plus d'événements et des villes les plus actives.",
  chemin: '/classement',
})

export default function Layout({ children }: { children: React.ReactNode }) {
  return children
}
