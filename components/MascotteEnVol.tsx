'use client'

/**
 * Calque de vol de la mascotte LOTBO (le guide en forme de pin).
 * Pendant un vol, le bouton du guide est masqué et la mascotte est dessinée ici, dans un SVG plein écran
 * qui laisse passer les touches (pointer-events: none), au-dessus des fenêtres (badge gagné, z-index 1000). Dessin direct dans le DOM à chaque image :
 * aucun rendu React pendant l'animation, aucune bibliothèque, rien à télécharger.
 */

import { useEffect, useRef, type RefObject } from 'react'
import {
  borner, adoucir, calculerTrajet, etatEnVol, pointsQueue, rebondAtterrissage,
  type EtatMascotte, type Point,
} from '../lib/mascotteVol'

export interface ControleMascotte {
  /** Vole de A à B (centres de la tête, en px écran). Se résout après l'atterrissage et le rebond. */
  voler: (depart: Point, arrivee: Point) => Promise<void>
  /** Affiche une bulle au-dessus de la mascotte pendant `dureeMs`. */
  parler: (texte: string, dureeMs: number) => Promise<void>
  /** Cache le calque (la mascotte reprend sa place dans le bouton). */
  cacher: () => void
}

const NS = 'http://www.w3.org/2000/svg'
const BRIQUE = '#C8431A'
const BRIQUE2 = '#E8620A'
const CREME = '#F7F2E8'
const OR = '#D4A820'
// Même silhouette que le bouton du guide (viewBox 56), recentrée sur la tête.
const PIN = 'M0 -21 C12 -21 20 -12 20 0 C20 10 13 18 2 20 C1 20.3 -0.5 20.3 -1.5 19.5 C-6 16 -20 13 -20 0 C-20 -12 -12 -21 0 -21Z'
const NB_TRAINE = 22
const NB_ETINCELLES = 28

interface Etincelle { x: number; y: number; vx: number; vy: number; vie: number }

interface Dessin {
  traine: Array<[SVGLineElement, SVGLineElement]>
  etincelles: SVGCircleElement[]
  corps: SVGGElement
  tete: SVGGElement
  ailG: SVGPathElement
  ailD: SVGPathElement
  flammeG: SVGPathElement
  flammeD: SVGPathElement
  queue: SVGPathElement
  noeuds: SVGPathElement[]
}

function creer<K extends keyof SVGElementTagNameMap>(tag: K, attrs: Record<string, string | number>, parent: Element): SVGElementTagNameMap[K] {
  const n = document.createElementNS(NS, tag)
  for (const k in attrs) n.setAttribute(k, String(attrs[k]))
  parent.appendChild(n)
  return n
}

function construire(svg: SVGSVGElement): Dessin {
  const gTraine = creer('g', {}, svg)
  const traine: Array<[SVGLineElement, SVGLineElement]> = []
  for (let i = 0; i < NB_TRAINE; i++) {
    traine.push([
      creer('line', { stroke: BRIQUE2, 'stroke-linecap': 'round', opacity: 0 }, gTraine),
      creer('line', { stroke: OR, 'stroke-linecap': 'round', opacity: 0 }, gTraine),
    ])
  }
  const gEtincelles = creer('g', {}, svg)
  const etincelles: SVGCircleElement[] = []
  for (let i = 0; i < NB_ETINCELLES; i++) etincelles.push(creer('circle', { r: 0, opacity: 0, fill: i % 2 ? OR : BRIQUE2 }, gEtincelles))
  const corps = creer('g', {}, svg)
  const ailG = creer('path', { d: 'M-17 2 L-31 13 L-27 -3 Z', fill: BRIQUE2 }, corps)
  const ailD = creer('path', { d: 'M17 2 L31 13 L27 -3 Z', fill: BRIQUE2 }, corps)
  const flammeG = creer('path', { fill: OR, opacity: 0.9 }, corps)
  const flammeD = creer('path', { fill: OR, opacity: 0.9 }, corps)
  const queue = creer('path', { fill: BRIQUE }, corps)
  const noeuds = [0, 1, 2].map(() => creer('path', { d: 'M-5 -3 L0 0 L-5 3Z M5 -3 L0 0 L5 3Z', fill: OR, opacity: 0 }, corps))
  const tete = creer('g', {}, corps)
  creer('path', { d: PIN, fill: BRIQUE }, tete)
  creer('circle', { cx: -8, cy: -2, r: 3, fill: CREME }, tete)
  creer('circle', { cx: 8, cy: -2, r: 3, fill: CREME }, tete)
  return { traine, etincelles, corps, tete, ailG, ailD, flammeG, flammeD, queue, noeuds }
}

function dessiner(d: Dessin, s: EtatMascotte, historique: Point[], etincelles: Etincelle[], tempsMs: number) {
  d.corps.setAttribute('transform', `translate(${s.x.toFixed(2)} ${s.y.toFixed(2)}) rotate(${(s.rot * 180 / Math.PI).toFixed(2)})`)
  d.tete.setAttribute('transform', `scale(${s.sx.toFixed(3)} ${s.sy.toFixed(3)})`)

  const L = 70 * adoucir(borner(s.queue))
  if (L < 0.5) {
    d.queue.setAttribute('d', '')
    d.noeuds.forEach(n => n.setAttribute('opacity', '0'))
  } else {
    const pts = pointsQueue(L, tempsMs)
    let chemin = `M${(pts[0].x - pts[0].demiLargeur).toFixed(2)} ${pts[0].y.toFixed(2)}`
    for (const p of pts) chemin += ` L${(p.x - p.demiLargeur).toFixed(2)} ${p.y.toFixed(2)}`
    for (let i = pts.length - 1; i >= 0; i--) chemin += ` L${(pts[i].x + pts[i].demiLargeur).toFixed(2)} ${pts[i].y.toFixed(2)}`
    d.queue.setAttribute('d', chemin + 'Z')
    ;[0.42, 0.68, 0.92].forEach((u, k) => {
      const p = pts[Math.round(u * (pts.length - 1))]
      const visible = borner((L - 30 - k * 12) / 12)
      d.noeuds[k].setAttribute('transform', `translate(${p.x.toFixed(2)} ${p.y.toFixed(2)}) scale(${(0.7 + 0.3 * visible).toFixed(2)})`)
      d.noeuds[k].setAttribute('opacity', visible.toFixed(2))
    })
  }

  const a = adoucir(borner(s.ailes))
  d.ailG.setAttribute('transform', `translate(${(4 * (1 - a)).toFixed(2)} 0) scale(${a.toFixed(3)})`)
  d.ailD.setAttribute('transform', `translate(${(-4 * (1 - a)).toFixed(2)} 0) scale(${a.toFixed(3)})`)
  d.ailG.setAttribute('opacity', a.toFixed(2))
  d.ailD.setAttribute('opacity', a.toFixed(2))
  const flamme = a * (10 + 5 * Math.sin(tempsMs * 0.06))
  d.flammeG.setAttribute('d', a > 0.05 ? `M-29 12 L-25 ${(12 + flamme).toFixed(1)} L-22 9 Z` : '')
  d.flammeD.setAttribute('d', a > 0.05 ? `M29 12 L25 ${(12 + flamme).toFixed(1)} L22 9 Z` : '')

  for (let i = 0; i < NB_TRAINE; i++) {
    const [large, fin] = d.traine[i]
    if (i === 0 || i >= historique.length) {
      large.setAttribute('opacity', '0')
      fin.setAttribute('opacity', '0')
      continue
    }
    const u = i / historique.length
    const p0 = historique[i - 1]
    const p1 = historique[i]
    for (const ligne of [large, fin]) {
      ligne.setAttribute('x1', p0.x.toFixed(1)); ligne.setAttribute('y1', p0.y.toFixed(1))
      ligne.setAttribute('x2', p1.x.toFixed(1)); ligne.setAttribute('y2', p1.y.toFixed(1))
    }
    large.setAttribute('stroke-width', ((3 + 16 * u) * s.vol).toFixed(2))
    large.setAttribute('opacity', (0.45 * u * s.vol).toFixed(3))
    fin.setAttribute('stroke-width', ((1.5 + 5 * u) * s.vol).toFixed(2))
    fin.setAttribute('opacity', (0.85 * u * s.vol).toFixed(3))
  }

  for (let i = 0; i < NB_ETINCELLES; i++) {
    const e = etincelles[i]
    const c = d.etincelles[i]
    if (!e) { c.setAttribute('opacity', '0'); continue }
    c.setAttribute('cx', e.x.toFixed(1)); c.setAttribute('cy', e.y.toFixed(1))
    c.setAttribute('r', (2.2 * e.vie).toFixed(2)); c.setAttribute('opacity', e.vie.toFixed(2))
  }
}

const REPOS = (p: Point): EtatMascotte => ({ x: p.x, y: p.y, rot: 0, vol: 0, sx: 1, sy: 1, queue: 0, ailes: 0 })

export default function MascotteEnVol({ controleRef }: { controleRef: RefObject<ControleMascotte | null> }) {
  const svgRef = useRef<SVGSVGElement>(null)
  const bulleRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const svg = svgRef.current
    const bulle = bulleRef.current
    if (!svg || !bulle) return
    const d = construire(svg)
    let etat: EtatMascotte = REPOS({ x: -100, y: -100 })
    let historique: Point[] = []
    let etincelles: Etincelle[] = []
    let raf = 0
    let tPrec = 0
    let vol: { trajet: ReturnType<typeof calculerTrajet>; t0: number; fini: () => void } | null = null
    let rebond: { t0: number; fini: () => void } | null = null

    const image = (now: number) => {
      const dt = tPrec ? Math.min(50, now - tPrec) : 16
      tPrec = now
      if (vol) {
        const p = borner((now - vol.t0) / vol.trajet.dureeMs)
        etat = etatEnVol(p, vol.trajet)
        historique.push({ x: etat.x, y: etat.y })
        if (historique.length > NB_TRAINE) historique.shift()
        if (etat.ailes > 0.5 && Math.random() < 0.35 && etincelles.length < NB_ETINCELLES - 1) {
          const arriere = { x: -Math.sin(etat.rot), y: Math.cos(etat.rot) }
          for (const cote of [-1, 1]) {
            etincelles.push({
              x: etat.x + Math.cos(etat.rot) * 26 * cote + arriere.x * 14,
              y: etat.y + Math.sin(etat.rot) * 26 * cote + arriere.y * 14,
              vx: arriere.x * 0.04 + (Math.random() - 0.5) * 0.03,
              vy: arriere.y * 0.04 + (Math.random() - 0.5) * 0.03,
              vie: 1,
            })
          }
        }
        if (p >= 1) {
          const fini = vol.fini
          vol = null
          etat = REPOS({ x: etat.x, y: etat.y })
          rebond = { t0: now, fini }
        }
      } else if (historique.length) {
        historique.shift()
      }
      if (rebond) {
        const r = rebondAtterrissage((now - rebond.t0) / 1000)
        etat = { ...etat, sx: r.sx, sy: r.sy }
        if (r.fini) { const fini = rebond.fini; rebond = null; fini() }
      }
      for (const e of etincelles) { e.x += e.vx * dt; e.y += e.vy * dt; e.vie -= dt / 420 }
      etincelles = etincelles.filter(e => e.vie > 0)
      dessiner(d, etat, historique, etincelles, now)
      raf = requestAnimationFrame(image)
    }

    const montrer = () => {
      if (svg.style.display === 'block') return
      svg.style.display = 'block'
      tPrec = 0
      raf = requestAnimationFrame(image)
    }

    controleRef.current = {
      voler: (depart, arrivee) => new Promise<void>(resolve => {
        if (!vol && !rebond) { etat = REPOS(depart); historique = [] }
        montrer()
        vol = { trajet: calculerTrajet(depart, arrivee), t0: performance.now(), fini: resolve }
      }),
      parler: (texte, dureeMs) => new Promise<void>(resolve => {
        bulle.textContent = texte
        const largeur = Math.min(220, window.innerWidth - 24)
        bulle.style.maxWidth = `${largeur}px`
        bulle.style.left = `${borner(etat.x - largeur / 2, 12, window.innerWidth - largeur - 12)}px`
        bulle.style.top = `${Math.max(12, etat.y - 40)}px`
        bulle.style.transform = 'translateY(-100%)'
        bulle.style.display = 'block'
        window.setTimeout(() => { bulle.style.display = 'none'; resolve() }, dureeMs)
      }),
      cacher: () => {
        cancelAnimationFrame(raf)
        svg.style.display = 'none'
        bulle.style.display = 'none'
        historique = []
        etincelles = []
        vol = null
        rebond = null
      },
    }
    return () => {
      cancelAnimationFrame(raf)
      svg.replaceChildren()
      svg.style.display = 'none'
      controleRef.current = null
    }
  }, [controleRef])

  return (
    <>
      <svg
        ref={svgRef}
        aria-hidden="true"
        style={{ display: 'none', position: 'fixed', inset: 0, width: '100vw', height: '100vh', pointerEvents: 'none', zIndex: 1001, overflow: 'visible' }}
      />
      <div
        ref={bulleRef}
        role="status"
        style={{
          display: 'none', position: 'fixed', zIndex: 1001, pointerEvents: 'none',
          background: '#1A1410', color: '#F7F2E8', fontSize: 'calc(13px * var(--lb-echelle, 1))', fontWeight: 'bold',
          padding: '10px 14px', borderRadius: 'calc(14px * var(--lb-rayon, 1))', boxShadow: '0 4px 12px rgba(0,0,0,0.2)',
          textAlign: 'center', animation: 'lotboGuideBulleApparait 0.2s ease-out',
        }}
      />
    </>
  )
}
