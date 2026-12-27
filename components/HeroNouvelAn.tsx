'use client'

import { useEffect, useState, type ReactNode } from 'react'
import { delaiProchainHero, heroNouvelAnActif } from '../lib/heroNouvelAn'
import { animationsReduites, EVT_PREFERENCES_APPAREIL } from '../lib/preferencesAppareil'

/** setTimeout déborde au-delà de 24,8 jours. */
const DELAI_MAX_MS = 2_147_483_647

/** Vrai pendant la période, et bascule tout seul si la page reste ouverte au changement de date. */
export function useHeroNouvelAn(): boolean {
  const [actif, setActif] = useState(false)
  useEffect(() => {
    const apercu = new URLSearchParams(window.location.search).get('hero')
    let minuteur: number | undefined
    const verifier = () => {
      window.clearTimeout(minuteur)
      setActif(heroNouvelAnActif(Date.now(), apercu))
      const delai = delaiProchainHero()
      if (delai !== null) minuteur = window.setTimeout(verifier, Math.min(delai, DELAI_MAX_MS))
    }
    verifier()
    // Un téléphone en veille suspend les minuteurs : on revérifie au retour sur la page.
    document.addEventListener('visibilitychange', verifier)
    return () => { window.clearTimeout(minuteur); document.removeEventListener('visibilitychange', verifier) }
  }, [])
  return actif
}

// L'image est calée sur la hauteur : trop large, ses côtés débordent ; trop étroite, le fond (même couleur) prend le relais.
const CSS_HERO = `
.hero-2027{position:relative;aspect-ratio:600/496;max-height:400px;overflow:hidden;background:#1A1410}
.hero-2027 img,.hero-2027 video{position:absolute;inset:0 auto auto 50%;width:auto;max-width:none;height:100%;transform:translateX(-50%)}
.hero-2027-titre{position:absolute;width:1px;height:1px;margin:-1px;overflow:hidden;clip-path:inset(50%);white-space:nowrap}
@media (min-width:768px){.hero-2027{aspect-ratio:auto;height:clamp(300px,46vh,400px)}}
`

/**
 * Animation « 2027 », partagée par l'accueil et Ansanm : image fixe d'abord, puis la vidéo,
 * sauf si les animations sont réduites. `children` : le titre de la page, gardé pour les lecteurs d'écran.
 */
export default function HeroNouvelAn({ children }: { children: ReactNode }) {
  const [source, setSource] = useState<{ image: string; video: string | null } | null>(null)
  useEffect(() => {
    const large = window.matchMedia('(min-width: 768px)')
    const calme = window.matchMedia('(prefers-reduced-motion: reduce)')
    const choisir = () => {
      const base = `/accueil/nouvel-an-2027-${large.matches ? 'large' : 'mobile'}`
      setSource({ image: `${base}.webp`, video: calme.matches || animationsReduites() ? null : `${base}.mp4` })
    }
    choisir()
    large.addEventListener('change', choisir)
    calme.addEventListener('change', choisir)
    window.addEventListener(EVT_PREFERENCES_APPAREIL, choisir)
    return () => {
      large.removeEventListener('change', choisir)
      calme.removeEventListener('change', choisir)
      window.removeEventListener(EVT_PREFERENCES_APPAREIL, choisir)
    }
  }, [])
  return (
    <>
      <style>{CSS_HERO}</style>
      <div className="hero-2027" aria-hidden="true">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        {source && <img src={source.image} alt="" />}
        {source?.video && <video key={source.video} src={source.video} poster={source.image} autoPlay muted loop playsInline preload="auto" />}
      </div>
      <div className="hero-2027-titre">{children}</div>
    </>
  )
}
