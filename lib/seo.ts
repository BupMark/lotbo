import type { Metadata } from 'next'

// 1er déc. 2026 — Métadonnées SEO communes aux pages de l'app.
// Le titre passe par le modèle du layout racine : « <titre> | Lotbo ».
// openGraph et twitter sont remplacés en bloc par chaque page (Next ne les fusionne pas) :
// on remet donc toujours l'image de partage par défaut quand la page n'en a pas.

export const SITE = 'Lotbo'
export const IMAGE_PARTAGE = { url: '/og-lotbo.jpg', width: 1200, height: 630, alt: 'Lotbo · Tous les événements, un seul endroit.' }

/** Coupe une description à ~155 caractères sur une fin de mot */
export function couperDescription(texte: string, max = 155): string {
  const brut = texte.replace(/\s+/g, ' ').trim()
  return brut.length > max ? `${brut.slice(0, max - 1).replace(/\s+\S*$/, '')}…` : brut
}

interface OptionsPage {
  titre: string
  description: string
  chemin: string                       // ex. '/classement'
  image?: { url: string, width?: number, height?: number, alt?: string } | null
  type?: 'website' | 'profile' | 'article'
}

/** Page publique à indexer : titre, description, canonique, Open Graph et carte X */
export function metaPage({ titre, description, chemin, image, type = 'website' }: OptionsPage): Metadata {
  const desc = couperDescription(description)
  const img = image ?? IMAGE_PARTAGE
  const titreComplet = `${titre} | ${SITE}`
  return {
    title: titre,
    description: desc,
    alternates: { canonical: chemin },
    openGraph: { title: titreComplet, description: desc, url: chemin, siteName: SITE, type, locale: 'fr_FR', images: [img] },
    twitter: { card: 'summary_large_image', site: '@Lotboapp', title: titreComplet, description: desc, images: [img.url] },
  }
}

/** Page privée ou utilitaire (connexion, profil, formulaires internes) : titre propre, pas d'indexation */
export function metaPrivee(titre: string): Metadata {
  return { title: titre, robots: { index: false, follow: false }, alternates: { canonical: null } }
}
