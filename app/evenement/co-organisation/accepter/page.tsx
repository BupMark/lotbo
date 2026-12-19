'use client'

export const dynamic = 'force-dynamic'

import { Suspense, useEffect, useState } from 'react'
import { useRouter, useSearchParams } from 'next/navigation'
import { supabase } from '../../../../lib/supabase'
import { Icone } from '../../../../components/IconesEvenement'

type Statut = 'loading' | 'ok' | 'erreur'

export default function PageAccepterCoOrganisation() {
  return (
    <Suspense fallback={null}>
      <AccepterCoOrganisation />
    </Suspense>
  )
}

function AccepterCoOrganisation() {
  const router = useRouter()
  const searchParams = useSearchParams()
  const token = searchParams.get('token')

  const [statut, setStatut] = useState<Statut>('loading')
  const [message, setMessage] = useState('')
  const [evenementId, setEvenementId] = useState<string | null>(null)

  useEffect(() => {
    if (!token) { setStatut('erreur'); setMessage('Lien invalide.'); return }

    supabase.auth.getSession().then(async ({ data }) => {
      if (!data.session) {
        router.push(`/inscription?redirect=${encodeURIComponent(`/evenement/co-organisation/accepter?token=${token}`)}`)
        return
      }

      const res = await fetch('/api/evenement/co-organisation/accepter', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${data.session.access_token}`,
        },
        body: JSON.stringify({ token }),
      })

      const json = await res.json() as { error?: string; evenement_id?: string }

      if (res.ok) {
        setStatut('ok')
        setEvenementId(json.evenement_id ?? null)
      } else {
        setStatut('erreur')
        setMessage(json.error ?? 'Une erreur est survenue.')
      }
    })
  }, [token])

  const containerStyle: React.CSSProperties = {
    minHeight: '100dvh', background: 'var(--lb-fond, #F7F2E8)',
    display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center',
    padding: '24px 16px', textAlign: 'center',
  }

  if (statut === 'loading') return (
    <main style={containerStyle}>
      <p style={{ color: 'var(--lb-doux, #8C5A40)', fontSize: 'calc(14px * var(--lb-echelle, 1))' }}>Chargement...</p>
    </main>
  )

  if (statut === 'erreur') return (
    <main style={containerStyle}>
      <p style={{ fontSize: 'calc(40px * var(--lb-echelle, 1))', marginBottom: 12 }}><Icone nom="interdit" taille={40} /></p>
      <p style={{ fontWeight: 'bold', fontSize: 'calc(16px * var(--lb-echelle, 1))', color: 'var(--lb-texte, #1A1410)', marginBottom: 8 }}>{message}</p>
      <a href="/" style={{ color: 'var(--lb-accent, #C8431A)', fontSize: 'calc(14px * var(--lb-echelle, 1))', textDecoration: 'none' }}>← Retour à la carte</a>
    </main>
  )

  return (
    <main style={containerStyle}>
      <p style={{ fontSize: 'calc(48px * var(--lb-echelle, 1))', marginBottom: 12 }}><Icone nom="etincelle" taille={48} /></p>
      <h1 style={{ fontSize: 'calc(22px * var(--lb-echelle, 1))', fontWeight: 'bold', color: 'var(--lb-texte, #1A1410)', marginBottom: 8 }}>
        Tu es maintenant co-organisateur !
      </h1>
      {evenementId && (
        <a
          href={`/evenement/${evenementId}`}
          style={{ background: 'var(--lb-accent, #C8431A)', color: 'white', padding: '12px 28px', borderRadius: 'calc(10px * var(--lb-rayon, 1))', fontSize: 'calc(14px * var(--lb-echelle, 1))', fontWeight: 'bold', textDecoration: 'none', display: 'inline-block', marginTop: 8 }}
        >
          Voir l&apos;événement →
        </a>
      )}
    </main>
  )
}
