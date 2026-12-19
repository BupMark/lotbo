'use client'

import { useEffect, useRef } from 'react'

// Tiroir de navigation mobile, comme Gmail (5 déc. 2026) : le rail de l'espace (Profil, Gérer une
// organisation) s'ouvre par le bouton ☰ ; la barre du bas LOTBO reste en place.
// Fermeture : fond, touche Échap ou clic sur un lien (le parent passe onFermer aux liens).

const CSS = `
.tm-fond{position:fixed;inset:0;z-index:70;background:rgba(0,0,0,.5);animation:tm-fond .2s ease}
.tm{position:fixed;top:0;bottom:0;left:0;z-index:71;width:min(300px,84vw);background:#1A1410;color:#C9B79F;
  border-radius:0 18px 18px 0;padding:14px 10px calc(14px + env(safe-area-inset-bottom));overflow-y:auto;
  animation:tm-entre .22s ease;box-shadow:8px 0 28px rgba(0,0,0,.35)}
.tm a{display:flex;align-items:center;gap:14px;min-height:44px;padding:0 14px;border-radius:calc(12px * var(--lb-rayon, 1));color:#C9B79F;
  text-decoration:none;font-size:calc(15px * var(--lb-echelle, 1));font-weight:600}
.tm a.on{color:#F7F2E8;background:color-mix(in srgb, var(--lb-accent, #C8431A) 28%, transparent);box-shadow:inset 3px 0 var(--lb-accent, #C8431A)}
.tm a.tm-sous{min-height:38px;padding-left:48px;font-size:calc(14px * var(--lb-echelle, 1));font-weight:500}
.tm a.tm-sous.on{box-shadow:none;background:color-mix(in srgb, var(--lb-surface, #FFFFFF) 7%, transparent)}
.tm .tm-nb{margin-left:auto;font-size:calc(12px * var(--lb-echelle, 1));opacity:.75}
.tm-sep{border-top:1px solid rgba(255,255,255,.08);margin:10px 6px}
@keyframes tm-entre{from{transform:translateX(-100%)}to{transform:none}}
@keyframes tm-fond{from{opacity:0}to{opacity:1}}
@media (prefers-reduced-motion: reduce){.tm,.tm-fond{animation:none}}
`

export default function TiroirMobile({ ouvert, onFermer, titre, entete, children }: {
  ouvert: boolean
  onFermer: () => void
  titre: string
  entete?: React.ReactNode
  children: React.ReactNode
}) {
  const ref = useRef<HTMLElement>(null)

  useEffect(() => {
    if (!ouvert) return
    const echap = (e: KeyboardEvent) => { if (e.key === 'Escape') onFermer() }
    document.addEventListener('keydown', echap)
    const avant = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    ref.current?.querySelector<HTMLElement>('a, button')?.focus()
    return () => { document.removeEventListener('keydown', echap); document.body.style.overflow = avant }
  }, [ouvert, onFermer])

  if (!ouvert) return null
  return (
    <>
      <style>{CSS}</style>
      <div className="tm-fond" onClick={onFermer} aria-hidden="true" />
      <nav ref={ref} className="tm" role="dialog" aria-modal="true" aria-label={titre}>
        {entete}
        {children}
      </nav>
    </>
  )
}
