'use client'

// Phase 2 (28 nov. 2026) — choix du nouveau mot de passe après le lien de
// réinitialisation. La session de récupération est ouverte par /auth/callback
// (échange du code PKCE) ; sans session, le lien a expiré ou a déjà servi.

import { useEffect, useState } from 'react'
import { supabase } from '../../lib/supabase'
import { getTraductions } from '../../lib/i18n'
import { useLangue } from '../../lib/useLangue'
import { Icone } from '../../components/IconesEvenement'

const LONGUEUR_MIN = 8

const inputStyle: React.CSSProperties = {
  width: '100%', padding: '13px 14px', borderRadius: 'calc(10px * var(--lb-rayon, 1))', border: '1px solid var(--lb-bord, #E8E0D0)',
  background: 'var(--lb-surface, #FFFFFF)', fontSize: 'calc(15px * var(--lb-echelle, 1))', color: 'var(--lb-texte, #1A1410)', boxSizing: 'border-box', minHeight: 44,
}

export default function NouveauMotDePassePage() {
  const { langue } = useLangue()
  const t = getTraductions(langue).motDePasse as Record<string, string>

  const [session, setSession]       = useState<'verification' | 'ok' | 'absente'>('verification')
  const [motDePasse, setMotDePasse] = useState('')
  const [confirmation, setConfirmation] = useState('')
  const [afficher, setAfficher]     = useState(false)
  const [loading, setLoading]       = useState(false)
  const [erreur, setErreur]         = useState('')
  const [succes, setSucces]         = useState(false)

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => {
      setSession(data.session ? 'ok' : 'absente')
    })
  }, [])

  const enregistrer = async (e: React.FormEvent) => {
    e.preventDefault()
    if (motDePasse.length < LONGUEUR_MIN) { setErreur(t.erreurLongueur); return }
    if (motDePasse !== confirmation)       { setErreur(t.erreurDifferents); return }
    setLoading(true); setErreur('')
    const { error } = await supabase.auth.updateUser({ password: motDePasse })
    setLoading(false)
    if (error) {
      const m = error.message.toLowerCase()
      if (m.includes('pwned') || m.includes('leak') || m.includes('weak') || m.includes('compromised')) setErreur(t.erreurDivulgue)
      else if (m.includes('different') || m.includes('same')) setErreur(t.erreurIdentique)
      else if (m.includes('session') || m.includes('expired') || m.includes('jwt')) setSession('absente')
      else setErreur(t.erreurGenerique)
      return
    }
    setSucces(true)
    setTimeout(() => { window.location.href = '/' }, 1800)
  }

  return (
    <main style={{ minHeight: '100vh', background: 'var(--lb-fond, #F7F2E8)', display: 'flex', alignItems: 'flex-start', justifyContent: 'center', padding: '48px 16px' }}>
      <div style={{ width: '100%', maxWidth: 420 }}>
        <h1 style={{ fontFamily: "'Playfair Display', serif", fontStyle: 'italic', fontSize: 'calc(28px * var(--lb-echelle, 1))', color: 'var(--lb-texte, #1A1410)', marginBottom: 8 }}>
          {t.titreNouveau}
        </h1>

        {session === 'verification' && <p style={{ color: 'var(--lb-doux, #8C5A40)', fontSize: 'calc(14px * var(--lb-echelle, 1))' }}>…</p>}

        {session === 'absente' && (
          <div style={{ background: 'var(--lb-surface, #FFFFFF)', border: '1px solid var(--lb-bord, #E8E0D0)', borderRadius: 'calc(12px * var(--lb-rayon, 1))', padding: 16, marginTop: 16 }}>
            <p style={{ color: 'var(--lb-texte, #1A1410)', fontSize: 'calc(15px * var(--lb-echelle, 1))', lineHeight: 1.6, marginTop: 0 }}>{t.lienExpire}</p>
            <a href="/mot-de-passe-oublie"
              style={{ display: 'inline-flex', alignItems: 'center', minHeight: 44, padding: '0 16px', borderRadius: 'calc(10px * var(--lb-rayon, 1))', background: 'var(--lb-accent, #C8431A)', color: 'white', fontWeight: 'bold', fontSize: 'calc(14px * var(--lb-echelle, 1))', textDecoration: 'none' }}>
              {t.demanderNouveauLien}
            </a>
          </div>
        )}

        {session === 'ok' && (succes ? (
          <p style={{ background: 'var(--lb-surface, #FFFFFF)', border: '1px solid var(--lb-bord, #E8E0D0)', borderRadius: 'calc(12px * var(--lb-rayon, 1))', padding: 16, color: 'var(--lb-texte, #1A1410)', fontSize: 'calc(15px * var(--lb-echelle, 1))', marginTop: 16 }}>
            <Icone nom="coche" taille={15} />{' '}{t.succes}
          </p>
        ) : (
          <form onSubmit={enregistrer} style={{ display: 'flex', flexDirection: 'column', gap: 12, marginTop: 8 }}>
            <p style={{ color: 'var(--lb-doux, #8C5A40)', fontSize: 'calc(14px * var(--lb-echelle, 1))', lineHeight: 1.6, margin: 0 }}>{t.texteNouveau}</p>
            <input
              type={afficher ? 'text' : 'password'} autoComplete="new-password" placeholder={t.placeholderNouveau}
              value={motDePasse} onChange={e => setMotDePasse(e.target.value)} style={inputStyle} required minLength={LONGUEUR_MIN}
            />
            <input
              type={afficher ? 'text' : 'password'} autoComplete="new-password" placeholder={t.placeholderConfirmer}
              value={confirmation} onChange={e => setConfirmation(e.target.value)} style={inputStyle} required minLength={LONGUEUR_MIN}
            />
            <label style={{ display: 'flex', alignItems: 'center', gap: 8, color: 'var(--lb-doux, #8C5A40)', fontSize: 'calc(13px * var(--lb-echelle, 1))', minHeight: 44, cursor: 'pointer' }}>
              <input type="checkbox" checked={afficher} onChange={e => setAfficher(e.target.checked)} style={{ accentColor: '#C8431A', width: 18, height: 18 }} />
              <Icone nom="oeil" taille={15} />
            </label>
            {erreur && <p role="alert" style={{ color: 'var(--lb-accent, #C8431A)', fontSize: 'calc(13px * var(--lb-echelle, 1))', margin: 0 }}>{erreur}</p>}
            <button
              type="submit" disabled={loading}
              style={{ minHeight: 48, borderRadius: 'calc(10px * var(--lb-rayon, 1))', border: 'none', background: 'var(--lb-accent, #C8431A)', color: 'white', fontSize: 'calc(15px * var(--lb-echelle, 1))', fontWeight: 'bold', cursor: loading ? 'not-allowed' : 'pointer', opacity: loading ? 0.7 : 1 }}
            >
              {loading ? t.enregistrement : t.enregistrer}
            </button>
          </form>
        ))}
      </div>
    </main>
  )
}
