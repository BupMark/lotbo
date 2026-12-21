'use client'

export const dynamic = 'force-dynamic'

import { cssUrl } from '../../../lib/cssUrl'
import { useEffect, useRef, useState } from 'react'
import { useParams, useRouter } from 'next/navigation'
import Link from 'next/link'
import { Icone, LogoReseau } from '../../../components/IconesEvenement'
import Icone3D from '../../../components/Icone3D'
import RecadrageCouverture from '../../../components/RecadrageCouverture'
import { getEventImage } from '../../../lib/fallbackImages'
import PastilleAnnule, { IMAGE_ANNULEE } from '../../../components/evenement/PastilleAnnule'
import { cheminEvenement } from '../../../lib/lienEvenement'
import { supabase } from '../../../lib/supabase'
import { envoyerLogoOrganisation } from '../../../lib/logoOrganisation'
import AvisOrganisation, { Etoiles } from '../../../components/organisation/AvisOrganisation'
import { Couverture } from '../../../components/mouvement/Couverture'
import type { ResumeAvis } from '../../../lib/avisOrganisations'
import { getSessionId } from '../../../lib/getSessionId'
import ModalSignalerOrganisation from '../../../components/ModalSignalerOrganisation'
import ModalReclamerOrganisation from '../../../components/ModalReclamerOrganisation'
import { useLangue } from '../../../lib/useLangue'
import { getTraductions } from '../../../lib/i18n'
import { celebrerPremiereFois, toastAmbiantLoyita } from '../../../lib/celebrerAction'

interface Organisation {
  id: string
  slug: string
  nom: string
  slogan: string | null
  description: string | null
  ville: string | null
  pays: string | null
  site_web: string | null
  email_contact: string | null
  email_contact_verifie: boolean
  telephone: string | null
  verified: boolean
  logo_url: string | null
  cover_url?: string | null
  owner_id: string
  suspendue: boolean
}

interface EvenementVitrine {
  id: string
  titre: string
  lieu: string
  date_debut: string | null
  date_fin: string | null
  date: string
  categorie: string
  prix: string
  image_url: string | null
  annule_at?: string | null
}

function getInitiales(nom: string): string {
  return nom.trim().split(/\s+/).map(n => n[0]).join('').toUpperCase().slice(0, 2) || 'OR'
}

export default function PageOrganisation() {
  const router = useRouter()
  const params     = useParams()
  const slug       = params?.slug as string
  const copieTimer = useRef<ReturnType<typeof setTimeout> | null>(null)
  const { langue } = useLangue()
  const t = getTraductions(langue)

  const [org, setOrg]                   = useState<Organisation | null>(null)
  const [evenements, setEvenements]     = useState<EvenementVitrine[]>([])
  const [nbFollowers, setNbFollowers]   = useState(0)
  const [loading, setLoading]           = useState(true)
  const [introuvable, setIntrouvable]   = useState(false)
  const [userId, setUserId]             = useState<string | null>(null)
  const [suivi, setSuivi]               = useState(false)
  const [suiviLoading, setSuiviLoading] = useState(false)
  const [lienCopie, setLienCopie]       = useState(false)
  const [monRole, setMonRole]           = useState<string | null>(null)
  const [isDesktop, setIsDesktop]       = useState(false)
  const [uploadingCover, setUploadingCover] = useState(false)
  const [coverUrl, setCoverUrl]         = useState<string | null>(null)
  // Compteurs exacts (7 déc. 2026) : avant, « Passés » était estimé (total − à venir) et « À venir » plafonné à 20
  const [nbAVenir, setNbAVenir] = useState(0)
  const [resumeAvis, setResumeAvis] = useState<ResumeAvis | null>(null) // n° 14, null tant que la fonctionnalité est fermée
  const [nbPasses, setNbPasses] = useState(0)
  const [categoriesOrg, setCategoriesOrg] = useState<string[]>([])
  const [evenementsPasses, setEvenementsPasses]   = useState<EvenementVitrine[]>([])
  const [passesOuvert, setPassesOuvert]           = useState(false)
  const [passesLoading, setPassesLoading]         = useState(false)
  const [passesCharges, setPassesCharges]         = useState(false)
  const [aRecadrer, setARecadrer] = useState<File | string | null>(null)   // nouvelle image ou couverture actuelle
  const [uploadingLogo, setUploadingLogo] = useState(false)
  const [modalSignalerOuvert, setModalSignalerOuvert] = useState(false)
  const [disclaimerOuvert, setDisclaimerOuvert] = useState(false)
  const [modalReclamerOuvert, setModalReclamerOuvert] = useState(false)
  const [logoUrl, setLogoUrl]           = useState<string | null>(null)

  useEffect(() => {
    const check = () => setIsDesktop(window.innerWidth >= 1024)
    check()
    window.addEventListener('resize', check)
    return () => window.removeEventListener('resize', check)
  }, [])

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => {
      setUserId(data.session?.user?.id ?? null)
    })
    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, session) => {
      setUserId(session?.user?.id ?? null)
    })
    return () => {
      subscription.unsubscribe()
      if (copieTimer.current) clearTimeout(copieTimer.current)
    }
  }, [])

  useEffect(() => {
    if (!slug) return
    charger()
  }, [slug])

  useEffect(() => {
    if (org?.cover_url) setCoverUrl(org.cover_url)
    if (org?.logo_url) setLogoUrl(org.logo_url)
  }, [org])

  useEffect(() => {
    if (!userId || !org) return
    supabase
      .from('organisation_membres')
      .select('user_id, role')
      .eq('org_id', org.id)
      .eq('user_id', userId)
      .maybeSingle()
      .then(({ data }) => {
        setSuivi(!!data)
        const r = (data as { role?: string } | null)?.role ?? ''
        setMonRole(r || null)
      })
  }, [userId, org])

  const charger = async () => {
    setLoading(true)

    const { data: orgData } = await supabase
      .from('organisations')
      .select('id, slug, nom, slogan, description, ville, pays, site_web, email_contact, email_contact_verifie, telephone, verified, logo_url, cover_url, owner_id, suspendue')
      .eq('slug', slug)
      .maybeSingle()

    if (!orgData) {
      setIntrouvable(true)
      setLoading(false)
      return
    }

    setOrg(orgData as Organisation)
    supabase.auth.getSession().then(({ data: sessionData }) => {
      fetch(`/api/organisation/${orgData.id}/vue`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(sessionData.session?.access_token ? { Authorization: `Bearer ${sessionData.session.access_token}` } : {}),
        },
        body: JSON.stringify({ session_id: getSessionId() }),
      }).catch(() => {})
    })

    const aujourdhui = new Date().toISOString().split('T')[0]
    const orgSuspendue = !!(orgData as Organisation).suspendue

    // Un événement peut n'avoir que le champ `date` (anciennes saisies, certaines sources) : il compte aussi.
    const filtreAVenir = `date_fin.gte.${aujourdhui},and(date_fin.is.null,date_debut.gte.${aujourdhui}),and(date_fin.is.null,date_debut.is.null,date.gte.${aujourdhui})`
    const filtrePasses = `date_fin.lt.${aujourdhui},and(date_fin.is.null,date_debut.lt.${aujourdhui}),and(date_fin.is.null,date_debut.is.null,date.lt.${aujourdhui})`
    const [{ data: evData, count: aVenirCount }, { count: followCount }, { count: passesCount }, { data: categoriesData }] = await Promise.all([
      // Événements futurs masqués si l'organisation est suspendue (litige en cours) — les passés restent visibles ailleurs
      orgSuspendue
        ? Promise.resolve({ data: [] as EvenementVitrine[], count: 0 })
        : supabase
            .from('evenements')
            .select('id, titre, lieu, date_debut, date_fin, date, categorie, prix, image_url, annule_at', { count: 'exact' })
            .eq('organisation_id', orgData.id)
            .eq('statut', 'approuve')
            // en cours (date_fin future) OU pas encore commencé (date_debut, ou à défaut date, future)
            .or(filtreAVenir)
            .order('date_debut', { ascending: true, nullsFirst: false })
            .order('date', { ascending: true })
            .limit(20),
      supabase
        .from('organisation_membres')
        .select('user_id', { count: 'exact', head: true })
        .eq('org_id', orgData.id)
        .neq('role', 'owner'),
      supabase
        .from('evenements')
        .select('id', { count: 'exact', head: true })
        .eq('organisation_id', orgData.id)
        .eq('statut', 'approuve')
        .or(filtrePasses),
      supabase
        .from('organisation_categories_liees')
        .select('organisation_categories(libelle_fr)')
        .eq('organisation_id', orgData.id),
    ])

    setEvenements((evData as EvenementVitrine[]) ?? [])
    setNbFollowers(followCount ?? 0)
    setNbAVenir(aVenirCount ?? 0)
    setNbPasses(passesCount ?? 0)
    setCategoriesOrg(
      ((categoriesData ?? []) as unknown as { organisation_categories: { libelle_fr: string } }[])
        .map(c => c.organisation_categories?.libelle_fr)
        .filter(Boolean)
    )
    setLoading(false)
  }

  const toggleSuivi = async () => {
    if (!userId) {
      window.location.href = '/login?redirect=/organisation/' + slug
      return
    }
    if (!org) return
    setSuiviLoading(true)
    if (suivi) {
      await supabase.from('organisation_membres').delete()
        .eq('org_id', org.id).eq('user_id', userId)
      setSuivi(false)
      setNbFollowers(prev => Math.max(0, prev - 1))
    } else {
      await supabase.from('organisation_membres')
        .insert({ org_id: org.id, user_id: userId, role: 'lecteur' })
      setSuivi(true)
      setNbFollowers(prev => prev + 1)
      supabase.from('organisation_membres').select('org_id', { count: 'exact', head: true }).eq('user_id', userId).eq('role', 'lecteur')
        .then(({ count }) => {
          if (count === 1) celebrerPremiereFois('premiere_organisation_suivie')
          else toastAmbiantLoyita('organisation_suivie_repetee')
        })
    }
    setSuiviLoading(false)
  }

  const handleTogglePasses = async () => {
    const nouvelEtat = !passesOuvert
    setPassesOuvert(nouvelEtat)
    if (nouvelEtat && !passesCharges && org) {
      setPassesLoading(true)
      const aujourdhui = new Date().toISOString().split('T')[0]
      const { data } = await supabase
        .from('evenements')
        .select('id, titre, lieu, date_debut, date_fin, date, categorie, prix, image_url, annule_at')
        .eq('organisation_id', org.id)
        .eq('statut', 'approuve')
        .or(`date_fin.lt.${aujourdhui},and(date_fin.is.null,date_debut.lt.${aujourdhui}),and(date_fin.is.null,date_debut.is.null,date.lt.${aujourdhui})`)
        .order('date_debut', { ascending: false, nullsFirst: false })
        .order('date', { ascending: false })
        .limit(20)
      setEvenementsPasses((data as EvenementVitrine[]) ?? [])
      setPassesCharges(true)
      setPassesLoading(false)
    }
  }

  // Couverture : le fichier choisi passe d'abord par la fenêtre de recadrage (3:1, 1 500 × 500)
  const handleUploadCover = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (file) setARecadrer(file)
    e.target.value = ''
  }

  const enregistrerCouverture = async (image: Blob) => {
    if (!org) return
    setUploadingCover(true)
    try {
      // Nouveau nom à chaque fois : pas d'ancienne version servie par le cache
      const path = `${org.id}/cover-${Date.now()}.webp`
      const { error: upErr } = await supabase.storage.from('covers-organisations').upload(path, image, { contentType: 'image/webp' })
      if (upErr) throw upErr
      const { data: { publicUrl } } = supabase.storage.from('covers-organisations').getPublicUrl(path)
      // Enregistrement côté serveur (droits vérifiés) : l'écriture directe pouvait échouer en silence
      const { data: { session } } = await supabase.auth.getSession()
      const res = await fetch(`/api/organisation/${org.id}/infos`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${session?.access_token ?? ''}` },
        body: JSON.stringify({ cover_url: publicUrl }),
      })
      if (!res.ok) throw new Error('enregistrement')
      setCoverUrl(publicUrl)
      setOrg(prev => (prev ? { ...prev, cover_url: publicUrl } : prev))
      setARecadrer(null)
    } finally {
      setUploadingCover(false)
    }
  }

  const handleUploadLogo = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (!file || !org) return
    setUploadingLogo(true)
    try {
      const publicUrl = await envoyerLogoOrganisation(org.id, file)
      setLogoUrl(publicUrl)
      setOrg(prev => (prev ? { ...prev, logo_url: publicUrl } : prev))
    } catch (err) {
      console.error('Erreur upload logo:', err)
    } finally {
      setUploadingLogo(false)
      e.target.value = ''
    }
  }

  const trackerPartage = async (canal: string) => {
    if (!org) return
    const { data: { session } } = await supabase.auth.getSession()
    fetch(`/api/organisation/${org.id}/partage`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        ...(session?.access_token ? { Authorization: `Bearer ${session.access_token}` } : {}),
      },
      body: JSON.stringify({ session_id: getSessionId(), canal }),
    }).catch(() => {})
  }

  const urlOrgPartage = org ? `https://app.lotbo.app/o/${slug}?utm_source=share&utm_medium=social&utm_campaign=org` : ''
  const urlWhatsappOrg = org ? `https://wa.me/?text=${encodeURIComponent(`${(t.organisation.v_suivreTexte as string).replace('{nom}', org.nom)} ${urlOrgPartage}`)}` : ''
  const urlFacebookOrg = org ? `https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(urlOrgPartage)}` : ''
  const urlXOrg = org ? `https://twitter.com/intent/tweet?text=${encodeURIComponent((t.organisation.v_suivreTexte as string).replace('{nom}', org.nom))}&url=${encodeURIComponent(urlOrgPartage)}` : ''

  const tv = t.organisation as Record<string, string> & { v_nbEvenements: string[]; v_nbAbonnes: string[] }
  const locale = { fr: 'fr-FR', en: 'en-GB', es: 'es-ES', pt: 'pt-BR', ht: 'fr-HT' }[langue]
  const accorder = (n: number, f: string[]) => `${n.toLocaleString(locale)} ${n > 1 ? f[1] : f[0]}`

  if (loading) return (
    <main style={{ minHeight: '100dvh', background: 'var(--lb-fond, #F7F2E8)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
      <p style={{ color: 'var(--lb-doux, #8C5A40)' }}>{tv.v_chargement}</p>
    </main>
  )

  if (introuvable) return (
    <main style={{ minHeight: '100dvh', background: 'var(--lb-fond, #F7F2E8)', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 16, padding: 24 }}>
      <p style={{ color: 'var(--lb-texte, #1A1410)', fontWeight: 'bold', fontSize: 'calc(18px * var(--lb-echelle, 1))' }}>{tv.introuvable}</p>
      <Link href="/organisations" style={{ color: 'var(--lb-accent, #C8431A)', fontSize: 'calc(14px * var(--lb-echelle, 1))', textDecoration: 'none' }}>← {(t.organisations as Record<string, string>).titre}</Link>
    </main>
  )

  if (!org) return null

  const isOwner = userId === org.owner_id || monRole === 'owner'
  const peutGerer = isOwner || monRole === 'admin' || monRole === 'editeur'
  const lieu = [org.ville, org.pays].filter(Boolean).join(', ')
  const siteWeb = org.site_web ? (org.site_web.startsWith('http') ? org.site_web : `https://${org.site_web}`) : null

  const partagerOrg = async () => {
    void trackerPartage('natif')
    if (typeof navigator.share === 'function') {
      // Lien seul pour que l'aperçu s'affiche (même correction que la page événement)
      try { await navigator.share({ title: org.nom, url: urlOrgPartage }) } catch { /* annulé */ }
      return
    }
    try {
      await navigator.clipboard.writeText(urlOrgPartage)
      setLienCopie(true)
      if (copieTimer.current) clearTimeout(copieTimer.current)
      copieTimer.current = setTimeout(() => setLienCopie(false), 2000)
    } catch { /* ignoré */ }
  }

  const choisirOnglet = (passes: boolean) => { if (passes !== passesOuvert) void handleTogglePasses() }
  const listeAffichee = passesOuvert ? evenementsPasses : evenements

  const pastilleDate = (iso: string | null) => {
    if (!iso) return null
    const d = new Date(`${iso.slice(0, 10)}T12:00:00Z`)
    if (Number.isNaN(d.getTime())) return null
    const f = (o: Intl.DateTimeFormatOptions) => new Intl.DateTimeFormat(locale, { ...o, timeZone: 'UTC' }).format(d).replace('.', '').toUpperCase()
    return { jour: f({ weekday: 'short' }), num: d.getUTCDate(), mois: f({ month: 'short' }) }
  }

  const bouton: React.CSSProperties = { display: 'inline-flex', alignItems: 'center', gap: 6, borderRadius: 999, padding: '8px 14px', fontSize: 'calc(13px * var(--lb-echelle, 1))', fontWeight: 700, textDecoration: 'none', cursor: 'pointer', border: '1px solid var(--lb-bord, #D9C9B0)', background: 'var(--lb-surface, #fff)', color: 'var(--lb-texte, #1A1410)', whiteSpace: 'nowrap' }
  const boutonPlein: React.CSSProperties = { ...bouton, border: 'none', background: 'linear-gradient(180deg, #E0602F 0%, var(--lb-accent, #C8431A) 60%, #B83B16 100%)', color: '#fff', boxShadow: 'inset 0 1px 0 rgba(255,255,255,.35), 0 2px 0 #8C3A18, 0 6px 14px color-mix(in srgb, var(--lb-accent, #C8431A) 28%, transparent)' }
  const lienDiscret: React.CSSProperties = { background: 'none', border: 'none', color: '#C9B79F', fontSize: 'calc(12px * var(--lb-echelle, 1))', cursor: 'pointer', padding: 0, textDecoration: 'underline' }

  return (
    <main style={{ minHeight: '100dvh', background: 'var(--lb-fond, #F7F2E8)', color: 'var(--lb-texte, #1A1410)', paddingBottom: 96 }}>
      <style>{`
        .ov-pad{padding-left:12px;padding-right:12px}
        .ov-id{display:flex;gap:6px 14px;align-items:flex-start;flex-wrap:wrap;margin-top:-42px}
        .ov-id-txt{padding-top:48px}
        .ov-id-act{padding-top:0}
        .ov-logo{width:96px;height:96px}
        .ov-nom{font-size:calc(30px * var(--lb-echelle, 1));line-height:1.12;letter-spacing:-0.01em;font-weight:700;margin:0;display:flex;align-items:center;gap:8px;flex-wrap:wrap}
        .ov-badge{width:28px;height:28px}
        .ov-slogan{margin:6px 0 0;font-size:calc(15px * var(--lb-echelle, 1));color:var(--lb-doux, #5C4A3E)}
        .ov-meta{margin:6px 0 0;font-size:calc(14px * var(--lb-echelle, 1));color:var(--lb-doux, #8C5A40);display:flex;gap:4px 14px;flex-wrap:wrap;align-items:center}
        .ov-corps{display:flex;flex-direction:column;gap:16px}
        .ov-grille{display:grid;grid-template-columns:1fr;gap:12px}
        .ov-carte{background:var(--lb-surface, #fff);border:1px solid var(--lb-bord, #E8E0D0);border-radius:calc(14px * var(--lb-rayon, 1));overflow:hidden;text-decoration:none;color:inherit;display:flex;flex-direction:column;transition:box-shadow .15s}
        .ov-carte:hover{box-shadow:0 8px 22px rgba(26,20,16,.10)}
        .ov-carte.passe img{filter:saturate(.6)}
        .ov-cover{height:150px}
        @media (min-width:640px){.ov-grille{grid-template-columns:repeat(2,minmax(0,1fr))}}
        @media (min-width:768px){.ov-pad{padding-left:32px;padding-right:32px}.ov-cover{height:220px}.ov-logo{width:136px;height:136px}.ov-id{margin-top:-52px}.ov-nom{font-size:calc(42px * var(--lb-echelle, 1));gap:12px;letter-spacing:-0.015em}.ov-badge{width:38px;height:38px}.ov-slogan{font-size:calc(17px * var(--lb-echelle, 1))}.ov-meta{font-size:calc(15px * var(--lb-echelle, 1))}.ov-id-txt,.ov-id-act{padding-top:58px}}
        @media (min-width:1024px){.ov-corps{display:grid;grid-template-columns:300px minmax(0,1fr);gap:24px;align-items:start}.ov-aside{position:sticky;top:16px}.ov-grille{grid-template-columns:repeat(3,minmax(0,1fr))}}
        @media (min-width:1280px){.ov-pad{padding-left:48px;padding-right:48px}.ov-grille{grid-template-columns:repeat(4,minmax(0,1fr))}}
      `}</style>

      {org.suspendue && (
        <div style={{ background: 'var(--lb-accent, #C8431A)', color: 'white', padding: '10px 16px', textAlign: 'center', fontSize: 'calc(13px * var(--lb-echelle, 1))', fontWeight: 'bold' }}>
          {t.organisation.litige_en_cours}
        </div>
      )}

      {aRecadrer && (
        <RecadrageCouverture source={aRecadrer} onAnnuler={() => setARecadrer(null)} onEnregistrer={enregistrerCouverture}
          t={{ titre: tv.v_recadrerTitre, glisser: tv.v_recadrerGlisser, zoom: tv.v_recadrerZoom, apercu: tv.v_recadrerApercu,
            telephone: tv.v_recadrerTelephone, ordinateur: tv.v_recadrerOrdinateur, annuler: tv.v_recadrerAnnuler,
            enregistrer: tv.v_recadrerEnregistrer, erreur: tv.v_recadrerErreur }} />
      )}

      {/* Couverture */}
      <Couverture className="ov-cover" fond={coverUrl ? `#7A5C4A ${cssUrl(coverUrl)} center/cover no-repeat` : 'linear-gradient(135deg, #C8431A 0%, #8C3A18 55%, #1A1410 100%)'}>
        <button type="button" onClick={() => { if (window.history.length > 1) router.back(); else router.push('/organisations') }}
          style={{ position: 'absolute', top: 12, left: 12, display: 'inline-flex', alignItems: 'center', gap: 6, minHeight: 36, background: 'rgba(26,20,16,.6)', color: '#F7F2E8', border: '1px solid rgba(247,242,232,.4)', borderRadius: 999, padding: '6px 12px', fontSize: 'calc(13px * var(--lb-echelle, 1))', cursor: 'pointer' }}>
          <Icone nom="retour" taille={15} />{tv.v_retour}
        </button>
        {isOwner && (
          <div style={{ position: 'absolute', top: 12, right: 12, display: 'flex', gap: 6 }}>
            {coverUrl && (
              <button type="button" onClick={() => setARecadrer(coverUrl)}
                style={{ display: 'inline-flex', alignItems: 'center', gap: 6, minHeight: 36, background: 'rgba(26,20,16,.6)', color: '#F7F2E8', border: '1px solid rgba(247,242,232,.4)', borderRadius: 999, padding: '6px 12px', fontSize: 'calc(12px * var(--lb-echelle, 1))', cursor: 'pointer' }}>
                <Icone nom="scan" taille={14} />{tv.v_recadrerBouton}
              </button>
            )}
            <label style={{ display: 'inline-flex', alignItems: 'center', gap: 6, background: 'rgba(26,20,16,.6)', color: '#F7F2E8', border: '1px solid rgba(247,242,232,.4)', borderRadius: 999, padding: '6px 12px', fontSize: 'calc(12px * var(--lb-echelle, 1))', cursor: uploadingCover ? 'wait' : 'pointer' }}>
              <Icone nom="appareil" taille={14} />{uploadingCover ? '…' : tv.v_couverture}
              <input type="file" accept="image/jpeg,image/png,image/webp" style={{ display: 'none' }} onChange={handleUploadCover} disabled={uploadingCover} />
            </label>
          </div>
        )}
      </Couverture>

      <div className="ov-pad">
        {/* Identité */}
        <div className="ov-id">
          <div className="ov-logo" style={{ position: 'relative', zIndex: 1, flex: 'none' }}>
            <div style={{ width: '100%', height: '100%', borderRadius: '50%', border: '4px solid var(--lb-bord, #F7F2E8)', overflow: 'hidden', background: 'var(--lb-accent, #C8431A)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
              {logoUrl
                // eslint-disable-next-line @next/next/no-img-element
                ? <img src={logoUrl} alt={org.nom} style={{ width: '100%', height: '100%', objectFit: 'cover', background: 'var(--lb-surface, #fff)' }} />
                : <span style={{ color: '#fff', fontWeight: 700, fontSize: 'calc(34px * var(--lb-echelle, 1))' }}>{getInitiales(org.nom)}</span>}
            </div>
            {isOwner && (
              <label title={tv.v_changerLogo} style={{ position: 'absolute', right: 0, bottom: 2, width: 30, height: 30, borderRadius: '50%', background: 'var(--lb-accent, #C8431A)', color: '#fff', border: '2px solid var(--lb-bord, #F7F2E8)', display: 'flex', alignItems: 'center', justifyContent: 'center', cursor: uploadingLogo ? 'wait' : 'pointer' }}>
                <Icone nom="appareil" taille={14} />
                <input type="file" accept="image/jpeg,image/png,image/webp" style={{ display: 'none' }} onChange={handleUploadLogo} disabled={uploadingLogo} />
              </label>
            )}
          </div>
          {/* Nom, badge et boutons commencent sous la couverture : seul le logo la chevauche (7 déc. 2026) */}
          <div className="ov-id-txt" style={{ flex: '1 1 200px', minWidth: 0, paddingBottom: 4 }}>
            {/* Nom et badge à l'échelle de Facebook (maquette validée le 7 déc. 2026) */}
            <h1 className="ov-nom">
              {org.nom}
              {org.verified && (
                <button type="button" onClick={() => setDisclaimerOuvert(!disclaimerOuvert)} aria-label={tv.verifie}
                  style={{ background: 'none', border: 'none', padding: 0, cursor: 'pointer', display: 'inline-flex' }}>
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src="/badge-verifie.svg" className="ov-badge" alt={tv.verifie} />
                </button>
              )}
            </h1>
            {org.slogan && <p className="ov-slogan">{org.slogan}</p>}
            <p className="ov-meta">
              {lieu && <span style={{ display: 'inline-flex', gap: 5, alignItems: 'center' }}><Icone nom="lieu" taille={15} />{lieu}</span>}
              <span style={{ display: 'inline-flex', gap: 5, alignItems: 'center' }}><Icone nom="date" taille={15} />{tv.v_nbAVenir.replace('{n}', nbAVenir.toLocaleString(locale))}</span>
              <span style={{ display: 'inline-flex', gap: 5, alignItems: 'center' }}><Icone nom="equipe" taille={15} />{accorder(nbFollowers, tv.v_nbAbonnes)}</span>
              {resumeAvis && resumeAvis.total > 0 && resumeAvis.moyenne !== null && (
                <a href="#avis" style={{ display: 'inline-flex', gap: 5, alignItems: 'center', color: 'inherit', textDecoration: 'none' }}>
                  <Etoiles note={resumeAvis.moyenne} taille={14} libelle={t.avisOrga.etoilesSur.replace('{n}', String(resumeAvis.moyenne))} />
                  <b style={{ color: 'var(--lb-texte, #1A1410)' }}>{resumeAvis.moyenne.toLocaleString(locale, { minimumFractionDigits: 1, maximumFractionDigits: 1 })}</b>
                  {t.avisOrga.nb.replace('{n}', resumeAvis.total.toLocaleString(locale))}
                </a>
              )}
            </p>
          </div>
          <div className="ov-id-act" style={{ display: 'flex', gap: 6, flexWrap: 'wrap', paddingBottom: 6 }}>
            {!peutGerer && (
              <button type="button" onClick={toggleSuivi} disabled={suiviLoading}
                style={suivi ? { ...bouton, borderColor: 'var(--lb-accent, #C8431A)', color: 'var(--lb-accent, #C8431A)' } : boutonPlein}>
                {suivi ? tv.suivi : tv.suivre}
              </button>
            )}
            <button type="button" onClick={partagerOrg} style={bouton}><Icone nom="partager" taille={15} />{lienCopie ? tv.v_lienCopie : tv.v_partager}</button>
            {org.email_contact && org.email_contact_verifie && <a href={`mailto:${org.email_contact}`} style={bouton} aria-label={tv.v_email}><Icone nom="email" taille={15} /></a>}
            {siteWeb && <a href={siteWeb} target="_blank" rel="noopener noreferrer" style={bouton} aria-label={tv.v_site}><Icone nom="globe" taille={15} /></a>}
          </div>
        </div>
        {org.verified && disclaimerOuvert && (
          <p style={{ color: 'var(--lb-doux, #5C4A3E)', fontSize: 'calc(12px * var(--lb-echelle, 1))', lineHeight: 1.5, margin: '10px 0 0', background: 'var(--lb-puce, #FBF1E6)', border: '1px solid var(--lb-bord, #EBD9C3)', borderRadius: 'calc(10px * var(--lb-rayon, 1))', padding: '8px 12px', maxWidth: 640 }}>
            {tv.verifie_disclaimer}
          </p>
        )}

        {/* Barre de gestion */}
        {peutGerer && (
          <div style={{ display: 'flex', gap: 6, alignItems: 'center', flexWrap: 'wrap', background: 'var(--lb-surface, #fff)', border: '1px solid var(--lb-bord, #E8E0D0)', borderRadius: 'calc(14px * var(--lb-rayon, 1))', padding: '10px 12px', marginTop: 16 }}>
            <span style={{ fontSize: 'calc(13px * var(--lb-echelle, 1))', color: 'var(--lb-doux, #8C5A40)', marginRight: 6 }}>{tv.v_tuGeres}</span>
            <Link href={`/ajouter?organisation_id=${org.id}&organisateur=${encodeURIComponent(org.nom)}`} style={boutonPlein}>+ {tv.v_ajouter}</Link>
            <Link href={`/organisation/${slug}/gerer`} style={bouton}><Icone nom="gerer" taille={15} />{t.organisation.gestion.gerer}</Link>
          </div>
        )}

        <div className="ov-corps" style={{ marginTop: 18 }}>
          {/* Colonne latérale */}
          <aside className="ov-aside l-carte-sombre" style={{ padding: 16 }}>
            {org.description && (
              <>
                <p style={{ margin: '0 0 6px', color: '#F7F2E8', fontWeight: 700, fontSize: 'calc(14px * var(--lb-echelle, 1))' }}>{tv.v_aPropos}</p>
                <p style={{ margin: '0 0 12px', fontSize: 'calc(14px * var(--lb-echelle, 1))', lineHeight: 1.6, whiteSpace: 'pre-line' }}>{org.description}</p>
              </>
            )}
            {categoriesOrg.length > 0 && (
              <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginBottom: 12 }}>
                {categoriesOrg.map(c => <span key={c} style={{ background: '#2A211B', color: '#E8865F', borderRadius: 999, padding: '4px 10px', fontSize: 'calc(12px * var(--lb-echelle, 1))', fontWeight: 700 }}>{c}</span>)}
              </div>
            )}
            {(org.telephone || (org.email_contact && org.email_contact_verifie) || siteWeb) && (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 8, marginBottom: 12, fontSize: 'calc(14px * var(--lb-echelle, 1))' }}>
                <p style={{ margin: 0, color: '#F7F2E8', fontWeight: 700 }}>{tv.v_contact}</p>
                {org.telephone && <a href={`tel:${org.telephone}`} style={{ color: '#E8DCCB', textDecoration: 'none', display: 'flex', gap: 8, alignItems: 'center' }}><Icone nom="appareil" taille={15} />{org.telephone}</a>}
                {org.email_contact && org.email_contact_verifie && <a href={`mailto:${org.email_contact}`} style={{ color: '#E8DCCB', textDecoration: 'none', display: 'flex', gap: 8, alignItems: 'center', wordBreak: 'break-all' }}><Icone nom="email" taille={15} />{org.email_contact}</a>}
                {siteWeb && <a href={siteWeb} target="_blank" rel="noopener noreferrer" style={{ color: '#E8DCCB', textDecoration: 'none', display: 'flex', gap: 8, alignItems: 'center', wordBreak: 'break-all' }}><Icone nom="globe" taille={15} />{siteWeb.replace(/^https?:\/\//, '').replace(/\/$/, '')}</a>}
              </div>
            )}
            <div style={{ display: 'flex', gap: 8, alignItems: 'center', marginBottom: 12 }}>
              <span style={{ fontSize: 'calc(12px * var(--lb-echelle, 1))', color: '#C9B79F' }}>{tv.v_partagerSur}</span>
              <span style={{ display: 'inline-flex', gap: 12, alignItems: 'center', background: 'var(--lb-fond, #F7F2E8)', borderRadius: 999, padding: '6px 12px' }}>
              <a href={urlWhatsappOrg} target="_blank" rel="noopener noreferrer" onClick={() => trackerPartage('whatsapp')} aria-label="WhatsApp" style={{ color: '#E8DCCB', display: 'inline-flex' }}><LogoReseau reseau="whatsapp" taille={18} /></a>
              <a href={urlFacebookOrg} target="_blank" rel="noopener noreferrer" onClick={() => trackerPartage('facebook')} aria-label="Facebook" style={{ color: '#E8DCCB', display: 'inline-flex' }}><LogoReseau reseau="facebook" taille={18} /></a>
              <a href={urlXOrg} target="_blank" rel="noopener noreferrer" onClick={() => trackerPartage('x')} aria-label="X" style={{ color: '#E8DCCB', display: 'inline-flex' }}><LogoReseau reseau="x" taille={18} /></a>
              </span>
            </div>
            <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap', borderTop: '1px solid #3A2E26', paddingTop: 10 }}>
              <button type="button" onClick={() => setModalSignalerOuvert(true)} style={lienDiscret}>{tv.v_signaler}</button>
              {!isOwner && <button type="button" onClick={() => setModalReclamerOuvert(true)} style={lienDiscret}>{tv.v_reclamer}</button>}
            </div>
          </aside>

          {/* Événements */}
          <section style={{ minWidth: 0 }}>
            <div role="tablist" style={{ display: 'flex', gap: 20, borderBottom: '1px solid var(--lb-bord, #E8E0D0)', marginBottom: 14 }}>
              {[false, true].map(passes => {
                const actif = passesOuvert === passes
                const n = passes ? nbPasses : nbAVenir
                return (
                  <button key={String(passes)} type="button" role="tab" aria-selected={actif} onClick={() => choisirOnglet(passes)}
                    style={{ background: 'none', border: 'none', borderBottom: actif ? '2px solid var(--lb-accent, #C8431A)' : '2px solid transparent', padding: '0 0 8px', fontSize: 'calc(15px * var(--lb-echelle, 1))', fontWeight: actif ? 700 : 400, color: actif ? 'var(--lb-texte, #1A1410)' : 'var(--lb-doux, #8C5A40)', cursor: 'pointer' }}>
                    {passes ? tv.v_passes : tv.v_aVenir} ({n.toLocaleString(locale)})
                  </button>
                )
              })}
            </div>
            {passesOuvert && passesLoading ? (
              <p style={{ color: 'var(--lb-doux, #8C5A40)', fontSize: 'calc(14px * var(--lb-echelle, 1))' }}>{tv.v_chargement}</p>
            ) : listeAffichee.length === 0 ? (
              <div className="l-carte" style={{ padding: '28px 16px', textAlign: 'center', color: 'var(--lb-doux, #8C5A40)', fontSize: 'calc(14px * var(--lb-echelle, 1))' }}>
                <div style={{ display: 'flex', justifyContent: 'center', marginBottom: 8 }}><Icone3D nom="calendrier" taille={56} anime /></div>
                {passesOuvert ? tv.v_aucunPasse : tv.aucun_evenement}
              </div>
            ) : (
              <div className="ov-grille">
                {listeAffichee.map(ev => {
                  const p = pastilleDate(ev.date_debut ?? ev.date)
                  return (
                    <Link key={ev.id} href={cheminEvenement(ev.id, ev.titre)} className={passesOuvert ? 'ov-carte passe' : 'ov-carte'}>
                      <div style={{ position: 'relative', height: 140, background: 'var(--lb-puce, #E9E1D2)' }}>
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img src={getEventImage(ev.image_url, ev.categorie || 'Autre')} alt="" loading="lazy" style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block', ...(ev.annule_at ? IMAGE_ANNULEE : {}) }} />
                        {ev.annule_at && <PastilleAnnule langue={langue} />}
                        {p && (
                          <span style={{ position: 'absolute', top: 8, left: 8, background: '#1A1410', color: '#F7F2E8', borderRadius: 'calc(8px * var(--lb-rayon, 1))', padding: '4px 8px', textAlign: 'center', fontSize: 'calc(10px * var(--lb-echelle, 1))', lineHeight: 1.2 }}>
                            {p.jour}<b style={{ display: 'block', fontSize: 'calc(17px * var(--lb-echelle, 1))' }}>{p.num}</b>{p.mois}
                          </span>
                        )}
                      </div>
                      <div style={{ padding: '10px 12px 12px' }}>
                        {ev.categorie && <span style={{ display: 'inline-block', background: 'var(--lb-puce, #F3E3D6)', color: 'var(--lb-doux, #8C3A18)', fontSize: 'calc(11px * var(--lb-echelle, 1))', fontWeight: 700, padding: '2px 8px', borderRadius: 'calc(10px * var(--lb-rayon, 1))', marginBottom: 6 }}>{ev.categorie}</span>}
                        <p style={{ margin: 0, fontSize: 'calc(15px * var(--lb-echelle, 1))', fontWeight: 700, lineHeight: 1.3, overflow: 'hidden', display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical', textDecoration: ev.annule_at ? 'line-through' : undefined }}>{ev.titre}</p>
                        {ev.lieu && <p style={{ margin: '4px 0 0', fontSize: 'calc(13px * var(--lb-echelle, 1))', color: 'var(--lb-doux, #8C5A40)', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{ev.lieu}</p>}
                      </div>
                    </Link>
                  )
                })}
              </div>
            )}
            <AvisOrganisation orgId={org.id} orgNom={org.nom} t={t.avisOrga} locale={locale} onResume={setResumeAvis} />
          </section>
        </div>
      </div>

      {modalSignalerOuvert && <ModalSignalerOrganisation organisationId={org.id} onClose={() => setModalSignalerOuvert(false)} />}
      {modalReclamerOuvert && <ModalReclamerOrganisation organisationId={org.id} onClose={() => setModalReclamerOuvert(false)} />}
    </main>
  )
}
