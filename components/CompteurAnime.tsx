'use client'
import { useEffect, useState } from 'react'

// Compteur qui monte des 20 dernières unités jusqu'à la valeur réelle
// (41 905 → 41 925). Rejoué seulement si la valeur change. Coupé si
// l'appareil demande de réduire les animations.

export default function CompteurAnime({ valeur, locale = 'fr-FR', duree = 1400 }: { valeur: number, locale?: string, duree?: number }) {
  const [affiche, setAffiche] = useState(valeur)

  useEffect(() => {
    if (!valeur) return
    const reduit = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
    const ecart = reduit ? 0 : (valeur > 200 ? 20 : Math.min(20, Math.floor(valeur * 0.2)))
    const debut = Math.max(0, valeur - ecart)
    const t0 = performance.now()
    let id = 0
    const pas = (t: number) => {
      const p = ecart === 0 ? 1 : Math.min(1, (t - t0) / duree)
      const e = 1 - Math.pow(1 - p, 3)
      setAffiche(Math.round(debut + (valeur - debut) * e))
      if (p < 1) id = requestAnimationFrame(pas)
    }
    id = requestAnimationFrame(pas)
    return () => cancelAnimationFrame(id)
  }, [valeur, duree])

  return <span style={{ fontVariantNumeric: 'tabular-nums' }}>{affiche.toLocaleString(locale).replace(/\u202f/g, '\u00a0')}</span>
}
