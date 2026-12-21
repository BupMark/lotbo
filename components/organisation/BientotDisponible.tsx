'use client'

import { useLangue } from '../../lib/useLangue'
import { getTraductions } from '../../lib/i18n'
import type fr from '../../app/messages/fr.json'

type Fonction = keyof typeof fr.organisation.gestion.bientotTexte

// Écran des rubriques prévues mais pas encore ouvertes (Facture, Brand, Promouvoir)
export default function BientotDisponible({ fonction }: { fonction: Fonction }) {
  const { langue } = useLangue()
  const tg = (getTraductions(langue) as typeof fr).organisation.gestion
  return (
    <section style={{ background: 'var(--lb-surface, #fff)', border: '1px solid var(--lb-bord, #E8E0D0)', borderRadius: 'calc(16px * var(--lb-rayon, 1))', padding: '28px 22px', maxWidth: 520 }}>
      <span style={{ display: 'inline-block', fontSize: 'calc(11px * var(--lb-echelle, 1))', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '.05em', background: 'var(--lb-puce, #EFE6D6)', color: 'var(--lb-doux, #8C5A40)', borderRadius: 999, padding: '3px 10px', marginBottom: 14 }}>
        {tg.bientot}
      </span>
      <h1 style={{ fontFamily: 'serif', fontStyle: 'italic', fontSize: 'calc(24px * var(--lb-echelle, 1))', margin: '0 0 8px', color: 'var(--lb-texte, #1A1410)' }}>{tg.rail[fonction]}</h1>
      <p style={{ fontSize: 'calc(15px * var(--lb-echelle, 1))', lineHeight: 1.5, color: 'var(--lb-doux, #3D2F25)', margin: '0 0 14px' }}>{tg.bientotTexte[fonction]}</p>
      <p style={{ fontSize: 'calc(13px * var(--lb-echelle, 1))', color: 'var(--lb-doux, #8C5A40)', margin: 0 }}>{tg.bientotTitre}. {tg.bientotNote}</p>
    </section>
  )
}
