import type { Metadata } from 'next'
import { metaPrivee } from '../../lib/seo'

// Espace réservé aux plateformes partenaires : pas d'indexation
export const metadata: Metadata = metaPrivee('Espace partenaires')

export default function Layout({ children }: { children: React.ReactNode }) {
  return children
}
