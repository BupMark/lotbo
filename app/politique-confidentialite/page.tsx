import type { Metadata } from 'next'
import { metaPage } from '../../lib/seo'
import PolitiqueConfidentialite from '../../components/PolitiqueConfidentialite'

// Politique de confidentialité v3 (1er déc. 2026) : contenu en 5 langues dans
// lib/textesConfidentialite.ts, affichage dans components/PolitiqueConfidentialite.tsx.
export const metadata: Metadata = metaPage({
  titre: 'Politique de confidentialité',
  description: 'Comment Lotbo collecte, utilise et protège tes données personnelles, et comment exercer tes droits.',
  chemin: '/politique-confidentialite',
})

export default function Page() {
  return <PolitiqueConfidentialite />
}
