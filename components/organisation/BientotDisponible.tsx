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
    <section style={{ background: '#fff', border: '1px solid #E8E0D0', borderRadius: 16, padding: '28px 22px', maxWidth: 520 }}>
      <span style={{ display: 'inline-block', fontSize: 11, fontWeight: 700, textTransform: 'uppercase', letterSpacing: '.05em', background: '#EFE6D6', color: '#8C5A40', borderRadius: 999, padding: '3px 10px', marginBottom: 14 }}>
        {tg.bientot}
      </span>
      <h1 style={{ fontFamily: 'serif', fontStyle: 'italic', fontSize: 24, margin: '0 0 8px', color: '#1A1410' }}>{tg.rail[fonction]}</h1>
      <p style={{ fontSize: 15, lineHeight: 1.5, color: '#3D2F25', margin: '0 0 14px' }}>{tg.bientotTexte[fonction]}</p>
      <p style={{ fontSize: 13, color: '#8C5A40', margin: 0 }}>{tg.bientotTitre}. {tg.bientotNote}</p>
    </section>
  )
}
