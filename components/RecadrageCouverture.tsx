'use client'

// Recadrage de la couverture d'une organisation (maquette validée le 1er déc. 2026, 22 h 58).
// Cadre 3:1, glisser pour placer l'image, curseur de zoom, aperçus téléphone et ordinateur.
// Produit une image WebP de 1 500 × 500 px.

import { useCallback, useEffect, useRef, useState, type PointerEvent as PE } from 'react'

const RATIO = 3
const SORTIE = { l: 1500, h: 500 }
const ZOOM_MAX = 3
const APERCUS = [{ cle: 'telephone', ratio: 2.5, largeur: 120 }, { cle: 'ordinateur', ratio: 5.8, largeur: 260 }] as const

export interface TextesRecadrage {
  titre: string; glisser: string; zoom: string; apercu: string
  telephone: string; ordinateur: string; annuler: string; enregistrer: string; erreur: string
}

export default function RecadrageCouverture({ source, t, onAnnuler, onEnregistrer }: {
  source: File | string
  t: TextesRecadrage
  onAnnuler: () => void
  onEnregistrer: (image: Blob) => Promise<void>
}) {
  const cadre = useRef<HTMLDivElement>(null)
  const [url, setUrl] = useState<string | null>(null)
  const [img, setImg] = useState<HTMLImageElement | null>(null)
  const [largeur, setLargeur] = useState(0)
  const [zoom, setZoom] = useState(1)
  const [decalage, setDecalage] = useState({ x: 0, y: 0 })   // position du coin haut-gauche de l'image dans le cadre (px)
  const [occupe, setOccupe] = useState(false)
  const [erreur, setErreur] = useState(false)
  const glisse = useRef<{ x: number; y: number; dx: number; dy: number } | null>(null)

  // Source : fichier choisi ou couverture actuelle (CORS anonyme pour pouvoir dessiner sur le canvas)
  useEffect(() => {
    const lien = typeof source === 'string' ? source : URL.createObjectURL(source)
    const image = new Image()
    image.crossOrigin = 'anonymous'
    image.onload = () => { setImg(image); setUrl(lien) }
    image.onerror = () => setErreur(true)
    image.src = lien
    return () => { if (typeof source !== 'string') URL.revokeObjectURL(lien) }
  }, [source])

  useEffect(() => {
    const mesurer = () => setLargeur(cadre.current?.clientWidth ?? 0)
    mesurer()
    window.addEventListener('resize', mesurer)
    return () => window.removeEventListener('resize', mesurer)
  }, [])

  const hauteur = largeur / RATIO
  const echelleBase = img && largeur ? Math.max(largeur / img.naturalWidth, hauteur / img.naturalHeight) : 1
  const echelle = echelleBase * zoom
  const lImg = img ? img.naturalWidth * echelle : 0
  const hImg = img ? img.naturalHeight * echelle : 0

  const borner = useCallback((x: number, y: number) => ({
    x: Math.min(0, Math.max(largeur - lImg, x)),
    y: Math.min(0, Math.max(hauteur - hImg, y)),
  }), [largeur, hauteur, lImg, hImg])

  // Centrer à l'ouverture, garder dans le cadre quand le zoom ou la taille change
  const centre = useRef(false)
  useEffect(() => {
    if (!img || !largeur) return
    const suivant = centre.current ? borner(decalage.x, decalage.y) : borner((largeur - lImg) / 2, (hauteur - hImg) / 2)
    centre.current = true
    if (suivant.x !== decalage.x || suivant.y !== decalage.y) {
      const minuterie = setTimeout(() => setDecalage(suivant), 0)
      return () => clearTimeout(minuterie)
    }
  }, [img, largeur, hauteur, lImg, hImg, borner, decalage.x, decalage.y])

  const debut = (e: PE<HTMLDivElement>) => {
    e.currentTarget.setPointerCapture(e.pointerId)
    glisse.current = { x: e.clientX, y: e.clientY, dx: decalage.x, dy: decalage.y }
  }
  const deplacer = (e: PE<HTMLDivElement>) => {
    const g = glisse.current
    if (!g) return
    setDecalage(borner(g.dx + e.clientX - g.x, g.dy + e.clientY - g.y))
  }
  const fin = () => { glisse.current = null }

  // Zone recadrée en pixels de l'image d'origine
  const zone = img && echelle ? { x: -decalage.x / echelle, y: -decalage.y / echelle, l: largeur / echelle, h: hauteur / echelle } : null

  const enregistrer = async () => {
    if (!img || !zone) return
    setOccupe(true)
    setErreur(false)
    try {
      const canvas = document.createElement('canvas')
      canvas.width = SORTIE.l
      canvas.height = SORTIE.h
      const ctx = canvas.getContext('2d')
      if (!ctx) throw new Error('canvas')
      ctx.drawImage(img, zone.x, zone.y, zone.l, zone.h, 0, 0, SORTIE.l, SORTIE.h)
      const blob = await new Promise<Blob | null>(r => canvas.toBlob(r, 'image/webp', 0.86))
      if (!blob) throw new Error('blob')
      await onEnregistrer(blob)
    } catch {
      setErreur(true)
      setOccupe(false)
    }
  }

  const apercu = (ratio: number, l: number) => {
    if (!zone || !img || !url) return { background: '#7A5C4A' }
    const h = l / ratio
    // Affichage « cover » d'une image 3:1 dans une boîte plus large ou plus haute
    const regionL = ratio >= RATIO ? zone.l : zone.h * ratio
    const regionH = ratio >= RATIO ? zone.l / ratio : zone.h
    const rx = zone.x + (zone.l - regionL) / 2
    const ry = zone.y + (zone.h - regionH) / 2
    const k = l / regionL
    return {
      width: l, height: h, borderRadius: 6,
      backgroundImage: `url("${url}")`, backgroundRepeat: 'no-repeat',
      backgroundSize: `${img.naturalWidth * k}px ${img.naturalHeight * k}px`,
      backgroundPosition: `${-rx * k}px ${-ry * k}px`,
    }
  }

  const bouton = { minHeight: 44, padding: '0 18px', borderRadius: 999, fontSize: 14, fontWeight: 600, cursor: 'pointer' } as const

  return (
    <div role="dialog" aria-modal="true" aria-label={t.titre}
      style={{ position: 'fixed', inset: 0, zIndex: 1000, background: 'rgba(26,20,16,.55)', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 12 }}>
      <div style={{ width: '100%', maxWidth: 560, background: '#F7F2E8', borderRadius: 18, padding: 16, color: '#1A1410', maxHeight: '96dvh', overflowY: 'auto' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
          <b style={{ fontSize: 16 }}>{t.titre}</b>
          <button type="button" onClick={onAnnuler} aria-label={t.annuler} style={{ background: 'none', border: 'none', fontSize: 20, cursor: 'pointer', minWidth: 44, minHeight: 44, color: '#8C5A40' }}>✕</button>
        </div>

        <div ref={cadre} onPointerDown={debut} onPointerMove={deplacer} onPointerUp={fin} onPointerCancel={fin}
          style={{ position: 'relative', width: '100%', height: hauteur || undefined, aspectRatio: largeur ? undefined : `${RATIO} / 1`, overflow: 'hidden', borderRadius: 12, background: '#5C4A3E', cursor: 'grab', touchAction: 'none', outline: '2px solid #F7F2E8', outlineOffset: -2 }}>
          {img && url && (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={url} alt="" draggable={false}
              style={{ position: 'absolute', left: decalage.x, top: decalage.y, width: lImg, height: hImg, maxWidth: 'none', userSelect: 'none', pointerEvents: 'none' }} />
          )}
        </div>
        <p style={{ margin: '6px 0 0', fontSize: 12, color: '#8C5A40', textAlign: 'center' }}>{t.glisser}</p>

        <label style={{ display: 'flex', alignItems: 'center', gap: 10, margin: '12px 0' }}>
          <span style={{ fontSize: 13, color: '#8C5A40' }}>{t.zoom}</span>
          <input type="range" min={1} max={ZOOM_MAX} step={0.01} value={zoom} onChange={e => setZoom(Number(e.target.value))} style={{ flex: 1, accentColor: '#C8431A' }} />
        </label>

        <p style={{ margin: '0 0 6px', fontSize: 13, color: '#8C5A40' }}>{t.apercu}</p>
        <div style={{ display: 'flex', gap: 12, alignItems: 'flex-end', flexWrap: 'wrap', marginBottom: 14 }}>
          {APERCUS.map(a => (
            <div key={a.cle}>
              <div style={apercu(a.ratio, a.largeur)} />
              <span style={{ fontSize: 11, color: '#8C5A40' }}>{a.cle === 'telephone' ? t.telephone : t.ordinateur}</span>
            </div>
          ))}
        </div>

        {erreur && <p role="alert" style={{ color: '#8A1F1F', fontSize: 13, margin: '0 0 10px' }}>{t.erreur}</p>}
        <div style={{ display: 'flex', gap: 8, justifyContent: 'flex-end' }}>
          <button type="button" onClick={onAnnuler} style={{ ...bouton, background: '#fff', border: '1px solid #C8B9A6', color: '#1A1410' }}>{t.annuler}</button>
          <button type="button" onClick={enregistrer} disabled={occupe || !img} style={{ ...bouton, background: '#C8431A', border: 'none', color: '#fff', opacity: occupe ? 0.7 : 1 }}>{occupe ? '…' : t.enregistrer}</button>
        </div>
      </div>
    </div>
  )
}
