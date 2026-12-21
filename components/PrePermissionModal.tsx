'use client'
import { Icone } from './IconesEvenement'

interface Props {
  onActiver: () => void
  onPasMaintenant: () => void
  contexte?: string
}

export default function PrePermissionModal({ onActiver, onPasMaintenant, contexte }: Props) {
  return (
    <div style={{
      position: 'fixed', inset: 0, zIndex: 1000,
      background: 'rgba(26,20,16,0.5)',
      display: 'flex', alignItems: 'flex-end', justifyContent: 'center',
    }}>
      <div style={{
        background: 'var(--lb-fond, #F7F2E8)', borderRadius: '20px 20px 0 0',
        padding: '28px 24px 32px', maxWidth: 420, width: '100%',
        boxShadow: '0 -8px 40px rgba(0,0,0,0.3)',
      }}>
        <div style={{ fontSize: 'calc(40px * var(--lb-echelle, 1))', marginBottom: 16, textAlign: 'center' }}><Icone nom="cloche" taille={40} /></div>
        <h2 style={{ fontFamily: 'Georgia, serif', fontStyle: 'italic', fontSize: 'calc(20px * var(--lb-echelle, 1))', color: 'var(--lb-texte, #1A1410)', textAlign: 'center', marginBottom: 12 }}>
          Ne rate plus rien près de toi
        </h2>
        {contexte && (
          <p style={{ color: 'var(--lb-doux, #8C5A40)', fontSize: 'calc(13px * var(--lb-echelle, 1))', textAlign: 'center', marginBottom: 12, fontStyle: 'italic' }}>
            {contexte}
          </p>
        )}
        <p style={{ color: 'var(--lb-doux, #4A3830)', fontSize: 'calc(14px * var(--lb-echelle, 1))', lineHeight: 1.7, marginBottom: 24, textAlign: 'center' }}>
          Active les notifications pour recevoir :<br/>
          · Les nouveaux événements dans ta ville<br/>
          · Un rappel avant tes événements favoris<br/>
          · Tes badges et récompenses LOTBO
        </p>
        <button
          onClick={onActiver}
          style={{ width: '100%', padding: '14px', background: 'var(--lb-accent, #C8431A)', color: 'white', border: 'none', borderRadius: 'calc(12px * var(--lb-rayon, 1))', fontSize: 'calc(15px * var(--lb-echelle, 1))', fontWeight: 'bold', cursor: 'pointer', marginBottom: 10 }}
        >
          Activer les notifications →
        </button>
        <button
          onClick={onPasMaintenant}
          style={{ width: '100%', padding: '12px', background: 'transparent', color: 'var(--lb-doux, #8C5A40)', border: 'none', fontSize: 'calc(14px * var(--lb-echelle, 1))', cursor: 'pointer' }}
        >
          Pas maintenant
        </button>
      </div>
    </div>
  )
}
