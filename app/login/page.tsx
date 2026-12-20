'use client'

import { useState, useEffect } from 'react'
import { supabase } from '../../lib/supabase'
import { useRouter } from 'next/navigation'
import { track } from '../../lib/amplitude'
import { celebrerPremiereFois } from '../../lib/celebrerAction'
import { cheminInterne } from '../../lib/redirection'
import { getTraductions } from '../../lib/i18n'
import { useLangue } from '../../lib/useLangue'
import { Icone } from '../../components/IconesEvenement'

const CGU_VERSION = 'v2-23juin2026'

export default function Login() {
  const router = useRouter()
  const [mode, setMode]                         = useState<'connexion' | 'inscription'>('connexion')
  const { langue: langueUi } = useLangue()
  const tMdp = getTraductions(langueUi).motDePasse as Record<string, string>
  const [email, setEmail]                       = useState('')
  const [password, setPassword]                 = useState('')
  const [prenom, setPrenom]                     = useState('')
  const [accepteCGU, setAccepteCGU]             = useState(false)
  const [accepteCharte, setAccepteCharte]       = useState(false)
  const [declareAge16, setDeclareAge16]         = useState(false)
  const [newsletter, setNewsletter]             = useState(false)
  const [alertes, setAlertes]                   = useState(false)
  const [analyticsConsent, setAnalyticsConsent] = useState(true)
  const [showPassword, setShowPassword]         = useState(false)
  const [loading, setLoading]                   = useState(false)
  const [loadingGoogle, setLoadingGoogle]       = useState(false)
  const [loadingFacebook, setLoadingFacebook]   = useState(false)
  const [loadingApple, setLoadingApple]         = useState(false)
  const [message, setMessage]                   = useState('')
  const [messageType, setMessageType]           = useState<'erreur' | 'succes'>('erreur')
  const [emailEnvoye, setEmailEnvoye]           = useState(false)
  const [emailInscription, setEmailInscription] = useState('')
  const [invitationToken, setInvitationToken]   = useState<string | null>(null)

  const resetForm = () => {
    setMessage(''); setEmail(''); setPassword(''); setPrenom('')
    setAccepteCGU(false); setAccepteCharte(false); setDeclareAge16(false); setNewsletter(false)
    setAlertes(false); setAnalyticsConsent(true); setEmailEnvoye(false)
  }

  const getRedirect = () => {
    const params = new URLSearchParams(window.location.search)
    return cheminInterne(params.get('redirect'))
  }

  // Formulaire valide si les trois cases obligatoires sont cochées
  const formulaireValide = accepteCGU && accepteCharte && declareAge16

  // ── Lire les params URL ────────────────────────────────────────────────────
  useEffect(() => {
    if (typeof window === 'undefined') return
    const p = new URLSearchParams(window.location.search)
    const inv = p.get('invitation')
    const modeParam = p.get('mode')
    if (inv) {
      setInvitationToken(inv)
      localStorage.setItem('lotbo_invitation_token', inv)
    }
    if (modeParam === 'inscription') setMode('inscription')
    // Lien des e-mails aux Supporteurs Fondateurs : adresse du paiement déjà remplie
    const emailParam = p.get('email')
    if (emailParam && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(emailParam)) setEmail(emailParam.trim())
    const ref = p.get('ref')
    if (ref) localStorage.setItem('lotbo_ref_code', ref)
  }, [])

  // ── Intercepter le token OAuth dans le hash (flux implicite Supabase) ──────
  useEffect(() => {
    if (typeof window === 'undefined') return
    const hash = window.location.hash
    if (!hash.includes('access_token=')) return
    const params        = new URLSearchParams(hash.replace('#', ''))
    const access_token  = params.get('access_token')
    const refresh_token = params.get('refresh_token')
    if (access_token && refresh_token) {
      supabase.auth.setSession({ access_token, refresh_token }).then(async ({ data, error }) => {
        if (!error && data.session) {
          window.history.replaceState(null, '', window.location.pathname + window.location.search)
          const versOrganisation = await accepterInvitationSiPresente(data.session.access_token)
          if (versOrganisation && getRedirect() === '/') { window.location.href = versOrganisation; return }
          const { data: prof } = await supabase
            .from('profiles')
            .select('role')
            .eq('id', data.session.user.id)
            .single()
          const role = prof?.role ?? null
          const destination = getRedirect()
          if (destination !== '/') window.location.href = destination
          else if (role === 'admin' || role === 'admin_enqueteur') window.location.href = '/admin'
          else window.location.href = '/'
        }
      })
    }
  }, [])

  // ── Accepter invitation en attente si token présent ────────────────────────
  // Renvoie la page de l'organisation à ouvrir ensuite (espace « Gérer » ou vitrine)
  const accepterInvitationSiPresente = async (accessToken: string): Promise<string | null> => {
    const stored = localStorage.getItem('lotbo_invitation_token')
    if (!stored) return null
    let destination: string | null = null
    try {
      const res = await fetch('/api/organisation/accepter-invitation', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${accessToken}` },
        body: JSON.stringify({ token: stored }),
      })
      if (res.ok) {
        const json = await res.json() as { destination?: string }
        destination = cheminInterne(json.destination ?? null)
      }
    } catch {}
    localStorage.removeItem('lotbo_invitation_token')
    return destination && destination !== '/' ? destination : null
  }

  // Paramètre d'invitation à transmettre au retour d'un fournisseur (Google, Facebook, Apple)
  const paramInvitation = () => {
    const stored = typeof window !== 'undefined' ? localStorage.getItem('lotbo_invitation_token') : null
    return stored ? `&invitation=${encodeURIComponent(stored)}` : ''
  }

  // ── Sauvegarder les consentements dans profiles ────────────────────────────
  const sauvegarderConsentements = async (
    userId: string,
    opts: {
      cgu: boolean
      charte_membres: boolean
      newsletter: boolean
      alertes: boolean
      analytics: boolean
      provider: string
    }
  ) => {
    const now = new Date().toISOString()
    await supabase.from('profiles').update({
      consent_cgu:          opts.cgu,
      consent_cgu_at:       opts.cgu ? now : null,
      consent_cgu_version:  opts.cgu ? CGU_VERSION : null,
      charte_membres:       opts.charte_membres,
      charte_membres_at:    opts.charte_membres ? now : null,
      consent_newsletter:   opts.newsletter,
      consent_alertes:      opts.alertes,
      consent_analytics:    opts.analytics,
      auth_provider:        opts.provider,
      onboarding_complete:  true,
    }).eq('id', userId)

    // Fil d'activité communautaire — nouveau_membre (la route dérive user_id du token,
    // pas du paramètre userId ci-dessus — on récupère donc la session séparément)
    const { data: { session: sessionApresConsent } } = await supabase.auth.getSession()
    if (sessionApresConsent) {
      fetch('/api/activite-communautaire/log', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${sessionApresConsent.access_token}` },
        body: JSON.stringify({ type: 'nouveau_membre', ville: null, contenu: {} }),
      }).catch(() => {})
    }
  }

  // ── Google OAuth ───────────────────────────────────────────────────────────
  const handleGoogle = async () => {
    setLoadingGoogle(true)
    // Stocker les prefs OAuth dans sessionStorage pour les récupérer après callback
    // (l'interstitiel OAuth dans /consent lira ces valeurs)
    sessionStorage.setItem('lotbo_oauth_provider', 'google')
    const { error } = await supabase.auth.signInWithOAuth({
      provider: 'google',
      options: {
        redirectTo: `${window.location.origin}/auth/callback?redirect=${encodeURIComponent(getRedirect())}${paramInvitation()}`,
        queryParams: { access_type: 'offline', prompt: 'consent' },
      },
    })
    if (error) { setMessage('Erreur Google : ' + error.message); setMessageType('erreur'); setLoadingGoogle(false) }
  }

  // ── Facebook OAuth ─────────────────────────────────────────────────────────
  const handleFacebook = async () => {
    setLoadingFacebook(true)
    sessionStorage.setItem('lotbo_oauth_provider', 'facebook')
    const { error } = await supabase.auth.signInWithOAuth({
      provider: 'facebook',
      options: {
        redirectTo: `${window.location.origin}/auth/callback?redirect=${encodeURIComponent(getRedirect())}${paramInvitation()}`,
      },
    })
    if (error) { setMessage('Erreur Facebook : ' + error.message); setMessageType('erreur'); setLoadingFacebook(false) }
  }

  // ── Apple OAuth ────────────────────────────────── 4.8 App Store
  const handleApple = async () => {
    setLoadingApple(true)
    sessionStorage.setItem('lotbo_oauth_provider', 'apple')
    const { error } = await supabase.auth.signInWithOAuth({
      provider: 'apple',
      options: {
        redirectTo: `${window.location.origin}/auth/callback?redirect=${encodeURIComponent(getRedirect())}${paramInvitation()}`,
      },
    })
    if (error) { setMessage('Erreur Apple : ' + error.message); setMessageType('erreur'); setLoadingApple(false) }
  }

  // ── Connexion email ────────────────────────────────────────────────────────
  const handleLogin = async (e: React.MouseEvent) => {
    e.preventDefault()
    setLoading(true); setMessage('')
    const { data, error } = await supabase.auth.signInWithPassword({ email, password })
    setLoading(false)
    if (error) {
      const lang = navigator.language.slice(0, 2)
      const msgs: Record<string, Record<string, string>> = {
        fr: { anonymous: 'Veuillez entrer votre email et mot de passe.', invalid: 'Email ou mot de passe incorrect.', default: 'Erreur de connexion. Veuillez réessayer.' },
        en: { anonymous: 'Please enter your email and password.', invalid: 'Invalid email or password.', default: 'Login error. Please try again.' },
        es: { anonymous: 'Por favor ingresa tu email y contraseña.', invalid: 'Email o contraseña incorrectos.', default: 'Error de inicio de sesión.' },
        pt: { anonymous: 'Por favor insira seu email e senha.', invalid: 'Email ou senha incorretos.', default: 'Erro de login. Tente novamente.' },
      }
      const t = msgs[lang] || msgs['fr']
      setMessage(error.message.includes('Anonymous') ? t.anonymous : error.message.includes('Invalid') ? t.invalid : t.default)
      setMessageType('erreur'); return
    }
    const versOrganisation = data.session ? await accepterInvitationSiPresente(data.session.access_token) : null
    if (data.session) {
      fetch('/api/enqueteur/lier-compte', { headers: { Authorization: `Bearer ${data.session.access_token}` } }).catch(() => {})
      fetch('/api/supporter/lier', { headers: { Authorization: `Bearer ${data.session.access_token}` } }).catch(() => {})
    }
    track('user_logged_in', { user_id: data.session?.user?.id })
    let role = data.session?.user?.user_metadata?.role
    if (data.session?.user?.id) {
      const { data: prof } = await supabase
        .from('profiles')
        .select('role')
        .eq('id', data.session.user.id)
        .single()
      role = prof?.role ?? role
    }
    const destination = getRedirect()
    if (destination !== '/') window.location.href = destination
    else if (versOrganisation) window.location.href = versOrganisation
    else if (role === 'admin' || role === 'admin_enqueteur') window.location.href = '/admin'
    else window.location.href = '/'
  }

  // ── Inscription email ──────────────────────────────────────────────────────
  const handleSignup = async (e: React.MouseEvent) => {
    e.preventDefault()
    if (!prenom.trim())      { setMessage('Entre ton prénom pour continuer.'); setMessageType('erreur'); return }
    if (password.length < 8) { setMessage('Le mot de passe doit contenir au moins 8 caractères.'); setMessageType('erreur'); return }
    if (!accepteCGU)         { setMessage("Tu dois accepter les CGU et la politique de confidentialité pour continuer."); setMessageType('erreur'); return }
    if (!accepteCharte)      { setMessage("Tu dois accepter la charte des membres pour continuer."); setMessageType('erreur'); return }
    if (!declareAge16)       { setMessage("LOTBO est réservé aux personnes de 16 ans ou plus."); setMessageType('erreur'); return }
    setLoading(true); setMessage('')

    const invParam = invitationToken ? `&invitation=${encodeURIComponent(invitationToken)}` : ''
    const { data, error } = await supabase.auth.signUp({
      email, password,
      options: {
        data: { nom: prenom.trim(), age_16_plus: true, age_16_plus_at: new Date().toISOString() },
        emailRedirectTo: `${window.location.origin}/auth/callback?redirect=/${invParam}`,
      },
    })
    if (error) { setLoading(false); setMessage('Erreur : ' + error.message); setMessageType('erreur'); return }

    if (data.user) {
      const now = new Date().toISOString()

      // Créer le profil avec consentements horodatés
      await supabase.from('profiles').upsert({
        id:                   data.user.id,
        nom:                  prenom.trim(),
        role:                 'membre',
        auth_provider:        'email',
        consent_cgu:          true,
        consent_cgu_at:       now,
        consent_cgu_version:  CGU_VERSION,
        charte_membres:       true,
        charte_membres_at:    now,
        consent_newsletter:   newsletter,
        consent_alertes:      alertes,
        consent_analytics:    analyticsConsent,
        onboarding_complete:  true,
        created_at:           now,
      })
      celebrerPremiereFois('inscription')

      // Fil d'activité communautaire — nouveau_membre (pas de session tant que
      // l'email n'est pas confirmé — le fetch est simplement sauté dans ce cas)
      const { data: { session: sessionApresConsent } } = await supabase.auth.getSession()
      if (sessionApresConsent) {
        fetch('/api/activite-communautaire/log', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${sessionApresConsent.access_token}` },
          body: JSON.stringify({ type: 'nouveau_membre', ville: null, contenu: {} }),
        }).catch(() => {})
      }

      // Résolution du parrain
      try {
        const refCode = localStorage.getItem('lotbo_ref_code')
        if (refCode) {
          const { data: parrain } = await supabase
            .from('profiles')
            .select('id')
            .eq('referral_code', refCode)
            .single()
          if (parrain && parrain.id !== data.user.id) {
            await supabase.from('profiles')
              .update({ parrain_id: parrain.id })
              .eq('id', data.user.id)
            // SEC E1 — le serveur lit le parrain en base ; on envoie la session du filleul
            const { data: { session: sessionFilleul } } = await supabase.auth.getSession()
            if (sessionFilleul) {
              await fetch('/api/points', {
                method: 'POST',
                headers: {
                  'Content-Type': 'application/json',
                  Authorization: `Bearer ${sessionFilleul.access_token}`,
                },
                body: JSON.stringify({ action: 'referral' }),
              })
            }
            localStorage.removeItem('lotbo_ref_code')
          }
        }
      } catch {}

      // Badge Supporteur Fondateur : attribué côté serveur, par /auth/callback (lien de
      // confirmation d'e-mail) ou par /api/supporter/lier plus bas (session immédiate)

      // Newsletter si opt-in
      if (newsletter) {
        try { await supabase.from('abonnements').upsert([{ email }], { onConflict: 'email' }) } catch {}
      }

      // Accepter invitation si session disponible (auto-confirm activé)
      const versOrganisation = data.session ? await accepterInvitationSiPresente(data.session.access_token) : null
      if (data.session) {
        fetch('/api/enqueteur/lier-compte', { headers: { Authorization: `Bearer ${data.session.access_token}` } }).catch(() => {})
        fetch('/api/supporter/lier', { headers: { Authorization: `Bearer ${data.session.access_token}` } }).catch(() => {})
      }
      if (versOrganisation) {
        track('user_signed_up', { user_id: data.user.id, provider: 'email' })
        window.location.href = versOrganisation
        return
      }
    }

    track('user_signed_up', { user_id: data.user?.id, provider: 'email' })
    setLoading(false); setEmailInscription(email); setEmailEnvoye(true)
  }

  const inputStyle = {
    background: 'var(--lb-surface, #FFFFFF)', border: '1px solid var(--lb-bord, #E8E0D0)', borderRadius: 'calc(10px * var(--lb-rayon, 1))',
    padding: '12px 16px', color: 'var(--lb-texte, #1A1410)', fontSize: 'calc(14px * var(--lb-echelle, 1))', outline: 'none', width: '100%',
  }

  const checkboxRowStyle: React.CSSProperties = {
    display: 'flex', alignItems: 'flex-start', gap: 10, cursor: 'pointer',
  }

  const checkboxLabelStyle: React.CSSProperties = {
    color: 'var(--lb-doux, #8C5A40)', fontSize: 'calc(12px * var(--lb-echelle, 1))', lineHeight: 1.5,
  }

  // ── Renvoi email ───────────────────────────────────────────────────────────
  const handleRenvoyerEmail = async () => {
    setLoading(true)
    await supabase.auth.resend({ type: 'signup', email: emailInscription })
    setLoading(false); setMessage('Email renvoyé !'); setMessageType('succes')
  }

  // ── Écran post-inscription ─────────────────────────────────────────────────
  if (emailEnvoye) {
    return (
      <main className="l-vagues-anime" style={{ minHeight: '100dvh', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '24px 16px' }}>
        <div style={{ width: '100%', maxWidth: 400, textAlign: 'center' }}>
          <a href="/" style={{ textDecoration: 'none' }}>
            <div style={{ fontFamily: 'serif', fontStyle: 'italic', fontSize: 'calc(36px * var(--lb-echelle, 1))', fontWeight: 'bold', marginBottom: 32 }}>
              <span style={{ color: 'var(--lb-texte, #1A1410)' }}>lot</span><span style={{ color: 'var(--lb-accent, #C8431A)' }}>bo</span>
            </div>
          </a>
          <div style={{ fontSize: 'calc(64px * var(--lb-echelle, 1))', marginBottom: 20 }}><Icone nom="email" taille={64} /></div>
          <h1 style={{ color: 'var(--lb-texte, #1A1410)', fontSize: 'calc(22px * var(--lb-echelle, 1))', fontWeight: 'bold', marginBottom: 12 }}>Vérifie ta boîte mail</h1>
          <div style={{ background: 'var(--lb-surface, #FFFFFF)', border: '1px solid var(--lb-bord, #E8E0D0)', borderRadius: 'calc(16px * var(--lb-rayon, 1))', padding: '24px 20px', marginBottom: 20, textAlign: 'left' }}>
            <p style={{ color: 'var(--lb-texte, #1A1410)', fontSize: 'calc(14px * var(--lb-echelle, 1))', lineHeight: 1.7, marginBottom: 12 }}>Un email de confirmation t&apos;a été envoyé à :</p>
            <p style={{ color: 'var(--lb-accent, #C8431A)', fontSize: 'calc(15px * var(--lb-echelle, 1))', fontWeight: 'bold', marginBottom: 16, wordBreak: 'break-all' }}>{emailInscription}</p>
            <p style={{ color: 'var(--lb-doux, #8C5A40)', fontSize: 'calc(13px * var(--lb-echelle, 1))', lineHeight: 1.7 }}>Clique sur le lien dans l&apos;email pour activer ton compte.</p>
          </div>
          {invitationToken && (
            <div style={{ background: 'color-mix(in srgb, var(--lb-accent, #C8431A) 8%, transparent)', border: '1px solid color-mix(in srgb, var(--lb-accent, #C8431A) 25%, transparent)', borderRadius: 'calc(12px * var(--lb-rayon, 1))', padding: '12px 16px', marginBottom: 16, textAlign: 'left' }}>
              <p style={{ color: 'var(--lb-accent, #C8431A)', fontSize: 'calc(12px * var(--lb-echelle, 1))', lineHeight: 1.6 }}>
                <Icone nom="immeuble" taille={15} />{' '}<strong>Ton invitation est enregistrée.</strong> Elle sera acceptée automatiquement à ta première connexion.
              </p>
            </div>
          )}
          <div style={{ background: 'rgba(212,168,32,0.08)', border: '1px solid rgba(212,168,32,0.3)', borderRadius: 'calc(12px * var(--lb-rayon, 1))', padding: '12px 16px', marginBottom: 24, textAlign: 'left' }}>
            <p style={{ color: 'var(--lb-doux, #8C5A40)', fontSize: 'calc(12px * var(--lb-echelle, 1))', lineHeight: 1.6 }}>
              <Icone nom="info" taille={15} />{' '}<strong>Tu ne vois pas l&apos;email ?</strong> Vérifie ton dossier spam. L&apos;expéditeur est <strong>hello@lotbo.app</strong>.
            </p>
          </div>
          {message && (
            <p style={{ color: messageType === 'succes' ? '#2D9E6B' : 'var(--lb-accent, #C8431A)', fontSize: 'calc(13px * var(--lb-echelle, 1))', marginBottom: 16, background: messageType === 'succes' ? 'rgba(45,158,107,0.08)' : 'color-mix(in srgb, var(--lb-accent, #C8431A) 8%, transparent)', padding: '10px 14px', borderRadius: 'calc(8px * var(--lb-rayon, 1))' }}>
              {message}
            </p>
          )}
          <button onClick={handleRenvoyerEmail} disabled={loading} style={{ background: 'var(--lb-surface, #FFFFFF)', border: '1px solid var(--lb-bord, #E8E0D0)', color: 'var(--lb-texte, #1A1410)', fontWeight: 'bold', padding: '12px', borderRadius: 'calc(10px * var(--lb-rayon, 1))', fontSize: 'calc(14px * var(--lb-echelle, 1))', cursor: loading ? 'not-allowed' : 'pointer', width: '100%', marginBottom: 12 }}>
            {loading ? 'Envoi...' : 'Renvoyer l\'email de confirmation'}
          </button>
          <button onClick={() => { setEmailEnvoye(false); setMode('connexion'); resetForm() }} style={{ background: 'none', border: 'none', color: 'var(--lb-doux, #8C5A40)', fontSize: 'calc(13px * var(--lb-echelle, 1))', cursor: 'pointer', textDecoration: 'underline' }}>
            ← Retour à la connexion
          </button>
        </div>
      </main>
    )
  }

  // ── Formulaire principal ───────────────────────────────────────────────────
  // Ordinateur (≥ 1024 px, kit visuel du 30 nov. 2026) : Tilala en plein cadre à gauche, formulaire à droite
  return (
    <main className="lg-page" style={{ minHeight: '100dvh', background: 'var(--lb-fond, #F7F2E8)' }}>
      <style>{`
        .lg-visuel{display:none}
        .lg-droite{min-height:100dvh;display:flex;align-items:center;justify-content:center;padding:24px 16px}
        @media (max-width:1023px){
          .lg-droite{background:var(--lb-fond, #F7F2E8) url(/fond-vagues-anime.svg) center / cover no-repeat}
          .lg-carte{background:color-mix(in srgb, var(--lb-surface, #FFFFFF) 80%, transparent);backdrop-filter:blur(10px);-webkit-backdrop-filter:blur(10px);border:1px solid rgba(255,255,255,.9);border-radius:calc(22px * var(--lb-rayon, 1));padding:24px 20px;box-shadow:0 12px 32px rgba(26,20,16,.1)}
        }
        @media (min-width:1024px){
          .lg-page{display:grid;grid-template-columns:minmax(0,1.05fr) minmax(0,1fr)}
          .lg-visuel{display:block;position:sticky;top:0;height:100dvh;overflow:hidden;background:#C98A5A}
          .lg-visuel img{width:100%;height:100%;object-fit:cover;object-position:50% 35%;display:block}
          .lg-carte{background:linear-gradient(160deg,var(--lb-surface, #FFFFFF) 0%,var(--lb-puce, #FBF4EA) 100%);border:1px solid var(--lb-bord, #EFE3D2);border-radius:calc(22px * var(--lb-rayon, 1));padding:28px 26px;box-shadow:inset 0 1px 0 rgba(255,255,255,.7),0 14px 36px rgba(26,20,16,.12),0 2px 6px rgba(26,20,16,.05)}
        }
      `}</style>
      <aside className="lg-visuel" aria-hidden="true">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/tilala-connexion.webp" alt="" />
        <div style={{ position: 'absolute', left: 24, right: 24, bottom: 28, maxWidth: 440, background: 'rgba(26,20,16,.58)', backdropFilter: 'blur(6px)', color: '#F7F2E8', borderRadius: 'calc(18px * var(--lb-rayon, 1))', padding: '16px 20px' }}>
          <p style={{ margin: 0, fontSize: 'calc(22px * var(--lb-echelle, 1))', fontWeight: 700, lineHeight: 1.25 }}>Tous les événements, un seul endroit.</p>
          <p style={{ margin: '6px 0 0', fontSize: 'calc(14px * var(--lb-echelle, 1))', color: '#E8DCCB' }}>Concerts, fêtes, marchés, sport : près de toi, partout.</p>
        </div>
      </aside>
      <div className="lg-droite">
      <div className="lg-carte" style={{ width: '100%', maxWidth: 420 }}>

        {/* Logo */}
        <div style={{ textAlign: 'center', marginBottom: 32 }}>
          <a href="/" style={{ textDecoration: 'none' }}>
            <div style={{ fontFamily: 'serif', fontStyle: 'italic', fontSize: 'calc(36px * var(--lb-echelle, 1))', fontWeight: 'bold' }}>
              <span style={{ color: 'var(--lb-texte, #1A1410)' }}>lot</span><span style={{ color: 'var(--lb-accent, #C8431A)' }}>bo</span>
            </div>
          </a>
          <p style={{ color: 'var(--lb-doux, #8C5A40)', fontSize: 'calc(13px * var(--lb-echelle, 1))', marginTop: 6 }}>Tous les événements, un seul endroit.</p>
        </div>

        {/* Sélecteur mode */}
        <div style={{ display: 'flex', background: 'var(--lb-surface, #FFFFFF)', border: '1px solid var(--lb-bord, #E8E0D0)', borderRadius: 'calc(12px * var(--lb-rayon, 1))', padding: 4, marginBottom: 20, gap: 4 }}>
          <button type="button" onClick={() => { setMode('connexion'); resetForm() }}
            style={{ flex: 1, padding: '10px', borderRadius: 'calc(9px * var(--lb-rayon, 1))', fontSize: 'calc(14px * var(--lb-echelle, 1))', fontWeight: 'bold', border: 'none', cursor: 'pointer', background: mode === 'connexion' ? 'var(--lb-accent, #C8431A)' : 'transparent', color: mode === 'connexion' ? 'white' : 'var(--lb-doux, #8C5A40)' }}>
            J&apos;ai un compte
          </button>
          <button type="button" onClick={() => { setMode('inscription'); resetForm() }}
            style={{ flex: 1, padding: '10px', borderRadius: 'calc(9px * var(--lb-rayon, 1))', fontSize: 'calc(14px * var(--lb-echelle, 1))', fontWeight: 'bold', border: 'none', cursor: 'pointer', background: mode === 'inscription' ? 'var(--lb-accent, #C8431A)' : 'transparent', color: mode === 'inscription' ? 'white' : 'var(--lb-doux, #8C5A40)' }}>
            Créer un compte
          </button>
        </div>

        {/* Bandeau invitation */}
        {invitationToken && mode === 'inscription' && (
          <div style={{ background: 'color-mix(in srgb, var(--lb-accent, #C8431A) 8%, transparent)', border: '1px solid color-mix(in srgb, var(--lb-accent, #C8431A) 25%, transparent)', borderRadius: 'calc(10px * var(--lb-rayon, 1))', padding: '12px 14px', marginBottom: 20 }}>
            <p style={{ color: 'var(--lb-accent, #C8431A)', fontSize: 'calc(13px * var(--lb-echelle, 1))', fontWeight: 'bold', marginBottom: 2 }}><Icone nom="immeuble" taille={15} />{' '}Tu as été invité à rejoindre une organisation</p>
            <p style={{ color: 'var(--lb-doux, #8C5A40)', fontSize: 'calc(12px * var(--lb-echelle, 1))' }}>Crée ton compte pour accepter.</p>
          </div>
        )}

        {/* Titre */}
        <div style={{ marginBottom: 20 }}>
          <h1 style={{ color: 'var(--lb-texte, #1A1410)', fontSize: 'calc(20px * var(--lb-echelle, 1))', fontWeight: 'bold', marginBottom: 4 }}>
            {mode === 'connexion' ? 'Bon retour !' : 'Rejoins LOTBO'}
          </h1>
          <p style={{ color: 'var(--lb-doux, #8C5A40)', fontSize: 'calc(13px * var(--lb-echelle, 1))', lineHeight: 1.6 }}>
            {mode === 'connexion'
              ? 'Connecte-toi pour accéder à ton espace.'
              : 'Crée ton compte gratuitement et rejoins la communauté mondiale.'}
          </p>
        </div>

        {/* ── Bouton Google ── */}
        <button type="button" onClick={handleGoogle} disabled={loadingGoogle || loadingFacebook || loadingApple}
          style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 10, width: '100%', padding: '12px 16px', background: 'var(--lb-surface, #FFFFFF)', border: '1px solid var(--lb-bord, #E8E0D0)', borderRadius: 'calc(10px * var(--lb-rayon, 1))', fontSize: 'calc(14px * var(--lb-echelle, 1))', fontWeight: 'bold', color: 'var(--lb-texte, #1A1410)', cursor: loadingGoogle ? 'not-allowed' : 'pointer', marginBottom: 10, opacity: loadingGoogle ? 0.7 : 1, boxShadow: '0 1px 3px rgba(0,0,0,0.08)' }}>
          {loadingGoogle ? <span style={{ color: 'var(--lb-doux, #8C5A40)' }}>Redirection vers Google...</span> : (
            <>
              <svg width="18" height="18" viewBox="0 0 18 18" xmlns="http://www.w3.org/2000/svg">
                <path d="M17.64 9.2c0-.637-.057-1.251-.164-1.84H9v3.481h4.844c-.209 1.125-.843 2.078-1.796 2.717v2.258h2.908c1.702-1.567 2.684-3.874 2.684-6.615z" fill="#4285F4"/>
                <path d="M9 18c2.43 0 4.467-.806 5.956-2.184l-2.908-2.258c-.806.54-1.837.86-3.048.86-2.344 0-4.328-1.584-5.036-3.711H.957v2.332A8.997 8.997 0 0 0 9 18z" fill="#34A853"/>
                <path d="M3.964 10.707A5.41 5.41 0 0 1 3.682 9c0-.593.102-1.17.282-1.707V4.961H.957A8.996 8.996 0 0 0 0 9c0 1.452.348 2.827.957 4.039l3.007-2.332z" fill="#FBBC05"/>
                <path d="M9 3.58c1.321 0 2.508.454 3.44 1.345l2.582-2.58C13.463.891 11.426 0 9 0A8.997 8.997 0 0 0 .957 4.961L3.964 7.293C4.672 5.163 6.656 3.58 9 3.58z" fill="#EA4335"/>
              </svg>
              {mode === 'connexion' ? 'Continuer avec Google' : 'S\'inscrire avec Google'}
            </>
          )}
        </button>

        {/* ── Bouton Facebook ── */}
        <button type="button" onClick={handleFacebook} disabled={loadingGoogle || loadingFacebook || loadingApple}
          style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 10, width: '100%', padding: '12px 16px', background: '#1877F2', border: 'none', borderRadius: 'calc(10px * var(--lb-rayon, 1))', fontSize: 'calc(14px * var(--lb-echelle, 1))', fontWeight: 'bold', color: 'white', cursor: loadingFacebook ? 'not-allowed' : 'pointer', marginBottom: 10, opacity: loadingFacebook ? 0.7 : 1 }}>
          {loadingFacebook ? <span>Redirection vers Facebook...</span> : (
            <>
              <svg width="18" height="18" viewBox="0 0 24 24" fill="white" xmlns="http://www.w3.org/2000/svg">
                <path d="M24 12.073C24 5.405 18.627 0 12 0S0 5.405 0 12.073C0 18.1 4.388 23.094 10.125 24v-8.437H7.078v-3.49h3.047V9.413c0-3.025 1.792-4.697 4.533-4.697 1.313 0 2.686.236 2.686.236v2.97h-1.513c-1.491 0-1.956.93-1.956 1.886v2.265h3.328l-.532 3.49h-2.796V24C19.612 23.094 24 18.1 24 12.073z"/>
              </svg>
              {mode === 'connexion' ? 'Continuer avec Facebook' : 'S\'inscrire avec Facebook'}
            </>
          )}
        </button>

        {/* ── Bouton Apple ── */}
        <button type="button" onClick={handleApple} disabled={loadingGoogle || loadingFacebook || loadingApple}
          style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 10, width: '100%', padding: '12px 16px', background: 'black', border: 'none', borderRadius: 'calc(10px * var(--lb-rayon, 1))', fontSize: 'calc(14px * var(--lb-echelle, 1))', fontWeight: 'bold', color: 'white', cursor: loadingApple ? 'not-allowed' : 'pointer', marginBottom: 16, opacity: loadingApple ? 0.7 : 1 }}>
          {loadingApple ? <span>Redirection vers Apple...</span> : (
            <>
              <svg width="18" height="18" viewBox="0 0 24 24" fill="white" xmlns="http://www.w3.org/2000/svg">
                <path d="M17.05 12.536c-.029-2.1 1.715-3.107 1.793-3.155-.978-1.43-2.5-1.628-3.043-1.65-1.31-.133-2.557.766-3.222.766-.667 0-1.7-.748-2.797-.728-1.44.022-2.78.838-3.52 2.124-1.5 2.605-.385 6.464 1.07 8.59.71 1.04 1.555 2.205 2.665 2.165 1.07-.04 1.473-.69 2.766-.69 1.29 0 1.654.69 2.78.668 1.15-.02 1.878-1.045 2.586-2.085.815-1.2 1.15-2.365 1.168-2.42-.026-.012-2.24-.86-2.265-3.42z"/>
                <path d="M14.918 5.094c.59-.715.99-1.71.88-2.7-.85.034-1.88.567-2.49 1.28-.55.63-1.03 1.64-.9 2.605.94.073 1.91-.477 2.51-1.185z"/>
              </svg>
              {mode === 'connexion' ? 'Continuer avec Apple' : 'S\'inscrire avec Apple'}
            </>
          )}
        </button>

        {/* Séparateur */}
        <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginBottom: 16 }}>
          <div style={{ flex: 1, height: 1, background: 'var(--lb-puce, #E8E0D0)' }} />
          <span style={{ color: 'var(--lb-doux, #8C5A40)', fontSize: 'calc(12px * var(--lb-echelle, 1))' }}>ou</span>
          <div style={{ flex: 1, height: 1, background: 'var(--lb-puce, #E8E0D0)' }} />
        </div>

        {/* Formulaire email */}
        <form onSubmit={e => e.preventDefault()} style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>

          {mode === 'inscription' && (
            <input type="text" placeholder="Ton prénom *" value={prenom} onChange={e => setPrenom(e.target.value)} style={inputStyle} required />
          )}

          <input type="email" placeholder="Ton email *" value={email} onChange={e => setEmail(e.target.value)} style={inputStyle} required />

          <div style={{ position: 'relative' }}>
            <input
              type={showPassword ? 'text' : 'password'}
              placeholder={mode === 'inscription' ? 'Crée un mot de passe (8 car. min.) *' : 'Ton mot de passe'}
              value={password}
              onChange={e => setPassword(e.target.value)}
              style={{ ...inputStyle, paddingRight: 48 }}
              required
            />
            <button type="button" onClick={() => setShowPassword(!showPassword)}
              style={{ position: 'absolute', right: 14, top: '50%', transform: 'translateY(-50%)', background: 'none', border: 'none', cursor: 'pointer', padding: 0, color: 'var(--lb-doux, #8C5A40)', fontSize: 'calc(18px * var(--lb-echelle, 1))', lineHeight: 1 }}>
              <Icone nom={showPassword ? 'horsLigne' : 'oeil'} taille={18} />
            </button>
          </div>

          {mode === 'connexion' && (
            <a href="/mot-de-passe-oublie"
              style={{ alignSelf: 'flex-end', color: 'var(--lb-doux, #8C5A40)', fontSize: 'calc(13px * var(--lb-echelle, 1))', textDecoration: 'underline', padding: '10px 0', marginTop: -6 }}>
              {tMdp.lienOublie}
            </a>
          )}

          {/* ── Bloc consentements — mode inscription uniquement ── */}
          {mode === 'inscription' && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 0, background: 'var(--lb-surface, #FFFFFF)', border: '1px solid var(--lb-bord, #E8E0D0)', borderRadius: 'calc(12px * var(--lb-rayon, 1))', overflow: 'hidden', marginTop: 4 }}>

              {/* Section obligatoire */}
              <div style={{ padding: '14px 16px', borderBottom: '1px solid var(--lb-bord, #F0E8DC)' }}>
                <p style={{ color: 'var(--lb-texte, #1A1410)', fontSize: 'calc(11px * var(--lb-echelle, 1))', fontWeight: 700, letterSpacing: '0.05em', textTransform: 'uppercase', marginBottom: 12, opacity: 0.5 }}>
                  Requis
                </p>

                {/* CGU + Confidentialité */}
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

                {/* Newsletter */}
                <label style={checkboxRowStyle}>
                  <input
                    type="checkbox"
                    checked={newsletter}
                    onChange={e => setNewsletter(e.target.checked)}
                    style={{ marginTop: 2, accentColor: '#C8431A', width: 16, height: 16, flexShrink: 0 }}
                  />
                  <span style={checkboxLabelStyle}>Recevoir la newsletter LOTBO</span>
                </label>

                {/* Alertes */}
                <label style={{ ...checkboxRowStyle, marginTop: 10 }}>
                  <input
                    type="checkbox"
                    checked={alertes}
                    onChange={e => setAlertes(e.target.checked)}
                    style={{ marginTop: 2, accentColor: '#C8431A', width: 16, height: 16, flexShrink: 0 }}
                  />
                  <span style={checkboxLabelStyle}>Recevoir des alertes sur mes favoris</span>
                </label>

                {/* Analytics — pré-coché, opt-out */}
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
          )}

          {/* Message erreur / succès */}
          {message && (
            <p style={{ color: messageType === 'succes' ? '#2D9E6B' : 'var(--lb-accent, #C8431A)', fontSize: 'calc(13px * var(--lb-echelle, 1))', textAlign: 'center', background: messageType === 'succes' ? 'rgba(45,158,107,0.08)' : 'color-mix(in srgb, var(--lb-accent, #C8431A) 8%, transparent)', padding: '10px 14px', borderRadius: 'calc(8px * var(--lb-rayon, 1))', lineHeight: 1.5 }}>
              {message}
            </p>
          )}

          {/* ── Bouton principal ── */}
          {mode === 'connexion' ? (
            <button type="button" onClick={handleLogin} disabled={loading} className="l-btn"
              style={{ padding: '14px', borderRadius: 'calc(12px * var(--lb-rayon, 1))', fontSize: 'calc(15px * var(--lb-echelle, 1))', marginTop: 4, width: '100%' }}>
              {loading ? 'Connexion...' : 'Se connecter →'}
            </button>
          ) : (
            <button
              onClick={handleSignup}
              disabled={loading || !formulaireValide}
              className="l-btn"
              style={{ padding: '14px', borderRadius: 'calc(12px * var(--lb-rayon, 1))', fontSize: 'calc(15px * var(--lb-echelle, 1))', marginTop: 4, width: '100%' }}>
              {loading ? 'Création du compte...' : 'Créer mon compte →'}
            </button>
          )}

          <p style={{ color: 'var(--lb-doux, #8C5A40)', fontSize: 'calc(13px * var(--lb-echelle, 1))', textAlign: 'center', marginTop: 4 }}>
            {mode === 'connexion' ? (
              <>Pas encore de compte ?{' '}
                <button type="button" onClick={() => { setMode('inscription'); resetForm() }}
                  style={{ background: 'none', border: 'none', color: 'var(--lb-accent, #C8431A)', fontWeight: 'bold', cursor: 'pointer', fontSize: 'calc(13px * var(--lb-echelle, 1))', padding: 0 }}>
                  Créer un compte
                </button>
              </>
            ) : (
              <>Déjà un compte ?{' '}
                <button type="button" onClick={() => { setMode('connexion'); resetForm() }}
                  style={{ background: 'none', border: 'none', color: 'var(--lb-accent, #C8431A)', fontWeight: 'bold', cursor: 'pointer', fontSize: 'calc(13px * var(--lb-echelle, 1))', padding: 0 }}>
                  Se connecter
                </button>
              </>
            )}
          </p>

          <a href="/" style={{ color: 'var(--lb-doux, #8C5A40)', fontSize: 'calc(13px * var(--lb-echelle, 1))', textAlign: 'center', textDecoration: 'none', marginTop: 4 }}>
            ← Retour à la carte
          </a>

        </form>
      </div>
      </div>
    </main>
  )
}
