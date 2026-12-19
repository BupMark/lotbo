'use client'
import { useLangue } from '../lib/useLangue'
import { getTraductions } from '../lib/i18n'

// Point focal d'une image d'événement (29 nov. 2026) : l'organisateur touche la
// partie à garder visible (visage, titre…) ; les vues recadrées utilisent
// object-position: x% y%. 50/50 = centre (comportement d'avant).

interface Props {
  src: string
  x: number
  y: number
  onChange: (x: number, y: number) => void
}

interface Textes {
  pointFocalTitre: string
  pointFocalAide: string
  apercuCadrage: string
  cadrageCarte: string
  cadragePage: string
  recentrer: string
}

export default function ChoixPointFocal({ src, x, y, onChange }: Props) {
  const { langue } = useLangue()
  const t = getTraductions(langue).pointFocal as Textes

  const choisir = (e: React.MouseEvent<HTMLDivElement>) => {
    const r = e.currentTarget.getBoundingClientRect()
    const nx = Math.round(((e.clientX - r.left) / r.width) * 100)
    const ny = Math.round(((e.clientY - r.top) / r.height) * 100)
    onChange(Math.min(100, Math.max(0, nx)), Math.min(100, Math.max(0, ny)))
  }

  const cadre = (hauteur: number): React.CSSProperties => ({
    width: '100%', height: hauteur, objectFit: 'cover', objectPosition: `${x}% ${y}%`, display: 'block',
  })

  return (
    <div style={{ marginTop: 12, background: 'var(--lb-surface, #FFFFFF)', border: '1px solid var(--lb-bord, #E8E0D0)', borderRadius: 'calc(12px * var(--lb-rayon, 1))', padding: 12 }}>
      <p style={{ fontSize: 'calc(13px * var(--lb-echelle, 1))', fontWeight: 'bold', color: 'var(--lb-texte, #1A1410)', margin: '0 0 2px' }}>{t.pointFocalTitre}</p>
      <p style={{ fontSize: 'calc(12px * var(--lb-echelle, 1))', color: 'var(--lb-doux, #8C5A40)', margin: '0 0 10px' }}>{t.pointFocalAide}</p>
      <div onClick={choisir} role="button" aria-label={t.pointFocalTitre}
        style={{ position: 'relative', cursor: 'crosshair', borderRadius: 'calc(10px * var(--lb-rayon, 1))', overflow: 'hidden', background: 'var(--lb-puce, #E9E1D2)', maxWidth: 420, margin: '0 auto' }}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={src} alt="" draggable={false} style={{ width: '100%', height: 'auto', maxHeight: 460, objectFit: 'contain', display: 'block', userSelect: 'none' }} />
        <span style={{
          position: 'absolute', left: `${x}%`, top: `${y}%`, width: 26, height: 26, margin: '-13px 0 0 -13px',
          borderRadius: '50%', border: '3px solid white', background: 'color-mix(in srgb, var(--lb-accent, #C8431A) 85%, transparent)',
          boxShadow: '0 0 0 2px var(--lb-accent, #C8431A)', pointerEvents: 'none',
        }} />
      </div>
      <p style={{ fontSize: 'calc(12px * var(--lb-echelle, 1))', color: 'var(--lb-doux, #8C5A40)', margin: '12px 0 6px' }}>{t.apercuCadrage}</p>
      <div style={{ display: 'flex', gap: 8 }}>
        <div style={{ flex: 1.6 }}>
          <div style={{ borderRadius: 'calc(8px * var(--lb-rayon, 1))', overflow: 'hidden', border: '1px solid var(--lb-bord, #E8E0D0)' }}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={src} alt="" style={cadre(90)} />
          </div>
          <p style={{ fontSize: 'calc(11px * var(--lb-echelle, 1))', color: 'var(--lb-doux, #8C5A40)', margin: '3px 0 0' }}>{t.cadrageCarte}</p>
        </div>
        <div style={{ flex: 1 }}>
          <div style={{ borderRadius: 'calc(8px * var(--lb-rayon, 1))', overflow: 'hidden', border: '1px solid var(--lb-bord, #E8E0D0)' }}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={src} alt="" style={cadre(90)} />
          </div>
          <p style={{ fontSize: 'calc(11px * var(--lb-echelle, 1))', color: 'var(--lb-doux, #8C5A40)', margin: '3px 0 0' }}>{t.cadragePage}</p>
        </div>
      </div>
      {(x !== 50 || y !== 50) && (
        <button type="button" onClick={() => onChange(50, 50)}
          style={{ marginTop: 10, background: 'var(--lb-surface, #FFFFFF)', border: '1px solid var(--lb-bord, #E8E0D0)', borderRadius: 'calc(16px * var(--lb-rayon, 1))', padding: '6px 14px', fontSize: 'calc(12px * var(--lb-echelle, 1))', color: 'var(--lb-doux, #5C4A3E)', cursor: 'pointer' }}>
          {t.recentrer}
        </button>
      )}
    </div>
  )
}
