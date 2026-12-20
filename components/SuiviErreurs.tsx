'use client'

import { useEffect } from 'react'
import { signalerErreurClient } from '../lib/signalerErreurClient'

// Écoute les erreurs JavaScript non rattrapées de l'app (pas celles des
// extensions ou des scripts tiers) et les signale. N'affiche rien.
export default function SuiviErreurs() {
  useEffect(() => {
    const surErreur = (ev: ErrorEvent) => {
      const fichier = ev.filename ?? ''
      if (fichier && !fichier.startsWith(window.location.origin)) return
      signalerErreurClient(ev.error ?? ev.message, 'window')
    }
    const surRejet = (ev: PromiseRejectionEvent) => {
      signalerErreurClient(ev.reason, 'promesse')
    }
    window.addEventListener('error', surErreur)
    window.addEventListener('unhandledrejection', surRejet)
    return () => {
      window.removeEventListener('error', surErreur)
      window.removeEventListener('unhandledrejection', surRejet)
    }
  }, [])
  return null
}
