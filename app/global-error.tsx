'use client'

import { useEffect } from 'react'
import { signalerErreurClient } from '../lib/signalerErreurClient'
import { useVersionPerimee } from '../lib/useVersionPerimee'

// Dernier filet : remplace toute la page si la mise en page elle-même plante.
export default function ErreurGlobale({
  error,
  reset,
}: {
  error: Error & { digest?: string }
  reset: () => void
}) {
  const { enAttente, reessayer } = useVersionPerimee(error, reset)

  useEffect(() => {
    signalerErreurClient(error, 'global', error.digest)
  }, [error])

  return (
    <html lang="fr">
      <body style={{ margin: 0, background: '#F7F2E8', color: '#1A1410', fontFamily: 'system-ui, sans-serif' }}>
        <main style={{ minHeight: '100dvh', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', padding: 24, textAlign: 'center' }}>
          <p style={{ fontSize: 16, fontWeight: 600, margin: '0 0 8px' }}>{enAttente ? 'Chargement…' : 'Une erreur est survenue. Réessaie.'}</p>
          <p style={{ fontSize: 14, color: '#8C5A40', margin: '0 0 28px' }}>{enAttente ? 'Loading…' : 'An error occurred. Please try again.'}</p>
          <button
            type="button"
            onClick={reessayer}
            style={{ background: '#C8431A', color: 'white', padding: '14px 28px', borderRadius: 12, fontWeight: 700, fontSize: 15, border: 'none', cursor: 'pointer' }}
          >
            Réessayer · Try again
          </button>
        </main>
      </body>
    </html>
  )
}
