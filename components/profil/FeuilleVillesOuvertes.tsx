'use client'

// Badge « Premier à publier » (maquette du 19 déc. 2026) : feuille qui liste les villes
// dont le membre a publié le tout premier événement sur LOTBO, de la plus récente à la plus ancienne.

import { useEffect } from 'react'
import MedailleVillesOuvertes from '../MedailleVillesOuvertes'
import Icone3D from '../Icone3D'
import { POINTS_VILLE_OUVERTE, type VilleOuverte } from '../../lib/villesOuvertes'

const MOIS_HT = ['janvye', 'fevriye', 'mas', 'avril', 'me', 'jen', 'jiyè', 'out', 'septanm', 'oktòb', 'novanm', 'desanm']

export interface TextesVillesOuvertes {
  label: string
  sousTitre: string
  sousTitre1: string
  partager: string
  fermer: string
}

export default function FeuilleVillesOuvertes({ villes, textes, locale, onPartager, onFermer }: {
  villes: VilleOuverte[]
  textes: TextesVillesOuvertes
  locale: string
  onPartager: () => void
  onFermer: () => void
}) {
  useEffect(() => {
    const touche = (e: KeyboardEvent) => { if (e.key === 'Escape') onFermer() }
    window.addEventListener('keydown', touche)
    return () => window.removeEventListener('keydown', touche)
  }, [onFermer])

  const nb = villes.length
  const date = (iso: string) => {
    const d = new Date(iso)
    if (Number.isNaN(d.getTime())) return ''
    if (locale === 'fr-HT') return `${d.getDate()} ${MOIS_HT[d.getMonth()]} ${d.getFullYear()}`
    return new Intl.DateTimeFormat(locale, { day: 'numeric', month: 'short', year: 'numeric' }).format(d)
  }
  const sousTitre = (nb > 1 ? textes.sousTitre : textes.sousTitre1)
    .replace('{n}', String(nb)).replace('{pts}', String(nb * POINTS_VILLE_OUVERTE))

  return (
    <div role="dialog" aria-modal="true" aria-label={textes.label} onClick={onFermer}
      style={{ position: 'fixed', inset: 0, background: 'rgba(26,20,16,0.55)', zIndex: 1000, display: 'flex', alignItems: 'flex-end', justifyContent: 'center' }}>
      <div onClick={e => e.stopPropagation()} className="l-pop"
        style={{ background: 'var(--lb-fond, #F7F2E8)', width: '100%', maxWidth: 480, maxHeight: '85vh', overflowY: 'auto', borderRadius: '22px 22px 0 0', padding: '20px 18px calc(22px + env(safe-area-inset-bottom))', boxSizing: 'border-box' }}>
        <div style={{ display: 'flex', justifyContent: 'center' }}>
          <MedailleVillesOuvertes nb={nb} taille={78} />
        </div>
        <h3 style={{ margin: '12px 0 4px', fontSize: 'calc(20px * var(--lb-echelle, 1))', textAlign: 'center', color: 'var(--lb-texte, #1A1410)' }}>{textes.label}</h3>
        <p style={{ margin: '0 0 14px', textAlign: 'center', color: 'var(--lb-doux, #8C5A40)', fontSize: 'calc(13px * var(--lb-echelle, 1))', lineHeight: 1.45 }}>{sousTitre}</p>
        <ul style={{ listStyle: 'none', margin: 0, padding: 0 }}>
          {villes.map(v => (
            <li key={`${v.ville}-${v.ouverte_le}`}>
              <a href={`/ville/${encodeURIComponent(v.ville)}`}
                style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '10px 0', borderTop: '1px solid var(--lb-bord, #EADCCB)', fontSize: 'calc(14px * var(--lb-echelle, 1))', color: 'var(--lb-texte, #1A1410)', textDecoration: 'none' }}>
                <Icone3D nom="lieu" taille={22} />
                <b style={{ flex: 1, minWidth: 0 }}>{v.ville}</b>
                <span style={{ color: 'var(--lb-doux, #8C7A6A)', fontSize: 'calc(12px * var(--lb-echelle, 1))' }}>{date(v.ouverte_le)}</span>
              </a>
            </li>
          ))}
        </ul>
        <button type="button" onClick={onPartager}
          style={{ display: 'block', width: '100%', border: 'none', borderRadius: 'calc(12px * var(--lb-rayon, 1))', padding: 13, fontWeight: 'bold', fontSize: 'calc(15px * var(--lb-echelle, 1))', marginTop: 12, background: 'var(--lb-accent, #C8431A)', color: '#fff', cursor: 'pointer' }}>
          {textes.partager}
        </button>
        <button type="button" onClick={onFermer}
          style={{ display: 'block', width: '100%', border: 'none', borderRadius: 'calc(12px * var(--lb-rayon, 1))', padding: 11, fontSize: 'calc(14px * var(--lb-echelle, 1))', marginTop: 6, background: 'transparent', color: 'var(--lb-doux, #8C5A40)', cursor: 'pointer' }}>
          {textes.fermer}
        </button>
      </div>
    </div>
  )
}
