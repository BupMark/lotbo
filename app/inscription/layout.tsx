import type { Metadata } from 'next'
import { metaPage } from '../../lib/seo'

export const metadata: Metadata = metaPage({
  titre: "Créer un compte",
  description: 'Crée ton compte Lotbo gratuitement pour suivre tes villes, enregistrer tes événements favoris et publier les tiens.',
  chemin: '/inscription',
})

export default function Layout({ children }: { children: React.ReactNode }) {
  return children
}
