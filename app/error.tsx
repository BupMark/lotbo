'use client'

import { useEffect, useSyncExternalStore } from 'react'
import Link from 'next/link'
import { signalerErreurClient } from '../lib/signalerErreurClient'
import { useVersionPerimee } from '../lib/useVersionPerimee'

const TEXTES: Record<string, { message: string; reessayer: string; accueil: string; chargement: string }> = {
  fr: { message: 'Une erreur est survenue. Réessaie.', reessayer: 'Réessayer', accueil: "Retour à l'accueil", chargement: 'Chargement…' },
  en: { message: 'An error occurred. Please try again.', reessayer: 'Try again', accueil: 'Back to home', chargement: 'Loading…' },
  es: { message: 'Ocurrió un error. Inténtalo de nuevo.', reessayer: 'Reintentar', accueil: 'Volver al inicio', chargement: 'Cargando…' },
  pt: { message: 'Ocorreu um erro. Tenta novamente.', reessayer: 'Tentar novamente', accueil: 'Voltar ao início', chargement: 'Carregando…' },
  ht: { message: 'Yon erè rive. Eseye ankò.', reessayer: 'Eseye ankò', accueil: 'Retounen', chargement: 'N ap chaje…' },
}

function sAbonnerSansEffet(): () => void {
  return () => {}
}

function textesPour(langue: string) {
  return TEXTES[langue.toLowerCase().split('-')[0]] ?? TEXTES.fr
}

export default function ErreurPage({
  error,
  reset,
}: {
  error: Error & { digest?: string }
  reset: () => void
}) {
  const langue = useSyncExternalStore(
    sAbonnerSansEffet,
    () => document.documentElement.lang || navigator.language,
    () => 'fr',
  )
  const t = textesPour(langue)
  const { enAttente, reessayer } = useVersionPerimee(error, reset)

  useEffect(() => {
    signalerErreurClient(error, 'boundary', error.digest)
  }, [error])

  return (
    <main style={{
      minHeight: '100dvh',
      background: 'var(--lb-fond, #F7F2E8)',
      display: 'flex',
      flexDirection: 'column',
      alignItems: 'center',
      justifyContent: 'center',
      padding: '32px 24px',
      fontFamily: 'sans-serif',
      textAlign: 'center',
    }}>
      <Link href="/" style={{ textDecoration: 'none', marginBottom: 40 }}>
        <span style={{ fontFamily: 'Georgia, serif', fontStyle: 'italic', fontSize: 'calc(26px * var(--lb-echelle, 1))', fontWeight: 700, color: 'var(--lb-texte, #1A1410)' }}>lot</span>
        <span style={{ fontFamily: 'Georgia, serif', fontStyle: 'italic', fontSize: 'calc(26px * var(--lb-echelle, 1))', fontWeight: 700, color: 'var(--lb-accent, #C8431A)' }}>bo</span>
      </Link>

      <p role="status" style={{
        fontSize: 'calc(16px * var(--lb-echelle, 1))',
        color: 'var(--lb-texte, #1A1410)',
        lineHeight: 1.6,
        maxWidth: 340,
        margin: '0 0 32px',
        fontWeight: 600,
      }}>
        {enAttente ? t.chargement : t.message}
      </p>

      <div style={{ display: 'flex', flexDirection: 'column', gap: 12, width: '100%', maxWidth: 320 }}>
        <button
          type="button"
          onClick={reessayer}
          style={{
            background: 'var(--lb-accent, #C8431A)',
            color: 'white',
            padding: '14px 24px',
            borderRadius: 'calc(12px * var(--lb-rayon, 1))',
            fontWeight: 700,
            fontSize: 'calc(15px * var(--lb-echelle, 1))',
            border: 'none',
            cursor: 'pointer',
          }}
        >
          {t.reessayer}
        </button>
        <Link
          href="/"
          style={{
            display: 'block',
            color: 'var(--lb-doux, #8C5A40)',
            padding: '14px 24px',
            borderRadius: 'calc(12px * var(--lb-rayon, 1))',
            fontWeight: 600,
            fontSize: 'calc(14px * var(--lb-echelle, 1))',
            textDecoration: 'none',
            border: '1px solid var(--lb-bord, #E8E0D0)',
          }}
        >
          {t.accueil}
        </Link>
      </div>
    </main>
  )
}
