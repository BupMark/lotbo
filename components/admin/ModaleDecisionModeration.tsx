'use client'

// N° 15 : fenêtre commune des décisions de modération (retirer un événement signalé,
// suspendre une organisation ou un compte). Motif pris dans une liste fixe, précision facultative.
// Le serveur rédige ensuite la notification (motif, durée, recours) dans la langue de la personne.

import { useState } from 'react'
import type { TextesAdmin } from '../../lib/textesAdmin'
import { MOTIFS_PAR_OBJET, type MotifModeration, type ObjetModeration } from '../../lib/motifsModeration'

export interface ChoixDecision { motif: MotifModeration; precision: string }

export default function ModaleDecisionModeration({ objet, titreObjet, libelleAction, ta, onConfirmer, onFermer }: {
  objet: ObjetModeration
  titreObjet: string
  libelleAction: string
  ta: TextesAdmin
  onConfirmer: (choix: ChoixDecision) => Promise<void> | void
  onFermer: () => void
}) {
  const t = ta.decisionModeration
  const [motif, setMotif] = useState<MotifModeration | ''>('')
  const [precision, setPrecision] = useState('')
  const [envoi, setEnvoi] = useState(false)

  const confirmer = async () => {
    if (!motif) return
    setEnvoi(true)
    await onConfirmer({ motif, precision: precision.trim() })
    setEnvoi(false)
  }

  return (
    <div onClick={onFermer} style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.65)', display: 'flex', alignItems: 'flex-end', justifyContent: 'center', zIndex: 2000 }}>
      <div role="dialog" aria-modal="true" aria-label={t.titre} onClick={e => e.stopPropagation()}
        style={{ background: '#F7F2E8', borderRadius: '16px 16px 0 0', width: '100%', maxWidth: 560, padding: '24px 20px 32px' }}>
        <h3 style={{ color: '#1A1410', fontSize: 16, fontWeight: 'bold', margin: '0 0 4px' }}>{libelleAction}</h3>
        <p style={{ color: '#8C5A40', fontSize: 12, margin: '0 0 16px' }}>{titreObjet}</p>

        <label style={{ display: 'block', color: '#8C5A40', fontSize: 11, textTransform: 'uppercase', letterSpacing: '0.06em', marginBottom: 8 }}>
          {t.motif} <span style={{ color: '#C8431A' }}>*</span>
        </label>
        <select value={motif} onChange={e => setMotif(e.target.value as MotifModeration)}
          style={{ width: '100%', background: 'white', color: motif ? '#1A1410' : '#8C5A40', border: '1px solid #E8E0D0', borderRadius: 10, padding: '11px 14px', fontSize: 14, marginBottom: 12 }}>
          <option value="" disabled>{t.choisirMotif}</option>
          {MOTIFS_PAR_OBJET[objet].map(m => <option key={m} value={m}>{(t.motifs as Record<string, string>)[m]}</option>)}
        </select>

        <label style={{ display: 'block', color: '#8C5A40', fontSize: 11, textTransform: 'uppercase', letterSpacing: '0.06em', marginBottom: 8 }}>{t.precision}</label>
        <textarea value={precision} onChange={e => setPrecision(e.target.value)} maxLength={500} rows={3}
          style={{ width: '100%', boxSizing: 'border-box', background: 'white', border: '1px solid #E8E0D0', borderRadius: 10, padding: '10px 12px', fontSize: 14, font: 'inherit', resize: 'vertical' }} />

        <p style={{ color: '#8C5A40', fontSize: 12, lineHeight: 1.5, margin: '10px 0 0' }}>{t.aide}</p>
        {objet === 'compte' && <p style={{ color: '#7A3A18', fontSize: 12, margin: '6px 0 0', fontWeight: 700 }}>{t.emailAussi}</p>}

        <div style={{ display: 'flex', gap: 8, marginTop: 18 }}>
          <button type="button" onClick={confirmer} disabled={!motif || envoi}
            style={{ flex: 1, background: '#C8431A', color: '#fff', border: 'none', borderRadius: 12, padding: '12px 16px', fontWeight: 700, fontSize: 14, cursor: motif ? 'pointer' : 'not-allowed', opacity: motif ? 1 : 0.5 }}>
            {t.confirmer}
          </button>
          <button type="button" onClick={onFermer} style={{ background: 'white', color: '#1A1410', border: '1px solid #E8E0D0', borderRadius: 12, padding: '12px 16px', fontWeight: 700, fontSize: 14, cursor: 'pointer' }}>
            {t.annuler}
          </button>
        </div>
      </div>
    </div>
  )
}
