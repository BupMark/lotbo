'use client'

export const dynamic = 'force-dynamic'

import { useEffect, useRef, useState } from 'react'
import { useParams, useRouter } from 'next/navigation'
import { useEspaceGestion } from '../../../../lib/organisation/contexteGestion'
import { supabase } from '../../../../lib/supabase'
import { envoyerLogoOrganisation } from '../../../../lib/logoOrganisation'
import { useLangue } from '../../../../lib/useLangue'
import ModalSupprimerOrganisation from '../../../../components/ModalSupprimerOrganisation'
import { getTraductions } from '../../../../lib/i18n'
import { Icone } from '../../../../components/IconesEvenement'

interface OrgRow {
  id: string
  nom: string
  slogan: string | null
  description: string | null
  ville: string | null
  pays: string | null
  site_web: string | null
  email_contact: string | null
  email_contact_verifie: boolean
  telephone: string | null
  logo_url: string | null
  owner_id: string
}

const inputStyle: React.CSSProperties = {
  width: '100%', background: 'var(--lb-surface, #FFFFFF)', border: '1px solid var(--lb-bord, #E8E0D0)',
  borderRadius: 'calc(10px * var(--lb-rayon, 1))', padding: '12px 14px', fontSize: 'calc(14px * var(--lb-echelle, 1))', color: 'var(--lb-texte, #1A1410)',
  outline: 'none', boxSizing: 'border-box',
}

const labelStyle: React.CSSProperties = {
  color: 'var(--lb-doux, #8C5A40)', fontSize: 'calc(11px * var(--lb-echelle, 1))', fontWeight: 'bold',
  textTransform: 'uppercase', letterSpacing: '0.06em', marginBottom: 6, display: 'block',
}

export default function ModifierOrganisation() {
  const params  = useParams()
  const integre = useEspaceGestion()
  const slug    = params?.slug as string
  const router  = useRouter()
  const fileRef = useRef<HTMLInputElement>(null)
  const { langue } = useLangue()
  const t = getTraductions(langue)

  const [loading, setLoading]           = useState(true)
  const [modalSuppressionOuvert, setModalSuppressionOuvert] = useState(false)
  const [submitting, setSubmitting]     = useState(false)
  const [enregistre, setEnregistre]     = useState(false)
  const [erreur, setErreur]             = useState<string | null>(null)
  const [orgId, setOrgId]               = useState<string>('')
  const [userRole, setUserRole]         = useState<string>('')

  const [nom, setNom]                   = useState('')
  const [slogan, setSlogan]             = useState('')
  const [description, setDescription]   = useState('')
  const [telephone, setTelephone]       = useState('')
  const [ville, setVille]               = useState('')
  const [pays, setPays]                 = useState('')
  const [siteWeb, setSiteWeb]           = useState('')
  const [emailContact, setEmailContact] = useState('')
  const [emailContactOriginal, setEmailContactOriginal] = useState('')
  const [logoUrl, setLogoUrl]           = useState<string | null>(null)
  const [logoFile, setLogoFile]         = useState<File | null>(null)
  const [logoPreview, setLogoPreview]   = useState<string | null>(null)
  const [emailVerifie, setEmailVerifie] = useState(false)
  const [envoiVerifLoading, setEnvoiVerifLoading] = useState(false)
  const [verifMsg, setVerifMsg]         = useState<{ type: 'ok' | 'err'; texte: string } | null>(null)
  const [categoriesDisponibles, setCategoriesDisponibles] = useState<{ id: number; libelle_fr: string; libelle_en: string; libelle_es: string; libelle_pt: string; libelle_ht: string }[]>([])
  const [categoriesSelectionnees, setCategoriesSelectionnees] = useState<number[]>([])

  useEffect(() => {
    if (!slug) return
    supabase.auth.getSession().then(async ({ data }) => {
      if (!data.session) { router.push('/login'); return }
      const userId = data.session.user.id

      const { data: org } = await supabase
        .from('organisations')
        .select('id, nom, slogan, description, ville, pays, site_web, email_contact, email_contact_verifie, telephone, logo_url, owner_id')
        .eq('slug', slug)
        .maybeSingle()

      if (!org) { router.push('/'); return }

      const o = org as OrgRow

      let role = ''
      if (o.owner_id === userId) {
        role = 'owner'
      } else {
        const { data: membreRow } = await supabase
          .from('organisation_membres')
          .select('role')
          .eq('org_id', o.id)
          .eq('user_id', userId)
          .maybeSingle()
        const r = (membreRow as { role: string } | null)?.role ?? ''
        if (!['owner', 'admin'].includes(r)) { router.push('/'); return }
        role = r
      }

      setUserRole(role)
      setOrgId(o.id)
      setNom(o.nom ?? '')
      setSlogan(o.slogan ?? '')
      setDescription(o.description ?? '')
      setTelephone(o.telephone ?? '')
      setVille(o.ville ?? '')
      setPays(o.pays ?? '')
      setSiteWeb(o.site_web ?? '')
      setEmailContact(o.email_contact ?? '')
      setEmailContactOriginal(o.email_contact ?? '')
      setEmailVerifie(o.email_contact_verifie ?? false)
      setLogoUrl(o.logo_url)

      const [{ data: toutesCategories }, { data: categoriesLiees }] = await Promise.all([
        supabase.from('organisation_categories').select('id, libelle_fr, libelle_en, libelle_es, libelle_pt, libelle_ht').order('id', { ascending: true }),
        supabase.from('organisation_categories_liees').select('categorie_id').eq('organisation_id', o.id),
      ])
      setCategoriesDisponibles(toutesCategories ?? [])
      setCategoriesSelectionnees((categoriesLiees ?? []).map(c => c.categorie_id))

      setLoading(false)
      const params = new URLSearchParams(window.location.search)
      if (params.get('email_valide') === '1') {
        setVerifMsg({ type: 'ok', texte: t.organisation.modifier_email_confirme })
        setEmailVerifie(true)
      } else if (params.get('erreur') === 'token_expire') {
        setVerifMsg({ type: 'err', texte: t.organisation.modifier_email_lien_expire })
      } else if (params.get('erreur') === 'token_invalide') {
        setVerifMsg({ type: 'err', texte: t.organisation.modifier_email_lien_invalide })
      }
    })
  }, [slug])

  const toggleCategorie = (id: number) => {
    setCategoriesSelectionnees(prev =>
      prev.includes(id) ? prev.filter(c => c !== id) : [...prev, id]
    )
  }

  const handleLogoChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (!file) return
    setLogoFile(file)
    const reader = new FileReader()
    reader.onload = ev => setLogoPreview(ev.target?.result as string)
    reader.readAsDataURL(file)
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!nom.trim() || !orgId) return
    setSubmitting(true)
    setErreur(null)
    setEnregistre(false)

    let newLogoUrl = logoUrl

    if (logoFile) {
      try { newLogoUrl = await envoyerLogoOrganisation(orgId, logoFile) }
      catch { setErreur(t.organisation.erreurEnregistrement); setSubmitting(false); return }
    }

    const emailAChange = emailContact.trim() !== (emailContactOriginal || '')

    // Enregistrement côté serveur (droits vérifiés) : l'écriture directe pouvait échouer en silence
    const { data: { session } } = await supabase.auth.getSession()
    const res = await fetch(`/api/organisation/${orgId}/infos`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${session?.access_token ?? ''}` },
      body: JSON.stringify({
        nom, slogan, description, telephone, ville, pays,
        site_web: siteWeb, email_contact: emailContact, logo_url: newLogoUrl ?? '',
        categories: categoriesSelectionnees,
      }),
    })
    const resultat: { error?: string } = await res.json().catch(() => ({}))

    if (!res.ok) {
      setErreur(resultat.error ?? t.organisation.erreurEnregistrement)
      setSubmitting(false)
      return
    }
    if (emailAChange) setEmailVerifie(false)

    if (integre) { setEnregistre(true); setSubmitting(false); return }
    router.push(`/organisation/${slug}`)
  }

  const handleEnvoyerVerification = async () => {
    if (!orgId) return
    setEnvoiVerifLoading(true)
    setVerifMsg(null)

    const { data: { session } } = await supabase.auth.getSession()
    if (!session) { setEnvoiVerifLoading(false); return }

    const res = await fetch('/api/organisation/envoyer-verification-email', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${session.access_token}`,
      },
      body: JSON.stringify({ org_id: orgId }),
    })

    const json = await res.json() as { error?: string }

    if (res.ok) {
      setVerifMsg({ type: 'ok', texte: t.organisation.modifier_email_confirmation_envoyee })
    } else {
      setVerifMsg({ type: 'err', texte: json.error ?? 'Erreur inconnue' })
    }
    setEnvoiVerifLoading(false)
  }

  const previewSrc = logoPreview ?? logoUrl ?? null

  if (loading) return (
    <main style={integre ? { display: 'flex', justifyContent: 'center', padding: 40 } : { minHeight: '100dvh', background: 'var(--lb-fond, #F7F2E8)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
      <p style={{ color: 'var(--lb-doux, #8C5A40)' }}>Chargement...</p>
    </main>
  )

  return (
    <main style={integre ? { color: 'var(--lb-texte, #1A1410)' } : { minHeight: '100dvh', background: 'var(--lb-fond, #F7F2E8)', color: 'var(--lb-texte, #1A1410)' }}>
      <div style={{ maxWidth: integre ? 1000 : 540, margin: integre ? 0 : '0 auto', padding: integre ? '8px 0 40px' : '24px 16px 80px' }}>

        {!integre && (
        <a href={`/organisation/${slug}`} style={{ color: 'var(--lb-doux, #8C5A40)', fontSize: 'calc(13px * var(--lb-echelle, 1))', textDecoration: 'none', display: 'inline-block', marginBottom: 24 }}>
          ← {t.evenement.retour}
        </a>
        )}

        <div style={{ marginBottom: 28 }}>
          <h1 style={{ fontSize: 'calc(24px * var(--lb-echelle, 1))', fontWeight: 'bold', fontFamily: 'serif', fontStyle: 'italic', color: 'var(--lb-texte, #1A1410)', marginBottom: 6 }}>
            {t.organisation.modifier_titre}
          </h1>
          <p style={{ color: 'var(--lb-doux, #8C5A40)', fontSize: 'calc(14px * var(--lb-echelle, 1))' }}>{t.organisation.modifier_soustitre}</p>
        </div>

        <form onSubmit={handleSubmit} className={integre ? 'og-form' : undefined} style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>

          <div>
            <label style={labelStyle}>{t.organisation.creer_nom} *</label>
            <input type="text" value={nom} onChange={e => setNom(e.target.value)} required maxLength={80} style={inputStyle} />
          </div>

          <div className="og-plein">
            <label style={labelStyle}>{t.organisation.modifier_logo}</label>
            <div style={{ display: 'flex', alignItems: 'center', gap: 16 }}>
              {previewSrc ? (
                <img src={previewSrc} alt="Logo" style={{ width: 80, height: 80, borderRadius: '50%', objectFit: 'cover', border: '2px solid var(--lb-bord, #E8E0D0)', flexShrink: 0 }} />
              ) : (
                <div style={{ width: 80, height: 80, borderRadius: '50%', background: 'var(--lb-puce, #E8E0D0)', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0, fontSize: 'calc(28px * var(--lb-echelle, 1))' }}><Icone nom="immeuble" taille={28} /></div>
              )}
              <div style={{ flex: 1 }}>
                <input ref={fileRef} type="file" accept="image/*" onChange={handleLogoChange} style={{ display: 'none' }} />
                <button type="button" onClick={() => fileRef.current?.click()} style={{ background: 'var(--lb-surface, #FFFFFF)', border: '1px solid var(--lb-bord, #E8E0D0)', borderRadius: 999, padding: '8px 16px', fontSize: 'calc(13px * var(--lb-echelle, 1))', color: 'var(--lb-doux, #8C5A40)', cursor: 'pointer', fontWeight: 'bold' }}>
                  {logoFile ? t.organisation.creer_logo_changer : previewSrc ? t.organisation.modifier_logo_remplacer : t.organisation.creer_logo_choisir}
                </button>
                {logoFile && <p style={{ color: 'var(--lb-doux, #8C5A40)', fontSize: 'calc(11px * var(--lb-echelle, 1))', marginTop: 4 }}>{logoFile.name}</p>}
              </div>
            </div>
          </div>

          <div className="og-plein">
            <label style={labelStyle}>{t.organisation.creer_description}</label>
            <textarea value={description} onChange={e => setDescription(e.target.value)} maxLength={400} rows={3} style={{ ...inputStyle, resize: 'vertical' }} />
          </div>

          <div className="og-plein">
            <label style={labelStyle}>{t.organisation.creer_categories}</label>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
              {categoriesDisponibles.map(cat => {
                const selectionne = categoriesSelectionnees.includes(cat.id)
                return (
                  <button
                    key={cat.id}
                    type="button"
                    onClick={() => toggleCategorie(cat.id)}
                    style={{
                      background: selectionne ? 'var(--lb-accent, #C8431A)' : 'var(--lb-surface, #FFFFFF)',
                      color: selectionne ? 'white' : 'var(--lb-doux, #8C5A40)',
                      border: selectionne ? 'none' : '1px solid var(--lb-bord, #E8E0D0)',
                      borderRadius: 999, padding: '7px 14px',
                      fontSize: 'calc(12px * var(--lb-echelle, 1))', fontWeight: 'bold', cursor: 'pointer',
                    }}
                  >
                    {cat[`libelle_${langue}` as keyof typeof cat] ?? cat.libelle_fr}
                  </button>
                )
              })}
            </div>
          </div>

          <div>
            <label style={labelStyle}>{t.organisation.creer_slogan}</label>
            <input type="text" value={slogan} onChange={e => setSlogan(e.target.value)} maxLength={120} placeholder="Ex : Tous les événements, un seul endroit" style={inputStyle} />
          </div>

          <div>
            <label style={labelStyle}>{t.organisation.creer_telephone}</label>
            <input type="tel" value={telephone} onChange={e => setTelephone(e.target.value)} maxLength={30} placeholder="+509 XXXX XXXX" style={inputStyle} />
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
            <div>
              <label style={labelStyle}>{t.organisation.creer_ville}</label>
              <input type="text" value={ville} onChange={e => setVille(e.target.value)} maxLength={60} style={inputStyle} />
            </div>
            <div>
              <label style={labelStyle}>{t.organisation.creer_pays}</label>
              <input type="text" value={pays} onChange={e => setPays(e.target.value)} maxLength={60} style={inputStyle} />
            </div>
          </div>

          <div>
            <label style={labelStyle}>{t.organisation.creer_site}</label>
            <input type="url" value={siteWeb} onChange={e => setSiteWeb(e.target.value)} style={inputStyle} />
          </div>

          <div>
            <label style={labelStyle}>{t.organisation.creer_email}</label>
            <input type="email" value={emailContact} onChange={e => { setEmailContact(e.target.value); setVerifMsg(null) }} style={inputStyle} />
            {emailContact.trim() && (
              <div style={{ marginTop: 8, display: 'flex', alignItems: 'center', gap: 10 }}>
                {emailContact.trim() !== emailContactOriginal ? (
                  <span style={{ fontSize: 'calc(12px * var(--lb-echelle, 1))', color: 'var(--lb-doux, #8C5A40)' }}>{t.organisation.modifier_email_attendre_save}</span>
                ) : emailVerifie ? (
                  <span style={{ fontSize: 'calc(12px * var(--lb-echelle, 1))', color: '#2D9E6B', fontWeight: 'bold' }}>{t.organisation.modifier_email_verifie}</span>
                ) : (
                  <>
                    <span style={{ fontSize: 'calc(12px * var(--lb-echelle, 1))', color: 'var(--lb-doux, #8C5A40)' }}>{t.organisation.modifier_email_non_verifie}</span>
                    <button
                      type="button"
                      onClick={handleEnvoyerVerification}
                      disabled={envoiVerifLoading}
                      style={{ fontSize: 'calc(11px * var(--lb-echelle, 1))', color: 'var(--lb-accent, #C8431A)', background: 'color-mix(in srgb, var(--lb-accent, #C8431A) 8%, transparent)', border: '1px solid color-mix(in srgb, var(--lb-accent, #C8431A) 25%, transparent)', borderRadius: 999, padding: '4px 10px', cursor: envoiVerifLoading ? 'default' : 'pointer', fontWeight: 'bold' }}
                    >
                      {envoiVerifLoading ? t.organisation.modifier_email_envoi : t.organisation.modifier_email_valider}
                    </button>
                  </>
                )}
              </div>
            )}
            {verifMsg && (
              <p style={{ marginTop: 6, fontSize: 'calc(12px * var(--lb-echelle, 1))', color: verifMsg.type === 'ok' ? '#2D9E6B' : '#e57373' }}>
                {verifMsg.texte}
              </p>
            )}
          </div>

          {enregistre && (
            <p role="status" className="og-plein" style={{ color: 'var(--lb-texte, #1A1410)', fontSize: 'calc(13px * var(--lb-echelle, 1))', fontWeight: 'bold', background: 'var(--lb-surface, #FFFFFF)', border: '1px solid var(--lb-bord, #E8E0D0)', borderRadius: 'calc(10px * var(--lb-rayon, 1))', padding: '12px 16px' }}>✓ {t.organisation.gestion.enregistre}</p>
          )}

          {erreur && (
            <div className="og-plein" style={{ background: 'rgba(180,40,40,0.1)', border: '1px solid rgba(180,40,40,0.3)', borderRadius: 'calc(10px * var(--lb-rayon, 1))', padding: '12px 16px' }}>
              <p style={{ color: '#e57373', fontSize: 'calc(13px * var(--lb-echelle, 1))' }}><Icone nom="interdit" taille={15} />{' '}{erreur}</p>
            </div>
          )}

          <div className="og-plein" style={{ display: 'flex', gap: 12 }}>
            {!integre && <a href={`/organisation/${slug}`} style={{ flex: 1, background: 'var(--lb-surface, #FFFFFF)', color: 'var(--lb-doux, #8C5A40)', border: '1px solid var(--lb-bord, #E8E0D0)', borderRadius: 999, padding: '14px', fontSize: 'calc(14px * var(--lb-echelle, 1))', fontWeight: 'bold', textDecoration: 'none', textAlign: 'center' }}>
              {t.organisation.modifier_annuler}
            </a>}
            <button
              type="submit"
              disabled={submitting || !nom.trim()}
              style={{ flex: 2, background: nom.trim() ? 'var(--lb-accent, #C8431A)' : 'var(--lb-puce, #E8E0D0)', color: nom.trim() ? 'white' : 'var(--lb-doux, #8C5A40)', border: 'none', borderRadius: 999, padding: '14px', fontSize: 'calc(14px * var(--lb-echelle, 1))', fontWeight: 'bold', cursor: nom.trim() && !submitting ? 'pointer' : 'default' }}
            >
              {submitting ? t.organisation.modifier_enregistrement_en_cours : t.organisation.modifier_enregistrer}
            </button>
          </div>

        </form>

        {/* ── Gérer les membres (déjà dans le rail de l'espace Gérer) ─── */}
        {!integre && <div style={{ marginTop: 32 }}>
          <a
            href={`/organisation/${slug}/membres`}
            style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', background: 'var(--lb-surface, #FFFFFF)', border: '1px solid var(--lb-bord, #E8E0D0)', borderRadius: 'calc(12px * var(--lb-rayon, 1))', padding: '14px 18px', textDecoration: 'none', color: 'var(--lb-texte, #1A1410)' }}
          >
            <div>
              <p style={{ fontWeight: 'bold', fontSize: 'calc(14px * var(--lb-echelle, 1))', marginBottom: 2 }}>{t.organisation.modifier_gerer_membres}</p>
              <p style={{ color: 'var(--lb-doux, #8C5A40)', fontSize: 'calc(12px * var(--lb-echelle, 1))' }}>{t.organisation.modifier_gerer_membres_desc}</p>
            </div>
            <span style={{ color: 'var(--lb-doux, #8C5A40)', fontSize: 'calc(18px * var(--lb-echelle, 1))' }}>→</span>
          </a>
        </div>}

        {/* ── Supprimer l'organisation (owner uniquement) ─────────────── */}
        {userRole === 'owner' && (
          <div style={{ marginTop: 16 }}>
            <button
              onClick={() => setModalSuppressionOuvert(true)}
              style={{ display: 'block', width: '100%', background: 'none', border: 'none', textAlign: 'center', color: '#e57373', fontSize: 'calc(12px * var(--lb-echelle, 1))', cursor: 'pointer', padding: '8px' }}
            >
              {t.organisation.modifier_zone_dangereuse}
            </button>
          </div>
        )}
        {modalSuppressionOuvert && orgId && (
          <ModalSupprimerOrganisation organisationId={orgId} onClose={() => setModalSuppressionOuvert(false)} />
        )}

      </div>
    </main>
  )
}
