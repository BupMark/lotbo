import type { Metadata } from 'next'
import { metaPage } from '../../lib/seo'

export const metadata: Metadata = metaPage({
  titre: "Ajouter un événement · Scan & Publie",
  description: "Publie un événement sur Lotbo en quelques secondes : prends l'affiche en photo, Scan & Publie remplit la fiche pour toi.",
  chemin: '/ajouter',
})

export default function Layout({ children }: { children: React.ReactNode }) {
  return children
}
