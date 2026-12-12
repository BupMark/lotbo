'use client'
import { useEffect, useRef, type CSSProperties, type ReactNode } from 'react'
import { animationsReduites } from '../CompteurAnime'

// Couverture animée (charte de mouvement, 11 déc. 2026) — seulement pour les couvertures
// (organisation, ville, campagnes). À l'arrivée, la photo se dévoile de gauche à droite (400 ms) ;
// au défilement, elle glisse un peu moins vite que la page (profondeur, 30 px au plus).
// Le contenu posé dessus (titres, boutons) ne bouge pas.

export function Couverture({ fond, className, style, children, flux = false }: {
  fond: string            // valeur CSS « background » de la photo (ou dégradé)
  flux?: boolean          // true : le contenu donne la hauteur (bandeau) ; false : hauteur fixée par la classe
  className?: string
  style?: CSSProperties
  children?: ReactNode
}) {
  const conteneur = useRef<HTMLDivElement>(null)
  const photo = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (animationsReduites()) return
    let prevu = false
    const surDefilement = () => {
      if (prevu) return
      prevu = true
      requestAnimationFrame(() => {
        prevu = false
        const c = conteneur.current, p = photo.current
        if (!c || !p) return
        const r = c.getBoundingClientRect()
        if (r.bottom < 0 || r.top > window.innerHeight) return
        const k = (r.top + r.height / 2 - window.innerHeight / 2) / window.innerHeight
        p.style.transform = `translate3d(0, ${(-k * 30).toFixed(1)}px, 0)`
      })
    }
    surDefilement()
    window.addEventListener('scroll', surDefilement, { passive: true })
    return () => window.removeEventListener('scroll', surDefilement)
  }, [])

  return (
    <div ref={conteneur} className={className} style={{ ...style, position: 'relative', overflow: 'hidden' }}>
      <div ref={photo} aria-hidden="true" className="lb-couv-photo" style={{ position: 'absolute', inset: '-30px 0', background: fond }} />
      <div style={flux ? { position: 'relative' } : { position: 'absolute', inset: 0 }}>{children}</div>
    </div>
  )
}

/** Titre qui monte mot par mot (après le dévoilement de la couverture). Le texte reste lisible tel quel par les lecteurs d'écran. */
export function TitreAnime({ texte, delai = 250 }: { texte: string; delai?: number }) {
  const mots = texte.split(/\s+/).filter(Boolean)
  return (
    <span aria-label={texte}>
      {mots.map((m, i) => (
        <span key={`${m}-${i}`}>
          {i > 0 && ' '}
          <span aria-hidden="true" className="lb-mot" style={{ animationDelay: `${delai + i * 70}ms` }}>{m}</span>
        </span>
      ))}
    </span>
  )
}
