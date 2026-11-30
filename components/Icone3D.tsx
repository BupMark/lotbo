// Icônes 3D du kit visuel (Microsoft Fluent Emoji 3D, licence MIT — public/icones3d/LICENCE-fluent-emoji.txt).
// Pour les catégories, les états vides et les célébrations. Les actions gardent les icônes au trait.

export type NomIcone3D =
  | 'festival' | 'musique' | 'art' | 'sport' | 'gastronomie' | 'culture' | 'conference' | 'autre'
  | 'recherche' | 'calendrier' | 'scan' | 'fete' | 'trophee' | 'gateau' | 'etoile' | 'serai-la' | 'lieu' | 'organisation'
  | 'couronne' | 'cadenas'

const CATEGORIES: Record<string, NomIcone3D> = {
  festival: 'festival', musique: 'musique', art: 'art', sport: 'sport', gastronomie: 'gastronomie',
  culture: 'culture', conference: 'conference', 'conférence': 'conference',
}

/** Icône 3D d'une catégorie d'événement (« Musique », « Conférence »…) ; « autre » par défaut */
export function icone3DCategorie(categorie: string | null | undefined): NomIcone3D {
  const cle = (categorie ?? '').trim().toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '')
  return CATEGORIES[cle] ?? 'autre'
}

export default function Icone3D({ nom, taille = 28, className, anime = false }: {
  nom: NomIcone3D; taille?: number; className?: string; anime?: boolean
}) {
  const source = taille > 64 ? 192 : 96
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img src={`/icones3d/${nom}-${source}.webp`} width={taille} height={taille} alt="" aria-hidden="true" loading="lazy" decoding="async"
      className={[anime ? 'l-pop' : '', className ?? ''].filter(Boolean).join(' ') || undefined}
      style={{ width: taille, height: taille, flex: 'none', objectFit: 'contain' }} />
  )
}
