'use client'

export const dynamic = 'force-dynamic'

import { useEffect, useState } from 'react'
import { useParams, useRouter } from 'next/navigation'
import { useEspaceGestion } from '../../../../lib/organisation/contexteGestion'
import { supabase } from '../../../../lib/supabase'
import { Icone } from '../../../../components/IconesEvenement'

interface OrgForm {
  nom:            string
  slogan:         string
  description:    string
  ville:          string
  pays:           string
  site_web:       string
  email_contact:  string
  telephone:      string
  visible:        boolean
}

const inputStyle: React.CSSProperties = {
  width: '100%', background: 'var(--lb-fond, #F7F2E8)', border: '1px solid var(--lb-bord, #E8E0D0)',
  borderRadius: 'calc(10px * var(--lb-rayon, 1))', padding: '10px 14px', fontSize: 'calc(14px * var(--lb-echelle, 1))', color: 'var(--lb-texte, #1A1410)',
  outline: 'none', boxSizing: 'border-box',
}

const labelStyle: React.CSSProperties = {
  fontSize: 'calc(12px * var(--lb-echelle, 1))', color: 'var(--lb-doux, #8C5A40)', display: 'block', marginBottom: 4,
}

export default function PageParametresOrg() {
  const params = useParams()
  const integre = useEspaceGestion()
  const router = useRouter()
  const slug   = params?.slug as string

  const [orgId, setOrgId]                   = useState<string | null>(null)
  const [orgNom, setOrgNom]                 = useState('')
  const [loading, setLoading]               = useState(true)
  const [saving, setSaving]                 = useState(false)
  const [saved, setSaved]                   = useState(false)
  const [confirmerSuppr, setConfirmerSuppr] = useState(false)
  const [suppression, setSuppression]       = useState(false)

  const [form, setForm] = useState<OrgForm>({
    nom: '', slogan: '', description: '', ville: '', pays: '',
    site_web: '', email_contact: '', telephone: '', visible: true,
  })

  useEffect(() => {
    const init = async () => {
      const { data: sessionData } = await supabase.auth.getSession()
      const userId = sessionData.session?.user?.id
      if (!userId) { router.push('/login'); return }

      // On exclut `visible` du select initial — colonne optionnelle, requête séparée
      const { data: org, error } = await supabase
        .from('organisations')
        .select('id, nom, slogan, description, ville, pays, site_web, email_contact, telephone, owner_id')
        .eq('slug', slug)
        .single()

      if (error || !org) { router.push(`/organisation/${slug}`); return }
      if (org.owner_id !== userId) { router.push(`/organisation/${slug}`); return }

      // Tente de charger `visible` séparément (colonne peut ne pas exister encore)
      let visible = true
      try {
        const { data: vRow } = await supabase
          .from('organisations').select('visible').eq('id', org.id).single()
        if (typeof vRow?.visible === 'boolean') visible = vRow.visible
      } catch { /* colonne absente → on garde true par défaut */ }

      setOrgId(org.id)
      setOrgNom(org.nom || '')
      setForm({
        nom:           org.nom           || '',
        slogan:        org.slogan        || '',
        description:   org.description  || '',
        ville:         org.ville         || '',
        pays:          org.pays          || '',
        site_web:      org.site_web      || '',
        email_contact: org.email_contact || '',
        telephone:     org.telephone     || '',
        visible,
      })
      setLoading(false)
    }
    init()
  }, [slug, router])

  const handleSave = async () => {
    if (!orgId) return
    setSaving(true)
    if (integre) {
      try { await supabase.from('organisations').update({ visible: form.visible }).eq('id', orgId) } catch { /* colonne absente */ }
      setSaving(false); setSaved(true); setTimeout(() => setSaved(false), 3000)
      return
    }
    await supabase.from('organisations').update({
      nom:           form.nom.trim(),
      slogan:        form.slogan.trim()        || null,
      description:   form.description.trim()  || null,
      ville:         form.ville.trim()         || null,
      pays:          form.pays.trim()          || null,
      site_web:      form.site_web.trim()      || null,
      email_contact: form.email_contact.trim() || null,
      telephone:     form.telephone.trim()     || null,
      updated_at:    new Date().toISOString(),
    }).eq('id', orgId)
    // visible séparé (colonne peut ne pas exister)
    try {
      await supabase.from('organisations').update({ visible: form.visible }).eq('id', orgId)
    } catch { /* silencieux si colonne absente */ }
    setSaving(false)
    setSaved(true)
    setTimeout(() => setSaved(false), 3000)
  }

  const handleDelete = async () => {
    if (!orgId) return
    setSuppression(true)
    await supabase.from('organisations').delete().eq('id', orgId)
    router.push('/profil')
  }

  const set = (key: keyof OrgForm) =>
    (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) =>
      setForm(f => ({ ...f, [key]: e.target.value }))

  if (loading) return (
    <main style={integre ? { display: 'flex', justifyContent: 'center', padding: 40 } : { minHeight: '100dvh', background: 'var(--lb-fond, #F7F2E8)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
      <p style={{ color: 'var(--lb-doux, #8C5A40)' }}>Chargement…</p>
    </main>
  )

  return (
    <main style={integre ? { padding: '8px 0 40px' } : { minHeight: '100dvh', background: 'var(--lb-fond, #F7F2E8)', padding: '24px 16px 80px' }}>
      <div style={{ maxWidth: integre ? 760 : 600, margin: integre ? 0 : '0 auto' }}>

        {/* Header */}
        {!integre && (
        <a href={`/organisation/${slug}`} style={{ display: 'inline-flex', alignItems: 'center', gap: 6, color: 'var(--lb-doux, #8C5A40)', fontSize: 'calc(13px * var(--lb-echelle, 1))', textDecoration: 'none', marginBottom: 20 }}>
          ← Retour à l&apos;organisation
        </a>
        )}
        {!integre && <h1 style={{ fontSize: 'calc(20px * var(--lb-echelle, 1))', fontWeight: 'bold', color: 'var(--lb-texte, #1A1410)', marginBottom: 24 }}>
          <Icone nom="gerer" taille={15} />{' '}Paramètres — {orgNom}
        </h1>}

        {/* ── Accès rapide (inutile dans l'espace Gérer) ── */}
        {!integre && <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12, marginBottom: 24 }}>
          <a href={`/organisation/${slug}/modifier`} style={{
            display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 8,
            background: 'var(--lb-surface, #FFFFFF)', border: '1px solid var(--lb-bord, #E8E0D0)', borderRadius: 'calc(16px * var(--lb-rayon, 1))', padding: '20px 12px',
            textDecoration: 'none', color: 'var(--lb-texte, #1A1410)',
          }}>
            <span style={{ fontSize: 'calc(28px * var(--lb-echelle, 1))' }}><Icone nom="modifier" taille={28} /></span>
            <span style={{ fontSize: 'calc(13px * var(--lb-echelle, 1))', fontWeight: 'bold', color: 'var(--lb-accent, #C8431A)' }}>Modifier la page</span>
            <span style={{ fontSize: 'calc(11px * var(--lb-echelle, 1))', color: 'var(--lb-doux, #8C5A40)', textAlign: 'center' }}>Logo, cover, visuels</span>
          </a>
          <a href={`/organisation/${slug}/membres`} style={{
            display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 8,
            background: 'var(--lb-surface, #FFFFFF)', border: '1px solid var(--lb-bord, #E8E0D0)', borderRadius: 'calc(16px * var(--lb-rayon, 1))', padding: '20px 12px',
            textDecoration: 'none', color: 'var(--lb-texte, #1A1410)',
          }}>
            <span style={{ fontSize: 'calc(28px * var(--lb-echelle, 1))' }}><Icone nom="equipe" taille={28} /></span>
            <span style={{ fontSize: 'calc(13px * var(--lb-echelle, 1))', fontWeight: 'bold', color: 'var(--lb-accent, #C8431A)' }}>Gérer les membres</span>
            <span style={{ fontSize: 'calc(11px * var(--lb-echelle, 1))', color: 'var(--lb-doux, #8C5A40)', textAlign: 'center' }}>Rôles et invitations</span>
          </a>
        </div>}

        {/* ── Informations (dans l'espace Gérer, elles sont dans le profil au-dessus) ── */}
        {!integre && <div style={{ background: 'var(--lb-surface, #FFFFFF)', borderRadius: 'calc(16px * var(--lb-rayon, 1))', padding: 20, border: '1px solid var(--lb-bord, #E8E0D0)', marginBottom: 16 }}>
          <h2 style={{ fontSize: 'calc(14px * var(--lb-echelle, 1))', fontWeight: 'bold', color: 'var(--lb-texte, #1A1410)', marginBottom: 16 }}><Icone nom="formulaire" taille={15} />{' '}Informations</h2>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
            <div>
              <label style={labelStyle}>Nom de l&apos;organisation *</label>
              <input value={form.nom} onChange={set('nom')} style={inputStyle} placeholder="Ex: Club Sportif de Lyon" />
            </div>
            <div>
              <label style={labelStyle}>Slogan</label>
              <input value={form.slogan} onChange={set('slogan')} style={inputStyle} placeholder="Ex: Ensemble, on va plus loin" />
            </div>
            <div>
              <label style={labelStyle}>Description</label>
              <textarea value={form.description} onChange={set('description')} rows={4}
                style={{ ...inputStyle, resize: 'vertical' }} placeholder="Décrivez votre organisation…" />
            </div>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
              <div>
                <label style={labelStyle}>Ville</label>
                <input value={form.ville} onChange={set('ville')} style={inputStyle} placeholder="Paris" />
              </div>
              <div>
                <label style={labelStyle}>Pays</label>
                <input value={form.pays} onChange={set('pays')} style={inputStyle} placeholder="France" />
              </div>
            </div>
            <div>
              <label style={labelStyle}>Site web</label>
              <input value={form.site_web} onChange={set('site_web')} style={inputStyle} placeholder="https://…" type="url" />
            </div>
            <div>
              <label style={labelStyle}>Email de contact</label>
              <input value={form.email_contact} onChange={set('email_contact')} style={inputStyle} placeholder="contact@…" type="email" />
            </div>
            <div>
              <label style={labelStyle}>Téléphone</label>
              <input value={form.telephone} onChange={set('telephone')} style={inputStyle} placeholder="+33 6 …" type="tel" />
            </div>
          </div>
        </div>}

        {/* ── Visibilité ── */}
        <div style={{ background: 'var(--lb-surface, #FFFFFF)', borderRadius: 'calc(16px * var(--lb-rayon, 1))', padding: 20, border: '1px solid var(--lb-bord, #E8E0D0)', marginBottom: 16 }}>
          <h2 style={{ fontSize: 'calc(14px * var(--lb-echelle, 1))', fontWeight: 'bold', color: 'var(--lb-texte, #1A1410)', marginBottom: 12 }}><Icone nom="oeil" taille={15} />{' '}Visibilité</h2>
          <label style={{ display: 'flex', alignItems: 'center', gap: 12, cursor: 'pointer' }}>
            <input type="checkbox" checked={form.visible}
              onChange={e => setForm(f => ({ ...f, visible: e.target.checked }))}
              style={{ accentColor: '#C8431A', width: 18, height: 18, flexShrink: 0 }} />
            <span style={{ fontSize: 'calc(14px * var(--lb-echelle, 1))', color: 'var(--lb-texte, #1A1410)' }}>Organisation publique</span>
          </label>
          <p style={{ fontSize: 'calc(12px * var(--lb-echelle, 1))', color: 'var(--lb-doux, #8C5A40)', marginTop: 8 }}>
            Si activé, votre organisation apparaît dans /organisations et est découvrable par tous.
          </p>
        </div>

        {/* ── Bouton sauvegarder ── */}
        <button onClick={handleSave} disabled={saving}
          style={{ width: '100%', background: saving ? 'color-mix(in srgb, var(--lb-accent, #C8431A) 60%, transparent)' : 'var(--lb-accent, #C8431A)', color: 'white', border: 'none', borderRadius: 'calc(12px * var(--lb-rayon, 1))', padding: '14px', fontSize: 'calc(15px * var(--lb-echelle, 1))', fontWeight: 'bold', cursor: saving ? 'not-allowed' : 'pointer', marginBottom: 8 }}>
          {saving ? 'Enregistrement…' : 'Enregistrer les paramètres'}
        </button>
        {saved && (
          <p style={{ color: '#2D9E6B', fontSize: 'calc(13px * var(--lb-echelle, 1))', fontWeight: 'bold', textAlign: 'center', marginBottom: 20 }}>
            ✓ Paramètres enregistrés
          </p>
        )}

        {/* ── Zone dangereuse (dans l'espace Gérer, la suppression est dans le profil) ── */}
        {!integre && <div style={{ background: 'var(--lb-surface, #FFFFFF)', borderRadius: 'calc(16px * var(--lb-rayon, 1))', padding: 20, border: '1px solid color-mix(in srgb, var(--lb-accent, #C8431A) 30%, transparent)', marginTop: 20 }}>
          <h2 style={{ fontSize: 'calc(14px * var(--lb-echelle, 1))', fontWeight: 'bold', color: 'var(--lb-accent, #C8431A)', marginBottom: 12 }}><Icone nom="alerte" taille={15} />{' '}Zone dangereuse</h2>
          {!confirmerSuppr ? (
            <button onClick={() => setConfirmerSuppr(true)}
              style={{ background: 'color-mix(in srgb, var(--lb-accent, #C8431A) 10%, transparent)', color: 'var(--lb-accent, #C8431A)', border: '1px solid color-mix(in srgb, var(--lb-accent, #C8431A) 40%, transparent)', borderRadius: 'calc(10px * var(--lb-rayon, 1))', padding: '10px 16px', fontSize: 'calc(13px * var(--lb-echelle, 1))', fontWeight: 'bold', cursor: 'pointer' }}>
              <Icone nom="corbeille" taille={15} />{' '}Supprimer l&apos;organisation
            </button>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
              <p style={{ fontSize: 'calc(13px * var(--lb-echelle, 1))', color: 'var(--lb-texte, #1A1410)', fontWeight: 'bold' }}>
                Confirmer la suppression ? Cette action est irréversible.
              </p>
              <div style={{ display: 'flex', gap: 10 }}>
                <button onClick={handleDelete} disabled={suppression}
                  style={{ flex: 1, background: 'var(--lb-accent, #C8431A)', color: 'white', border: 'none', borderRadius: 'calc(10px * var(--lb-rayon, 1))', padding: '10px', fontSize: 'calc(13px * var(--lb-echelle, 1))', fontWeight: 'bold', cursor: suppression ? 'not-allowed' : 'pointer' }}>
                  {suppression ? 'Suppression…' : 'Oui, supprimer'}
                </button>
                <button onClick={() => setConfirmerSuppr(false)}
                  style={{ flex: 1, background: 'var(--lb-puce, #F0EBE3)', color: 'var(--lb-doux, #8C5A40)', border: 'none', borderRadius: 'calc(10px * var(--lb-rayon, 1))', padding: '10px', fontSize: 'calc(13px * var(--lb-echelle, 1))', fontWeight: 'bold', cursor: 'pointer' }}>
                  Annuler
                </button>
              </div>
            </div>
          )}
        </div>}

      </div>
    </main>
  )
}
