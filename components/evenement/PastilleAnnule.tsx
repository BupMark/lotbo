// Pastille « Annulé » sur les cartes d'événements (backlog n° 11, 7 déc. 2026).
// Le parent doit être en position: relative. Libellés identiques à evenement.retrait.badge.

type Langue = 'fr' | 'en' | 'es' | 'pt' | 'ht'

const LIBELLES: Record<Langue, string> = { fr: 'ANNULÉ', en: 'CANCELLED', es: 'CANCELADO', pt: 'CANCELADO', ht: 'ANILE' }

export default function PastilleAnnule({ langue }: { langue: string }) {
  const libelle = LIBELLES[(langue in LIBELLES ? langue : 'fr') as Langue]
  return (
    <span style={{ position: 'absolute', top: 8, right: 8, zIndex: 2, background: '#B3261E', color: '#fff', fontSize: 'calc(10.5px * var(--lb-echelle, 1))', fontWeight: 800, borderRadius: 'calc(6px * var(--lb-rayon, 1))', padding: '3px 7px', letterSpacing: '.06em', lineHeight: 1.3 }}>
      {libelle}
    </span>
  )
}

/** Style d'image grisée pour un événement annulé. */
export const IMAGE_ANNULEE: React.CSSProperties = { filter: 'grayscale(.85) brightness(.85)' }
