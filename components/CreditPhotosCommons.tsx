'use client'

import { type CreditPhoto, lienCommons, texteCredit } from '../lib/creditCommons'
import { Icone } from './IconesEvenement'

// Ligne de crédit des photos de villes (Wikimedia Commons), sous un podium ou un bloc.
// Une photo : « Photo : Ville · Auteur · Licence · Wikimedia Commons »
// Plusieurs : « Photos : Ville, Auteur, Licence · … — Wikimedia Commons »
export default function CreditPhotosCommons({ credits, libelle, couleur = '#8C5A40', lien = '#C9B79F', style }: {
  credits: CreditPhoto[]
  libelle: string
  couleur?: string
  lien?: string
  style?: React.CSSProperties
}) {
  if (credits.length === 0) return null
  return (
    <p style={{ margin: 0, fontSize: 'calc(11px * var(--lb-echelle, 1))', lineHeight: 1.4, color: couleur, display: 'flex', gap: 5, alignItems: 'baseline', flexWrap: 'wrap', ...style }}>
      <span style={{ display: 'inline-flex', alignSelf: 'center' }}><Icone nom="carte" taille={12} /></span>
      <span>{libelle} :</span>
      {credits.map((c, i) => (
        <span key={c.ville}>
          <a href={lienCommons(c)} target="_blank" rel="noopener noreferrer" style={{ color: lien, textDecoration: 'underline' }}>
            {[c.ville, texteCredit(c)].filter(Boolean).join(credits.length > 1 ? ', ' : ' · ')}
          </a>
          {i < credits.length - 1 ? ' · ' : ''}
        </span>
      ))}
      <span>— Wikimedia Commons</span>
    </p>
  )
}
