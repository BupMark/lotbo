import type { Metadata } from 'next'
import { metaPrivee } from '../../../lib/seo'

// Page publique d'un membre (n° 16) : jamais indexée par les moteurs de recherche
export const metadata: Metadata = metaPrivee('Membre')

export default function Layout({ children }: { children: React.ReactNode }) {
  return children
}
