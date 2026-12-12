'use client'
import { useEffect, useRef, useState } from 'react'

// Compteur animé (charte de mouvement, 11 déc. 2026) : monte une seule fois, quand il apparaît à l'écran,
// en 800 ms ; si la valeur change ensuite, il passe de l'ancienne à la nouvelle. Chiffre final affiché
// directement si l'appareil (ou l'option LOTBO) réduit les animations.

export function animationsReduites(): boolean {
  if (typeof window === 'undefined') return true
  return document.documentElement.classList.contains('lb-sans-anim') || !!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
}

export default function CompteurAnime({ valeur, locale = 'fr-FR', duree = 800 }: { valeur: number, locale?: string, duree?: number }) {
  const [affiche, setAffiche] = useState(0)
  const precedent = useRef(0)
  const ref = useRef<HTMLSpanElement>(null)

  useEffect(() => {
    const el = ref.current
    if (!el) return
    let id = 0
    const lancer = () => {
      const debut = precedent.current
      precedent.current = valeur
      if (animationsReduites() || debut === valeur) { id = requestAnimationFrame(() => setAffiche(valeur)); return }
      const t0 = performance.now()
      const pas = (t: number) => {
        const p = Math.min(1, (t - t0) / duree)
        const e = 1 - Math.pow(1 - p, 3)
        setAffiche(Math.round(debut + (valeur - debut) * e))
        if (p < 1) id = requestAnimationFrame(pas)
      }
      id = requestAnimationFrame(pas)
    }
    if (!('IntersectionObserver' in window)) { lancer(); return () => cancelAnimationFrame(id) }
    const obs = new IntersectionObserver(entrees => {
      if (entrees.some(e => e.isIntersecting)) { obs.disconnect(); lancer() }
    }, { threshold: 0.3 })
    obs.observe(el)
    return () => { obs.disconnect(); cancelAnimationFrame(id) }
  }, [valeur, duree])

  return <span ref={ref} style={{ fontVariantNumeric: 'tabular-nums' }}>{affiche.toLocaleString(locale).replace(/ /g, ' ')}</span>
}
