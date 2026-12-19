'use client'

import { useState } from 'react'
import { supabase } from '../../lib/supabase'
import { Icone } from '../../components/IconesEvenement'

export default function Desinscription() {
  const [email, setEmail] = useState('')
  const [loading, setLoading] = useState(false)
  const [statut, setStatut] = useState<'idle' | 'succes' | 'introuvable' | 'erreur'>('idle')

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!email) return
    setLoading(true)

    // SEC lot 3 — désinscription par fonction serveur (supprime seulement cet
    // e-mail ; la suppression directe de la table n'est plus ouverte à tous)
    const { data, error } = await supabase
      .rpc('desinscrire_newsletter', { p_email: email.trim().toLowerCase() })

    setLoading(false)

    if (error) {
      setStatut('erreur')
    } else if (typeof data !== 'number' || data === 0) {
      setStatut('introuvable')
    } else {
      setStatut('succes')
    }
  }

  return (
    <main style={{
      minHeight: '100dvh', background: 'var(--lb-fond, #F7F2E8)',
      display: 'flex', alignItems: 'center', justifyContent: 'center',
      padding: '24px 16px'
    }}>
      <div style={{ maxWidth: 420, width: '100%' }}>

        {/* Logo */}
        <div style={{
          textAlign: 'center', marginBottom: 32,
          fontFamily: 'serif', fontStyle: 'italic',
          fontSize: 'calc(28px * var(--lb-echelle, 1))', fontWeight: 'bold'
        }}>
          <span style={{ color: 'var(--lb-texte, #1A1410)' }}>lot</span>
          <span style={{ color: 'var(--lb-accent, #C8431A)' }}>bo</span>
        </div>

        {statut === 'succes' ? (
          <div style={{ textAlign: 'center' }}>
            <div style={{ fontSize: 'calc(48px * var(--lb-echelle, 1))', marginBottom: 16 }}><Icone nom="coche" taille={48} /></div>
            <h2 style={{ color: 'var(--lb-texte, #1A1410)', fontSize: 'calc(20px * var(--lb-echelle, 1))', fontWeight: 'bold', marginBottom: 8 }}>
              Désinscription confirmée
            </h2>
            <p style={{ color: 'var(--lb-doux, #8C5A40)', fontSize: 'calc(14px * var(--lb-echelle, 1))', lineHeight: 1.6, marginBottom: 24 }}>
              Tu ne recevras plus de notifications d'événements Lotbo.
            </p>
            <a href="/" style={{
              background: 'var(--lb-accent, #C8431A)', color: '#F7F2E8',
              padding: '12px 24px', borderRadius: 'calc(10px * var(--lb-rayon, 1))',
              fontSize: 'calc(14px * var(--lb-echelle, 1))', fontWeight: 'bold', textDecoration: 'none',
              display: 'inline-block'
            }}>Retour à la carte →</a>
          </div>

        ) : (
          <>
            <h1 style={{
              color: 'var(--lb-texte, #1A1410)', fontSize: 'calc(22px * var(--lb-echelle, 1))', fontWeight: 'bold',
              marginBottom: 8, textAlign: 'center'
            }}>
              Se désinscrire des notifications
            </h1>
            <p style={{
              color: 'var(--lb-doux, #8C5A40)', fontSize: 'calc(14px * var(--lb-echelle, 1))', lineHeight: 1.6,
              marginBottom: 32, textAlign: 'center'
            }}>
              Entre ton adresse email pour arrêter de recevoir les alertes d'événements Lotbo.
            </p>

            <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
              <input
                type="email"
                placeholder="ton@email.com"
                value={email}
                onChange={e => setEmail(e.target.value)}
                required
                style={{
                  background: 'var(--lb-surface, #FFFFFF)',
                  border: '1px solid var(--lb-bord, #E8E0D0)',
                  borderRadius: 'calc(10px * var(--lb-rayon, 1))', padding: '13px 16px',
                  fontSize: 'calc(14px * var(--lb-echelle, 1))', color: 'var(--lb-texte, #1A1410)',
                  outline: 'none', width: '100%'
                }}
              />

              {statut === 'introuvable' && (
                <p style={{ color: '#e57373', fontSize: 'calc(13px * var(--lb-echelle, 1))', textAlign: 'center' }}>
                  Aucun abonnement trouvé pour cet email.
                </p>
              )}

              {statut === 'erreur' && (
                <p style={{ color: '#e57373', fontSize: 'calc(13px * var(--lb-echelle, 1))', textAlign: 'center' }}>
                  Une erreur est survenue. Réessaie dans un instant.
                </p>
              )}

              <button
                type="submit"
                disabled={loading}
                style={{
                  background: loading ? 'var(--lb-puce, #E8E0D0)' : '#1A1410',
                  color: '#F7F2E8', fontWeight: 'bold',
                  padding: '13px', borderRadius: 'calc(10px * var(--lb-rayon, 1))',
                  border: 'none', fontSize: 'calc(14px * var(--lb-echelle, 1))',
                  cursor: loading ? 'not-allowed' : 'pointer'
                }}>
                {loading ? 'Traitement...' : 'Se désinscrire'}
              </button>
            </form>

            <p style={{ color: 'var(--lb-doux, #8C5A40)', fontSize: 'calc(12px * var(--lb-echelle, 1))', textAlign: 'center', marginTop: 16 }}>
              Tu peux te réinscrire à tout moment sur{' '}
              <a href="/inscription" style={{ color: 'var(--lb-accent, #C8431A)', textDecoration: 'none' }}>
                lotbo.app/inscription
              </a>
            </p>
          </>
        )}

      </div>
    </main>
  )
}