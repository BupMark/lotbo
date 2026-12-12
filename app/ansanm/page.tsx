'use client'

import { useEffect, useRef, useState } from 'react'
import CarteAnnonceAnsanm, { type ApercuEvenementAnnonce } from '../../components/CarteAnnonceAnsanm'
import CompteurAnime from '../../components/CompteurAnime'
import CarteFilAnsanm, { type PersonneFil } from '../../components/CarteFilAnsanm'
import { supabase } from '../../lib/supabase'
import { useLangue } from '../../lib/useLangue'
import { type Langue, getTraductions } from '../../lib/i18n'
import BadgeProgression, { PAS_ENCORE_BADGE } from '../../components/BadgeProgression'
import { selectionnerContexte } from '../../lib/contexteAnsanm'
import PodiumTop3 from '../../components/PodiumTop3'
import MenuLateralAnsanm from '../../components/MenuLateralAnsanm'
import { BADGES_CONTRIBUTEUR, BADGES_ORGANISATEUR } from '../../lib/badges'
import VillesSuiviesAnsanm from '../../components/VillesSuiviesAnsanm'
import FilSuivis from '../../components/social/FilSuivis'
import CampagnesAnsanm from '../../components/ansanm/CampagnesAnsanm'
import { normaliserVille } from '../../lib/normalisation'
import { CHAMPS_CREDIT, creditDepuisFiche, type CreditPhoto, type FicheCredit } from '../../lib/creditCommons'

interface StatsGlobales {
  total: number
  villes: number
  pays: number
}

interface EntreeFil {
  type: string
  ville: string | null
  count: number
  libelle: string
  highlight: boolean
  derniere_activite: string
  evenement_ids?: string[]
  celebration_ville?: boolean
  actuel?: boolean
  personnes?: PersonneFil[]
  details?: { palier: string | null, pays: string | null, nb_evenements: number | null }
}

interface ContextePayload {
  type: string
  nom: string
  date_debut: string | null
  date_fin: string | null
  heure_debut: string | null
  heure_fin: string | null
  mois_debut: number | null
  mois_fin: number | null
  priorite: number
  illustrations: string[]
  messages: Record<string, string>
}

const STYLE_PAR_TYPE: Record<string, { icone: string; couleur: string }> = {
  evenement_approuve: { icone: '🔴', couleur: '#C8431A' },
  badge_debloque: { icone: '🏅', couleur: '#D4A820' },
  palier_anciennete: { icone: '⭐', couleur: '#8C5A40' },
  anniversaire: { icone: '🎂', couleur: '#E88A9A' },
  nouveau_membre: { icone: '👋', couleur: '#2D9E6B' },
  objectif_enqueteur: { icone: '🎯', couleur: '#4A90D9' },
  ville_top_changee: { icone: '🏆', couleur: '#D4A820' },
}

export default function AnsanmPage() {
  const [isDesktop, setIsDesktop] = useState(false)
  const [enteteLarge, setEnteteLarge] = useState(false)
  const [videoEntete, setVideoEntete] = useState<string | null>(null)
  useEffect(() => {
    const large = window.matchMedia('(min-width: 900px)')
    const calme = window.matchMedia('(prefers-reduced-motion: reduce)')
    const choisir = () => {
      setEnteteLarge(large.matches)
      setVideoEntete(calme.matches ? null : large.matches ? '/ansanm/entete-large.mp4' : '/ansanm/entete-mobile.mp4')
    }
    choisir()
    large.addEventListener('change', choisir)
    calme.addEventListener('change', choisir)
    return () => { large.removeEventListener('change', choisir); calme.removeEventListener('change', choisir) }
  }, [])
  // Colonne latérale (ordinateur) : défile avec la page puis se fixe quand sa fin atteint
  // le bas de l'écran ; le fil continue de défiler (30 nov. 2026)
  const colonneRef = useRef<HTMLDivElement>(null)
  const [hautColonne, setHautColonne] = useState(24)
  useEffect(() => {
    const el = colonneRef.current
    if (!el || !isDesktop) return
    const calculer = () => setHautColonne(Math.min(24, window.innerHeight - el.offsetHeight - 24))
    calculer()
    const obs = new ResizeObserver(calculer)
    obs.observe(el)
    window.addEventListener('resize', calculer)
    return () => { obs.disconnect(); window.removeEventListener('resize', calculer) }
  }, [isDesktop])
  const { langue } = useLangue()
  const t = getTraductions(langue)

  // ── Bloc 1 — Aujourd'hui dans le monde (publique) ──
  const [enCours, setEnCours] = useState<{ evenements_du_jour: number; villes: number; pays: number } | null>(null)
  const [evenementDuJour, setEvenementDuJour] = useState<{
    id: string
    titre: string
    ville: string | null
    pays: string | null
    lieu: string | null
    image_url: string | null
    categorie: string | null
  } | null>(null)

  // ── Contexte dynamique (bandeau du haut, publique) ──
  const [contexteActif, setContexteActif] = useState<{ message: string; illustration: string | null } | null>(null)

  // ── Bloc 2 — À votre ville (géolocalisation locale) ──
  const [localisation, setLocalisation] = useState<{ ville: string; evenements_locaux: number } | null>(null)
  const [demandeGeoEnCours, setDemandeGeoEnCours] = useState(false)
  const [geoRefusee, setGeoRefusee] = useState(false)

  // ── Stats globales (publiques, pas d'auth requise) ──
  const [stats, setStats] = useState<StatsGlobales | null>(null)
  const [loadingStats, setLoadingStats] = useState(true)

  // ── Session ──
  const [userId, setUserId] = useState<string | null>(null)
  const [accessToken, setAccessToken] = useState<string | null>(null)
  const [loadingSession, setLoadingSession] = useState(true)

  // ── Progression personnelle ──
  const [nbContrib, setNbContrib] = useState(0)
  const [nbApprouves, setNbApprouves] = useState(0)
  const [loadingProgression, setLoadingProgression] = useState(true)

  // ── Toggle confidentialité ──
  const [visibleAnsanm, setVisibleAnsanm] = useState(true)
  const [savingToggle, setSavingToggle] = useState(false)

  // ── Fil d'activité communautaire ──
  const [filEvenements, setFilEvenements] = useState<EntreeFil[]>([])
  const [filAutres, setFilAutres] = useState<EntreeFil[]>([])
  // Cartes d'annonce (29 nov. 2026) : affiches des événements et photos des villes
  const [apercusEv, setApercusEv] = useState<Record<string, ApercuEvenementAnnonce>>({})
  const [photosVilles, setPhotosVilles] = useState<Record<string, string>>({})
  const [creditsVilles, setCreditsVilles] = useState<Record<string, CreditPhoto>>({})
  const [accordeonOuvert, setAccordeonOuvert] = useState(false)
  const [loadingFil, setLoadingFil] = useState(true)

  // ── Bloc 3 — Enquêteurs actifs ──
  const [enqueteursActifs, setEnqueteursActifs] = useState<{ id: string; nom_affichage: string; ville: string; zone_description: string | null; fiches_total: number; objectif_fiches: number; photo_url: string | null }[]>([])

  const [top3Classement, setTop3Classement] = useState<{ id: string; nom: string | null; photo_url: string | null; points_total: number; niveau: string }[]>([])

  useEffect(() => {
    const check = () => setIsDesktop(window.innerWidth >= 1024)
    check()
    window.addEventListener('resize', check)
    return () => window.removeEventListener('resize', check)
  }, [])

  // Bloc 1 — Aujourd'hui dans le monde
  useEffect(() => {
    fetch('/api/ansanm/en-cours').then(r => r.json()).then(setEnCours).catch(() => {})
  }, [])

  useEffect(() => {
    fetch('/api/ansanm/evenement-du-jour')
      .then(r => r.json())
      .then(d => setEvenementDuJour(d.evenement || null))
      .catch(() => {})
  }, [])

  useEffect(() => {
    const marquerVu = async () => {
      const maintenant = new Date().toISOString()
      const { data } = await supabase.auth.getSession()
      const uid = data.session?.user?.id

      if (uid) {
        await supabase.from('profiles').update({ last_seen_ansanm: maintenant }).eq('id', uid)
      } else {
        localStorage.setItem('lotbo_last_seen_ansanm', String(Date.now()))
      }
    }
    marquerVu()
  }, [])

  useEffect(() => {
    fetch('/api/classement')
      .then(r => r.json())
      .then(d => setTop3Classement((d.membres || []).slice(0, 3)))
      .catch(() => {})
  }, [])

  // Bloc 3 — Enquêteurs actifs
  useEffect(() => {
    fetch('/api/ansanm/enqueteurs-actifs').then(r => r.json()).then(d => setEnqueteursActifs(d.enqueteurs || [])).catch(() => {})
  }, [])

  // Stats globales
  useEffect(() => {
    fetch('/api/stats')
      .then(res => res.json())
      .then(data => setStats(data))
      .catch(() => {})
      .finally(() => setLoadingStats(false))
  }, [])

  // Contexte dynamique — refait la sélection si la langue se résout après le montage (useLangue async)
  useEffect(() => {
    fetch('/api/ansanm/contexte')
      .then(res => res.json())
      .then(data => setContexteActif(selectionnerContexte(data.contextes || [], langue)))
      .catch(() => {})
  }, [langue])

  // Session + données personnelles
  useEffect(() => {
    supabase.auth.getSession().then(async ({ data }) => {
      const session = data.session
      if (!session) {
        setLoadingSession(false)
        setLoadingProgression(false)
        setLoadingFil(false)
        return
      }

      setUserId(session.user.id)
      setAccessToken(session.access_token)
      setLoadingSession(false)

      // Progression — comptage direct des événements, même pattern que /profil
      const [{ count: nbContribCount }, { count: nbApprouvesCount }, { data: prof }] = await Promise.all([
        supabase.from('evenements').select('*', { count: 'exact', head: true })
          .eq('user_id', session.user.id).eq('soumis_en_tant_que', 'contributeur'),
        supabase.from('evenements').select('*', { count: 'exact', head: true })
          .eq('user_id', session.user.id).eq('statut', 'approuve'),
        supabase.from('profiles').select('visible_ansanm').eq('id', session.user.id).single(),
      ])
      setNbContrib(nbContribCount || 0)
      setNbApprouves(nbApprouvesCount || 0)
      setVisibleAnsanm(prof?.visible_ansanm ?? true)
      setLoadingProgression(false)

      setLoadingFil(false)
    })
  }, [])

  useEffect(() => {
    const entrees = filEvenements.filter(e => e.type === 'evenement_approuve').slice(0, 30)
    const ids = Array.from(new Set(entrees.flatMap(e => (e.evenement_ids || []).slice(0, 3))))
    const villes = Array.from(new Set([...entrees, ...filAutres.filter(e => e.type === 'ville_top_changee')]
      .map(e => e.ville).filter((v): v is string => !!v)))
    if (ids.length === 0 && villes.length === 0) return
    let annule = false
    Promise.all([
      ids.length ? supabase.from('evenements').select('id, image_url, categorie, image_focus_x, image_focus_y').in('id', ids).limit(200) : Promise.resolve({ data: [] }),
      // Le fil garde le nom saisi à l'approbation ; la fiche porte le nom normalisé → on cherche les deux
      villes.length ? supabase.from('villes_infos').select(`ville, image_url, ${CHAMPS_CREDIT}`).in('ville', Array.from(new Set(villes.flatMap(v => [v, normaliserVille(v)])))).not('image_url', 'is', null).limit(400) : Promise.resolve({ data: [] }),
    ]).then(([evs, vis]) => {
      if (annule) return
      const carteEv: Record<string, ApercuEvenementAnnonce> = {}
      for (const e of (evs.data || []) as ApercuEvenementAnnonce[]) carteEv[e.id] = e
      const carteVi: Record<string, string> = {}
      const parNom: Record<string, string> = {}
      const creditParNom: Record<string, CreditPhoto> = {}
      for (const v of (vis.data || []) as ({ ville: string, image_url: string } & FicheCredit)[]) {
        parNom[v.ville] = v.image_url
        const c = creditDepuisFiche(v.ville, v)
        if (c) creditParNom[v.ville] = c
      }
      const carteCr: Record<string, CreditPhoto> = {}
      for (const v of villes) {
        const img = parNom[v] ?? parNom[normaliserVille(v)]; if (img) carteVi[v] = img
        const cr = creditParNom[v] ?? creditParNom[normaliserVille(v)]; if (cr) carteCr[v] = cr
      }
      setApercusEv(carteEv)
      setPhotosVilles(carteVi)
      setCreditsVilles(carteCr)
    })
    return () => { annule = true }
  }, [filEvenements, filAutres])

  useEffect(() => {
    if (!accessToken) return
    setLoadingFil(true)
    fetch(`/api/activite-communautaire/fil?langue=${langue}`, {
      headers: { Authorization: `Bearer ${accessToken}` },
    })
      .then(r => r.json())
      .then(filData => {
        setFilEvenements(filData.fil_evenements || [])
        setFilAutres(filData.fil_autres || [])
      })
      .catch(() => {
        setFilEvenements([])
        setFilAutres([])
      })
      .finally(() => setLoadingFil(false))
  }, [accessToken, langue])

  const toggleVisibleAnsanm = async () => {
    if (!userId || savingToggle) return
    const nouveauEtat = !visibleAnsanm
    setVisibleAnsanm(nouveauEtat) // optimiste
    setSavingToggle(true)
    const { error } = await supabase.from('profiles').update({ visible_ansanm: nouveauEtat }).eq('id', userId)
    if (error) setVisibleAnsanm(!nouveauEtat) // rollback si échec
    setSavingToggle(false)
  }

  const activerPosition = () => {
    if (!navigator.geolocation) { setGeoRefusee(true); return }
    setDemandeGeoEnCours(true)
    navigator.geolocation.getCurrentPosition(
      async (position) => {
        try {
          const res = await fetch(`/api/ansanm/local?lat=${position.coords.latitude}&lng=${position.coords.longitude}`)
          const data = await res.json()
          if (data.ville) setLocalisation(data)
          else setGeoRefusee(true)
        } catch {
          setGeoRefusee(true)
        }
        setDemandeGeoEnCours(false)
      },
      () => { setGeoRefusee(true); setDemandeGeoEnCours(false) }
    )
  }

  const carte = {
    background: 'white', border: '1px solid #E8E0D0', borderRadius: 16, padding: 20, marginBottom: 16,
  }
  const badgesContributeurTraduits = BADGES_CONTRIBUTEUR.map(b => ({
    ...b,
    label: t.profil.badges.contributeur[b.id as keyof typeof t.profil.badges.contributeur]?.label ?? b.id,
    desc: t.profil.badges.contributeur[b.id as keyof typeof t.profil.badges.contributeur]?.desc,
  }))
  const badgesOrganisateurTraduits = BADGES_ORGANISATEUR.map(b => ({
    ...b,
    label: t.profil.badges.organisateur[b.id as keyof typeof t.profil.badges.organisateur]?.label ?? b.id,
    desc: t.profil.badges.organisateur[b.id as keyof typeof t.profil.badges.organisateur]?.desc,
  }))

  // Progression + classement : colonne latérale sur ordinateur, à leur place sur mobile (30 nov. 2026)
  const progressionEtClassement = (
    <>
                <div id="ansanm-progression">
                  {loadingProgression ? (
                    <div style={carte}>
                      <p style={{ color: '#8C5A40', fontSize: 13, textAlign: 'center', margin: 0 }}>{t.ansanm.chargementProgression}</p>
                    </div>
                  ) : (
                    <BadgeProgression
                      nbContrib={nbContrib}
                      nbApprouves={nbApprouves}
                      badgesContributeur={badgesContributeurTraduits}
                      badgesOrganisateur={badgesOrganisateurTraduits}
                      titreContributeur={(b) => `${t.ansanm.niveauActuel} — ${b ? `${b.emoji} ${b.label}` : PAS_ENCORE_BADGE[langue]}`}
                      titreOrganisateur={(b) => `${t.ansanm.organisateurTitre} — ${b ? `${b.emoji} ${b.label}` : PAS_ENCORE_BADGE[langue]}`}
                      labelProchainBadge={t.ansanm.prochainBadge}
                      compact
                      langue={langue}
                    />
                  )}
                </div>

                {top3Classement.length > 0 && (
                  <div id="ansanm-classement" style={{ marginTop: 16 }}>
                    <p style={{ color: '#C8431A', fontSize: 13, fontWeight: 'bold', marginBottom: 14 }}>{t.ansanm.top3Classement}</p>
                    <PodiumTop3 top3={top3Classement} isDesktop={false} langue={langue} />
                    <a href='/classement' style={{ color: '#C8431A', fontSize: 13, fontWeight: 'bold', textDecoration: 'none', marginTop: 8, display: 'inline-block' }}>{t.ansanm.voirClassementComplet}</a>
                  </div>
                )}
    </>
  )

  return (
    <main style={{ minHeight: '100dvh', background: '#F7F2E8', paddingBottom: 96 }}>
      <MenuLateralAnsanm />
      {/* En-tête (29 nov. 2026) : illustration de la communauté, animée sur mobile */}
      <header className="ans-hero">
        <style>{`
          .ans-hero{position:relative;height:300px;overflow:hidden;background:#2A1F18}
          .ans-hero video,.ans-hero img{position:absolute;inset:0;width:100%;height:100%;object-fit:cover;object-position:center 30%}
          .ans-hero-voile{position:absolute;inset:0;background:linear-gradient(180deg,rgba(26,20,16,.05) 25%,rgba(26,20,16,.85) 100%)}
          .ans-hero-txt{position:absolute;left:0;right:0;bottom:46px;text-align:center;color:#F7F2E8;padding:0 16px}
          .ans-hero-txt h1{font-family:Georgia,serif;font-style:italic;font-size:34px;font-weight:bold;margin:0;color:#F7F2E8}
          .ans-hero-txt p{font-size:14px;color:#E8DCCB;margin:4px 0 0}
          @media (min-width:900px){
            .ans-hero{height:380px}
            .ans-hero video,.ans-hero img{object-position:center 20%}
            .ans-hero-txt{bottom:64px}
            .ans-hero-txt h1{font-size:46px}
          }
        `}</style>
        {/* Vidéo d'en-tête (30 nov. 2026, motion design maison) : une seule chargée selon l'écran,
            aucune si l'appareil demande moins d'animations (image fixe à la place) */}
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={enteteLarge ? '/ansanm/entete-large.webp' : '/ansanm/entete-mobile.webp'} alt="" aria-hidden="true" />
        {videoEntete && <video key={videoEntete} src={videoEntete} poster={enteteLarge ? '/ansanm/entete-large.webp' : '/ansanm/entete-mobile.webp'} autoPlay muted loop playsInline preload="auto" aria-hidden="true" />}
        <div className="ans-hero-voile" />
        <div className="ans-hero-txt">
          <h1>{t.ansanm.titre}</h1>
          <p>{t.ansanm.sousTitre}</p>
        </div>
      </header>
      {/* Mêmes marges que la liste des événements : 12 px · 32 px (≥ 768) · 48 px (≥ 1280) */}
      <style>{`.ans-page{padding:0 12px 64px}@media (min-width:768px){.ans-page{padding:0 32px 64px}}@media (min-width:1280px){.ans-page{padding:0 48px 64px}}`}</style>
      <div className="ans-page">

        {/* Stats globales — carte qui chevauche le bas de l'en-tête */}
        <div id="ansanm-stats" style={{ ...carte, textAlign: 'center', position: 'relative', zIndex: 2, marginTop: isDesktop ? -46 : -34, maxWidth: 520, marginLeft: 'auto', marginRight: 'auto', boxShadow: '0 8px 24px rgba(26,20,16,0.12)' }}>
          {loadingStats ? (
            <p style={{ color: '#8C5A40', fontSize: 13, margin: 0 }}>{t.ansanm.chargementStats}</p>
          ) : stats ? (
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 8, maxWidth: 400, margin: '0 auto' }}>
              <div>
                <p style={{ fontSize: 20, fontWeight: 'bold', color: '#C8431A', margin: 0 }}><CompteurAnime valeur={stats.total} /></p>
                <p style={{ fontSize: 11, color: '#8C5A40', margin: 0 }}>{t.ansanm.evenements}</p>
              </div>
              <div>
                <p style={{ fontSize: 20, fontWeight: 'bold', color: '#C8431A', margin: 0 }}><CompteurAnime valeur={stats.villes} /></p>
                <p style={{ fontSize: 11, color: '#8C5A40', margin: 0 }}>{t.ansanm.villes}</p>
              </div>
              <div>
                <p style={{ fontSize: 20, fontWeight: 'bold', color: '#C8431A', margin: 0 }}><CompteurAnime valeur={stats.pays} /></p>
                <p style={{ fontSize: 11, color: '#8C5A40', margin: 0 }}>{t.ansanm.pays}</p>
              </div>
            </div>
          ) : (
            <p style={{ color: '#8C5A40', fontSize: 13, margin: 0 }}>{t.ansanm.statsIndisponibles}</p>
          )}
        </div>

        {/* Campagnes visuelles (n° 13, maquette validée le 7 déc. 2026) */}
        <CampagnesAnsanm langue={langue} t={t.ansanm.campagnes} large={isDesktop} villeVisiteur={localisation?.ville ?? null} userId={userId} />

        <div style={{
          display: isDesktop ? 'grid' : 'block',
          gridTemplateColumns: isDesktop ? '360px minmax(0, 1fr)' : undefined,
          gap: isDesktop ? 32 : 0,
          alignItems: 'start',
        }}>

          {/* ── COLONNE GAUCHE — Contexte + Aujourd'hui + Ville ── */}
          <div ref={colonneRef} style={{ minWidth: 0, position: isDesktop ? 'sticky' : 'static', top: isDesktop ? hautColonne : 'auto' }}>

            {/* Contexte dynamique */}
            {contexteActif && (
              <div style={{ borderRadius: 12, height: 160, marginBottom: 16, overflow: 'hidden', position: 'relative' }}>
                {contexteActif.illustration ? (
                  <img src={contexteActif.illustration} alt='' style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
                ) : (
                  <div style={{ background: 'rgba(200,67,26,0.1)', width: '100%', height: '100%', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                    <span style={{ fontSize: 48 }}>🌍</span>
                  </div>
                )}
                <div style={{ position: 'absolute', bottom: 0, left: 0, right: 0, background: 'linear-gradient(transparent, rgba(26,20,16,0.7))', padding: '24px 16px 12px' }}>
                  <p style={{ color: 'white', fontSize: 15, fontWeight: 500, textShadow: '0 1px 3px rgba(0,0,0,0.3)' }}>{contexteActif.message}</p>
                </div>
              </div>
            )}

            {/* Bloc 1 — Aujourd'hui dans le monde */}
            {enCours && (
              <div id="ansanm-autour-de-moi" style={{
                background: 'linear-gradient(135deg, #1A1410, #2C1810)',
                borderRadius: 12, padding: 20, marginBottom: 16,
                position: 'relative', overflow: 'hidden',
              }}>
                <style>{`
                  @keyframes lotboRadarSweep {
                    from { transform: rotate(0deg); }
                    to { transform: rotate(360deg); }
                  }
                  @keyframes lotboPinTwinkle {
                    0%, 100% { opacity: 0.2; transform: scale(0.8); }
                    50% { opacity: 1; transform: scale(1.2); }
                  }
                  .lotbo-radar-sweep {
                    animation: lotboRadarSweep 3s linear infinite;
                    transform-origin: center;
                  }
                  .lotbo-pin-twinkle { animation: lotboPinTwinkle 2.4s ease-in-out infinite; }
                `}</style>

                <div style={{ position: 'absolute', top: 10, right: 16, width: 60, height: 60, borderRadius: '50%', border: '1px solid rgba(200,67,26,0.25)' }}>
                  <div className="lotbo-radar-sweep" style={{
                    position: 'absolute', inset: 0, borderRadius: '50%',
                    background: 'conic-gradient(from 0deg, rgba(200,67,26,0.5), transparent 40%)',
                  }} />
                </div>

                <div className="lotbo-pin-twinkle" style={{ position: 'absolute', top: 30, left: 40, width: 5, height: 5, borderRadius: '50%', background: '#E88A5A', animationDelay: '0.4s' }} />
                <div className="lotbo-pin-twinkle" style={{ position: 'absolute', top: 55, left: 90, width: 5, height: 5, borderRadius: '50%', background: '#E88A5A', animationDelay: '1.2s' }} />
                <div className="lotbo-pin-twinkle" style={{ position: 'absolute', top: 20, left: 130, width: 5, height: 5, borderRadius: '50%', background: '#E88A5A', animationDelay: '0.8s' }} />

                <div style={{ position: 'relative', zIndex: 1 }}>
                  <p style={{ color: '#C8431A', fontSize: 13, fontWeight: 'bold', marginBottom: 8 }}>{t.ansanm.aujourdhuiMonde}</p>
                  <p style={{ color: 'white', fontSize: 15, marginBottom: 10 }}>
                    {enCours.evenements_du_jour} {t.ansanm.evenements} · {enCours.villes} {t.ansanm.villes} · {enCours.pays} {t.ansanm.pays}
                  </p>
                  <a href='/' style={{ color: '#C8431A', fontSize: 13, fontWeight: 'bold', textDecoration: 'none' }}>{t.ansanm.voirCarte}</a>
                </div>
              </div>
            )}

            {evenementDuJour && (
              <a
                href={`/evenement/${evenementDuJour.id}`}
                style={{
                  display: 'block', textDecoration: 'none',
                  background: 'white', border: '1px solid #E8E0D0', borderRadius: 12,
                  padding: 16, marginBottom: 16, overflow: 'hidden',
                }}
              >
                <p style={{ color: '#C8431A', fontSize: 13, fontWeight: 'bold', marginBottom: 10 }}>{t.ansanm.evenementDuJour}</p>
                <div style={{ display: 'flex', gap: 12, alignItems: 'center' }}>
                  {evenementDuJour.image_url && (
                    <img
                      src={evenementDuJour.image_url}
                      alt=""
                      style={{ width: 64, height: 64, borderRadius: 10, objectFit: 'cover', flexShrink: 0 }}
                    />
                  )}
                  <div style={{ minWidth: 0 }}>
                    <p style={{ color: '#1A1410', fontSize: 14, fontWeight: 'bold', marginBottom: 2, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                      {evenementDuJour.titre}
                    </p>
                    <p style={{ color: '#8C5A40', fontSize: 12 }}>
                      {evenementDuJour.ville}{evenementDuJour.pays ? `, ${evenementDuJour.pays}` : ''}
                    </p>
                  </div>
                </div>
              </a>
            )}

            {/* Bloc 2 — À votre ville */}
            {!localisation && !demandeGeoEnCours && (
              <div style={{ background: 'white', border: '1px solid #E8E0D0', borderRadius: 12, padding: 20, marginBottom: 16, textAlign: 'center' }}>
                <p style={{ color: '#1A1410', fontSize: 14, marginBottom: 12 }}>{t.ansanm.voirVotreVille}</p>
                <button onClick={activerPosition} style={{ background: '#C8431A', color: 'white', border: 'none', borderRadius: 8, padding: '10px 20px', fontSize: 13, fontWeight: 'bold', cursor: 'pointer' }}>
                  {t.ansanm.activerPosition}
                </button>
                {geoRefusee && <p style={{ color: '#8C5A40', fontSize: 12, marginTop: 10 }}>{t.ansanm.aideActiverPosition}</p>}
              </div>
            )}

            {demandeGeoEnCours && (
              <div style={{ background: 'white', border: '1px solid #E8E0D0', borderRadius: 12, padding: 20, marginBottom: 16, textAlign: 'center' }}>
                <p style={{ color: '#8C5A40', fontSize: 13 }}>{t.ansanm.localisationEnCours}</p>
              </div>
            )}

            {localisation && (
              <div style={{ background: 'white', border: '1px solid #E8E0D0', borderRadius: 12, padding: 20, marginBottom: 16 }}>
                <p style={{ color: '#1A1410', fontSize: 15, fontWeight: 500, marginBottom: 4 }}>📍 À {localisation.ville}</p>
                {localisation.evenements_locaux > 0 ? (
                  <>
                    <p style={{ color: '#8C5A40', fontSize: 13, marginBottom: 10 }}>{localisation.evenements_locaux} événement{localisation.evenements_locaux > 1 ? 's' : ''} aujourd'hui</p>
                    <a href={`/?ville=${encodeURIComponent(localisation.ville)}&date=today`} style={{ color: '#C8431A', fontSize: 13, fontWeight: 'bold', textDecoration: 'none' }}>{t.ansanm.voirEvenements}</a>
                  </>
                ) : (
                  <>
                    <p style={{ color: '#8C5A40', fontSize: 13, marginBottom: 10 }}>{t.ansanm.aucunEvenementAujourdhui}</p>
                    <a href='/ajouter' style={{ color: '#C8431A', fontSize: 13, fontWeight: 'bold', textDecoration: 'none' }}>{t.ansanm.connaisUnEvenement}</a>
                  </>
                )}
              </div>
            )}

            {isDesktop && userId && !loadingSession && (
              <div style={{ marginTop: 16 }}>{progressionEtClassement}</div>
            )}

          </div>

          {/* ── COLONNE DROITE — Toggle + Progression + Fil ── */}
          <div style={{ minWidth: 0 }}>

            {/* 2. Progression personnelle */}
            {loadingSession ? (
              <div style={carte}>
                <p style={{ color: '#8C5A40', fontSize: 13, textAlign: 'center', margin: 0 }}>{t.ansanm.chargement}</p>
              </div>
            ) : !userId ? (
              <div style={carte}>
                <p style={{ color: '#1A1410', fontSize: 14, textAlign: 'center', marginBottom: 12 }}>
                  {t.ansanm.connecteToiPourProgression}
                </p>
                <a href="/login" style={{ display: 'block', textAlign: 'center', background: '#C8431A', color: 'white', padding: '10px 16px', borderRadius: 999, fontSize: 13, fontWeight: 'bold', textDecoration: 'none' }}>
                  {t.ansanm.seConnecter}
                </a>
              </div>
            ) : (
              <>
                {/* Toggle visible_ansanm */}
                <div style={carte}>
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12 }}>
                    <div>
                      <p style={{ color: '#1A1410', fontSize: 13, fontWeight: 'bold', margin: 0 }}>{t.ansanm.apparaitreFil}</p>
                      <p style={{ color: '#8C5A40', fontSize: 11, marginTop: 4, marginBottom: 0 }}>{t.ansanm.resteAnonyme}</p>
                    </div>
                    <button
                      onClick={toggleVisibleAnsanm}
                      disabled={savingToggle}
                      aria-pressed={visibleAnsanm}
                      aria-label={t.ansanm.apparaitreFil}
                      style={{
                        flexShrink: 0, width: 46, height: 26, borderRadius: 999, border: 'none',
                        background: visibleAnsanm ? '#C8431A' : '#E8E0D0',
                        position: 'relative', cursor: savingToggle ? 'default' : 'pointer',
                        opacity: savingToggle ? 0.6 : 1, transition: 'background 0.2s ease',
                      }}
                    >
                      <span style={{
                        position: 'absolute', top: 3, left: visibleAnsanm ? 23 : 3,
                        width: 20, height: 20, borderRadius: '50%', background: 'white',
                        transition: 'left 0.2s ease', boxShadow: '0 1px 3px rgba(0,0,0,0.2)',
                      }} />
                    </button>
                  </div>
                </div>

                {!isDesktop && progressionEtClassement}

                {userId && <VillesSuiviesAnsanm userId={userId} />}

                {/* Bloc 3 — Enquêteurs actifs */}
                {enqueteursActifs.length > 0 && (
                  <div id="ansanm-enqueteurs" style={{ background: 'white', border: '1px solid #E8E0D0', borderRadius: 12, padding: 14, marginTop: 16 }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', marginBottom: 10 }}>
                      <p style={{ color: '#1A1410', fontSize: 14, fontWeight: 'bold', margin: 0 }}>{t.ansanm.enqueteursActifs}</p>
                      <a href='https://lotbo.app/enqueteurs' style={{ color: '#C8431A', fontSize: 12, fontWeight: 'bold', textDecoration: 'none' }}>{t.ansanm.voirTousEnqueteurs}</a>
                    </div>
                    <div style={{ display: 'flex', gap: 8, overflowX: 'auto', scrollSnapType: 'x mandatory', paddingBottom: 6, margin: '0 -4px', padding: '0 4px 6px' }}>
                      {enqueteursActifs.map(e => (
                        <div key={e.id} style={{ flex: '0 0 112px', scrollSnapAlign: 'start', background: '#FBF8F2', border: '1px solid #EBE2D4', borderRadius: 14, padding: '10px 8px', textAlign: 'center' }}>
                          {e.photo_url ? (
                            <img src={e.photo_url} alt='' style={{ width: 52, height: 52, borderRadius: '50%', objectFit: 'cover', display: 'block', margin: '0 auto 6px', border: '2px solid #F3E3D6' }} />
                          ) : (
                            <div style={{ width: 52, height: 52, borderRadius: '50%', background: '#F3E3D6', display: 'flex', alignItems: 'center', justifyContent: 'center', margin: '0 auto 6px', fontSize: 20 }}>👤</div>
                          )}
                          <p style={{ color: '#1A1410', fontSize: 12, fontWeight: 'bold', margin: 0, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{e.nom_affichage}</p>
                          <p style={{ color: '#8C5A40', fontSize: 11, margin: 0, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{e.ville}</p>
                          <div style={{ background: '#F1EBE1', borderRadius: 999, height: 4, marginTop: 6, overflow: 'hidden' }}>
                            <div style={{ background: '#C8431A', height: '100%', width: Math.min(100, (e.fiches_total / (e.objectif_fiches || 1)) * 100) + '%' }} />
                          </div>
                        </div>
                      ))}
                    </div>
                    <a href='https://app.lotbo.app/enqueteur/consentement' style={{ display: 'block', textAlign: 'center', border: '1px solid #C8431A', color: '#C8431A', borderRadius: 18, padding: '8px', fontSize: 13, fontWeight: 'bold', textDecoration: 'none', marginTop: 10 }}>{t.ansanm.devenirEnqueteur}</a>
                  </div>
                )}

                {/* N° 16 : activité des personnes suivies (interrupteur « social_leger ») */}
                <FilSuivis t={t} locale={langue === 'ht' ? 'fr' : langue} userId={userId} />

                {/* Fil d'activité communautaire */}
                <div id="ansanm-fil" style={carte}>
                  <h3 style={{ color: '#1A1410', fontSize: 14, fontWeight: 'bold', marginBottom: 14 }}>{t.ansanm.cePasseMoment}</h3>
                  {loadingFil ? (
                    <p style={{ color: '#8C5A40', fontSize: 13, textAlign: 'center', margin: 0 }}>{t.ansanm.chargementFil}</p>
                  ) : filEvenements.length === 0 && filAutres.length === 0 ? (
                    <p style={{ color: '#8C5A40', fontSize: 13, textAlign: 'center', margin: 0 }}>{t.ansanm.rienAAfficher}</p>
                  ) : (
                    <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                      {filEvenements.slice(0, accordeonOuvert ? undefined : 10).map((entree, i) => {
                        const ids = entree.evenement_ids || []
                        const href = ids.length === 1
                          ? `/evenement/${ids[0]}`
                          : ids.length > 1
                            ? `/?ville=${encodeURIComponent(entree.ville || '')}&date=${entree.derniere_activite.slice(0, 10)}`
                            : null

                        const contenuStyle = {
                          padding: '10px 12px', borderRadius: 10, fontSize: 13, color: '#1A1410',
                          background: entree.highlight ? 'rgba(200,67,26,0.08)' : 'rgba(26,20,16,0.02)',
                          border: entree.highlight ? '1px solid rgba(200,67,26,0.35)' : '1px solid #F0E8DC',
                          borderLeft: `4px solid ${STYLE_PAR_TYPE[entree.type]?.couleur || '#E8E0D0'}`,
                        }

                        if (entree.type === 'evenement_approuve') {
                          return (
                            <CarteAnnonceAnsanm
                              key={`${entree.type}-${entree.ville}-${i}`}
                              href={href}
                              ville={entree.ville}
                              nombre={Math.max(entree.count || ids.length || 1, 1)}
                              evenements={ids.slice(0, 3).map(id => apercusEv[id]).filter((e): e is ApercuEvenementAnnonce => !!e)}
                              photoVille={entree.ville ? photosVilles[entree.ville] ?? null : null}
                              creditPhoto={entree.ville ? creditsVilles[entree.ville] ?? null : null}
                              libellePhoto={t.villePage.creditPhoto}
                              textes={t.ansanm.annonce}
                            />
                          )
                        }

                        return href ? (
                          <a
                            key={`${entree.type}-${entree.ville}-${i}`}
                            href={href}
                            style={{ ...contenuStyle, textDecoration: 'none', display: 'block' }}
                          >
                            <span style={{ marginRight: 8 }}>{STYLE_PAR_TYPE[entree.type]?.icone || '•'}</span>{entree.libelle}
                          </a>
                        ) : (
                          <div
                            key={`${entree.type}-${entree.ville}-${i}`}
                            style={contenuStyle}
                          >
                            <span style={{ marginRight: 8 }}>{STYLE_PAR_TYPE[entree.type]?.icone || '•'}</span>{entree.libelle}
                          </div>
                        )
                      })}
                      {filEvenements.length > 10 && (
                        <button onClick={() => setAccordeonOuvert(!accordeonOuvert)} style={{ background: 'none', border: 'none', color: '#C8431A', fontSize: 13, fontWeight: 'bold', cursor: 'pointer', padding: '8px 0', textAlign: 'left' }}>
                          {accordeonOuvert ? t.ansanm.voirMoins : t.ansanm.voirPlus.replace('{n}', String(filEvenements.length - 10))}
                        </button>
                      )}
                      <div id="ansanm-paliers" />
                      {filAutres.map((entree, i) => (
                        <CarteFilAnsanm
                          key={`${entree.type}-${entree.ville}-${i}`}
                          entree={entree}
                          href={entree.celebration_ville && entree.ville ? `/ville/${encodeURIComponent(entree.ville)}${entree.actuel ? '?numero1=1' : ''}` : null}
                          photoVille={entree.ville ? photosVilles[entree.ville] ?? null : null}
                              creditPhoto={entree.ville ? creditsVilles[entree.ville] ?? null : null}
                              libellePhoto={t.villePage.creditPhoto}
                          textes={t.ansanm.fil}
                          locale={{ fr: 'fr-FR', en: 'en-GB', es: 'es-ES', pt: 'pt-BR', ht: 'fr-HT' }[langue]}
                        />
                      ))}
                    </div>
                  )}
                </div>
              </>
            )}

          </div>

        </div>

      </div>
    </main>
  )
}
