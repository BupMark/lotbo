'use client'

import { useCallback, useEffect, useRef, useState } from 'react'
import CarteAnnonceAnsanm, { type ApercuEvenementAnnonce } from '../../components/CarteAnnonceAnsanm'
import CompteurAnime from '../../components/CompteurAnime'
import CarteFilAnsanm, { type PersonneFil } from '../../components/CarteFilAnsanm'
import CartePartageAnsanm from '../../components/ansanm/CartePartageAnsanm'
import type { PartageFil, PublicPartage } from '../../lib/partagesAnsanm'
import { supabase } from '../../lib/supabase'
import { useLangue } from '../../lib/useLangue'
import { type Langue, getTraductions } from '../../lib/i18n'
import BadgeProgression, { PAS_ENCORE_BADGE } from '../../components/BadgeProgression'
import { selectionnerContexte } from '../../lib/contexteAnsanm'
import { fichierEntete, sceneDuJour, type SceneAnsanm } from '../../lib/sceneAnsanm'
import HeroNouvelAn, { useHeroNouvelAn } from '../../components/HeroNouvelAn'
import PodiumTop3 from '../../components/PodiumTop3'
import MenuLateralAnsanm from '../../components/MenuLateralAnsanm'
import { BADGES_CONTRIBUTEUR, BADGES_ORGANISATEUR } from '../../lib/badges'
import VillesSuiviesAnsanm from '../../components/VillesSuiviesAnsanm'
import FiltresAnsanm from '../../components/ansanm/FiltresAnsanm'
import SuggestionsProches from '../../components/ansanm/SuggestionsProches'
import CompteurAnsanm from '../../components/ansanm/CompteurAnsanm'
import ChoisirVille from '../../components/ansanm/ChoisirVille'
import { useSocialVisible } from '../../components/social/useSocialVisible'
import { CLE_FILTRE_ANSANM, FILTRES_ANSANM, compter, ilYa, ordonner, type AuteurAnnonce, type FiltreAnsanm } from '../../lib/filAnsanm'
import CampagnesAnsanm from '../../components/ansanm/CampagnesAnsanm'
import TourDuMonde, { type VilleEnCours } from '../../components/ansanm/TourDuMonde'
import CarteSoutenir from '../../components/soutien/CarteSoutenir'
import { normaliserVille } from '../../lib/normalisation'
import { CHAMPS_CREDIT, creditDepuisFiche, type CreditPhoto, type FicheCredit } from '../../lib/creditCommons'
import { animationsReduites, EVT_PREFERENCES_APPAREIL } from '../../lib/preferencesAppareil'
import { Icone } from '../../components/IconesEvenement'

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
  personnel?: boolean
  suivi?: boolean
  auteur?: AuteurAnnonce | null
  /** Carte partagée volontairement par un membre (palier ou « Je serai là », 19 déc. 2026) */
  partage?: PartageFil
}

const entreeDePartage = (p: PartageFil): EntreeFil => ({
  type: p.type === 'palier' ? 'partage_palier' : 'partage_serai_la',
  ville: p.evenement?.ville ?? null, count: 1, libelle: '', highlight: false,
  derniere_activite: p.created_at, personnel: p.mien, suivi: p.suivi, partage: p,
})

// Mise en page du fil (12 déc. 2026). Grand écran : 3 colonnes, les deux colonnes de côté font la hauteur
// de l'écran et défilent seules. Écran moyen : fil + 1 colonne (droite puis gauche).
// Langue → format de l'heure locale des villes du bandeau « Tour du monde »
const LOCALES_HEURE: Record<Langue, string> = { fr: 'fr-FR', en: 'en-GB', es: 'es-ES', pt: 'pt-BR', ht: 'fr-HT' }

const CSS_GRILLE = `
.ans-grille{display:block;margin-top:8px}
.ans-centre{min-width:0;display:flex;flex-direction:column;gap:14px}
.ans-centre>*{margin-bottom:0 !important}
.ans-flux{display:flex;flex-direction:column;gap:12px}
.ans-trier{margin:0;font-size:calc(12px * var(--lb-echelle, 1));color:var(--lb-doux, #8C5A40)}.ans-trier b{color:var(--lb-texte, #1A1410)}
.ans-vide{color:var(--lb-doux, #8C5A40);font-size:calc(13px * var(--lb-echelle, 1));text-align:center;margin:12px 0;background:var(--lb-surface, #fff);border:1px solid var(--lb-bord, #E8E0D0);border-radius:calc(16px * var(--lb-rayon, 1));padding:20px}
.ans-charge{cursor:pointer;display:flex;gap:8px;align-items:center;justify-content:center;color:var(--lb-doux, #8C5A40);font-size:calc(12px * var(--lb-echelle, 1));padding:10px 0 4px}
.ans-charge span{width:14px;height:14px;border-radius:50%;border:2px solid var(--lb-bord, #EADCCB);border-top-color:#C8431A;animation:ans-tourne .8s linear infinite}
@keyframes ans-tourne{to{transform:rotate(360deg)}}
.ans-inter{font-size:calc(11px * var(--lb-echelle, 1));font-weight:800;letter-spacing:.07em;text-transform:uppercase;color:var(--lb-doux, #8C5A40);margin:6px 4px -6px}
.ans-defil{display:flex;flex-direction:column;gap:14px}
.ans-defil>*{margin:0 !important}
@media (min-width:900px){
  .ans-grille{display:grid;grid-template-columns:minmax(0,1fr) 320px;gap:24px;align-items:start}
  .ans-cotes{grid-column:2;grid-row:1;position:sticky;top:16px;max-height:calc(100dvh - 112px);overflow-y:auto;overscroll-behavior:contain;scrollbar-width:thin;scrollbar-color:#D9C9B3 transparent;padding:2px 4px 16px 2px;display:flex;flex-direction:column;gap:14px}
  .ans-centre{grid-column:1;grid-row:1}
}
@media (min-width:1200px){
  .ans-grille.ans-large{grid-template-columns:280px minmax(0,1fr) 320px}
  .ans-large .ans-cotes{display:contents}
  .ans-large .ans-g,.ans-large .ans-d{position:sticky;top:16px;max-height:calc(100dvh - 112px);overflow-y:auto;overscroll-behavior:contain;scrollbar-width:thin;scrollbar-color:#D9C9B3 transparent;padding:2px 4px 16px 2px;grid-row:1}
  .ans-large .ans-g{grid-column:1}
  .ans-large .ans-d{grid-column:3}
  .ans-large .ans-centre{grid-column:2}
}
@media (prefers-reduced-motion:reduce){.ans-charge span{animation:none}}
`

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


export default function AnsanmPage() {
  const [isDesktop, setIsDesktop] = useState(false)
  const [enteteLarge, setEnteteLarge] = useState(false)
  const [videoEntete, setVideoEntete] = useState<string | null>(null)
  const [scene, setScene] = useState<SceneAnsanm | null>(null)
  const hero2027 = useHeroNouvelAn()
  useEffect(() => {
    const large = window.matchMedia('(min-width: 900px)')
    const calme = window.matchMedia('(prefers-reduced-motion: reduce)')
    const apercu = new URLSearchParams(window.location.search).get('scene')
    const choisir = () => {
      const fete = sceneDuJour(new Date(), apercu)
      setScene(fete)
      setEnteteLarge(large.matches)
      setVideoEntete(calme.matches || animationsReduites() ? null : fichierEntete(fete, large.matches, 'mp4'))
    }
    choisir()
    large.addEventListener('change', choisir)
    calme.addEventListener('change', choisir)
    window.addEventListener(EVT_PREFERENCES_APPAREIL, choisir)
    return () => { large.removeEventListener('change', choisir); calme.removeEventListener('change', choisir); window.removeEventListener(EVT_PREFERENCES_APPAREIL, choisir) }
  }, [])
  const { langue } = useLangue()
  const t = getTraductions(langue)

  // ── Bloc 1 — Aujourd'hui dans le monde (publique) ──
  const [enCours, setEnCours] = useState<{ evenements_du_jour: number; villes: number; pays: number; top_villes?: VilleEnCours[] } | null>(null)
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
  const [contexteActif, setContexteActif] = useState<{ message: string; illustration: string | null; nom: string } | null>(null)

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
  const [filPartages, setFilPartages] = useState<EntreeFil[]>([])
  // Cartes d'annonce (29 nov. 2026) : affiches des événements et photos des villes
  const [apercusEv, setApercusEv] = useState<Record<string, ApercuEvenementAnnonce>>({})
  const [photosVilles, setPhotosVilles] = useState<Record<string, string>>({})
  const [creditsVilles, setCreditsVilles] = useState<Record<string, CreditPhoto>>({})
  // Fil mélangé (12 déc. 2026) : filtre retenu, tirage au sort fait une fois par visite, défilement continu
  const [filtre, setFiltre] = useState<FiltreAnsanm>('tout')
  const [tirages, setTirages] = useState<Map<EntreeFil, number>>(new Map())
  const [maintenant, setMaintenant] = useState(0)
  const [nbVisibles, setNbVisibles] = useState(12)
  const sentinelle = useRef<HTMLDivElement>(null)
  const [format, setFormat] = useState<'mobile' | 'moyen' | 'large'>('mobile')
  const [mesVilles, setMesVilles] = useState<string[]>([])
  const [villesChargees, setVillesChargees] = useState(false)
  const [villesVersion, setVillesVersion] = useState(0)
  const socialVisible = useSocialVisible()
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
    fetch('/api/ansanm/en-cours').then(r => r.json()).then(d => { if (typeof d?.evenements_du_jour === 'number') setEnCours(d) }).catch(() => {})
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
    const entrees = filEvenements.filter(e => e.type === 'evenement_approuve').slice(0, 80)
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
        const evs: EntreeFil[] = filData.fil_evenements || []
        const autres: EntreeFil[] = filData.fil_autres || []
        setFilEvenements(evs)
        setFilAutres(autres)
        setTirages(prev => new Map([...prev, ...[...evs, ...autres].map(e => [e, Math.random()] as [EntreeFil, number])]))
        setMaintenant(Date.now())
      })
      .catch(() => {
        setFilEvenements([])
        setFilAutres([])
      })
      .finally(() => setLoadingFil(false))
  }, [accessToken, langue])

  // Partages volontaires (paliers, « Je serai là ») : seulement quand le social est ouvert
  useEffect(() => {
    if (!accessToken || !socialVisible) return
    let annule = false
    fetch('/api/ansanm/partages', { headers: { Authorization: `Bearer ${accessToken}` } })
      .then(r => r.ok ? r.json() as Promise<{ partages: PartageFil[] }> : { partages: [] })
      .then(d => {
        if (annule) return
        const entrees = (d.partages ?? []).map(entreeDePartage)
        setFilPartages(entrees)
        setTirages(prev => new Map([...prev, ...entrees.map(e => [e, Math.random()] as [EntreeFil, number])]))
        setMaintenant(m => m || Date.now())
      })
      .catch(() => {})
    return () => { annule = true }
  }, [accessToken, socialVisible])

  const partageRetire = useCallback((id: string) => {
    setFilPartages(liste => liste.filter(e => e.partage?.id !== id))
  }, [])
  // Public changé depuis le menu ··· : retenu à part pour garder la place de la carte dans le fil
  const [publicsModifies, setPublicsModifies] = useState<Record<string, PublicPartage>>({})
  const partagePublic = useCallback((id: string, pub: PublicPartage) => {
    setPublicsModifies(m => ({ ...m, [id]: pub }))
  }, [])

  useEffect(() => {
    const moyen = window.matchMedia('(min-width: 900px)')
    const large = window.matchMedia('(min-width: 1200px)')
    const choisir = () => setFormat(large.matches ? 'large' : moyen.matches ? 'moyen' : 'mobile')
    const depart = setTimeout(() => {
      choisir()
      const memo = localStorage.getItem(CLE_FILTRE_ANSANM)
      if (memo && (FILTRES_ANSANM as string[]).includes(memo)) setFiltre(memo as FiltreAnsanm)
    }, 0)
    moyen.addEventListener('change', choisir)
    large.addEventListener('change', choisir)
    return () => { clearTimeout(depart); moyen.removeEventListener('change', choisir); large.removeEventListener('change', choisir) }
  }, [])

  useEffect(() => {
    if (!userId) return
    supabase.from('villes_suivies').select('ville').eq('user_id', userId).order('created_at', { ascending: false }).limit(50)
      .then(({ data }) => {
        setMesVilles(((data ?? []) as { ville: string }[]).map(v => v.ville))
        setVillesChargees(true)
      })
  }, [userId, villesVersion])

  const chargerPlus = useCallback(() => setNbVisibles(n => n + 10), [])

  const choisirFiltre = useCallback((f: FiltreAnsanm) => {
    setFiltre(f)
    setNbVisibles(12)
    try { localStorage.setItem(CLE_FILTRE_ANSANM, f) } catch { /* sans effet */ }
    const fil = document.getElementById('ansanm-fil')
    if (fil && fil.getBoundingClientRect().top < 0) fil.scrollIntoView({ block: 'start' })
  }, [])

  const villeChoisie = useCallback((ville: string) => {
    setMesVilles(v => [ville, ...v])
    setVillesVersion(n => n + 1)
  }, [])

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
    background: 'var(--lb-surface, #FFFFFF)', border: '1px solid var(--lb-bord, #E8E0D0)', borderRadius: 'calc(16px * var(--lb-rayon, 1))', padding: 20, marginBottom: 16,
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

  const tn = t.ansanm.nouveauFil
  const tous = [...filEvenements, ...filAutres, ...(socialVisible ? filPartages : [])]
  const comptes = compter(tous)
  const filOrdonne = ordonner(tous, filtre === 'suivis' && !socialVisible ? 'tout' : filtre, maintenant, [...mesVilles, ...(localisation ? [localisation.ville] : [])], tirages)

  // Défilement continu : 10 cartes de plus quand le bas du fil approche.
  // La sentinelle peut apparaître après coup (partages arrivés après le fil) :
  // l'effet dépend donc aussi de sa présence, sinon elle tournerait sans fin (21 déc. 2026).
  const resteACharger = !loadingFil && nbVisibles < filOrdonne.length
  useEffect(() => {
    const el = sentinelle.current
    if (!el || !resteACharger) return
    const obs = new IntersectionObserver(e => { if (e[0]?.isIntersecting) chargerPlus() }, { rootMargin: '600px 0px' })
    obs.observe(el)
    return () => obs.disconnect()
  }, [nbVisibles, loadingFil, filtre, format, resteACharger, chargerPlus])

  const doitChoisirVille = !!userId && villesChargees && mesVilles.length === 0 && !localisation
  const villeRef = localisation?.ville ?? mesVilles[0] ?? null
  const blocSuggestions = (forme: 'liste' | 'rangee') => (
    <SuggestionsProches ville={villeRef} userId={userId} textes={tn.suggestions} forme={forme} libelleVerifie={t.social.verifie.libelle} />
  )
  const cleEntree = (e: EntreeFil, i: number) => e.partage ? `partage-${e.partage.id}` : `${e.type}-${e.ville}-${e.derniere_activite}-${e.auteur?.id ?? ''}-${i}`
  const rendreEntree = (entree: EntreeFil) => {
    if (entree.partage) {
      return (
        <CartePartageAnsanm partage={{ ...entree.partage, public: publicsModifies[entree.partage.id] ?? entree.partage.public }} langue={langue} t={t.social}
          quand={maintenant ? ilYa(entree.derniere_activite, maintenant, langue) : null}
          onRetire={partageRetire} onPublic={partagePublic} />
      )
    }
    if (entree.type === 'evenement_approuve') {
      const ids = entree.evenement_ids || []
      const href = ids.length === 1
        ? `/evenement/${ids[0]}`
        : ids.length > 1 ? `/?ville=${encodeURIComponent(entree.ville || '')}&date=${entree.derniere_activite.slice(0, 10)}` : null
      return (
        <CarteAnnonceAnsanm
          href={href}
          ville={entree.ville}
          nombre={Math.max(entree.count || ids.length || 1, 1)}
          evenements={ids.slice(0, 3).map(id => apercusEv[id]).filter((e): e is ApercuEvenementAnnonce => !!e)}
          photoVille={entree.ville ? photosVilles[entree.ville] ?? null : null}
          creditPhoto={entree.ville ? creditsVilles[entree.ville] ?? null : null}
          libellePhoto={t.villePage.creditPhoto}
          textes={t.ansanm.annonce}
          libelleVerifie={t.social.verifie.libelle}
          quand={maintenant ? ilYa(entree.derniere_activite, maintenant, langue) : null}
          auteur={entree.personnel ? entree.auteur ?? null : null}
        />
      )
    }
    return (
      <CarteFilAnsanm
        entree={entree}
        href={(entree.celebration_ville || entree.type === 'premier_en_ville') && entree.ville ? `/ville/${encodeURIComponent(entree.ville)}${entree.celebration_ville && entree.actuel ? '?numero1=1' : ''}` : null}
        photoVille={entree.ville ? photosVilles[entree.ville] ?? null : null}
        creditPhoto={entree.ville ? creditsVilles[entree.ville] ?? null : null}
        libellePhoto={t.villePage.creditPhoto}
        textes={t.ansanm.fil}
        locale={{ fr: 'fr-FR', en: 'en-GB', es: 'es-ES', pt: 'pt-BR', ht: 'fr-HT' }[langue]}
      />
    )
  }

  // Blocs des colonnes de côté (glissés dans le fil sur téléphone)
  const blocProgression = (
    <>
                <div id="ansanm-progression">
                  {loadingProgression ? (
                    <div style={carte}>
                      <p style={{ color: 'var(--lb-doux, #8C5A40)', fontSize: 'calc(13px * var(--lb-echelle, 1))', textAlign: 'center', margin: 0 }}>{t.ansanm.chargementProgression}</p>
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

    </>
  )
  const blocClassement = (
    <>
                {top3Classement.length > 0 && (
                  <div id="ansanm-classement" style={{ marginTop: 16 }}>
                    <p style={{ color: 'var(--lb-accent, #C8431A)', fontSize: 'calc(13px * var(--lb-echelle, 1))', fontWeight: 'bold', marginBottom: 14 }}>{t.ansanm.top3Classement}</p>
                    <PodiumTop3 top3={top3Classement} isDesktop={false} langue={langue} lienMembre={id => socialVisible ? `/membre/${id}` : undefined} />
                    <a href='/classement' style={{ color: 'var(--lb-accent, #C8431A)', fontSize: 'calc(13px * var(--lb-echelle, 1))', fontWeight: 'bold', textDecoration: 'none', marginTop: 8, display: 'inline-block' }}>{t.ansanm.voirClassementComplet}</a>
                  </div>
                )}
    </>
  )
  const blocMoi = loadingSession ? null : !userId ? (
              <div style={carte}>
                <p style={{ color: 'var(--lb-texte, #1A1410)', fontSize: 'calc(14px * var(--lb-echelle, 1))', textAlign: 'center', marginBottom: 12 }}>
                  {t.ansanm.connecteToiPourProgression}
                </p>
                <a href="/login" style={{ display: 'block', textAlign: 'center', background: 'var(--lb-accent, #C8431A)', color: 'white', padding: '10px 16px', borderRadius: 999, fontSize: 'calc(13px * var(--lb-echelle, 1))', fontWeight: 'bold', textDecoration: 'none' }}>
                  {t.ansanm.seConnecter}
                </a>
              </div>
  ) : (
    <>
      {blocProgression}
                {/* Toggle visible_ansanm */}
                <div style={carte}>
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12 }}>
                    <div>
                      <p style={{ color: 'var(--lb-texte, #1A1410)', fontSize: 'calc(13px * var(--lb-echelle, 1))', fontWeight: 'bold', margin: 0 }}>{t.ansanm.apparaitreFil}</p>
                      <p style={{ color: 'var(--lb-doux, #8C5A40)', fontSize: 'calc(11px * var(--lb-echelle, 1))', marginTop: 4, marginBottom: 0 }}>{t.ansanm.resteAnonyme}</p>
                    </div>
                    <button
                      onClick={toggleVisibleAnsanm}
                      disabled={savingToggle}
                      aria-pressed={visibleAnsanm}
                      aria-label={t.ansanm.apparaitreFil}
                      style={{
                        flexShrink: 0, width: 46, height: 26, borderRadius: 999, border: 'none',
                        background: visibleAnsanm ? 'var(--lb-accent, #C8431A)' : 'var(--lb-puce, #E8E0D0)',
                        position: 'relative', cursor: savingToggle ? 'default' : 'pointer',
                        opacity: savingToggle ? 0.6 : 1, transition: 'background 0.2s ease',
                      }}
                    >
                      <span style={{
                        position: 'absolute', top: 3, left: visibleAnsanm ? 23 : 3,
                        width: 20, height: 20, borderRadius: '50%', background: 'var(--lb-surface, #FFFFFF)',
                        transition: 'left 0.2s ease', boxShadow: '0 1px 3px rgba(0,0,0,0.2)',
                      }} />
                    </button>
                  </div>
                </div>

    </>
  )
  // Jour de fête : la scène est déjà dans l'en-tête, le bandeau prend la photo de la communauté à la place
  const illustrationBandeau = scene && contexteActif?.nom.replace(/_\d{4}$/, '') === scene.contexte
    ? fichierEntete(null, true, 'webp')
    : contexteActif?.illustration
  const blocContexte = (
    <>
            {/* Contexte dynamique */}
            {contexteActif && (
              <div style={{ borderRadius: 'calc(12px * var(--lb-rayon, 1))', height: 160, marginBottom: 16, overflow: 'hidden', position: 'relative' }}>
                {illustrationBandeau ? (
                  <img src={illustrationBandeau} alt='' style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
                ) : (
                  <div style={{ background: 'color-mix(in srgb, var(--lb-accent, #C8431A) 10%, transparent)', width: '100%', height: '100%', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                    <span style={{ fontSize: 'calc(48px * var(--lb-echelle, 1))' }}><Icone nom="globe" taille={48} /></span>
                  </div>
                )}
                <div style={{ position: 'absolute', bottom: 0, left: 0, right: 0, background: 'linear-gradient(transparent, rgba(26,20,16,0.7))', padding: '24px 16px 12px' }}>
                  <p style={{ color: 'white', fontSize: 'calc(15px * var(--lb-echelle, 1))', fontWeight: 500, textShadow: '0 1px 3px rgba(0,0,0,0.3)' }}>{contexteActif.message}</p>
                </div>
              </div>
            )}

    </>
  )
  const blocEnCours = (
    <>
            {/* Bloc 1 — Aujourd'hui dans le monde : « Tour du monde » (maquette validée le 19 déc. 2026) */}
            {enCours && (
              <TourDuMonde
                evenements={enCours.evenements_du_jour}
                villes={enCours.villes}
                pays={enCours.pays}
                topVilles={enCours.top_villes ?? []}
                textes={t.ansanm.tourDuMonde}
                locale={LOCALES_HEURE[langue]}
              />
            )}

    </>
  )
  const blocEvenementDuJour = (
    <>
            {evenementDuJour && (
              <a
                href={`/evenement/${evenementDuJour.id}`}
                style={{
                  display: 'block', textDecoration: 'none',
                  background: 'var(--lb-surface, #FFFFFF)', border: '1px solid var(--lb-bord, #E8E0D0)', borderRadius: 'calc(12px * var(--lb-rayon, 1))',
                  padding: 16, marginBottom: 16, overflow: 'hidden',
                }}
              >
                <p style={{ color: 'var(--lb-accent, #C8431A)', fontSize: 'calc(13px * var(--lb-echelle, 1))', fontWeight: 'bold', marginBottom: 10 }}>{t.ansanm.evenementDuJour}</p>
                <div style={{ display: 'flex', gap: 12, alignItems: 'center' }}>
                  {evenementDuJour.image_url && (
                    <img
                      src={evenementDuJour.image_url}
                      alt=""
                      style={{ width: 64, height: 64, borderRadius: 'calc(10px * var(--lb-rayon, 1))', objectFit: 'cover', flexShrink: 0 }}
                    />
                  )}
                  <div style={{ minWidth: 0 }}>
                    <p style={{ color: 'var(--lb-texte, #1A1410)', fontSize: 'calc(14px * var(--lb-echelle, 1))', fontWeight: 'bold', marginBottom: 2, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                      {evenementDuJour.titre}
                    </p>
                    <p style={{ color: 'var(--lb-doux, #8C5A40)', fontSize: 'calc(12px * var(--lb-echelle, 1))' }}>
                      {evenementDuJour.ville}{evenementDuJour.pays ? `, ${evenementDuJour.pays}` : ''}
                    </p>
                  </div>
                </div>
              </a>
            )}

    </>
  )
  const blocEnqueteurs = (
    <>
                {/* Bloc 3 — Enquêteurs actifs */}
                {enqueteursActifs.length > 0 && (
                  <div id="ansanm-enqueteurs" style={{ background: 'var(--lb-surface, #FFFFFF)', border: '1px solid var(--lb-bord, #E8E0D0)', borderRadius: 'calc(12px * var(--lb-rayon, 1))', padding: 14, marginTop: 16 }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', marginBottom: 10 }}>
                      <p style={{ color: 'var(--lb-texte, #1A1410)', fontSize: 'calc(14px * var(--lb-echelle, 1))', fontWeight: 'bold', margin: 0 }}>{t.ansanm.enqueteursActifs}</p>
                      <a href='https://lotbo.app/enqueteurs' style={{ color: 'var(--lb-accent, #C8431A)', fontSize: 'calc(12px * var(--lb-echelle, 1))', fontWeight: 'bold', textDecoration: 'none' }}>{t.ansanm.voirTousEnqueteurs}</a>
                    </div>
                    <div style={{ display: 'flex', gap: 8, overflowX: 'auto', scrollSnapType: 'x mandatory', paddingBottom: 6, margin: '0 -4px', padding: '0 4px 6px' }}>
                      {enqueteursActifs.map(e => (
                        <div key={e.id} style={{ flex: '0 0 112px', scrollSnapAlign: 'start', background: 'var(--lb-puce, #FBF8F2)', border: '1px solid var(--lb-bord, #EBE2D4)', borderRadius: 'calc(14px * var(--lb-rayon, 1))', padding: '10px 8px', textAlign: 'center' }}>
                          {e.photo_url ? (
                            <img src={e.photo_url} alt='' style={{ width: 52, height: 52, borderRadius: '50%', objectFit: 'cover', display: 'block', margin: '0 auto 6px', border: '2px solid var(--lb-bord, #F3E3D6)' }} />
                          ) : (
                            <div style={{ width: 52, height: 52, borderRadius: '50%', background: 'var(--lb-puce, #F3E3D6)', display: 'flex', alignItems: 'center', justifyContent: 'center', margin: '0 auto 6px', fontSize: 'calc(20px * var(--lb-echelle, 1))' }}><Icone nom="organisateur" taille={20} /></div>
                          )}
                          <p style={{ color: 'var(--lb-texte, #1A1410)', fontSize: 'calc(12px * var(--lb-echelle, 1))', fontWeight: 'bold', margin: 0, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{e.nom_affichage}</p>
                          <p style={{ color: 'var(--lb-doux, #8C5A40)', fontSize: 'calc(11px * var(--lb-echelle, 1))', margin: 0, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{e.ville}</p>
                          <div style={{ background: 'var(--lb-puce, #F1EBE1)', borderRadius: 999, height: 4, marginTop: 6, overflow: 'hidden' }}>
                            <div style={{ background: 'var(--lb-accent, #C8431A)', height: '100%', width: Math.min(100, (e.fiches_total / (e.objectif_fiches || 1)) * 100) + '%' }} />
                          </div>
                        </div>
                      ))}
                    </div>
                    <a href='https://app.lotbo.app/enqueteur/consentement' style={{ display: 'block', textAlign: 'center', border: '1px solid var(--lb-accent, #C8431A)', color: 'var(--lb-accent, #C8431A)', borderRadius: 'calc(18px * var(--lb-rayon, 1))', padding: '8px', fontSize: 'calc(13px * var(--lb-echelle, 1))', fontWeight: 'bold', textDecoration: 'none', marginTop: 10 }}>{t.ansanm.devenirEnqueteur}</a>
                  </div>
                )}

    </>
  )
  const blocVilles = (
    <>
      {userId && <VillesSuiviesAnsanm key={villesVersion} userId={userId} />}
            {/* Bloc 2 — À votre ville */}
            {!localisation && !demandeGeoEnCours && (
              <div style={{ background: 'var(--lb-surface, #FFFFFF)', border: '1px solid var(--lb-bord, #E8E0D0)', borderRadius: 'calc(12px * var(--lb-rayon, 1))', padding: 20, marginBottom: 16, textAlign: 'center' }}>
                <p style={{ color: 'var(--lb-texte, #1A1410)', fontSize: 'calc(14px * var(--lb-echelle, 1))', marginBottom: 12 }}>{t.ansanm.voirVotreVille}</p>
                <button onClick={activerPosition} style={{ background: 'var(--lb-accent, #C8431A)', color: 'white', border: 'none', borderRadius: 'calc(8px * var(--lb-rayon, 1))', padding: '10px 20px', fontSize: 'calc(13px * var(--lb-echelle, 1))', fontWeight: 'bold', cursor: 'pointer' }}>
                  {t.ansanm.activerPosition}
                </button>
                {geoRefusee && <p style={{ color: 'var(--lb-doux, #8C5A40)', fontSize: 'calc(12px * var(--lb-echelle, 1))', marginTop: 10 }}>{t.ansanm.aideActiverPosition}</p>}
              </div>
            )}

            {demandeGeoEnCours && (
              <div style={{ background: 'var(--lb-surface, #FFFFFF)', border: '1px solid var(--lb-bord, #E8E0D0)', borderRadius: 'calc(12px * var(--lb-rayon, 1))', padding: 20, marginBottom: 16, textAlign: 'center' }}>
                <p style={{ color: 'var(--lb-doux, #8C5A40)', fontSize: 'calc(13px * var(--lb-echelle, 1))' }}>{t.ansanm.localisationEnCours}</p>
              </div>
            )}

            {localisation && (
              <div style={{ background: 'var(--lb-surface, #FFFFFF)', border: '1px solid var(--lb-bord, #E8E0D0)', borderRadius: 'calc(12px * var(--lb-rayon, 1))', padding: 20, marginBottom: 16 }}>
                <p style={{ color: 'var(--lb-texte, #1A1410)', fontSize: 'calc(15px * var(--lb-echelle, 1))', fontWeight: 500, marginBottom: 4 }}><Icone nom="lieu" taille={15} />{' '}À {localisation.ville}</p>
                {localisation.evenements_locaux > 0 ? (
                  <>
                    <p style={{ color: 'var(--lb-doux, #8C5A40)', fontSize: 'calc(13px * var(--lb-echelle, 1))', marginBottom: 10 }}>{localisation.evenements_locaux} événement{localisation.evenements_locaux > 1 ? 's' : ''} aujourd'hui</p>
                    <a href={`/?ville=${encodeURIComponent(localisation.ville)}&date=today`} style={{ color: 'var(--lb-accent, #C8431A)', fontSize: 'calc(13px * var(--lb-echelle, 1))', fontWeight: 'bold', textDecoration: 'none' }}>{t.ansanm.voirEvenements}</a>
                  </>
                ) : (
                  <>
                    <p style={{ color: 'var(--lb-doux, #8C5A40)', fontSize: 'calc(13px * var(--lb-echelle, 1))', marginBottom: 10 }}>{t.ansanm.aucunEvenementAujourdhui}</p>
                    <a href='/ajouter' style={{ color: 'var(--lb-accent, #C8431A)', fontSize: 'calc(13px * var(--lb-echelle, 1))', fontWeight: 'bold', textDecoration: 'none' }}>{t.ansanm.connaisUnEvenement}</a>
                  </>
                )}
              </div>
            )}

    </>
  )
  // Téléphone : encarts glissés dans le fil (avant la carte n° i)
  const encartsMobile: React.ReactNode[] = []
  encartsMobile[3] = blocSuggestions('rangee')
  encartsMobile[7] = evenementDuJour ? blocEvenementDuJour : null
  encartsMobile[12] = top3Classement.length > 0 ? blocClassement : null
  encartsMobile[17] = enqueteursActifs.length > 0 ? blocEnqueteurs : null
  encartsMobile[22] = blocVilles
  // Soutenir LOTBO (13 déc. 2026) : carte discrète, refermable 90 jours, seulement dans un navigateur
  const blocSoutien = <CarteSoutenir variante="ansanm" langue={langue} t={t.soutien} />
  encartsMobile[10] = blocSoutien

  return (
    <main style={{ minHeight: '100dvh', background: 'var(--lb-fond, #F7F2E8)', paddingBottom: 96 }}>
      <MenuLateralAnsanm />
      {/* En-tête (29 nov. 2026) : illustration de la communauté, animée sur mobile */}
      <header className={hero2027 ? 'ans-hero ans-hero-2027' : 'ans-hero'}>
        <style>{`
          .ans-hero{position:relative;height:300px;overflow:hidden;background:#2A1F18}
          .ans-hero video,.ans-hero img{position:absolute;inset:0;width:100%;height:100%;object-fit:cover;object-position:center 30%}
          .ans-hero-voile{position:absolute;inset:0;background:linear-gradient(180deg,rgba(26,20,16,.05) 25%,rgba(26,20,16,.85) 100%)}
          .ans-hero-voile-scene{background:linear-gradient(180deg,rgba(26,20,16,0) 30%,rgba(26,20,16,.52) 62%,rgba(26,20,16,.9) 100%)}
          .ans-hero-txt{position:absolute;left:0;right:0;bottom:58px;text-align:center;color:#F7F2E8;padding:0 16px}
          .ans-hero-txt h1{font-family:Georgia,serif;font-style:italic;font-size:calc(40px * var(--lb-echelle, 1));font-weight:bold;margin:0;color:#F7F2E8;line-height:1;text-shadow:0 2px 12px rgba(0,0,0,.35)}
          .ans-hero-txt p{font-size:calc(15px * var(--lb-echelle, 1));font-weight:500;font-style:italic;color:#F7F2E8;margin:0}
          .ans-hero-txt p em{color:#E9C85A;font-weight:700}
          .ans-hero-trait{display:block;width:150px;height:6px;margin:4px auto 6px;background:linear-gradient(90deg,transparent,#E9C85A 20%,#D4A820 80%,transparent);border-radius:50%}
          @media (min-width:900px){
            .ans-hero{height:380px}
            .ans-hero video,.ans-hero img{object-position:center 20%}
            .ans-hero-txt{bottom:84px}
            .ans-hero-txt h1{font-size:calc(60px * var(--lb-echelle, 1))}
            .ans-hero-trait{width:230px}
            .ans-hero-txt p{font-size:calc(18px * var(--lb-echelle, 1))}
          }
          /* Nouvel An 2027 : l'animation entière, puis la place de la carte des compteurs */
          .ans-hero.ans-hero-2027{height:auto;padding-bottom:40px;background:#1A1410}
          @media (min-width:900px){.ans-hero.ans-hero-2027{padding-bottom:62px}}
        `}</style>
        {hero2027 ? (
          <HeroNouvelAn><h1>{t.ansanm.titre}</h1></HeroNouvelAn>
        ) : <>
        {/* Vidéo d'en-tête (30 nov. 2026, motion design maison) : une seule chargée selon l'écran,
            aucune si l'appareil demande moins d'animations (image fixe à la place) */}
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={fichierEntete(scene, enteteLarge, 'webp')} alt="" aria-hidden="true" />
        {videoEntete && <video key={videoEntete} src={videoEntete} poster={fichierEntete(scene, enteteLarge, 'webp')} autoPlay muted loop playsInline preload="auto" aria-hidden="true" />}
        <div className={scene ? 'ans-hero-voile ans-hero-voile-scene' : 'ans-hero-voile'} />
        <div className="ans-hero-txt">
          <h1>{t.ansanm.titre}</h1>
          <span className="ans-hero-trait" aria-hidden="true" />
          {(() => {
            // Le dernier mot (« ensemble. ») en doré
            const st: string = t.ansanm.sousTitre
            const k = st.lastIndexOf(', ')
            return <p>{k > 0 ? <>{st.slice(0, k + 2)}<em>{st.slice(k + 2)}</em></> : st}</p>
          })()}
        </div>
        </>}
      </header>
      {/* Mêmes marges que la liste des événements : 12 px · 32 px (≥ 768) · 48 px (≥ 1280) */}
      <style>{`.ans-page{padding:0 12px 64px}@media (min-width:768px){.ans-page{padding:0 32px 64px}}@media (min-width:1280px){.ans-page{padding:0 48px 64px}}`}</style>
      <div className="ans-page">

        {/* Compteur (maquette validée le 12 déc. 2026) — carte qui chevauche le bas de l'en-tête */}
        <CompteurAnsanm stats={stats} chargement={loadingStats} textes={t.ansanm} />

        {/* Campagnes visuelles (n° 13, maquette validée le 7 déc. 2026) */}
        <CampagnesAnsanm langue={langue} t={t.ansanm.campagnes} large={isDesktop} villeVisiteur={localisation?.ville ?? null} userId={userId} />

        {/* Fil Ansanm (maquette validée le 12 déc. 2026) : 3 colonnes sur grand écran, colonnes de côté qui
            défilent seules ; fil + 1 colonne sur écran moyen ; une colonne sur téléphone, encarts glissés dans le fil */}
        <style>{CSS_GRILLE}</style>
        <div className={`ans-grille ans-${format}`}>
          {format !== 'mobile' && (
            <div className="ans-cotes">
              <aside className="ans-d"><div className="ans-defil">
                {doitChoisirVille && userId && <ChoisirVille userId={userId} textes={tn.choisirVille} onChoisie={villeChoisie} />}
                {blocSuggestions('liste')}
                {blocEvenementDuJour}
                {blocClassement}
                {blocEnqueteurs}
                {blocSoutien}
              </div></aside>
              <aside className="ans-g"><div className="ans-defil">
                {blocMoi}
                {format === 'large' && <>
                  <p className="ans-inter">{tn.monFil}</p>
                  <FiltresAnsanm forme="liste" actif={filtre} onChoisir={choisirFiltre} comptes={comptes} textes={tn.filtres} avecSuivis={socialVisible} />
                </>}
                {blocVilles}
              </div></aside>
            </div>
          )}

          <main className="ans-centre">
            {blocContexte}
            {blocEnCours}
            {format !== 'large' && <FiltresAnsanm forme="pastilles" actif={filtre} onChoisir={choisirFiltre} comptes={comptes} textes={tn.filtres} avecSuivis={socialVisible} />}
            {format === 'mobile' && doitChoisirVille && userId && <ChoisirVille userId={userId} textes={tn.choisirVille} onChoisie={villeChoisie} />}
            {format === 'mobile' && blocMoi}

            <div id="ansanm-fil" className="ans-flux">
              {userId && !loadingFil && (
                <p className="ans-trier">{tn.fil} <b>{tn.filtres[filtre]}</b>{filtre === 'tout' ? ` · ${tn.melange}` : ''}</p>
              )}
              {loadingFil ? (
                <p className="ans-vide">{t.ansanm.chargementFil}</p>
              ) : userId && filOrdonne.length === 0 ? (
                <p className="ans-vide">{filtre === 'tout' ? t.ansanm.rienAAfficher : tn.rienFiltre}</p>
              ) : (
                filOrdonne.slice(0, nbVisibles).flatMap((entree, i) => {
                  const noeuds: React.ReactNode[] = []
                  const encart = format === 'mobile' ? encartsMobile[i] : undefined
                  if (encart) noeuds.push(<div key={`encart-${i}`}>{encart}</div>)
                  noeuds.push(<div key={cleEntree(entree, i)}>{rendreEntree(entree)}</div>)
                  return noeuds
                })
              )}
              {format === 'mobile' && !loadingFil && encartsMobile.slice(Math.min(nbVisibles, filOrdonne.length) + 1).filter(Boolean).map((e, i) => <div key={`fin-${i}`}>{e}</div>)}
              {resteACharger && (
                <div ref={sentinelle} className="ans-charge" onClick={chargerPlus}><span />{tn.chargementSuite}</div>
              )}
            </div>
          </main>
        </div>

      </div>
    </main>
  )
}
