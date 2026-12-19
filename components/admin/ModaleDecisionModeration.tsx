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
        style={{ background: 'var(--lb-fond, #F7F2E8)', borderRadius: '16px 16px 0 0', width: '100%', maxWidth: 560, padding: '24px 20px 32px' }}>
        <h3 style={{ color: 'var(--lb-texte, #1A1410)', fontSize: 'calc(16px * var(--lb-echelle, 1))', fontWeight: 'bold', margin: '0 0 4px' }}>{libelleAction}</h3>
        <p style={{ color: 'var(--lb-doux, #8C5A40)', fontSize: 'calc(12px * var(--lb-echelle, 1))', margin: '0 0 16px' }}>{titreObjet}</p>

        <label style={{ display: 'block', color: 'var(--lb-doux, #8C5A40)', fontSize: 'calc(11px * var(--lb-echelle, 1))', textTransform: 'uppercase', letterSpacing: '0.06em', marginBottom: 8 }}>
          {t.motif} <span style={{ color: 'var(--lb-accent, #C8431A)' }}>*</span>
        </label>
        <select value={motif} onChange={e => setMotif(e.target.value as MotifModeration)}
          style={{ width: '100%', background: 'var(--lb-surface, #FFFFFF)', color: motif ? 'var(--lb-texte, #1A1410)' : 'var(--lb-doux, #8C5A40)', border: '1px solid var(--lb-bord, #E8E0D0)', borderRadius: 'calc(10px * var(--lb-rayon, 1))', padding: '11px 14px', fontSize: 'calc(14px * var(--lb-echelle, 1))', marginBottom: 12 }}>
          <option value="" disabled>{t.choisirMotif}</option>
          {MOTIFS_PAR_OBJET[objet].map(m => <option key={m} value={m}>{(t.motifs as Record<string, string>)[m]}</option>)}
        </select>

        <label style={{ display: 'block', color: 'var(--lb-doux, #8C5A40)', fontSize: 'calc(11px * var(--lb-echelle, 1))', textTransform: 'uppercase', letterSpacing: '0.06em', marginBottom: 8 }}>{t.precision}</label>
        <textarea value={precision} onChange={e => setPrecision(e.target.value)} maxLength={500} rows={3}
          style={{ width: '100%', boxSizing: 'border-box', background: 'var(--lb-surface, #FFFFFF)', border: '1px solid var(--lb-bord, #E8E0D0)', borderRadius: 'calc(10px * var(--lb-rayon, 1))', padding: '10px 12px', fontSize: 'calc(14px * var(--lb-echelle, 1))', font: 'inherit', resize: 'vertical' }} />

        <p style={{ color: 'var(--lb-doux, #8C5A40)', fontSize: 'calc(12px * var(--lb-echelle, 1))', lineHeight: 1.5, margin: '10px 0 0' }}>{t.aide}</p>
        {objet === 'compte' && <p style={{ color: 'var(--lb-doux, #7A3A18)', fontSize: 'calc(12px * var(--lb-echelle, 1))', margin: '6px 0 0', fontWeight: 700 }}>{t.emailAussi}</p>}

        <div style={{ display: 'flex', gap: 8, marginTop: 18 }}>
          <button type="button" onClick={confirmer} disabled={!motif || envoi}
            style={{ flex: 1, background: 'var(--lb-accent, #C8431A)', color: '#fff', border: 'none', borderRadius: 'calc(12px * var(--lb-rayon, 1))', padding: '12px 16px', fontWeight: 700, fontSize: 'calc(14px * var(--lb-echelle, 1))', cursor: motif ? 'pointer' : 'not-allowed', opacity: motif ? 1 : 0.5 }}>
            {t.confirmer}
          </button>
          <button type="button" onClick={onFermer} style={{ background: 'var(--lb-surface, #FFFFFF)', color: 'var(--lb-texte, #1A1410)', border: '1px solid var(--lb-bord, #E8E0D0)', borderRadius: 'calc(12px * var(--lb-rayon, 1))', padding: '12px 16px', fontWeight: 700, fontSize: 'calc(14px * var(--lb-echelle, 1))', cursor: 'pointer' }}>
            {t.annuler}
          </button>
        </div>
      </div>
    </div>
  )
}
