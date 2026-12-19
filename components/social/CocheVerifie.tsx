'use client'

import { useState } from 'react'

// Coche « compte vérifié » d'un membre (12 déc. 2026) : même badge que les organisations.
// Avec une explication, la coche se touche et affiche une petite bulle, comme sur la vitrine d'une organisation.
export default function CocheVerifie({ libelle, explication, taille = 18 }: { libelle: string; explication?: string; taille?: number }) {
  const [ouverte, setOuverte] = useState(false)
  // eslint-disable-next-line @next/next/no-img-element
  const image = <img src="/badge-verifie.svg" alt={libelle} title={libelle} width={taille} height={taille} style={{ width: taille, height: taille, display: 'block', flex: 'none' }} />
  if (!explication) return <span style={{ display: 'inline-flex', verticalAlign: 'middle', marginLeft: 4, flex: 'none' }}>{image}</span>
  return (
    <span style={{ position: 'relative', display: 'inline-flex', verticalAlign: 'middle', marginLeft: 6, flex: 'none' }}>
      <button type="button" onClick={() => setOuverte(o => !o)} aria-label={libelle} aria-expanded={ouverte}
        style={{ background: 'none', border: 'none', padding: 0, cursor: 'pointer', display: 'inline-flex' }}>
        {image}
      </button>
      {ouverte && (
        <span role="note" style={{ position: 'absolute', top: 'calc(100% + 8px)', left: '50%', transform: 'translateX(-50%)', zIndex: 30, width: 240,
          background: 'var(--lb-puce, #FBF1E6)', border: '1px solid var(--lb-bord, #EBD9C3)', borderRadius: 'calc(10px * var(--lb-rayon, 1))', padding: '8px 12px', boxShadow: '0 6px 18px rgba(26,20,16,.12)',
          color: 'var(--lb-doux, #5C4A3E)', fontSize: 'calc(12px * var(--lb-echelle, 1))', fontWeight: 500, lineHeight: 1.5, textAlign: 'left', letterSpacing: 0, fontStyle: 'normal' }}>
          <b style={{ display: 'block', color: 'var(--lb-texte, #1A1410)', marginBottom: 2 }}>{libelle}</b>{explication}
        </span>
      )}
    </span>
  )
}
