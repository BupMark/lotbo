import type { Metadata } from 'next'
import { metaPrivee } from '../../../../lib/seo'

// Page privée ou utilitaire : pas d'indexation
export const metadata: Metadata = metaPrivee("Paramètres de l'organisation")

export default function Layout({ children }: { children: React.ReactNode }) {
  return children
}
