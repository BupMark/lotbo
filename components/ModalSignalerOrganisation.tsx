'use client'

import { useState } from 'react'
import { supabase } from '../lib/supabase'
import { useLangue } from '../lib/useLangue'
import { getTraductions } from '../lib/i18n'

const MOTIFS = ['usurpation', 'infos_fausses', 'inactive', 'contenu_illegal'] as const

export default function ModalSignalerOrganisation({ organisationId, onClose }: { organisationId: string; onClose: () => void }) {
  const { langue } = useLangue()
  const t = getTraductions(langue)
  const [raison, setRaison] = useState<string | null>(null)
  const [confirmation, setConfirmation] = useState(false)
  const [envoye, setEnvoye] = useState(false)
  const [erreur, setErreur] = useState('')

  const labels: Record<typeof MOTIFS[number], string> = {
    usurpation: t.organisation.raison_usurpation,
    infos_fausses: t.organisation.raison_infos_fausses,
    inactive: t.organisation.raison_inactive,
    contenu_illegal: t.organisation.raison_contenu_illegal,
  }

  const envoyer = async () => {
    if (!raison) return
    setErreur('')
    const { data: { session } } = await supabase.auth.getSession()
    const { error } = await supabase.from('signalements').insert([{
      organisation_id: organisationId,
      cible_type: 'organisation',
      raison,
      user_id: session?.user?.id ?? null,
    }])
    if (error) { setErreur('Une erreur est survenue. Réessaie plus tard.'); return }
    setEnvoye(true)
  }

  return (
    <>
      <div onClick={onClose} style={{ position: 'fixed', inset: 0, zIndex: 60, background: 'rgba(0,0,0,0.7)', backdropFilter: 'blur(4px)' }} />
      <div style={{ position: 'fixed', bottom: 0, left: 0, right: 0, zIndex: 61, background: 'var(--lb-fond, #F7F2E8)', borderTop: '1px solid var(--lb-bord, #E8E0D0)', borderRadius: '20px 20px 0 0', padding: '24px 20px 40px' }}>
        <h3 style={{ color: 'var(--lb-texte, #1A1410)', fontSize: 'calc(16px * var(--lb-echelle, 1))', fontWeight: 'bold', marginBottom: 16 }}>{t.organisation.signaler}</h3>

        {envoye ? (
          <p style={{ color: '#2D9E6B', fontSize: 'calc(14px * var(--lb-echelle, 1))', textAlign: 'center', padding: '16px 0' }}>{t.organisation.signalement_envoye}</p>
        ) : !confirmation ? (
          <>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 8, marginBottom: 16 }}>
              {MOTIFS.map(m => (
                <button key={m} onClick={() => setRaison(m)} style={{
                  padding: '12px 16px', borderRadius: 'calc(10px * var(--lb-rayon, 1))', fontSize: 'calc(14px * var(--lb-echelle, 1))', textAlign: 'left', cursor: 'pointer',
                  background: raison === m ? 'color-mix(in srgb, var(--lb-accent, #C8431A) 15%, transparent)' : 'var(--lb-surface, #FFFFFF)',
                  border: raison === m ? '1px solid var(--lb-accent, #C8431A)' : '1px solid var(--lb-bord, #E8E0D0)',
                  color: 'var(--lb-texte, #1A1410)',
                }}>{labels[m]}</button>
              ))}
            </div>
            <button onClick={() => setConfirmation(true)} disabled={!raison}
              style={{ width: '100%', padding: '13px', background: raison ? 'var(--lb-accent, #C8431A)' : 'var(--lb-puce, #E8E0D0)', color: raison ? 'white' : 'var(--lb-doux, #8C5A40)', border: 'none', borderRadius: 'calc(10px * var(--lb-rayon, 1))', fontSize: 'calc(14px * var(--lb-echelle, 1))', fontWeight: 'bold', cursor: raison ? 'pointer' : 'not-allowed' }}>
              {t.organisation.envoyer_signalement}
            </button>
          </>
        ) : (
          <>
            <p style={{ color: 'var(--lb-doux, #8C5A40)', fontSize: 'calc(13px * var(--lb-echelle, 1))', marginBottom: 16 }}>{t.organisation.confirmer_signalement} {raison && labels[raison as typeof MOTIFS[number]]}</p>
            {erreur && <p style={{ color: '#e57373', fontSize: 'calc(13px * var(--lb-echelle, 1))', marginBottom: 12 }}>{erreur}</p>}
            <button onClick={envoyer} style={{ width: '100%', padding: '13px', background: 'var(--lb-accent, #C8431A)', color: 'white', border: 'none', borderRadius: 'calc(10px * var(--lb-rayon, 1))', fontSize: 'calc(14px * var(--lb-echelle, 1))', fontWeight: 'bold', cursor: 'pointer' }}>
              {t.organisation.envoyer_signalement}
            </button>
          </>
        )}
      </div>
    </>
  )
}
