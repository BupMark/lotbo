import type { Metadata } from 'next'
import { metaPage } from '../../lib/seo'

export const metadata: Metadata = metaPage({
  titre: "À propos de Lotbo",
  description: "Lotbo, du kreyòl « lòt bò » : une plateforme mondiale de découverte d'événements locaux, née le 5 mai 2026 à Petit-Goâve, en Haïti.",
  chemin: '/apropos',
})

export default function Layout({ children }: { children: React.ReactNode }) {
  return children
}
