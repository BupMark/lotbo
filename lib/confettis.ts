import { animationsReduites } from './preferencesAppareil'
// Confettis aux couleurs de la charte (kit visuel, 30 nov. 2026) — canvas, sans librairie.
// Une seule lecture (≈ 1,2 s), aucune si l'appareil demande moins d'animations.

const COULEURS = ['#C8431A', '#E8865F', '#F7F2E8', '#D4A820', '#8C3A18']

interface Options {
  /** Point d'origine en pixels écran (par défaut : haut-centre de l'écran) */
  x?: number
  y?: number
  /** Nombre de confettis (défaut 90 ; 28 pour une petite gerbe) */
  nombre?: number
  /** Dispersion horizontale de départ (défaut 1) */
  ecart?: number
}

/** Origine au centre d'un élément (pour une gerbe sur un bouton) */
export function depuisElement(el: Element | null): Pick<Options, 'x' | 'y'> {
  if (!el) return {}
  const r = el.getBoundingClientRect()
  return { x: r.left + r.width / 2, y: r.top + r.height / 2 }
}

export function lancerConfettis(options: Options = {}): void {
  if (typeof window === 'undefined') return
  if (animationsReduites()) return

  const canvas = document.createElement('canvas')
  const dpr = Math.min(window.devicePixelRatio || 1, 2)
  const w = window.innerWidth, h = window.innerHeight
  canvas.width = w * dpr; canvas.height = h * dpr
  Object.assign(canvas.style, { position: 'fixed', inset: '0', width: `${w}px`, height: `${h}px`, pointerEvents: 'none', zIndex: '5000' })
  canvas.setAttribute('aria-hidden', 'true')
  document.body.appendChild(canvas)
  const ctx = canvas.getContext('2d')
  if (!ctx) { canvas.remove(); return }
  ctx.scale(dpr, dpr)

  const ox = options.x ?? w / 2
  const oy = options.y ?? h * 0.28
  const nombre = options.nombre ?? 90
  const ecart = options.ecart ?? 1
  const petite = nombre <= 40
  const pieces = Array.from({ length: nombre }, () => {
    const angle = -Math.PI / 2 + (Math.random() - 0.5) * Math.PI * (petite ? 0.9 : 1.3)
    const vitesse = (petite ? 5 : 9) + Math.random() * (petite ? 4 : 7)
    return {
      x: ox + (Math.random() - 0.5) * 30 * ecart, y: oy,
      vx: Math.cos(angle) * vitesse, vy: Math.sin(angle) * vitesse,
      t: 5 + Math.random() * 6, r: Math.random() * Math.PI, vr: (Math.random() - 0.5) * 0.35,
      c: COULEURS[Math.floor(Math.random() * COULEURS.length)], rond: Math.random() < 0.3,
    }
  })

  const duree = petite ? 900 : 1300
  const debut = performance.now()
  const image = (maintenant: number) => {
    const ecoule = maintenant - debut
    ctx.clearRect(0, 0, w, h)
    const fondu = Math.max(0, 1 - Math.max(0, ecoule - duree * 0.6) / (duree * 0.4))
    for (const p of pieces) {
      p.vy += 0.32; p.vx *= 0.985; p.vy *= 0.985
      p.x += p.vx; p.y += p.vy; p.r += p.vr
      ctx.save()
      ctx.globalAlpha = fondu
      ctx.translate(p.x, p.y); ctx.rotate(p.r)
      ctx.fillStyle = p.c
      if (p.rond) { ctx.beginPath(); ctx.arc(0, 0, p.t / 2.4, 0, Math.PI * 2); ctx.fill() }
      else ctx.fillRect(-p.t / 2, -p.t / 4, p.t, p.t / 2)
      ctx.restore()
    }
    if (ecoule < duree) requestAnimationFrame(image)
    else canvas.remove()
  }
  requestAnimationFrame(image)
}
