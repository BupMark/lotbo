'use client'

import { useEffect, useState } from 'react'
import { supabase } from '../../lib/supabase'
import { Icone, type NomIcone } from '../../components/IconesEvenement'

const CATEGORIES: { id: string; icone: NomIcone }[] = [
  { id: 'Festival', icone: 'festival' },
  { id: 'Musique', icone: 'musique' },
  { id: 'Art', icone: 'art' },
  { id: 'Culture', icone: 'culture' },
  { id: 'Sport', icone: 'sport' },
  { id: 'Gastronomie', icone: 'gastronomie' },
  { id: 'Conference', icone: 'conference' },
  { id: 'Littérature', icone: 'livre' },
  { id: 'Technologie', icone: 'technologie' },
  { id: 'Autre', icone: 'autre' },
]

const inputStyle = {
  background: 'color-mix(in srgb, var(--lb-surface, #FFFFFF) 6%, transparent)',
  border: '1px solid #333',
  borderRadius: 'calc(10px * var(--lb-rayon, 1))',
  padding: '12px 16px',
  color: '#F7F2E8',
  fontSize: 'calc(14px * var(--lb-echelle, 1))',
  outline: 'none',
  width: '100%',
}

const labelStyle = {
  color: 'var(--lb-doux, #8C5A40)',
  fontSize: 'calc(12px * var(--lb-echelle, 1))',
  marginBottom: 6,
  display: 'block' as const,
}

export default function Inscription() {
  const [email, setEmail]                       = useState('')
  const [ville, setVille]                       = useState('')
  const [categories, setCategories]             = useState<string[]>([])
  const [loading, setLoading]                   = useState(false)
  const [succes, setSucces]                     = useState(false)
  const [erreur, setErreur]                     = useState('')
  const [invitationToken, setInvitationToken]   = useState<string | null>(null)

  useEffect(() => {
    const p = new URLSearchParams(window.location.search)
    const inv = p.get('invitation')
    if (inv) {
      setInvitationToken(inv)
      localStorage.setItem('lotbo_invitation_token', inv)
    }
  }, [])

  const toggleCategorie = (cat: string) => {
    setCategories(prev =>
      prev.includes(cat) ? prev.filter(c => c !== cat) : [...prev, cat]
    )
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!email || !ville) return
    setLoading(true)
    setErreur('')

    const { error } = await supabase.from('abonnements').insert([{ email, ville, categories }])

    if (error) {
      setLoading(false)
      if (error.code === '23505') {
        setErreur('Cet email est déjà inscrit.')
      } else {
        setErreur('Erreur : ' + error.message)
      }
      return
    }

    // Tenter d'accepter une invitation en attente si l'utilisateur est connecté
    const token = localStorage.getItem('lotbo_invitation_token')
    if (token) {
      const { data: { session } } = await supabase.auth.getSession()
      if (session) {
        await fetch('/api/organisation/accepter-invitation', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'Authorization': `Bearer ${session.access_token}`,
          },
          body: JSON.stringify({ token }),
        })
        localStorage.removeItem('lotbo_invitation_token')
      }
    }

    setLoading(false)
    setSucces(true)
  }

  if (succes) {
    return (
      <main style={{ minHeight: '100dvh', background: '#1A1410', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '24px 16px' }}>
        <div style={{ textAlign: 'center', maxWidth: 400 }}>
          <div style={{ fontSize: 'calc(48px * var(--lb-echelle, 1))', marginBottom: 16 }}><Icone nom="etincelle" taille={48} /></div>
          <h2 style={{ color: '#F7F2E8', fontSize: 'calc(22px * var(--lb-echelle, 1))', fontWeight: 'bold', marginBottom: 8 }}>Tu es inscrit !</h2>
          <p style={{ color: 'var(--lb-doux, #8C5A40)', fontSize: 'calc(14px * var(--lb-echelle, 1))', marginBottom: 8, lineHeight: 1.6 }}>
            Tu recevras un email dès qu'un événement près de <strong style={{ color: '#F7F2E8' }}>{ville}</strong> est disponible.
          </p>
          <p style={{ color: 'var(--lb-doux, #8C5A40)', fontSize: 'calc(13px * var(--lb-echelle, 1))', marginBottom: 24, lineHeight: 1.6 }}>
            Catégories suivies : {categories.length > 0 ? categories.join(', ') : 'Toutes'}
          </p>
          <a href="/" style={{ background: 'var(--lb-accent, #C8431A)', color: '#F7F2E8', padding: '12px 24px', borderRadius: 'calc(10px * var(--lb-rayon, 1))', fontSize: 'calc(14px * var(--lb-echelle, 1))', fontWeight: 'bold', textDecoration: 'none', display: 'inline-block' }}>
            Voir la carte →
          </a>
        </div>
      </main>
    )
  }

  return (
    <main style={{ minHeight: '100dvh', background: '#1A1410', padding: '32px 16px' }}>
      <div style={{ maxWidth: 480, margin: '0 auto' }}>

        {/* Bandeau invitation */}
        {invitationToken && (
          <div style={{ background: 'color-mix(in srgb, var(--lb-accent, #C8431A) 12%, transparent)', border: '1px solid color-mix(in srgb, var(--lb-accent, #C8431A) 30%, transparent)', borderRadius: 'calc(10px * var(--lb-rayon, 1))', padding: '12px 16px', marginBottom: 20 }}>
            <p style={{ color: 'var(--lb-accent, #C8431A)', fontSize: 'calc(13px * var(--lb-echelle, 1))', fontWeight: 'bold', marginBottom: 2 }}><Icone nom="immeuble" taille={15} />{' '}Tu as été invité à rejoindre une organisation</p>
            <p style={{ color: 'var(--lb-doux, #8C5A40)', fontSize: 'calc(12px * var(--lb-echelle, 1))' }}>Crée ton compte pour accepter</p>
          </div>
        )}

        <div style={{ marginBottom: 32 }}>
          <a href="/" style={{ color: 'var(--lb-doux, #8C5A40)', fontSize: 'calc(13px * var(--lb-echelle, 1))', textDecoration: 'none' }}>← Retour à la carte</a>
          <div style={{ fontFamily: 'serif', fontStyle: 'italic', fontSize: 'calc(24px * var(--lb-echelle, 1))', fontWeight: 'bold', marginTop: 16, marginBottom: 4 }}>
            <span style={{ color: '#F7F2E8' }}>lot</span>
            <span style={{ color: 'var(--lb-accent, #C8431A)' }}>bo</span>
          </div>
          <h1 style={{ color: '#F7F2E8', fontSize: 'calc(22px * var(--lb-echelle, 1))', fontWeight: 'bold', marginBottom: 8 }}>
            Recevoir les événements près de toi
          </h1>
          <p style={{ color: 'var(--lb-doux, #8C5A40)', fontSize: 'calc(13px * var(--lb-echelle, 1))', lineHeight: 1.6 }}>
            Inscris-toi pour recevoir un email dès qu'un nouvel événement dans ta ville est disponible sur Lotbo.
          </p>
        </div>

        <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>

          <div>
            <label style={labelStyle}>Email *</label>
            <input type="email" placeholder="ton@email.com" value={email} onChange={e => setEmail(e.target.value)} style={inputStyle} required />
          </div>

          <div>
            <label style={labelStyle}>Ta ville *</label>
            <input type="text" placeholder="Ex: Port-au-Prince, Paris, Montréal..." value={ville} onChange={e => setVille(e.target.value)} style={inputStyle} required />
          </div>

          <div>
            <label style={labelStyle}>
              Catégories qui t&apos;intéressent
              <span style={{ color: 'var(--lb-doux, #555)', marginLeft: 6 }}>(optionnel — toutes par défaut)</span>
            </label>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, marginTop: 4 }}>
              {CATEGORIES.map(cat => (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => toggleCategorie(cat.id)}
                  style={{
                    display: 'flex', alignItems: 'center', gap: 6,
                    padding: '8px 14px', borderRadius: 999, fontSize: 'calc(13px * var(--lb-echelle, 1))',
                    cursor: 'pointer', transition: 'all 0.15s',
                    background: categories.includes(cat.id) ? 'color-mix(in srgb, var(--lb-accent, #C8431A) 15%, transparent)' : 'color-mix(in srgb, var(--lb-surface, #FFFFFF) 4%, transparent)',
                    border: categories.includes(cat.id) ? '1px solid var(--lb-accent, #C8431A)' : '1px solid #2a2a2a',
                    color: categories.includes(cat.id) ? '#F7F2E8' : 'var(--lb-doux, #8C5A40)',
                  }}
                >
                  <span style={{ display: 'inline-flex', color: categories.includes(cat.id) ? 'var(--lb-accent, #C8431A)' : 'var(--lb-doux, #8C5A40)' }}><Icone nom={cat.icone} taille={18} /></span>
                  <span>{cat.id}</span>
                </button>
              ))}
            </div>
          </div>

          {erreur && <p style={{ color: '#e57373', fontSize: 'calc(13px * var(--lb-echelle, 1))' }}>{erreur}</p>}

          <button
            type="submit"
            disabled={loading}
            style={{ background: loading ? '#8C5A40' : 'var(--lb-accent, #C8431A)', color: '#F7F2E8', fontWeight: 'bold', padding: '14px', borderRadius: 'calc(10px * var(--lb-rayon, 1))', border: 'none', fontSize: 'calc(15px * var(--lb-echelle, 1))', cursor: loading ? 'not-allowed' : 'pointer', marginTop: 8 }}
          >
            {loading ? 'Inscription...' : "M'inscrire aux notifications →"}
          </button>

          <p style={{ color: 'var(--lb-doux, #555)', fontSize: 'calc(12px * var(--lb-echelle, 1))', textAlign: 'center' }}>
            Aucun spam. Tu peux te désinscrire à tout moment.
          </p>

        </form>
      </div>
    </main>
  )
}
