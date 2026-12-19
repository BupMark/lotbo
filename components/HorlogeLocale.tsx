'use client'

// Horloge à l'heure de l'appareil (maquette v2 validée le 19 déc. 2026).
// Au repos : petit cadran à aiguilles dans l'en-tête, à côté du menu.
// Au clic : panneau « flip » en 3 lignes : date › heure › fuseau. À l'ouverture les volets défilent
// puis se posent (comptage), ensuite les secondes basculent en direct.
// L'heure vient du téléphone : rien à demander, rien en base. Masquable dans Réglages (préférence de l'appareil).
// Le panneau est rendu dans <body> (position fixe), jamais en position absolue dans l'en-tête.

import { useEffect, useRef, useState, useSyncExternalStore, type CSSProperties } from 'react'
import { createPortal } from 'react-dom'
import {
  EVT_PREFERENCES_APPAREIL, animationsReduites, lirePreferencesAppareil,
} from '../lib/preferencesAppareil'

export type TexteHorloge = {
  libelle: string
  date: string
  heure: string
  fuseau: string
  pied: string
  jours: string[]
  mois: string[]
}

const CSS = `
.hl-cadran{position:relative;width:32px;height:32px;border-radius:50%;background:#1A1410;box-shadow:inset 0 0 0 2px var(--lb-accent,#C8431A);border:none;padding:0;cursor:pointer;flex:none}
.hl-cadran:focus-visible{outline:2px solid var(--lb-accent,#C8431A);outline-offset:3px}
.hl-trait{position:absolute;left:50%;top:3px;width:1.5px;height:4px;margin-left:-.75px;background:#8C7A68;transform-origin:50% 13px}
.hl-aig{position:absolute;left:50%;bottom:50%;transform-origin:50% 100%;border-radius:2px}
.hl-aig.h{width:3px;margin-left:-1.5px;height:26%;background:#F7F2E8}
.hl-aig.m{width:2px;margin-left:-1px;height:36%;background:#F7F2E8}
.hl-aig.s{width:1px;margin-left:-.5px;height:40%;background:var(--lb-accent,#C8431A)}
.hl-axe{position:absolute;left:50%;top:50%;width:5px;height:5px;margin:-2.5px;border-radius:50%;background:var(--lb-accent,#C8431A)}
.hl-panneau{position:fixed;z-index:1000;background:#1A1410;color:#F7F2E8;border-radius:16px;padding:14px 14px 12px;box-shadow:0 18px 40px rgba(26,20,16,.35);transform-origin:top left;animation:hl-deplie .35s cubic-bezier(.2,.8,.3,1.1);max-width:calc(100vw - 16px)}
@keyframes hl-deplie{from{transform:perspective(600px) rotateX(-80deg);opacity:.3}to{transform:none;opacity:1}}
.hl-lib{font-size:9.5px;font-weight:800;letter-spacing:.1em;text-transform:uppercase;color:#8C7A68;margin:0 0 4px 2px}
.hl-lib+.hl-ligne{margin-bottom:10px}
.hl-ligne{display:flex;align-items:center;gap:4px;flex-wrap:wrap}
.hl-date{--h:30px;--fs:17px;--r:5px;--w:19px}
.hl-heure{--h:50px;--fs:34px;--r:7px;--w:31px}
.hl-zone{--h:26px;--fs:13px;--r:5px;--w:15px}
.hl-sep{color:var(--lb-accent,#C8431A);font-weight:900;font-size:var(--fs);line-height:1;padding:0 1px}
.hl-t{position:relative;display:inline-block;min-width:var(--w);height:var(--h);perspective:200px;font:800 var(--fs)/var(--h) ui-monospace,"SF Mono",Menlo,Consolas,monospace;color:#F7F2E8;text-align:center}
.hl-t.mot{padding:0 calc(var(--h) * .18)}
.hl-g{visibility:hidden;display:block;height:var(--h);white-space:pre}
.hl-m{position:absolute;left:0;right:0;height:50%;overflow:hidden;background:#2E241D}
.hl-m>span{display:block;height:var(--h);white-space:pre}
.hl-m.h{top:0;border-radius:var(--r) var(--r) 0 0}
.hl-m.b{bottom:0;border-radius:0 0 var(--r) var(--r)}
.hl-m.b>span{transform:translateY(-50%)}
.hl-t::after{content:"";position:absolute;left:0;right:0;top:50%;height:1px;background:rgba(247,242,232,.16);z-index:5}
.hl-m.v{z-index:3;backface-visibility:hidden}
.hl-m.v.h{transform-origin:bottom}
.hl-m.v.b{transform-origin:top;z-index:4}
.hl-m.v.h.go{animation:hl-haut .3s ease-in forwards}
.hl-m.v.b.go{transform:rotateX(90deg);animation:hl-bas .3s .3s ease-out forwards}
.hl-m.v.h.go.vite{animation-duration:.07s}
.hl-m.v.b.go.vite{animation-duration:.07s;animation-delay:.07s}
@keyframes hl-haut{to{transform:rotateX(-90deg)}}
@keyframes hl-bas{from{transform:rotateX(90deg)}to{transform:rotateX(0)}}
.hl-zone .hl-m>span{color:#E8B49E}
.hl-pied{margin-top:12px;padding-top:9px;border-top:1px solid #2E241D;font-size:11px;color:#C9B8A2}
@media (max-width:340px){.hl-cadran{display:none}}
html.lb-sans-anim .hl-panneau,html.lb-sans-anim .hl-m.v.go{animation:none!important}
@media (prefers-reduced-motion:reduce){.hl-panneau,.hl-m.v.go{animation:none!important}}
`

const LETTRES = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ'
function auHasard(modele: string): string {
  return modele.split('').map(c => {
    if (/\d/.test(c)) return String(Math.floor(Math.random() * 10))
    if (/\p{L}/u.test(c)) return LETTRES[Math.floor(Math.random() * 26)]
    return c
  }).join('')
}

type Paire = { ancien: string; nouveau: string; tour: number; vite: boolean }

/** Un volet flip. À l'ouverture il défile quelques valeurs au hasard avant de se poser. */
function Tuile({ valeur, mot = false, delai, calme }: { valeur: string; mot?: boolean; delai: number; calme: boolean }) {
  // Pendant le comptage : valeur au hasard ; null une fois posée
  const [comptage, setComptage] = useState<string | null>(() => ' '.repeat(valeur.length))
  const cible = calme ? valeur : (comptage ?? valeur)
  const [paire, setPaire] = useState<Paire>({ ancien: cible, nouveau: cible, tour: 0, vite: false })
  // Nouvelle valeur à montrer : le volet bascule (état dérivé pendant le rendu, sans effet)
  if (paire.nouveau !== cible) setPaire({ ancien: paire.nouveau, nouveau: cible, tour: paire.tour + 1, vite: comptage !== null })

  // Comptage d'ouverture (une seule fois, au montage) ; la forme suffit, la vraie valeur arrive après
  const [modele] = useState(valeur)
  useEffect(() => {
    if (calme) return
    let n = 0
    const tours = 4 + Math.floor(Math.random() * 4)
    let minuteur: ReturnType<typeof setTimeout>
    const pas = () => {
      if (n++ < tours) { setComptage(auHasard(modele)); minuteur = setTimeout(pas, 150) }
      else setComptage(null)
    }
    minuteur = setTimeout(pas, delai)
    return () => clearTimeout(minuteur)
  }, [calme, delai, modele])

  const go = paire.tour > 0 && !calme ? ` go${paire.vite ? ' vite' : ''}` : ''
  return (
    <span className={`hl-t${mot ? ' mot' : ''}`} aria-hidden="true">
      {mot && <span className="hl-g">{valeur}</span>}
      <span className="hl-m h"><span>{paire.nouveau}</span></span>
      <span className="hl-m b"><span>{paire.ancien}</span></span>
      <span key={`h${paire.tour}`} className={`hl-m v h${go}`}><span>{paire.ancien}</span></span>
      <span key={`b${paire.tour}`} className={`hl-m v b${go}`}
        onAnimationEnd={() => setPaire(p => (p.ancien === p.nouveau ? p : { ...p, ancien: p.nouveau }))}><span>{paire.nouveau}</span></span>
    </span>
  )
}

const deux = (n: number) => String(n).padStart(2, '0')

function decalageUTC(d: Date): string {
  const min = -d.getTimezoneOffset()
  if (min === 0) return 'UTC+0'
  const signe = min > 0 ? '+' : '−'
  const a = Math.abs(min)
  return `UTC${signe}${Math.floor(a / 60)}${a % 60 ? ':' + deux(a % 60) : ''}`
}

function villeDuFuseau(): string {
  try {
    const z = Intl.DateTimeFormat().resolvedOptions().timeZone || ''
    const v = z.split('/').pop() || ''
    return v.replace(/_/g, ' ').toUpperCase()
  } catch { return '' }
}

function Panneau({ t, maintenant, douze, position, calme }: {
  t: TexteHorloge; maintenant: Date; douze: boolean; position: { top: number; left: number }; calme: boolean
}) {
  const d = maintenant
  const jour = (t.jours[d.getDay()] || '').toUpperCase()
  const mois = (t.mois[d.getMonth()] || '').toUpperCase()
  const h = douze ? ((d.getHours() + 11) % 12) + 1 : d.getHours()
  const hh = deux(h), mm = deux(d.getMinutes()), ss = deux(d.getSeconds())
  const ville = villeDuFuseau()
  const zone = decalageUTC(d)
  let i = 0
  const suivant = () => (i++) * 70
  const style: CSSProperties = { top: position.top, left: position.left }
  const lu = `${jour} ${d.getDate()} ${mois}, ${hh}:${mm}${douze ? (d.getHours() < 12 ? ' AM' : ' PM') : ''}, ${ville} ${zone}`

  return (
    <div className="hl-panneau" style={style} role="dialog" aria-label={t.libelle}>
      <span style={{ position: 'absolute', width: 1, height: 1, overflow: 'hidden', clip: 'rect(0 0 0 0)' }}>{lu}</span>
      <div className="hl-lib">{t.date}</div>
      <div className="hl-ligne hl-date">
        <Tuile mot valeur={jour} delai={suivant()} calme={calme} />
        <Tuile mot valeur={deux(d.getDate())} delai={suivant()} calme={calme} />
        <Tuile mot valeur={mois} delai={suivant()} calme={calme} />
      </div>
      <div className="hl-lib">{t.heure}</div>
      <div className="hl-ligne hl-heure">
        <Tuile valeur={hh[0]} delai={suivant()} calme={calme} />
        <Tuile valeur={hh[1]} delai={suivant()} calme={calme} />
        <span className="hl-sep" aria-hidden="true">:</span>
        <Tuile valeur={mm[0]} delai={suivant()} calme={calme} />
        <Tuile valeur={mm[1]} delai={suivant()} calme={calme} />
        <span className="hl-sep" aria-hidden="true">:</span>
        <Tuile valeur={ss[0]} delai={suivant()} calme={calme} />
        <Tuile valeur={ss[1]} delai={suivant()} calme={calme} />
        {douze && <><span style={{ width: 6 }} /><Tuile mot valeur={d.getHours() < 12 ? 'AM' : 'PM'} delai={suivant()} calme={calme} /></>}
      </div>
      <div className="hl-lib">{t.fuseau}</div>
      <div className="hl-ligne hl-zone">
        {ville && <Tuile mot valeur={ville} delai={suivant()} calme={calme} />}
        <Tuile mot valeur={zone} delai={suivant()} calme={calme} />
      </div>
      <div className="hl-pied">{t.pied}</div>
    </div>
  )
}

function abonnerPreferences(rappel: () => void) {
  window.addEventListener(EVT_PREFERENCES_APPAREIL, rappel)
  return () => window.removeEventListener(EVT_PREFERENCES_APPAREIL, rappel)
}

export default function HorlogeLocale({ t, douze = false }: { t: TexteHorloge; douze?: boolean }) {
  // Préférence de l'appareil (Réglages), suivie sans recharger la page ; rien côté serveur
  const affichee = useSyncExternalStore(abonnerPreferences, () => lirePreferencesAppareil().horloge, () => false)
  const [maintenant, setMaintenant] = useState<Date>(() => new Date())
  const [ouvert, setOuvert] = useState<{ top: number; left: number } | null>(null)
  const [calme, setCalme] = useState(false)
  const bouton = useRef<HTMLButtonElement>(null)
  const panneauRef = useRef<HTMLDivElement>(null)

  // Tic chaque seconde, seulement quand l'onglet est visible
  useEffect(() => {
    if (!affichee) return
    let minuteur: ReturnType<typeof setTimeout> | undefined
    const tic = () => {
      const d = new Date()
      setMaintenant(d)
      minuteur = setTimeout(tic, 1000 - d.getMilliseconds() + 5)
    }
    const visibilite = () => {
      clearTimeout(minuteur)
      if (document.visibilityState === 'visible') tic()
    }
    visibilite()
    document.addEventListener('visibilitychange', visibilite)
    return () => { clearTimeout(minuteur); document.removeEventListener('visibilitychange', visibilite) }
  }, [affichee])

  // Fermeture : clic ailleurs, Échap, défilement ou changement de taille
  useEffect(() => {
    if (!ouvert) return
    const dehors = (e: PointerEvent) => {
      const cible = e.target as Node
      if (panneauRef.current?.contains(cible) || bouton.current?.contains(cible)) return
      setOuvert(null)
    }
    const echap = (e: KeyboardEvent) => { if (e.key === 'Escape') { setOuvert(null); bouton.current?.focus() } }
    const fermer = () => setOuvert(null)
    document.addEventListener('pointerdown', dehors)
    document.addEventListener('keydown', echap)
    window.addEventListener('resize', fermer)
    window.addEventListener('scroll', fermer, true)
    return () => {
      document.removeEventListener('pointerdown', dehors)
      document.removeEventListener('keydown', echap)
      window.removeEventListener('resize', fermer)
      window.removeEventListener('scroll', fermer, true)
    }
  }, [ouvert])

  if (!affichee) return null

  const d = maintenant
  const h = d.getHours() % 12, m = d.getMinutes(), s = d.getSeconds()

  const basculer = () => {
    if (ouvert) { setOuvert(null); return }
    const r = bouton.current?.getBoundingClientRect()
    if (!r) return
    setCalme(animationsReduites())
    setOuvert({ top: Math.round(r.bottom + 8), left: Math.max(8, Math.round(r.left)) })
  }

  return (
    <>
      <style>{CSS}</style>
      <button ref={bouton} type="button" className="hl-cadran" onClick={basculer}
        aria-label={`${t.libelle} ${deux(douze ? ((d.getHours() + 11) % 12) + 1 : d.getHours())}:${deux(m)}`}
        aria-expanded={!!ouvert} aria-haspopup="dialog">
        {Array.from({ length: 12 }, (_, i) => <span key={i} className="hl-trait" style={{ transform: `rotate(${i * 30}deg)` }} />)}
        <span className="hl-aig h" style={{ transform: `rotate(${(h + m / 60) * 30}deg)` }} />
        <span className="hl-aig m" style={{ transform: `rotate(${(m + s / 60) * 6}deg)` }} />
        <span className="hl-aig s" style={{ transform: `rotate(${s * 6}deg)` }} />
        <span className="hl-axe" />
      </button>
      {ouvert && createPortal(
        <div ref={panneauRef}>
          <Panneau t={t} maintenant={maintenant} douze={douze} position={ouvert} calme={calme} />
        </div>,
        document.body,
      )}
    </>
  )
}
