import type { Metadata } from 'next'
import { metaPage } from '../../lib/seo'

export const metadata: Metadata = metaPage({
  titre: "Ansanm · la communauté qui enrichit l'agenda",
  description: 'Ansanm réunit les contributeurs et enquêteurs de Lotbo : progression, classement, villes suivies et missions pour faire connaître les événements de ta ville.',
  chemin: '/ansanm',
})

export default function Layout({ children }: { children: React.ReactNode }) {
  return children
}
