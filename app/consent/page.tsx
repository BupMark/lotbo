'use client'

/**
 * FEAT-ONBOARDING-CONSENT-1 — Interstitiel OAuth
 * Route : /consent
 *
 * Affiché APRÈS le retour OAuth (Google / Facebook / Apple)
 * uniquement si le profil n'a pas encore consent_cgu = true.
 *
 * Le callback auth/callback/route.ts redirige vers :
 *   /consent?redirect=/
 * au lieu de / directement, quand onboarding_complete = false.
 */

import { useState, useEffect } from 'react'
import { supabase } from '../../lib/supabase'
import { track } from '../../lib/amplitude'
import { cheminInterne } from '../../lib/redirection'

const CGU_VERSION = 'v2-23juin2026'

export default function ConsentPage() {
  const [accepteCGU, setAccepteCGU]             = useState(false)
  const [accepteCharte, setAccepteCharte]       = useState(false)
  const [declareAge16, setDeclareAge16]         = useState(false)
  const [newsletter, setNewsletter]             = useState(false)
  const [alertes, setAlertes]                   = useState(false)
  const [analyticsConsent, setAnalyticsConsent] = useState(true)
  const [loading, setLoading]                   = useState(false)
  const [message, setMessage]                   = useState('')
  const [provider, setProvider]                 = useState('oauth')
  const [userName, setUserName]                 = useState('')
  const [sessionReady, setSessionReady]         = useState(false)

  const formulaireValide = accepteCGU && accepteCharte && declareAge16

  const getRedirect = () => {
    if (typeof window === 'undefined') return '/'
    const params = new URLSearchParams(window.location.search)
    return cheminInterne(params.get('redirect'))
  }

  // ── Charger la session et les infos utilisateur ────────────────────────────
  useEffect(() => {
    const init = async () => {
      const { data: { session } } = await supabase.auth.getSession()
      if (!session) {
        // Pas de session — renvoyer au login
        window.location.href = '/login'
        return
      }

      // Récupérer le profil pour vérifier si déjà consenti
      // SEC lot 4 — données privées lues via mon_profil() (sa propre ligne uniquement)
      const { data: profile } = await supabase
        .rpc('mon_profil')
        .select('onboarding_complete, consent_cgu, auth_provider, nom')
        .single()

      if (profile?.onboarding_complete && profile?.consent_cgu) {
        // Déjà consenti — rediriger directement
        window.location.href = getRedirect()
        return
      }

      // Récupérer le provider depuis sessionStorage (stocké avant le redirect OAuth)
      const storedProvider = sessionStorage.getItem('lotbo_oauth_provider') || 'oauth'
      setProvider(storedProvider)
      sessionStorage.removeItem('lotbo_oauth_provider')

      // Nom depuis metadata ou profil
      const nom = profile?.nom || session.user.user_metadata?.full_name || session.user.user_metadata?.name || ''
      if (nom) setUserName(nom.split(' ')[0]) // Prénom seulement

      setSessionReady(true)
    }
    init()
  }, [])

  // ── Valider le consentement ────────────────────────────────────────────────
  const handleConsent = async () => {
    if (!formulaireValide) return
    setLoading(true)

    const { data: { session } } = await supabase.auth.getSession()
    if (!session) {
      setMessage('Session expirée. Merci de te reconnecter.')
      setLoading(false)
      return
    }

    const now = new Date().toISOString()

    // Déclaration d'âge (CGU v3 : 16 ans minimum), gardée dans les métadonnées du compte
    await supabase.auth.updateUser({ data: { age_16_plus: true, age_16_plus_at: now } })

    const { error } = await supabase.from('profiles').update({
      consent_cgu:         true,
      consent_cgu_at:      now,
      consent_cgu_version: CGU_VERSION,
      charte_membres:      true,
      charte_membres_at:   now,
      consent_newsletter:  newsletter,
      consent_alertes:     alertes,
      consent_analytics:   analyticsConsent,
      auth_provider:       provider,
      onboarding_complete: true,
    }).eq('id', session.user.id)

    if (error) {
      setMessage('Une erreur est survenue. Réessaie.')
      setLoading(false)
      return
    }

    // Fil d'activité communautaire — nouveau_membre (session déjà disponible ci-dessus)
    fetch('/api/activite-communautaire/log', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${session.access_token}` },
      body: JSON.stringify({ type: 'nouveau_membre', ville: null, contenu: {} }),
    }).catch(() => {})

    // Newsletter si opt-in
    if (newsletter) {
      try {
        await supabase.from('abonnements').upsert(
          [{ email: session.user.email }],
          { onConflict: 'email' }
        )
      } catch {}
    }

    track('user_consent_completed', {
      user_id:    session.user.id,
      provider,
      newsletter,
      alertes,
      analytics:  analyticsConsent,
    })

    window.location.href = getRedirect()
  }

  // ── Icône provider ─────────────────────────────────────────────────────────
  const providerLabel: Record<string, string> = {
    google:   'Google',
    facebook: 'Facebook',
    apple:    'Apple',
    oauth:    'ton compte',
  }

  const checkboxRowStyle: React.CSSProperties = {
    display: 'flex', alignItems: 'flex-start', gap: 10, cursor: 'pointer',
  }

  const checkboxLabelStyle: React.CSSProperties = {
    color: 'var(--lb-doux, #8C5A40)', fontSize: 'calc(12px * var(--lb-echelle, 1))', lineHeight: 1.5,
  }

  // ── Chargement ─────────────────────────────────────────────────────────────
  if (!sessionReady) {
    return (
      <main style={{ minHeight: '100dvh', background: 'var(--lb-fond, #F7F2E8)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
        <div style={{ textAlign: 'center' }}>
          <div style={{ fontFamily: 'serif', fontStyle: 'italic', fontSize: 'calc(32px * var(--lb-echelle, 1))', fontWeight: 'bold', marginBottom: 24 }}>
            <span style={{ color: 'var(--lb-texte, #1A1410)' }}>lot</span><span style={{ color: 'var(--lb-accent, #C8431A)' }}>bo</span>
          </div>
          <p style={{ color: 'var(--lb-doux, #8C5A40)', fontSize: 'calc(14px * var(--lb-echelle, 1))' }}>Chargement...</p>
        </div>
      </main>
    )
  }

  // ── Interstitiel consentement ──────────────────────────────────────────────
  return (
    <main style={{ minHeight: '100dvh', background: 'var(--lb-fond, #F7F2E8)', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '24px 16px' }}>
      <div style={{ width: '100%', maxWidth: 400 }}>

        {/* Logo */}
        <div style={{ textAlign: 'center', marginBottom: 28 }}>
          <div style={{ fontFamily: 'serif', fontStyle: 'italic', fontSize: 'calc(36px * var(--lb-echelle, 1))', fontWeight: 'bold' }}>
            <span style={{ color: 'var(--lb-texte, #1A1410)' }}>lot</span><span style={{ color: 'var(--lb-accent, #C8431A)' }}>bo</span>
          </div>
        </div>

        {/* Titre */}
        <div style={{ marginBottom: 20 }}>
          <h1 style={{ color: 'var(--lb-texte, #1A1410)', fontSize: 'calc(22px * var(--lb-echelle, 1))', fontWeight: 'bold', marginBottom: 8 }}>
            {userName ? `Bienvenue ${userName}` : 'Bienvenue sur LOTBO'}
          </h1>
          <p style={{ color: 'var(--lb-doux, #8C5A40)', fontSize: 'calc(13px * var(--lb-echelle, 1))', lineHeight: 1.6 }}>
            Tu as rejoint LOTBO via {providerLabel[provider]}. Avant de commencer, lis et accepte nos engagements.
          </p>
        </div>

        {/* Bloc consentements */}
        <div style={{ background: 'var(--lb-surface, #FFFFFF)', border: '1px solid var(--lb-bord, #E8E0D0)', borderRadius: 'calc(12px * var(--lb-rayon, 1))', overflow: 'hidden', marginBottom: 16 }}>

          {/* Section obligatoire */}
          <div style={{ padding: '14px 16px', borderBottom: '1px solid var(--lb-bord, #F0E8DC)' }}>
            <p style={{ color: 'var(--lb-texte, #1A1410)', fontSize: 'calc(11px * var(--lb-echelle, 1))', fontWeight: 700, letterSpacing: '0.05em', textTransform: 'uppercase', marginBottom: 12, opacity: 0.5 }}>
              Requis
            </p>

            {/* CGU */}
            <label style={checkboxRowStyle}>
              <input
                type="checkbox"
                checked={accepteCGU}
                onChange={e => setAccepteCGU(e.target.checked)}
                style={{ marginTop: 2, accentColor: '#C8431A', width: 16, height: 16, flexShrink: 0 }}
              />
              <span style={checkboxLabelStyle}>
                J&apos;accepte les{' '}
                <a href="/cgu" target="_blank" style={{ color: 'var(--lb-accent, #C8431A)', textDecoration: 'underline' }}>CGU</a>
                {' '}et la{' '}
                <a href="/politique-confidentialite" target="_blank" style={{ color: 'var(--lb-accent, #C8431A)', textDecoration: 'underline' }}>Politique de confidentialité</a>
                {' '}<span style={{ color: 'var(--lb-accent, #C8431A)' }}>*</span>
              </span>
            </label>

            {/* Charte membres */}
            <label style={{ ...checkboxRowStyle, marginTop: 10 }}>
              <input
                type="checkbox"
                checked={accepteCharte}
                onChange={e => setAccepteCharte(e.target.checked)}
                style={{ marginTop: 2, accentColor: '#C8431A', width: 16, height: 16, flexShrink: 0 }}
              />
              <span style={checkboxLabelStyle}>
                J&apos;accepte la{' '}
                <a href="/charte-membres" target="_blank" style={{ color: 'var(--lb-accent, #C8431A)', textDecoration: 'underline' }}>Charte des membres</a>
                {' '}<span style={{ color: 'var(--lb-accent, #C8431A)' }}>*</span>
              </span>
            </label>

            {/* Âge minimum (CGU v3 : 16 ans) */}
            <label style={{ ...checkboxRowStyle, marginTop: 10 }}>
              <input
                type="checkbox"
                checked={declareAge16}
                onChange={e => setDeclareAge16(e.target.checked)}
                style={{ marginTop: 2, accentColor: '#C8431A', width: 16, height: 16, flexShrink: 0 }}
              />
              <span style={checkboxLabelStyle}>
                J&apos;ai 16 ans ou plus{' '}<span style={{ color: 'var(--lb-accent, #C8431A)' }}>*</span>
              </span>
            </label>
          </div>

          {/* Section optionnelle */}
          <div style={{ padding: '14px 16px' }}>
            <p style={{ color: 'var(--lb-texte, #1A1410)', fontSize: 'calc(11px * var(--lb-echelle, 1))', fontWeight: 700, letterSpacing: '0.05em', textTransform: 'uppercase', marginBottom: 12, opacity: 0.5 }}>
              Facultatif
            </p>

            <label style={checkboxRowStyle}>
              <input
                type="checkbox"
                checked={newsletter}
                onChange={e => setNewsletter(e.target.checked)}
                style={{ marginTop: 2, accentColor: '#C8431A', width: 16, height: 16, flexShrink: 0 }}
              />
              <span style={checkboxLabelStyle}>Recevoir la newsletter LOTBO</span>
            </label>

            <label style={{ ...checkboxRowStyle, marginTop: 10 }}>
              <input
                type="checkbox"
                checked={alertes}
                onChange={e => setAlertes(e.target.checked)}
                style={{ marginTop: 2, accentColor: '#C8431A', width: 16, height: 16, flexShrink: 0 }}
              />
              <span style={checkboxLabelStyle}>Recevoir des alertes sur mes favoris</span>
            </label>

            <label style={{ ...checkboxRowStyle, marginTop: 10 }}>
              <input
                type="checkbox"
                checked={analyticsConsent}
                onChange={e => setAnalyticsConsent(e.target.checked)}
                style={{ marginTop: 2, accentColor: '#C8431A', width: 16, height: 16, flexShrink: 0 }}
              />
              <span style={checkboxLabelStyle}>
                Analytics anonymisés pour améliorer LOTBO{' '}
                <span style={{ opacity: 0.6 }}>(pré-coché, aucun identifiant personnel)</span>
              </span>
            </label>
          </div>
        </div>

        {/* Message erreur */}
        {message && (
          <p style={{ color: 'var(--lb-accent, #C8431A)', fontSize: 'calc(13px * var(--lb-echelle, 1))', textAlign: 'center', background: 'color-mix(in srgb, var(--lb-accent, #C8431A) 8%, transparent)', padding: '10px 14px', borderRadius: 'calc(8px * var(--lb-rayon, 1))', lineHeight: 1.5, marginBottom: 12 }}>
            {message}
          </p>
        )}

        {/* Bouton */}
        <button
          onClick={handleConsent}
          disabled={loading || !formulaireValide}
          style={{
            width: '100%',
            background: loading ? '#8C5A40' : !formulaireValide ? 'var(--lb-puce, #E8E0D0)' : 'var(--lb-accent, #C8431A)',
            color: !formulaireValide ? 'var(--lb-doux, #8C5A40)' : 'white',
            fontWeight: 'bold', padding: '14px', borderRadius: 'calc(10px * var(--lb-rayon, 1))', border: 'none',
            fontSize: 'calc(15px * var(--lb-echelle, 1))', cursor: loading || !formulaireValide ? 'not-allowed' : 'pointer',
          }}>
          {loading ? 'Enregistrement...' : 'C\'est parti →'}
        </button>

        <p style={{ color: 'var(--lb-doux, #8C5A40)', fontSize: 'calc(11px * var(--lb-echelle, 1))', textAlign: 'center', marginTop: 12, lineHeight: 1.5 }}>
          Ces préférences sont modifiables à tout moment dans ton profil.
        </p>

      </div>
    </main>
  )
}
