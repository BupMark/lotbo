'use client'

// Phase 2 (28 nov. 2026) — « Mot de passe oublié » : l'app n'avait aucun moyen
// de récupérer un compte e-mail/mot de passe. Envoie un lien de réinitialisation
// (flux PKCE) qui passe par /auth/callback puis /nouveau-mot-de-passe.
// Le message de confirmation est toujours le même, qu'un compte existe ou non,
// pour ne pas révéler quelles adresses sont inscrites.

import { useState } from 'react'
import { supabase } from '../../lib/supabase'
import { getTraductions } from '../../lib/i18n'
import { useLangue } from '../../lib/useLangue'
import { Icone } from '../../components/IconesEvenement'

const inputStyle: React.CSSProperties = {
  width: '100%', padding: '13px 14px', borderRadius: 'calc(10px * var(--lb-rayon, 1))', border: '1px solid var(--lb-bord, #E8E0D0)',
  background: 'var(--lb-surface, #FFFFFF)', fontSize: 'calc(15px * var(--lb-echelle, 1))', color: 'var(--lb-texte, #1A1410)', boxSizing: 'border-box', minHeight: 44,
}

export default function MotDePasseOubliePage() {
  const { langue } = useLangue()
  const t = getTraductions(langue).motDePasse as Record<string, string>

  const [email, setEmail]       = useState('')
  const [loading, setLoading]   = useState(false)
  const [envoye, setEnvoye]     = useState(false)
  const [erreur, setErreur]     = useState('')

  const envoyer = async (e: React.FormEvent) => {
    e.preventDefault()
    const adresse = email.trim().toLowerCase()
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(adresse)) { setErreur(t.erreurEmail); return }
    setLoading(true); setErreur('')
    const { error } = await supabase.auth.resetPasswordForEmail(adresse, {
      redirectTo: `${window.location.origin}/auth/callback?redirect=/nouveau-mot-de-passe`,
    })
    setLoading(false)
    // Supabase ne signale jamais si le compte existe : une erreur ici est une
    // vraie panne d'envoi (SMTP, limite, réseau). On l'affiche au lieu de
    // prétendre que l'e-mail est parti.
    if (error) {
      console.error('[mot-de-passe-oublie]', error.status, error.message)
      setErreur(`${t.erreurEnvoi} (${error.status ?? '?'})`)
      return
    }
    setEnvoye(true)
  }

  return (
    <main style={{ minHeight: '100vh', background: 'var(--lb-fond, #F7F2E8)', display: 'flex', alignItems: 'flex-start', justifyContent: 'center', padding: '48px 16px' }}>
      <div style={{ width: '100%', maxWidth: 420 }}>
        <h1 style={{ fontFamily: "'Playfair Display', serif", fontStyle: 'italic', fontSize: 'calc(28px * var(--lb-echelle, 1))', color: 'var(--lb-texte, #1A1410)', marginBottom: 8 }}>
          {t.titreOublie}
        </h1>

        {envoye ? (
          <div style={{ background: 'var(--lb-surface, #FFFFFF)', border: '1px solid var(--lb-bord, #E8E0D0)', borderRadius: 'calc(12px * var(--lb-rayon, 1))', padding: 16, marginTop: 16 }}>
            <p style={{ color: 'var(--lb-texte, #1A1410)', fontSize: 'calc(15px * var(--lb-echelle, 1))', lineHeight: 1.6, margin: 0 }}><Icone nom="email" taille={15} />{' '}{t.envoye}</p>
            <p style={{ color: 'var(--lb-doux, #8C5A40)', fontSize: 'calc(13px * var(--lb-echelle, 1))', lineHeight: 1.6, marginTop: 10, marginBottom: 0 }}>{t.memeNavigateur}</p>
          </div>
        ) : (
          <form onSubmit={envoyer} style={{ display: 'flex', flexDirection: 'column', gap: 12, marginTop: 8 }}>
            <p style={{ color: 'var(--lb-doux, #8C5A40)', fontSize: 'calc(14px * var(--lb-echelle, 1))', lineHeight: 1.6, margin: 0 }}>{t.texteOublie}</p>
            <input
              type="email" autoComplete="email" placeholder={t.placeholderEmail}
              value={email} onChange={e => setEmail(e.target.value)} style={inputStyle} required
            />
            {erreur && <p role="alert" style={{ color: 'var(--lb-accent, #C8431A)', fontSize: 'calc(13px * var(--lb-echelle, 1))', margin: 0 }}>{erreur}</p>}
            <button
              type="submit" disabled={loading}
              style={{ minHeight: 48, borderRadius: 'calc(10px * var(--lb-rayon, 1))', border: 'none', background: 'var(--lb-accent, #C8431A)', color: 'white', fontSize: 'calc(15px * var(--lb-echelle, 1))', fontWeight: 'bold', cursor: loading ? 'not-allowed' : 'pointer', opacity: loading ? 0.7 : 1 }}
            >
              {loading ? t.envoiEnCours : t.envoyer}
            </button>
          </form>
        )}

        <a href="/login" style={{ display: 'inline-block', marginTop: 20, color: 'var(--lb-doux, #8C5A40)', fontSize: 'calc(14px * var(--lb-echelle, 1))', textDecoration: 'underline', padding: '12px 0' }}>
          ← {t.retourConnexion}
        </a>
      </div>
    </main>
  )
}
