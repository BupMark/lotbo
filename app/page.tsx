/// <reference types="geojson" />
'use client'

import CompteurAnime from '../components/CompteurAnime'
import { Icone, iconeSvgHtml, type NomIcone } from '../components/IconesEvenement'
import { useEffect, useMemo, useRef, useState } from 'react'
import mapboxgl from 'mapbox-gl'
import 'mapbox-gl/dist/mapbox-gl.css'
import './popup.css'
import { supabase } from '../lib/supabase'
import { lireEvenementsPublics, type ModeEvenementsPublics } from '../lib/evenementsPublics'
import { urlEvenement } from '../lib/lienEvenement'
import Icone3D, { icone3DCategorie } from '../components/Icone3D'
import { langues, type Langue, getTraductions } from '../lib/i18n'
import { getEventImage, FALLBACK_IMAGES } from '../lib/fallbackImages'
import PastilleAnnule, { IMAGE_ANNULEE } from '../components/evenement/PastilleAnnule'
import NotifCloche from '../components/NotifCloche'
import HorlogeLocale from '../components/HorlogeLocale'
import HeroNouvelAn, { useHeroNouvelAn } from '../components/HeroNouvelAn'
import { track } from '../lib/amplitude'
import { attributerPoints } from '../lib/points'
import { useLangue } from '../lib/useLangue'
import { useLoyitaEtatVide } from '../lib/contexteLoyitaEtatVide'
import { usePushPermission } from '../lib/usePushPermission'
import PrePermissionModal from '../components/PrePermissionModal'
import { celebrerPremiereFois } from '../lib/celebrerAction'
import { envolerMascotte } from '../lib/mascotteVol'
import { MenuAjoutEntete } from '../components/ChoixAjout'
import { periodesFetesVisibles, periodeFeteActive, periodeFeteParId, libellePeriodeFete, type PeriodeFete } from '../lib/periodesFetes'
import { estSombre, lireApparence } from '../lib/apparence'

mapboxgl.accessToken = process.env.NEXT_PUBLIC_MAPBOX_TOKEN as string

// ── Types ─────────────────────────────────────────────────────────────────────
interface Evenement {
  id: string
  parent_id: string | null
  titre: string
  lieu: string
  nom_lieu?: string | null
  ville?: string | null
  pays?: string | null
  date: string
  date_debut: string | null
  date_fin: string | null
  heure_debut: string | null
  heure_fin: string | null
  categorie: string
  acces: string
  prix: string
  statut: string
  image_url: string | null
  latitude: number
  longitude: number
  description: string | null
  lien: string | null
  mis_en_avant?: boolean
  mis_en_avant_ville?: string | null
  mis_en_avant_jusqu_au?: string | null
  created_at?: string
  annule_at?: string | null
}

interface UserMeta {
  id?: string
  user_metadata?: { role?: string }
  email?: string
}

interface TopVille {
  ville: string
  count: number
  pays: string | null
}

interface StatsApp {
  total: number
  villes: number
  pays: number
}

// Carte : zoom à partir duquel les pins détaillés (compteur par lieu, « À la une ») s'affichent.
// En dessous, les pins simples restent cliquables (zone de toucher élargie).
const ZOOM_PINS_DETAILLES = 13
const RAYON_TOUCHER = 14
const MAX_LISTE_ZOOM_LARGE = 30

// Puce d'icône brique devant les titres de rubrique (À la une, Ce week-end…)
function PuceRubrique({ nom, taille = 14 }: { nom: NomIcone, taille?: number }) {
  return <span className="puce-rubrique" aria-hidden="true"><Icone nom={nom} taille={taille} /></span>
}

const CATEGORIES = ['Toutes', 'Festival', 'Musique', 'Art', 'Sport', 'Gastronomie', 'Culture', 'Conference', 'Autre']

// Icônes des catégories (bandeau de la vue liste)
const ICONE_CATEGORIE: Record<string, 'tout' | 'festival' | 'musique' | 'art' | 'sport' | 'gastronomie' | 'culture' | 'conference' | 'autre'> = {
  Toutes: 'tout', Festival: 'festival', Musique: 'musique', Art: 'art', Sport: 'sport',
  Gastronomie: 'gastronomie', Culture: 'culture', Conference: 'conference', Autre: 'autre',
}

const isoJour = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
const RACCOURCIS_DATES: { id: 'tout' | 'jour' | 'weekend' | 'mois', plage: () => [string, string] }[] = [
  { id: 'tout', plage: () => ['', ''] },
  { id: 'jour', plage: () => { const d = isoJour(new Date()); return [d, d] } },
  { id: 'weekend', plage: () => { const d = new Date(); const sam = new Date(d); sam.setDate(d.getDate() + ((6 - d.getDay() + 7) % 7)); const dim = new Date(sam); dim.setDate(sam.getDate() + 1); return [isoJour(sam), isoJour(dim)] } },
  { id: 'mois', plage: () => { const d = new Date(); return [isoJour(new Date(d.getFullYear(), d.getMonth(), 1)), isoJour(new Date(d.getFullYear(), d.getMonth() + 1, 0))] } },
]

// Pictos des raccourcis Noël (étoile) et Nouvel An (feu d'artifice) — dessinés, pas d'emoji
function PictoFete({ id, taille = 13 }: { id: PeriodeFete['id'], taille?: number }) {
  if (id === 'noel') {
    return <svg width={taille} height={taille} viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M12 2l2.6 6.4L21 9l-5 4.4L17.5 20 12 16.6 6.5 20 8 13.4 3 9l6.4-.6z" /></svg>
  }
  return <svg width={taille} height={taille} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2.4} strokeLinecap="round" aria-hidden="true"><path d="M12 3v5M12 16v5M3 12h5M16 12h5M5.6 5.6l3.2 3.2M15.2 15.2l3.2 3.2M5.6 18.4l3.2-3.2M15.2 8.8l3.2-3.2" /></svg>
}

const LOCALE_MAP: Record<Langue, string> = { fr: 'fr-FR', en: 'en-GB', es: 'es-ES', pt: 'pt-BR', ht: 'fr-FR' }
const MOIS_HT = ['janv', 'fevr', 'mas', 'avr', 'me', 'jen', 'jiyè', 'out', 'sept', 'okt', 'nov', 'des']

function formatDate(dateStr: string, langue: Langue): string {
  if (!dateStr) return dateStr
  const parts = dateStr.split('-')
  if (parts.length !== 3) return dateStr
  const [year, month, day] = parts
  if (langue === 'ht') {
    return `${parseInt(day)} ${MOIS_HT[parseInt(month) - 1]} ${year}`
  }
  const d = new Date(`${dateStr}T00:00:00`)
  return d.toLocaleDateString(LOCALE_MAP[langue], { day: 'numeric', month: 'short', year: 'numeric' })
}

function afficherPeriode(ev: Pick<Evenement, 'date' | 'date_fin'>, langue: Langue): string {
  if (ev.date_fin && ev.date_fin !== ev.date) {
    return `${formatDate(ev.date, langue)} → ${formatDate(ev.date_fin, langue)}`
  }
  return formatDate(ev.date, langue) || ev.date || ''
}

function estEnCours(ev: Evenement, now: Date): boolean {
  if (!ev.heure_debut || !ev.heure_fin) return false
  const todayStr  = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`
  const dateDebut = ev.date_debut || ev.date
  const dateFin   = ev.date_fin   || dateDebut
  if (todayStr < dateDebut || todayStr > dateFin) return false
  const [dh, dm] = ev.heure_debut.split(':').map(Number)
  const [fh, fm] = ev.heure_fin.split(':').map(Number)
  const nowMin   = now.getHours() * 60 + now.getMinutes()
  const result   = nowMin >= dh * 60 + dm && nowMin <= fh * 60 + fm
  return result
}

export default function Home() {
  const mapContainer = useRef<HTMLDivElement>(null)
  const mapRef       = useRef<mapboxgl.Map | null>(null)
  const headerRef    = useRef<HTMLDivElement>(null)
  const [headerHeight, setHeaderHeight] = useState(116)

  const [categorie, setCategorie]           = useState('Toutes')
  const [acces, setAcces]                   = useState('tous')
  const [prix, setPrix]                     = useState('tous')
  const [evenements, setEvenements]         = useState<Evenement[]>([])
  const [evenementsListe, setEvenementsListe] = useState<Evenement[]>([])
  const [user, setUser]                     = useState<UserMeta | null>(null)
  const [userRole, setUserRole]             = useState<string | null>(null)
  const [recherche, setRecherche]           = useState('')
  const [mode, setMode]                     = useState<'carte' | 'liste'>('carte')
  // Arrivée sur téléphone par un lien de ville (?ville=…, publicités et posts) : bandeau réduit à la
  // recherche et aux dates, pour voir les événements sans descendre.
  const [arriveeVille, setArriveeVille] = useState(false)
  const heroNouvelAn = useHeroNouvelAn()
  const hero2027 = heroNouvelAn && !arriveeVille
  const { langue, setLangue } = useLangue()
  const [dateDebut, setDateDebut]           = useState('')
  const [dateFin, setDateFin]               = useState('')
  const filtreActifPourAffichage = categorie !== 'Toutes' || acces !== 'tous' || prix !== 'tous' || dateDebut !== '' || dateFin !== '' || recherche !== ''
  const [filtresOuverts, setFiltresOuverts] = useState(false)
  const [drawerOuvert, setDrawerOuvert]     = useState(false)
  const [showDesktopMenu, setShowDesktopMenu] = useState(false)
  const [favoris, setFavoris]               = useState<Set<string>>(new Set())
  const [togglingFavori, setTogglingFavori] = useState<string | null>(null)
  const { modalOuvert, contexteModal, proposerPermission, activerPermission, enregistrerRefusModal } = usePushPermission(user?.id ?? null)
  const [userVille, setUserVille]           = useState<string>('')
  const [favorisCounts, setFavorisCounts]   = useState<Record<string, number>>({})
  const [commCounts, setCommCounts]         = useState<Record<string, number>>({})
  const [carouselIdx, setCarouselIdx]       = useState(0)
  const [clicsEvenements, setClicsEvenements] = useState(0)
  const [totalEvenementsBase, setTotalEvenementsBase] = useState(0)
  const [statsApp, setStatsApp] = useState<StatsApp>({ total: 0, villes: 0, pays: 0 })
  const [celebrationVille, setCelebrationVille] = useState<{
    active: boolean
    ville: string
    pays: string | null
    nb_evenements: number
  } | null>(null)
  const [inviteVisible, setInviteVisible]   = useState(false)
  const [favoriTooltipId, setFavoriTooltipId] = useState<string | null>(null)
  const [sheetReduit, setSheetReduit]       = useState(false)
  const touchStartX                         = useRef(0)
  const tooltipTimer                        = useRef<ReturnType<typeof setTimeout> | null>(null)
  const [enCoursIds, setEnCoursIds]         = useState<Set<string>>(new Set())
  const enCoursIntervalRef                  = useRef<ReturnType<typeof setInterval> | null>(null)
  const searchRef                           = useRef<HTMLInputElement>(null)
  const clusterInitialized                  = useRef(false)
  const etatVideListeRef = useRef<HTMLDivElement>(null)
  const etatVideCarteRef = useRef<HTMLDivElement>(null)
  const pulseFrameRef = useRef<number | null>(null)
  const evenementsFiltresRef                = useRef<Evenement[]>([])

  const t       = getTraductions(langue)
  // Les gestionnaires de clic de la carte sont posés une seule fois : ils lisent la langue courante ici
  const tRef    = useRef(t)
  useEffect(() => { tRef.current = t }, [t])
  const isAdmin = userRole === 'admin' || userRole === 'admin_enqueteur'

  // F8 — Recalcul des événements en cours toutes les minutes
  useEffect(() => {
    const calc = () => {
      const now = new Date()
      setEnCoursIds(new Set(evenements.filter(ev => estEnCours(ev, now)).map(ev => ev.id)))
    }
    calc()
    enCoursIntervalRef.current = setInterval(calc, 60000)
    return () => { if (enCoursIntervalRef.current) clearInterval(enCoursIntervalRef.current) }
  }, [evenements])

  // F3 — Afficher l'invitation après 3 clics si non connecté
  useEffect(() => {
    if (user || clicsEvenements < 3) return
    if (typeof window !== 'undefined' && localStorage.getItem('lotbo_invite_shown')) return
    setInviteVisible(true)
  }, [clicsEvenements, user])

  const trackEventClick = (ev?: Evenement) => {
    if (!user) setClicsEvenements(prev => prev + 1)
    track('event_clicked', { event_id: ev?.id, event_title: ev?.titre, categorie: ev?.categorie })
  }

  const dismissInvite = () => {
    setInviteVisible(false)
    if (typeof window !== 'undefined') localStorage.setItem('lotbo_invite_shown', '1')
  }

  // Amplitude — search_performed (debounce 600ms)
  useEffect(() => {
    if (!recherche) return
    const t = setTimeout(() => track('search_performed', { query: recherche }), 600)
    return () => clearTimeout(t)
  }, [recherche])

  // Amplitude — filter_applied
  useEffect(() => {
    if (categorie !== 'Toutes') track('filter_applied', { filter: 'categorie', value: categorie })
  }, [categorie])
  useEffect(() => {
    if (acces !== 'tous') track('filter_applied', { filter: 'acces', value: acces })
  }, [acces])
  useEffect(() => {
    if (prix !== 'tous') track('filter_applied', { filter: 'prix', value: prix })
  }, [prix])
  useEffect(() => {
    if (dateDebut) track('filter_applied', { filter: 'date_debut', value: dateDebut })
  }, [dateDebut])
  useEffect(() => {
    if (dateFin) track('filter_applied', { filter: 'date_fin', value: dateFin })
  }, [dateFin])

  useEffect(() => {
    const params = new URLSearchParams(window.location.search)
    if (params.get('s') === '1') {
      setMode('liste')
      setTimeout(() => searchRef.current?.focus(), 100)
    }
    const villeParam = params.get('ville')
    if (villeParam) {
      setRecherche(villeParam)
      setMode('liste')
      setArriveeVille(window.matchMedia('(max-width: 767px)').matches)
    }
    // Loupe de la barre du bas (RechercheGlobale) : ?q= ou ?categorie=
    const qParam = params.get('q')
    const catParam = params.get('categorie')
    if (qParam) { setRecherche(qParam); setMode('liste') }
    if (catParam && CATEGORIES.includes(catParam)) { setCategorie(catParam); setMode('liste') }
    // Lien des posts des fêtes : ?fete=noel ou ?fete=nouvel-an
    const fete = periodeFeteParId(params.get('fete'))
    if (fete) { setDateDebut(fete.debut); setDateFin(fete.fin); setMode('liste') }
    // Aperçu du héro du Nouvel An : ?hero=2027
    if (params.get('hero') === '2027') setMode('liste')
  }, [])

  // Loupe de la barre du bas, déjà sur l'accueil : appliquer sans recharger
  useEffect(() => {
    const surRecherche = (e: Event) => {
      const { q, categorie: cat } = (e as CustomEvent<{ q?: string; categorie?: string }>).detail ?? {}
      setRecherche(q ?? '')
      setCategorie(cat && CATEGORIES.includes(cat) ? cat : 'Toutes')
      setMode('liste')
    }
    window.addEventListener('lotbo:recherche', surRecherche)
    return () => window.removeEventListener('lotbo:recherche', surRecherche)
  }, [])

  const nbFiltres = [
    categorie !== 'Toutes',
    acces !== 'tous',
    prix !== 'tous',
    !!dateDebut,
    !!dateFin,
  ].filter(Boolean).length

  useEffect(() => {
    supabase.auth.getSession().then(async ({ data }) => {
      setUser((data.session?.user ?? null) as UserMeta | null)
      if (data.session?.user?.id) {
        const { data: prof } = await supabase
          .from('profiles')
          .select('role')
          .eq('id', data.session.user.id)
          .single()
        setUserRole(prof?.role ?? null)   // profiles.role en base, jamais user_metadata
      }
    })
  }, [])

  useEffect(() => {
    if (!user?.id) { setFavoris(new Set()); return }
    supabase.from('favoris').select('evenement_id').eq('user_id', user.id).then(({ data }) => {
      if (data) setFavoris(new Set(data.map((f: { evenement_id: string }) => f.evenement_id)))
    })
  }, [user])

  // Géolocalisation → ville de l'utilisateur pour le scoring "À la une"
  useEffect(() => {
    if (!navigator.geolocation) return
    navigator.geolocation.getCurrentPosition(async pos => {
      const token = process.env.NEXT_PUBLIC_MAPBOX_TOKEN
      const url   = `https://api.mapbox.com/geocoding/v5/mapbox.places/${pos.coords.longitude},${pos.coords.latitude}.json?types=place&language=fr&access_token=${token}`
      const res   = await fetch(url)
      const json  = await res.json()
      const city  = json.features?.[0]?.text
      if (city) setUserVille(city)
    }, () => {
      fetch('https://ipapi.co/json/').then(r => r.json()).then(d => { if (d.city) setUserVille(d.city) }).catch(() => {})
    })
  }, [])

  // Counts favoris + commentaires pour le scoring
  useEffect(() => {
    if (evenements.length === 0) return
    supabase.from('favoris').select('evenement_id').then(({ data }) => {
      const map: Record<string, number> = {}
      for (const f of data || []) map[f.evenement_id] = (map[f.evenement_id] || 0) + 1
      setFavorisCounts(map)
    })
    ;(async () => {
      try {
        const { data } = await supabase.from('commentaires').select('evenement_id')
        const map: Record<string, number> = {}
        for (const f of data || []) map[f.evenement_id] = (map[f.evenement_id] || 0) + 1
        setCommCounts(map)
      } catch {}
    })()
  }, [evenements.length])

  useEffect(() => {
    if (!headerRef.current) return
    const update = () => setHeaderHeight(headerRef.current!.offsetHeight)
    update()
    const ro = new ResizeObserver(update)
    ro.observe(headerRef.current)
    return () => ro.disconnect()
  }, [])

  // Chargement des événements indépendant de Mapbox.
  // Disk IO (13 déc. 2026) : lecture via /api/evenements-publics (cache Vercel partagé
  // par tous les visiteurs) ; lecture directe de secours si la route échoue.
  // Au retour sur l'onglet, on ne relit que si la dernière lecture date de plus de 10 min.
  const RELECTURE_MIN_MS = 10 * 60 * 1000
  const derniereLectureRef = useRef<Record<ModeEvenementsPublics, number>>({ carte: 0, liste: 0 })
  const chargerEvenementsPublics = (mode: ModeEvenementsPublics, appliquer: (evs: Evenement[]) => void) => {
    derniereLectureRef.current[mode] = Date.now()
    fetch(`/api/evenements-publics?mode=${mode}`)
      .then(res => (res.ok ? res.json() : Promise.reject(new Error(String(res.status)))))
      .then((d: { evenements?: Evenement[] }) => appliquer(d.evenements || []))
      .catch(() => {
        lireEvenementsPublics(supabase, mode).then(({ donnees }) => appliquer(donnees as unknown as Evenement[]))
      })
  }
  useEffect(() => {
    chargerEvenementsPublics('carte', setEvenements)
    chargerEvenementsPublics('liste', setEvenementsListe)
    const onVisible = () => {
      if (document.visibilityState !== 'visible') return
      const maintenant = Date.now()
      if (maintenant - derniereLectureRef.current.carte > RELECTURE_MIN_MS) chargerEvenementsPublics('carte', setEvenements)
      if (maintenant - derniereLectureRef.current.liste > RELECTURE_MIN_MS) chargerEvenementsPublics('liste', setEvenementsListe)
    }
    document.addEventListener('visibilitychange', onVisible)
    return () => document.removeEventListener('visibilitychange', onVisible)
  }, [])

  useEffect(() => {
    fetch('/api/stats-globales')
      .then(res => res.json())
      .then(data => {
        if (data.total_recu) setTotalEvenementsBase(data.total_recu)
      })
      .catch(() => {})
  }, [])

  // BUG-LIMIT1000-1 Phase A — stats globales exactes (indépendantes du plafond)
  // Disk IO (13 déc. 2026) : via /api/stats-app (cache Vercel 10 min), lecture directe en secours.
  useEffect(() => {
    fetch('/api/stats-app')
      .then(res => (res.ok ? res.json() : Promise.reject(new Error(String(res.status)))))
      .then((d: { stats?: StatsApp[] }) => {
        const row = d.stats?.[0]
        if (row) setStatsApp(row)
      })
      .catch(() => {
        supabase.rpc('stats_app').then(({ data }) => {
          const row = (data as StatsApp[] | null)?.[0]
          if (row) setStatsApp(row)
        })
      })
  }, [])

  useEffect(() => {
    fetch('/api/classement-villes/etat')
      .then(r => r.json())
      .then(d => setCelebrationVille(d))
      .catch(() => {})
  }, [])

  useEffect(() => {
    if (!mapContainer.current) return
    const map = new mapboxgl.Map({
      container: mapContainer.current,
      style: estSombre(lireApparence()) ? 'mapbox://styles/mapbox/dark-v11' : 'mapbox://styles/mapbox/streets-v12',
      center: [-72.3388, 18.5444],
      zoom: 8,
    })
    map.on('load', () => {
      // Lien « Voir sur la carte » des pages ville : /?lat=..&lng=..&zoom=..
      const q = new URLSearchParams(window.location.search)
      const lat = Number(q.get('lat')), lng = Number(q.get('lng'))
      if (q.get('lat') && Number.isFinite(lat) && Number.isFinite(lng)
          && Math.abs(lat) <= 90 && Math.abs(lng) <= 180) {
        const zoom = Math.min(Math.max(Number(q.get('zoom')) || 12, 3), 16)
        map.jumpTo({ center: [lng, lat], zoom })
        return
      }
      if (navigator.geolocation) {
        navigator.geolocation.getCurrentPosition(pos => {
          map.flyTo({ center: [pos.coords.longitude, pos.coords.latitude], zoom: 14 })
        })
      }
    })
    mapRef.current = map

    // Animation du pulse — indépendante du cycle addLayers/setData, tourne en continu
    const animerPulse = () => {
      if (map.getLayer('pin-en-cours-pulse')) {
        const t = (Date.now() % 1400) / 1400
        map.setPaintProperty('pin-en-cours-pulse', 'circle-radius', 6.5 + t * 6)
        map.setPaintProperty('pin-en-cours-pulse', 'circle-opacity', 0.6 * (1 - t))
      }
      pulseFrameRef.current = requestAnimationFrame(animerPulse)
    }
    animerPulse()

    return () => {
      map.remove()
      if (pulseFrameRef.current !== null) {
        cancelAnimationFrame(pulseFrameRef.current)
        pulseFrameRef.current = null
      }
    }
  }, [])

  const fetesVisibles = periodesFetesVisibles()
  const feteActive = periodeFeteActive(dateDebut, dateFin)
  const nomFete = (id: PeriodeFete['id']) => id === 'noel' ? t.carte.fetes.noel : t.carte.fetes.nouvelAn

  const filtreActif = (ev: Evenement) => {
    if (categorie !== 'Toutes' && ev.categorie !== categorie) return false
    if (acces !== 'tous' && ev.acces !== acces) return false
    if (prix !== 'tous' && ev.prix !== prix) return false
    if (recherche) {
      const q = recherche.toLowerCase()
      const matchTitre = ev.titre?.toLowerCase().includes(q)
      const matchLieu  = ev.lieu?.toLowerCase().includes(q)
      const matchVille = ev.ville?.toLowerCase().includes(q)
      const matchPays  = ev.pays?.toLowerCase().includes(q)
      if (!matchTitre && !matchLieu && !matchVille && !matchPays) return false
    }
    if (feteActive) {
      // Fêtes : l'événement compte s'il a lieu pendant la période, même commencé avant
      const debutEv = ev.date_debut || ev.date
      if (!debutEv) return false
      const finEv = ev.date_fin || debutEv
      return debutEv <= feteActive.fin && finEv >= feteActive.debut
    }
    if (dateDebut && ev.date_debut && ev.date_debut < dateDebut) return false
    if (dateFin && ev.date_debut && ev.date_debut > dateFin) return false
    return true
  }

  const evenementsFiltres = evenements.filter(filtreActif)

  // BUG-LIMIT1000-1 Phase A — Liste découplée de la Carte (sauf override recherche/date explicite)
  const evenementsListeFiltres = (recherche || dateDebut || dateFin)
    ? evenementsFiltres
    : evenementsListe.filter(filtreActif)

  const { signalerEtatVide, signalerFinEtatVide } = useLoyitaEtatVide()

  useEffect(() => {
    // Vue liste : l'assistant se pose dans l'état vide (à la place de l'icône), sous la recherche du hero,
    // et suit le défilement de la liste. Son conseil est affiché dans l'état vide, sous lui.
    if (mode === 'liste') {
      const cible = etatVideListeRef.current
      if (evenementsListeFiltres.length > 0 || !cible) { signalerFinEtatVide(); return }
      const conteneur = cible.closest('.lotbo-vue-liste')
      let raf = 0
      const placer = () => {
        const r = cible.getBoundingClientRect()
        const visible = r.top > headerHeight + 8 && r.bottom < window.innerHeight - 8
        if (visible) signalerEtatVide({ x: r.left + r.width / 2, y: r.top + r.height / 2, placement: 'dedans' }, t.loyita.etat_vide_recherche)
        else signalerFinEtatVide()
      }
      const surDefilement = () => { cancelAnimationFrame(raf); raf = requestAnimationFrame(placer) }
      placer()
      conteneur?.addEventListener('scroll', surDefilement, { passive: true })
      window.addEventListener('resize', surDefilement)
      return () => {
        cancelAnimationFrame(raf)
        conteneur?.removeEventListener('scroll', surDefilement)
        window.removeEventListener('resize', surDefilement)
        signalerFinEtatVide()
      }
    }
    const refActive = etatVideCarteRef
    const estVide = evenementsFiltres.length === 0
    if (estVide && refActive.current) {
      const rect = refActive.current.getBoundingClientRect()
      signalerEtatVide({ x: rect.left + rect.width / 2, y: rect.top }, t.loyita.etat_vide_recherche)
    } else {
      signalerFinEtatVide()
    }
    return () => { signalerFinEtatVide() }
  }, [mode, evenementsListeFiltres.length, evenementsFiltres.length, headerHeight, signalerEtatVide, signalerFinEtatVide])

  const preClusterParLieu = (events: typeof evenementsFiltres): GeoJSON.Feature[] => {
    // Événements récurrents — ne garder que la prochaine occurrence par série (parent_id)
    const aujourd_hui = new Date().toISOString().split('T')[0]
    const prochaineParParent = new Map<string, typeof events[number]>()
    const eventsSansOccurrencesFuturesDupliquees: typeof events = []
    for (const ev of events) {
      if (!ev.parent_id) {
        eventsSansOccurrencesFuturesDupliquees.push(ev)
        continue
      }
      const dateEv = ev.date_debut || ev.date || ''
      if (dateEv < aujourd_hui) continue
      const actuel = prochaineParParent.get(ev.parent_id)
      if (!actuel) {
        prochaineParParent.set(ev.parent_id, ev)
      } else {
        const dateActuel = actuel.date_debut || actuel.date || ''
        if (dateEv < dateActuel) prochaineParParent.set(ev.parent_id, ev)
      }
    }
    const events2 = [...eventsSansOccurrencesFuturesDupliquees, ...Array.from(prochaineParParent.values())]

    const groupes = new Map<string, typeof evenementsFiltres>()
    for (const ev of events2) {
      if (!ev.longitude || !ev.latitude) continue
      const nomLieu = ev.nom_lieu?.trim().toLowerCase() || ev.lieu?.trim().toLowerCase() || ''
      const coordKey = `${ev.longitude.toFixed(4)},${ev.latitude.toFixed(4)}`
      const key = nomLieu.length > 2 ? `lieu:${nomLieu}` : `coord:${coordKey}`
      if (!groupes.has(key)) groupes.set(key, [])
      groupes.get(key)!.push(ev)
    }
    // FEAT-PIN-MULTIEVENT-1 — Tri des événements par lieu : date ASC → heure ASC → created_at ASC
    for (const [, evs] of groupes) {
      evs.sort((a, b) => {
        const dateA = a.date_debut || a.date || ''
        const dateB = b.date_debut || b.date || ''
        if (dateA !== dateB) return dateA.localeCompare(dateB)
        const heureA = a.heure_debut || ''
        const heureB = b.heure_debut || ''
        if (heureA !== heureB) return heureA.localeCompare(heureB)
        const createdA = a.created_at || ''
        const createdB = b.created_at || ''
        return createdA.localeCompare(createdB)
      })
    }
    const features: GeoJSON.Feature[] = []
    for (const [, evs] of groupes) {
      const premier = evs[0]
      if (evs.length === 1) {
        features.push({
          type: 'Feature',
          geometry: { type: 'Point', coordinates: [premier.longitude, premier.latitude] },
          properties: {
            id: premier.id,
            titre: premier.titre,
            lieu: premier.lieu || '',
            nom_lieu: premier.nom_lieu || premier.lieu || '',
            ville: premier.ville || '',
            date_debut: premier.date_debut || premier.date || '',
            date_fin: premier.date_fin || '',
            image_url: premier.image_url || '',
            categorie: premier.categorie || '',
            prix: premier.prix || '',
            acces: premier.acces || '',
            est_a_la_une: premier.mis_en_avant || false,
            count: 1,
            en_cours: enCoursIds.has(premier.id),
            ids: JSON.stringify([premier.id]),
            titres: JSON.stringify([premier.titre]),
          },
        })
      } else {
        features.push({
          type: 'Feature',
          geometry: { type: 'Point', coordinates: [premier.longitude, premier.latitude] },
          properties: {
            id: premier.id,
            titre: premier.titre,
            lieu: premier.lieu || premier.nom_lieu || '',
            nom_lieu: premier.nom_lieu || premier.lieu || '',
            ville: premier.ville || '',
            date_debut: premier.date_debut || premier.date || '',
            date_fin: evs[evs.length - 1].date_fin || '',
            image_url: premier.image_url || '',
            categorie: premier.categorie || '',
            prix: premier.prix || '',
            acces: premier.acces || '',
            est_a_la_une: evs.some(e => e.mis_en_avant) || false,
            count: evs.length,
            ids: JSON.stringify(evs.map(e => e.id)),
            titres: JSON.stringify(evs.map(e => e.titre)),
          },
        })
      }
    }
    return features
  }

  useEffect(() => {
    if (!mapRef.current) return
    const map = mapRef.current
    evenementsFiltresRef.current = evenementsFiltres

    const geojson: GeoJSON.FeatureCollection = {
      type: 'FeatureCollection',
      features: preClusterParLieu(evenementsFiltres),
    }

    const addLayers = async () => {
      if (map.getSource('events')) {
        ;(map.getSource('events') as mapboxgl.GeoJSONSource).setData(geojson)
        const sourceGeo = map.getSource('events-geo-cluster')
        if (sourceGeo) (sourceGeo as mapboxgl.GeoJSONSource).setData(geojson)
        return
      }
      // Verrou anti-concurrence : addLayers est async (charge des images
      // de pins avant addSource) — si l'effet se redéclenche pendant qu'un
      // appel précédent est encore en cours, getSource('events') ci-dessus
      // renvoie encore false pour les deux appels, causant une double
      // tentative d'addSource et l'erreur "already a source with ID events"
      if ((window as any).__lotboAddLayersEnCours) return
      ;(window as any).__lotboAddLayersEnCours = true

      // Charger les icônes SVG pin avant d'ajouter les layers
      const loadPin = (name: string, fill: string, w: number, h: number) =>
        new Promise<void>(resolve => {
          const svg = `<svg width="${w}" height="${h}" viewBox="0 0 ${w} ${h}" xmlns="http://www.w3.org/2000/svg">
            <path d="M${w/2} 2C${w*0.14} 2 2 ${h*0.25} 2 ${w/2}C2 ${h*0.68} ${w/2} ${h-2} ${w/2} ${h-2}S${w-2} ${h*0.68} ${w-2} ${w/2}C${w-2} ${h*0.25} ${w*0.86} 2 ${w/2} 2Z" fill="${fill}" stroke="#1A1410" stroke-width="0.8"/>
            <circle cx="${w/2}" cy="${w/2}" r="${w*0.22}" fill="rgba(255,255,255,0.95)"/>
          </svg>`
          const img = new Image(w, h)
          img.onload = () => { if (!map.hasImage(name)) map.addImage(name, img); resolve() }
          img.onerror = () => resolve()
          img.src = 'data:image/svg+xml,' + encodeURIComponent(svg)
        })

      await Promise.all([
        loadPin('pin-event', '#C8431A', 28, 36),
        loadPin('pin-aune',  '#E8620A', 34, 44),
      ])

      const loadClusterPin = (name: string, fill: string, w: number, h: number) =>
        new Promise<void>(resolve => {
          const svg = `<svg width="${w}" height="${h}" viewBox="0 0 ${w} ${h}" xmlns="http://www.w3.org/2000/svg">
            <path d="M${w/2} 2C${w*0.14} 2 2 ${h*0.25} 2 ${w/2}C2 ${h*0.68} ${w/2} ${h-2} ${w/2} ${h-2}S${w-2} ${h*0.68} ${w-2} ${w/2}C${w-2} ${h*0.25} ${w*0.86} 2 ${w/2} 2Z" fill="${fill}" stroke="#F7F2E8" stroke-width="1.2"/>
          </svg>`
          const img = new Image(w, h)
          img.onload = () => { if (!map.hasImage(name)) map.addImage(name, img); resolve() }
          img.onerror = () => resolve()
          img.src = 'data:image/svg+xml,' + encodeURIComponent(svg)
        })

      await Promise.all([
        loadClusterPin('pin-lieu-sm', '#C8431A', 36, 46),
        loadClusterPin('pin-lieu-md', '#C8431A', 44, 56),
        loadClusterPin('pin-lieu-lg', '#C8431A', 52, 66),
      ])

      const loadGeoClusterPin = (name: string, w: number, h: number, nbRayons: number, longueurRayon: number) =>
        new Promise<void>(resolve => {
          const cx = w / 2
          const cyPin = w / 2
          let rayons = ''
          for (let i = 0; i < nbRayons; i++) {
            const angle = (i / nbRayons) * Math.PI * 2
            const x1 = cx + Math.cos(angle) * (w * 0.42)
            const y1 = cyPin + Math.sin(angle) * (w * 0.42)
            const x2 = cx + Math.cos(angle) * (w * 0.42 + longueurRayon)
            const y2 = cyPin + Math.sin(angle) * (w * 0.42 + longueurRayon)
            rayons += `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="#D4A820" stroke-width="2" stroke-linecap="round"/>`
          }
          const totalH = h + longueurRayon * 2
          const totalW = w + longueurRayon * 2
          const offsetX = longueurRayon
          const offsetY = longueurRayon
          const svg = `<svg width="${totalW}" height="${totalH}" viewBox="0 0 ${totalW} ${totalH}" xmlns="http://www.w3.org/2000/svg">
            <g transform="translate(${offsetX},${offsetY})">
              ${rayons}
              <path d="M${w/2} 2C${w*0.14} 2 2 ${h*0.25} 2 ${w/2}C2 ${h*0.68} ${w/2} ${h-2} ${w/2} ${h-2}S${w-2} ${h*0.68} ${w-2} ${w/2}C${w-2} ${h*0.25} ${w*0.86} 2 ${w/2} 2Z" fill="#C8431A" stroke="#1A1410" stroke-width="0.8"/>
            </g>
          </svg>`
          const img = new Image(totalW, totalH)
          img.onload = () => { if (!map.hasImage(name)) map.addImage(name, img); resolve() }
          img.onerror = () => resolve()
          img.src = 'data:image/svg+xml,' + encodeURIComponent(svg)
        })

      await Promise.all([
        loadGeoClusterPin('pin-geo-cluster-sm', 36, 46, 8, 10),
        loadGeoClusterPin('pin-geo-cluster-md', 44, 56, 10, 13),
        loadGeoClusterPin('pin-geo-cluster-lg', 52, 66, 12, 16),
      ])

      map.addSource('events', {
        type: 'geojson',
        data: geojson,
        cluster: false,
      })

            map.addSource('events-geo-cluster', {
        type: 'geojson',
        data: geojson,
        cluster: false,
      })

      map.addLayer({
        id: 'geo-clusters',
        type: 'symbol',
        source: 'events-geo-cluster',
        filter: ['has', 'point_count'],
        maxzoom: ZOOM_PINS_DETAILLES,
        layout: {
          'icon-image': [
            'step', ['get', 'point_count'],
            'pin-geo-cluster-sm', 5,
            'pin-geo-cluster-md', 15,
            'pin-geo-cluster-lg',
          ],
          'icon-allow-overlap': true,
          'icon-anchor': 'bottom',
        },
      })

      map.addLayer({
        id: 'geo-clusters-count', 
        type: 'symbol',
        source: 'events-geo-cluster',
        filter: ['has', 'point_count'],
        maxzoom: ZOOM_PINS_DETAILLES,
        layout: {
          'text-field': ['get', 'point_count'],
          'text-font': ['DIN Offc Pro Medium', 'Arial Unicode MS Bold'],
          'text-size': 12,
          'text-allow-overlap': true,
          'text-anchor': 'bottom',
          'text-offset': [0, -1.2],
        },
              paint: {
          'text-color': '#F7F2E8',
          'text-halo-color': 'rgba(0,0,0,0.3)',
          'text-halo-width': 0.5,
        },
      })

            // Tous les lieux affichés comme pins individuels (clustering géographique désactivé temporairement — à reprendre plus tard)
      map.addLayer({
        id: 'geo-cluster-point-isole',
        type: 'symbol',
        source: 'events-geo-cluster',
        // Sous le zoom 13 seulement : au-delà, les couches détaillées
        // (unclustered-point, lieu-multi-evenements, unclustered-aune) prennent le relais
        maxzoom: ZOOM_PINS_DETAILLES,
        filter: ['!', ['has', 'point_count']],
        layout: {
          'icon-image': 'pin-event',
          'icon-size': 1,
          'icon-anchor': 'bottom',
          'icon-allow-overlap': true,
          'icon-ignore-placement': true,
        },
      })
      // Pins individuels (count = 1)
      map.addLayer({
        id: 'unclustered-point',
        type: 'symbol',
        source: 'events',
        minzoom: ZOOM_PINS_DETAILLES,
        filter: ['==', ['get', 'count'], 1],
        layout: {
          'icon-image': 'pin-event',
          'icon-size': 1,
          'icon-anchor': 'bottom',
          'icon-allow-overlap': true,
          'icon-ignore-placement': true,
        },
      })

      // Pulse sur le rond central des pins simples en cours (F8 reconnecté)
      map.addLayer({
        id: 'pin-en-cours-pulse',
        type: 'circle',
        source: 'events',
        minzoom: ZOOM_PINS_DETAILLES,
        filter: ['all', ['==', ['get', 'count'], 1], ['==', ['get', 'en_cours'], true]],
        paint: {
          'circle-radius': 6.2,
          'circle-color': '#D4A820',
          'circle-opacity': 0.95,
          'circle-translate': [0, -22],
        },
      })

      // Pins groupés par lieu (count > 1) — pins SVG taille variable
      map.addLayer({
        id: 'lieu-multi-evenements',
        type: 'symbol',
        source: 'events',
        minzoom: ZOOM_PINS_DETAILLES,
        filter: ['>', ['get', 'count'], 1],
        layout: {
          'icon-image': [
            'step', ['get', 'count'],
            'pin-lieu-sm', 5,
            'pin-lieu-md', 15,
            'pin-lieu-lg',
          ],
          'icon-allow-overlap': true,
          'icon-anchor': 'bottom',
        },
      })

      // Compteur sur les pins groupés
      map.addLayer({
        id: 'lieu-multi-evenements-count',
        type: 'symbol',
        source: 'events',
        minzoom: ZOOM_PINS_DETAILLES,
        filter: ['>', ['get', 'count'], 1],
        layout: {
          'text-field': ['get', 'count'],
          'text-font': ['DIN Offc Pro Medium', 'Arial Unicode MS Bold'],
          'text-size': 12,
          'text-allow-overlap': true,
          'text-anchor': 'bottom',
          'text-offset': [0, -1.2],
        },
        paint: {
          'text-color': '#F7F2E8',
          'text-halo-color': 'rgba(0,0,0,0.3)',
          'text-halo-width': 0.5,
        },
      })

      // Pins "À la une" (par dessus tout)
      map.addLayer({
        id: 'unclustered-aune',
        type: 'symbol',
        source: 'events',
        minzoom: ZOOM_PINS_DETAILLES,
        filter: ['==', ['get', 'est_a_la_une'], true],
        layout: {
          'icon-image': 'pin-aune',
          'icon-size': 1,
          'icon-anchor': 'bottom',
          'icon-allow-overlap': true,
          'icon-ignore-placement': true,
        },
      })

      clusterInitialized.current = true

      // Clic sur pin groupé → popup liste des événements du lieu
      // Avant d'ouvrir un popup : amener le pin un peu sous le centre (≈ 62 % de la hauteur)
      // et ouvrir le popup au-dessus, pour qu'il ne passe pas sous le tiroir « À la une » ni la barre du bas.
      const centrerPuisOuvrir = (coords: [number, number], ouvrir: () => void) => {
        const hauteur = map.getCanvas().clientHeight
        let fait = false
        const une = () => { if (!fait) { fait = true; ouvrir() } }
        map.once('moveend', une)
        map.easeTo({ center: coords, offset: [0, Math.round(hauteur * 0.12)], duration: 300 })
        window.setTimeout(une, 450)
      }

      // Popup liste : plusieurs événements (même lieu, ou pins voisins touchés d'un coup en zoom large)
      const ouvrirPopupListe = (coords: [number, number], titreListe: string, ids: string[]) => {
        const evList = ids
          .map(id => evenementsFiltresRef.current.find(item => item.id === id))
          .filter((ev): ev is NonNullable<typeof ev> => ev != null)
        if (!evList.length) return

        const formatPastille = (ev: (typeof evList)[number]) => {
          const brut = ev.date_debut || ev.date || ''
          const d = brut ? new Date(brut) : null
          if (!d || isNaN(d.getTime())) return { jour: '--', mois: '' }
          const jour = d.getDate().toString().padStart(2, '0')
          const mois = d.toLocaleDateString(langue === 'ht' ? 'fr' : langue, { month: 'short' }).replace('.', '')
          return { jour, mois }
        }

        const formatHeure = (ev: (typeof evList)[number]) =>
          afficherPeriode({ date: ev.date_debut || ev.date || '', date_fin: ev.date_fin }, langue)

        const rowHTML = (ev: (typeof evList)[number], index: number) => {
          const { jour, mois } = formatPastille(ev)
          const heureStr = formatHeure(ev)
          const estPaire = index % 2 === 0
          const fond = estPaire ? '#1A1410' : '#F7F2E8'
          const couleurTexte = estPaire ? '#F7F2E8' : '#1A1410'
          const couleurSousTexte = estPaire ? 'rgba(247,242,232,0.6)' : 'rgba(26,20,16,0.6)'
          const bordure = estPaire ? 'rgba(247,242,232,0.08)' : 'rgba(26,20,16,0.08)'
          return `
            <a href="/evenement/${ev.id}" style="display:flex;align-items:flex-start;gap:10px;padding:10px 12px;text-decoration:none;border-bottom:1px solid ${bordure};background:${fond};">
              <div style="flex-shrink:0;width:34px;height:34px;border-radius:50%;background:var(--lb-accent, #C8431A);display:flex;align-items:center;justify-content:center;font-size:calc(12px * var(--lb-echelle, 1));font-weight:bold;color:#F7F2E8;">${jour}</div>
              <div style="min-width:0;">
                <p style="font-weight:bold;font-size:calc(12px * var(--lb-echelle, 1));margin:0 0 3px;color:${couleurTexte};line-height:1.3;">${ev.titre}</p>
                <p style="font-size:calc(10px * var(--lb-echelle, 1));color:${couleurSousTexte};margin:0;">${heureStr ? iconeSvgHtml('heure', 10) : ''}${mois}${heureStr ? ' · ' + heureStr : ''}</p>
              </div>
            </a>
          `
        }

        centrerPuisOuvrir(coords, () => new mapboxgl.Popup({ offset: 25, className: 'lotbo-popup-liste', maxWidth: 'none', anchor: 'bottom' })
          .setLngLat(coords)
          .setHTML(`
            <div style="background:#1A1410;max-height:44dvh;overflow-y:auto;">
              <div style="padding:10px 12px;border-bottom:1px solid rgba(247,242,232,0.1);position:sticky;top:0;background:#1A1410;z-index:1;">
                <p style="font-size:calc(13px * var(--lb-echelle, 1));font-weight:bold;color:#F7F2E8;margin:0;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${iconeSvgHtml('lieu')}${titreListe}</p>
              </div>
              ${evList.map((ev, i) => rowHTML(ev, i)).join('')}
            </div>
          `)
          .addTo(map))
      }

      map.on('click', 'lieu-multi-evenements', (e: mapboxgl.MapLayerMouseEvent) => {
        if (!e.features?.length) return
        const props = e.features[0].properties
        if (!props) return
        const ids: string[] = JSON.parse(props.ids || '[]')
        const coords = (e.features[0].geometry as GeoJSON.Point).coordinates as [number, number]
        ouvrirPopupListe(coords, props.nom_lieu || props.lieu || '', ids)
      })

      // Popup d'un seul événement
      const ouvrirPopupEvenement = (coords: [number, number], idEvenement: string) => {
        const ev = evenementsFiltresRef.current.find(item => item.id === idEvenement)
        if (!ev) return

        const periodeAffichee = afficherPeriode({ date: ev.date_debut || ev.date || '', date_fin: ev.date_fin }, langue)

        const imageUrl = ev.image_url || getEventImage(null, ev.categorie)

        centrerPuisOuvrir(coords, () => new mapboxgl.Popup({ offset: 25, className: 'lotbo-popup', anchor: 'bottom' })
          .setLngLat(coords)
          .setHTML(`
            <a href="/evenement/${ev.id}" style="text-decoration:none;color:inherit;display:block;">
              ${imageUrl ? `<img src="${imageUrl}" style="width:100%;height:120px;object-fit:cover;border-radius:8px 8px 0 0;display:block;" crossorigin="anonymous"/>` : ''}
              <div style="padding:10px 12px;background:#1A1410;">
                <p style="font-weight:bold;font-size:calc(13px * var(--lb-echelle, 1));margin:0 0 4px;color:#F7F2E8;line-height:1.3;">${ev.titre}</p>
                ${ev.lieu ? `<p style="font-size:calc(11px * var(--lb-echelle, 1));color:rgba(247,242,232,0.7);margin:0 0 2px;display:flex;align-items:center;">${iconeSvgHtml('lieu', 11)}${ev.lieu}</p>` : ''}
                ${periodeAffichee ? `<p style="font-size:calc(11px * var(--lb-echelle, 1));color:rgba(247,242,232,0.7);margin:0;display:flex;align-items:center;">${iconeSvgHtml('date', 11)}${periodeAffichee}</p>` : ''}
                <div style="display:flex;flex-wrap:wrap;gap:4px;margin-top:7px;">
                  ${ev.categorie ? `<span style="display:inline-flex;align-items:center;padding:2px 8px;border-radius:999px;font-size:calc(10px * var(--lb-echelle, 1));font-weight:bold;background:rgba(247,242,232,0.14);color:#F7F2E8;">${ICONE_CATEGORIE[ev.categorie] ? iconeSvgHtml(ICONE_CATEGORIE[ev.categorie], 10) : ''}${ev.categorie}</span>` : ''}
                  ${ev.prix ? `<span style="display:inline-flex;align-items:center;padding:2px 8px;border-radius:999px;font-size:calc(10px * var(--lb-echelle, 1));font-weight:bold;background:${ev.prix === 'gratuit' ? 'var(--lb-fond, #F7F2E8)' : 'color-mix(in srgb, var(--lb-accent, #C8431A) 25%, transparent)'};color:${ev.prix === 'gratuit' ? 'var(--lb-accent, #C8431A)' : '#F7F2E8'};">${iconeSvgHtml('ticket', 10)}${ev.prix === 'gratuit' ? tRef.current.carte.gratuit : ev.prix === 'payant' ? tRef.current.carte.payant : ev.prix}</span>` : ''}
                </div>
                <p style="display:flex;align-items:center;gap:4px;margin:9px 0 0;font-size:calc(11px * var(--lb-echelle, 1));font-weight:bold;color:#E8620A;">${tRef.current.carte.voirEvenement}${iconeSvgHtml('fleche', 11).replace('margin-right:4px', 'margin-left:2px')}</p>
              </div>
            </a>
          `)
          .addTo(map))
      }

      const handlePointClick = (e: mapboxgl.MapLayerMouseEvent) => {
        if (!e.features?.length) return
        const props = e.features[0].properties
        if (!props) return
        const coords = (e.features[0].geometry as GeoJSON.Point).coordinates as [number, number]
        ouvrirPopupEvenement(coords, props.id)
      }

      // Zoom large (< 13) : un toucher ouvre directement la fiche, sans devoir zoomer.
      // Zone de toucher élargie (RAYON_TOUCHER px autour du doigt) pour attraper un pin
      // même petit ; si plusieurs pins sont sous le doigt, on liste leurs événements.
      map.on('click', (e: mapboxgl.MapMouseEvent) => {
        if (map.getZoom() >= ZOOM_PINS_DETAILLES) return
        if (!map.getLayer('geo-cluster-point-isole')) return
        const { x, y } = e.point
        const touches = map.queryRenderedFeatures(
          [[x - RAYON_TOUCHER, y - RAYON_TOUCHER], [x + RAYON_TOUCHER, y + RAYON_TOUCHER]],
          { layers: ['geo-cluster-point-isole'] },
        )
        if (!touches.length) return
        const ids: string[] = []
        const lieux = new Set<string>()
        for (const f of touches) {
          const p = f.properties
          if (!p) continue
          lieux.add(String(p.nom_lieu || p.lieu || ''))
          for (const id of JSON.parse(p.ids || '[]') as string[]) {
            if (!ids.includes(id)) ids.push(id)
          }
        }
        if (!ids.length) return
        // Pin le plus proche du doigt : sert d'ancre au popup
        const plusProche = touches.reduce((a, b) => {
          const pa = map.project((a.geometry as GeoJSON.Point).coordinates as [number, number])
          const pb = map.project((b.geometry as GeoJSON.Point).coordinates as [number, number])
          return Math.hypot(pa.x - x, pa.y - y) <= Math.hypot(pb.x - x, pb.y - y) ? a : b
        })
        const coords = (plusProche.geometry as GeoJSON.Point).coordinates as [number, number]
        if (ids.length === 1) {
          ouvrirPopupEvenement(coords, ids[0])
        } else if (ids.length > MAX_LISTE_ZOOM_LARGE) {
          // Trop de pins sous le doigt (vue monde) : on rapproche au lieu d'ouvrir une liste géante
          map.easeTo({ center: e.lngLat, zoom: Math.min(map.getZoom() + 3, ZOOM_PINS_DETAILLES) })
        } else {
          const titreListe = lieux.size === 1 && [...lieux][0]
            ? [...lieux][0]
            : tRef.current.carte.evenementsIci.replace('{n}', String(ids.length))
          ouvrirPopupListe(coords, titreListe, ids)
        }
      })

      map.on('click', 'unclustered-point', handlePointClick)
      map.on('click', 'unclustered-aune', handlePointClick)

      ;['unclustered-point', 'lieu-multi-evenements', 'unclustered-aune', 'geo-clusters', 'geo-cluster-point-isole'].forEach(layer => {
        map.on('mouseenter', layer, () => { map.getCanvas().style.cursor = 'pointer' })
        map.on('mouseleave', layer, () => { map.getCanvas().style.cursor = '' })
      })

      map.on('click', 'geo-clusters', (e: mapboxgl.MapLayerMouseEvent) => {
        if (!e.features?.length) return
        const feature = e.features[0]
        const clusterId = feature.properties?.cluster_id
        const coords = (feature.geometry as GeoJSON.Point).coordinates as [number, number]
        const source = map.getSource('events-geo-cluster') as mapboxgl.GeoJSONSource
        source.getClusterExpansionZoom(clusterId, (err, zoom) => {
          if (err) return
          const zoomCible = Math.min((zoom ?? 14) + 2.5, 14)
          map.easeTo({ center: coords, zoom: zoomCible })
        })
      })
      ;(window as any).__lotboAddLayersEnCours = false
    }

    if (map.isStyleLoaded()) {
      addLayers()
    } else {
      map.once('load', addLayers)
    }
  }, [evenementsFiltres, enCoursIds])

  const btnStyle = (actif: boolean) => ({
    padding: '6px 14px', borderRadius: 999, fontSize: 'calc(12px * var(--lb-echelle, 1))', fontWeight: 'bold' as const,
    border: actif ? 'none' : '1px solid var(--lb-bord, #E8E0D0)', cursor: 'pointer', whiteSpace: 'nowrap' as const,
    background: actif ? 'var(--lb-accent, #C8431A)' : 'var(--lb-fond, #F7F2E8)',
    color: actif ? 'white' : 'var(--lb-doux, #8C5A40)',
  })

  const centrerSurPosition = () => {
    if (!mapRef.current || !navigator.geolocation) return
    navigator.geolocation.getCurrentPosition(pos => {
      mapRef.current!.flyTo({ center: [pos.coords.longitude, pos.coords.latitude], zoom: 13 })
      envolerMascotte({ raison: 'ville' })
    })
  }

  const toggleFavori = async (e: React.MouseEvent, evenementId: string) => {
    e.preventDefault()
    e.stopPropagation()
    if (!user?.id) {
      if (tooltipTimer.current) clearTimeout(tooltipTimer.current)
      setFavoriTooltipId(evenementId)
      tooltipTimer.current = setTimeout(() => setFavoriTooltipId(null), 3000)
      return
    }
    setTogglingFavori(evenementId)
    if (favoris.has(evenementId)) {
      await supabase.from('favoris').delete().eq('user_id', user.id).eq('evenement_id', evenementId)
      setFavoris(prev => { const next = new Set(prev); next.delete(evenementId); return next })
      track('event_favorited', { event_id: evenementId, action: 'remove' })
    } else {
      const estPremierFavori = favoris.size === 0
      await supabase.from('favoris').insert({ user_id: user.id, evenement_id: evenementId })
      setFavoris(prev => new Set([...prev, evenementId]))
      track('event_favorited', { event_id: evenementId, action: 'add' })
      attributerPoints({ user_id: user.id, action: 'favoris', evenement_id: evenementId, type_role: 'utilisateur' })
      if (estPremierFavori) {
        proposerPermission('Reçois un rappel avant tes événements favoris.')
        celebrerPremiereFois('premier_favori')
      }
    }
    setTogglingFavori(null)
  }

  // Score "À la une" — indépendant des filtres actifs
  const aLaUne = useMemo(() => {
    const now = new Date()
    const aujourd_hui = new Date().toISOString().split('T')[0]
    const dejaVus = new Map<string, Evenement>()
    const evenementsDedupliques = evenementsListe
      .filter(ev => ev.statut === 'approuve')
      .reduce<Evenement[]>((acc, ev) => {
        if (!ev.parent_id) { acc.push(ev); return acc }
        const existing = dejaVus.get(ev.parent_id)
        const dateEv = ev.date_debut || ev.date
        if (!existing) {
          if (dateEv >= aujourd_hui) { dejaVus.set(ev.parent_id, ev); acc.push(ev) }
        } else {
          const dateEx = existing.date_debut || existing.date
          if (dateEv >= aujourd_hui && dateEv < dateEx) {
            dejaVus.set(ev.parent_id, ev)
            const idx = acc.indexOf(existing)
            if (idx !== -1) acc[idx] = ev
          }
        }
        return acc
      }, [])
    return evenementsDedupliques
      .map(ev => {
        const expiry  = ev.mis_en_avant_jusqu_au ? new Date(ev.mis_en_avant_jusqu_au) : null
        const actif   = ev.mis_en_avant && (!expiry || expiry >= now)
        let score     = actif ? 10000 : 0
        if (actif && ev.mis_en_avant_ville && userVille) {
          const villes = ev.mis_en_avant_ville.toLowerCase().split(',').map((v: string) => v.trim())
          if (!villes.some((v: string) => userVille.toLowerCase().includes(v) || v.includes(userVille.toLowerCase()))) score -= 5000
        }
        if (userVille && ev.lieu?.toLowerCase().includes(userVille.toLowerCase())) score += 5
        const dateEv = new Date(`${ev.date_debut || ev.date}T00:00:00`)
        const diffJ  = (dateEv.getTime() - now.getTime()) / 86400000
        if (diffJ >= 0 && diffJ <= 7) score += 3
        score += (favorisCounts[ev.id] || 0) * 2
        score += (commCounts[ev.id] || 0)
        if (ev.image_url) score += 1
        return { ev, score }
      })
      .sort((a, b) => b.score - a.score)
      .slice(0, 6)
      .map(s => s.ev)
  }, [evenementsListe, userVille, favorisCounts, commCounts])

  // Colonne de droite enrichie (12 déc. 2026) : ce week-end, gratuits, nouveautés — sans répéter « À la une »
  const sectionsColonne = useMemo(() => {
    const vus = new Set(aLaUne.map(e => e.id))
    const auj = new Date()
    const jour = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
    const aujourdhui = jour(auj)
    // Samedi et dimanche qui viennent (aujourd'hui compris si on est le week-end)
    const sam = new Date(auj); sam.setDate(auj.getDate() + ((6 - auj.getDay() + 7) % 7))
    if (auj.getDay() === 0) sam.setDate(auj.getDate() - 1)
    const dim = new Date(sam); dim.setDate(sam.getDate() + 1)
    const debutWe = jour(sam) < aujourdhui ? aujourdhui : jour(sam), finWe = jour(dim)
    const parSerie = new Set<string>()
    const base = evenementsListe.filter(ev => {
      if (ev.statut !== 'approuve' || ev.annule_at) return false
      const d = (ev.date_debut || ev.date || '').slice(0, 10), f = (ev.date_fin || d).slice(0, 10)
      if (f < aujourdhui) return false
      const cle = ev.parent_id || ev.id
      if (parSerie.has(cle)) return false
      parSerie.add(cle)
      return true
    })
    const prendre = (liste: Evenement[], n: number) => {
      const r: Evenement[] = []
      for (const ev of liste) { if (r.length >= n) break; if (!vus.has(ev.id)) { vus.add(ev.id); r.push(ev) } }
      return r
    }
    const ordreDate = (a: Evenement, b: Evenement) => (a.date_debut || a.date || '').localeCompare(b.date_debut || b.date || '')
    const local = (ev: Evenement) => !!userVille && !!ev.lieu?.toLowerCase().includes(userVille.toLowerCase())
    const dabordIci = (a: Evenement, b: Evenement) => Number(local(b)) - Number(local(a))
    const weekEnd = prendre(base.filter(ev => {
      const d = (ev.date_debut || ev.date || '').slice(0, 10), f = (ev.date_fin || d).slice(0, 10)
      return d <= finWe && f >= debutWe
    }).sort((a, b) => dabordIci(a, b) || Number(!!b.image_url) - Number(!!a.image_url) || ordreDate(a, b)), 4)
    const gratuits = prendre(base.filter(ev => ev.prix === 'gratuit').sort((a, b) => dabordIci(a, b) || ordreDate(a, b)), 4)
    const nouveautes = prendre([...base].sort((a, b) => (b.created_at || '').localeCompare(a.created_at || '')), 4)
    return { weekEnd, gratuits, nouveautes }
  }, [evenementsListe, aLaUne, userVille])

  // Top villes — même calcul que la page Classement et le site vitrine (19 déc. 2026) :
  // événements à venir ou en cours, non annulés, sur toute la base (lib/classementVilles.ts),
  // et non plus sur les seuls événements chargés pour la carte.
  const [topVilles, setTopVilles] = useState<TopVille[]>([])
  useEffect(() => {
    let actif = true
    fetch('/api/classement/villes')
      .then(r => (r.ok ? r.json() : null))
      .then((j: { villes?: { ville: string; pays: string | null; evenements: number }[] } | null) => {
        if (!actif || !j?.villes) return
        setTopVilles(j.villes.slice(0, 5).map(v => ({ ville: v.ville, count: v.evenements, pays: v.pays })))
      })
      .catch(() => {})
    return () => { actif = false }
  }, [])

  // Carousel — démarrage aléatoire + auto-avance 5s
  useEffect(() => {
    if (aLaUne.length > 0) setCarouselIdx(Math.floor(Math.random() * aLaUne.length))
  }, [aLaUne.length])

  useEffect(() => {
    if (aLaUne.length <= 1) return
    const t = setInterval(() => setCarouselIdx(prev => (prev + 1) % aLaUne.length), 5000)
    return () => clearInterval(t)
  }, [aLaUne.length])

  // Naviguer vers une ville depuis la sidebar
  const allerVersVille = (ville: string) => {
    setRecherche(ville)
    if (!mapRef.current) return
    const token = process.env.NEXT_PUBLIC_MAPBOX_TOKEN
    fetch(`https://api.mapbox.com/geocoding/v5/mapbox.places/${encodeURIComponent(ville)}.json?access_token=${token}&limit=1`)
      .then(r => r.json())
      .then(data => {
        if (data.features?.length > 0) {
          const [lng, lat] = data.features[0].center as [number, number]
          mapRef.current!.flyTo({ center: [lng, lat], zoom: 12 })
          envolerMascotte({ raison: 'ville', ville: (data.features[0].text as string | undefined) ?? ville })
        }
      })
      .catch(() => {})
  }

  return (
    <main style={{ position: 'fixed', top: 0, left: 0, right: 0, bottom: 0, overflow: 'hidden', display: 'flex', flexDirection: 'column' }}>

      {/* ══ CSS grille responsive UX4 + sidebar desktop ══ */}
      <style>{`
        .lotbo-grid-evenements {
          display: grid;
          grid-template-columns: 1fr;
          gap: 12px;
          margin-bottom: 24px;
        }
        .lotbo-event-card {
          position: relative;
          display: flex;
          flex-direction: row;
          gap: 12px;
          background: var(--lb-surface, #FFFFFF);
          border: 1px solid var(--lb-bord, #E8E0D0);
          border-radius: calc(12px * var(--lb-rayon, 1));
          padding: 12px;
          text-decoration: none;
          color: var(--lb-texte, #1A1410);
          overflow: hidden;
          box-shadow: 0 1px 4px rgba(26,20,16,0.06);
          transition: box-shadow 0.15s, transform 0.15s;
        }
        .lotbo-event-card:hover {
          box-shadow: 0 4px 16px rgba(26,20,16,0.12);
          transform: translateY(-1px);
        }
        .lotbo-event-card .card-image {
          width: 72px;
          height: 72px;
          object-fit: cover;
          border-radius: calc(8px * var(--lb-rayon, 1));
          flex-shrink: 0;
        }
        .lotbo-event-card .card-image-placeholder {
          width: 72px;
          height: 72px;
          background: linear-gradient(135deg, var(--lb-fond, #F7F2E8) 0%, var(--lb-puce, #E8E0D0) 100%);
          border-radius: calc(8px * var(--lb-rayon, 1));
          flex-shrink: 0;
          display: flex;
          align-items: center;
          justify-content: center;
          font-size: calc(28px * var(--lb-echelle, 1));
        }
        .lotbo-event-card .card-body {
          flex: 1;
          min-width: 0;
        }
        .card-titre {
          font-weight: bold;
          font-size: calc(14px * var(--lb-echelle, 1));
          margin-bottom: 3px;
          white-space: nowrap;
          overflow: hidden;
          text-overflow: ellipsis;
          color: var(--lb-texte, #1A1410);
        }

        .card-actions { display: none; }
        /* Bandeau de la vue liste (29 nov. 2026) */
        .lv-hero { position: relative; overflow: hidden; border-radius: calc(20px * var(--lb-rayon, 1)); margin-bottom: 20px; color: #F7F2E8; background: #2A1F18; }
        .lv-hero-photo { position: absolute; inset: 0; background: url("https://images.unsplash.com/photo-1492684223066-81342ee5ff30?w=1600&q=80") center/cover; opacity: .55; }
        .lv-hero-voile { position: absolute; inset: 0; background: linear-gradient(180deg, rgba(26,20,16,.35) 0%, rgba(26,20,16,.88) 100%); }
        .lv-hero-in { position: relative; text-align: center; padding: 48px 20px 26px; }
        /* Nouvel An 2027 : l'animation remplace la photo, l'accroche et les compteurs (même fond que la vidéo) */
        .lv-hero-2027 { background: #1A1410; }
        .lv-hero-2027 .lv-hero-in { padding-top: 0; }
        .lv-hero-2027 .hero-2027 { margin: 0 -12px 10px; }
        /* Arrivée par un lien de ville, sur téléphone */
        .lotbo-vue-liste .lv-hero-court { margin-bottom: 12px; }
        .lv-hero-court .lv-hero-in { padding: 12px 12px 12px; }
        .lv-kick { font-size: calc(11px * var(--lb-echelle, 1)); letter-spacing: .14em; text-transform: uppercase; color: #E8B49A; margin: 0; }
        .lv-tag { font-family: Georgia, serif; font-style: italic; font-weight: bold; font-size: calc(28px * var(--lb-echelle, 1)); line-height: 1.15; margin: 6px 0 0; color: #F7F2E8; }
        .lv-cpt { display: flex; justify-content: center; gap: 40px; margin: 18px 0 24px; }
        .lv-cpt b { display: block; font-size: calc(34px * var(--lb-echelle, 1)); line-height: 1.1; font-weight: bold; color: #F08A5D; }
        .lv-cpt span { font-size: calc(12px * var(--lb-echelle, 1)); color: #D9C9B0; }
        .lv-rech { max-width: 640px; margin: 0 auto; display: flex; align-items: center; gap: 10px; background: var(--lb-surface, #fff); border-radius: calc(30px * var(--lb-rayon, 1)); padding: 8px 8px 8px 18px; color: var(--lb-doux, #8C5A40); box-shadow: 0 6px 22px rgba(0,0,0,.25); }
        .lv-rech input { flex: 1; min-width: 0; border: none; outline: none; background: transparent; font-size: calc(15px * var(--lb-echelle, 1)); color: var(--lb-texte, #1A1410); padding: 8px 0; }
        .lv-rech button { display: inline-flex; align-items: center; gap: 6px; flex: none; border: none; cursor: pointer; background: var(--lb-fond, #F7F2E8); color: var(--lb-doux, #5C4A3E); border-radius: calc(20px * var(--lb-rayon, 1)); padding: 9px 14px; font-size: calc(13px * var(--lb-echelle, 1)); font-weight: bold; }
        .lv-rech button.on { background: var(--lb-accent, #C8431A); color: #fff; }
        .lv-cats { display: flex; gap: 6px; margin: 20px auto 0; max-width: 760px; overflow-x: auto; scrollbar-width: none; justify-content: flex-start; padding-bottom: 2px; }
        .lv-cats::-webkit-scrollbar { display: none; }
        .lv-cats button { flex: none; width: 74px; display: flex; flex-direction: column; align-items: center; gap: 5px; background: none; border: none; cursor: pointer; color: #E8DCCB; font-size: calc(11px * var(--lb-echelle, 1)); }
        .lv-cats i { width: 52px; height: 52px; border-radius: calc(18px * var(--lb-rayon, 1)); background: linear-gradient(180deg, rgba(247,242,232,.22), rgba(247,242,232,.08)); box-shadow: inset 0 1px 0 rgba(255,255,255,.16), 0 4px 10px rgba(0,0,0,.18); color: #F7F2E8; display: flex; align-items: center; justify-content: center; transition: transform .15s ease; }
        .lv-cats button:hover i { transform: translateY(-2px); }
        .lv-cats button.on i { background: linear-gradient(180deg, #E0602F, var(--lb-accent, #C8431A)); box-shadow: inset 0 1px 0 rgba(255,255,255,.3), 0 6px 14px color-mix(in srgb, var(--lb-accent, #C8431A) 45%, transparent); }
        .lv-cats button.on span { color: #fff; font-weight: bold; }
        .lv-chips { display: flex; gap: 8px; margin-top: 14px; overflow-x: auto; scrollbar-width: none; justify-content: flex-start; }
        .lv-chips::-webkit-scrollbar { display: none; }
        .lv-chips button { flex: none; border: 1px solid rgba(247,242,232,.35); background: transparent; color: #F7F2E8; border-radius: calc(16px * var(--lb-rayon, 1)); padding: 6px 13px; font-size: calc(12px * var(--lb-echelle, 1)); cursor: pointer; }
        .lv-chips button.on { background: var(--lb-fond, #F7F2E8); color: var(--lb-texte, #1A1410); border-color: var(--lb-bord, #F7F2E8); font-weight: bold; }
        .lv-chips button.fete { display: inline-flex; align-items: center; gap: 5px; font-weight: bold; border-color: #E8620A; background: linear-gradient(90deg, color-mix(in srgb, var(--lb-accent, #C8431A) 55%, transparent), rgba(232,98,10,.45)); color: #F7F2E8; }
        .lv-chips button.fete.on { background: linear-gradient(90deg, var(--lb-accent, #C8431A), #E8620A); border-color: #E8620A; color: #fff; box-shadow: 0 0 0 2px rgba(247,242,232,.9); }
        .lv-fete { display: flex; gap: 10px; align-items: center; margin-bottom: 14px; background: #1A1410; color: #F7F2E8; border-radius: calc(16px * var(--lb-rayon, 1)); padding: 12px 14px; }
        .lv-fete-ic { width: 36px; height: 36px; border-radius: calc(12px * var(--lb-rayon, 1)); background: linear-gradient(135deg, var(--lb-accent, #C8431A), #E8620A); display: flex; align-items: center; justify-content: center; flex: none; color: #fff; }
        .lv-fete p { margin: 0; font-size: calc(13px * var(--lb-echelle, 1)); line-height: 1.35; }
        .lv-fete small { color: #E8B49A; font-size: calc(11px * var(--lb-echelle, 1)); }
        .lv-fete button { margin-left: auto; background: none; border: none; color: #E8B49A; font-size: calc(12px * var(--lb-echelle, 1)); text-decoration: underline; cursor: pointer; white-space: nowrap; }
        .lv-une { display: none; }
        @media (max-width: 767px) {
          .lv-hero { border-radius: 0; }
          .lv-hero-in { padding: 34px 12px 20px; }
          .lv-tag { font-size: calc(22px * var(--lb-echelle, 1)); }
          .lv-cpt { gap: 22px; }
          .lv-cpt b { font-size: calc(24px * var(--lb-echelle, 1)); }
        }
        @media (min-width: 768px) {
          .lv-cats, .lv-chips { justify-content: center; }
          .lv-hero-in { padding: 64px 32px 30px; }
          .lv-hero-2027 .hero-2027 { margin: 0 -32px 12px; }
          .lv-tag { font-size: calc(38px * var(--lb-echelle, 1)); }
          .lv-cpt b { font-size: calc(42px * var(--lb-echelle, 1)); }
        }
        @media (min-width: 1024px) {
          .lv-corps { display: grid; grid-template-columns: minmax(0, 1fr) 300px; gap: 24px; align-items: start; }
          .lv-une-haut { display: none; }
          /* 12 déc. 2026 : colonne fixe qui défile toute seule, comme dans Ansanm */
          .lv-une { display: block; position: sticky; top: 12px; max-height: calc(100dvh - 112px); overflow-y: auto; overscroll-behavior: contain; scrollbar-width: thin; scrollbar-color: #4A3B31 transparent; background: linear-gradient(160deg, #2C1E16 0%, #1A1410 100%); color: #F7F2E8; border-radius: calc(18px * var(--lb-rayon, 1)); padding: 14px; box-shadow: inset 0 1px 0 rgba(255,255,255,.06), 0 12px 30px rgba(26,20,16,.28); }
          .lv-une-t { display: inline-flex; align-items: center; gap: 6px; font-size: calc(13px * var(--lb-echelle, 1)); font-weight: bold; color: var(--lb-texte, #1A1410); background: var(--lb-fond, #F7F2E8); border-radius: calc(12px * var(--lb-rayon, 1)); padding: 6px 12px; margin: 0 0 10px; box-shadow: 0 4px 14px rgba(232,134,95,.35); }
          .lv-une-l { display: flex; gap: 10px; align-items: center; padding: 9px 0; border-top: 1px solid #3A2E26; text-decoration: none; color: inherit; }
          .lv-une-l:first-of-type { border-top: none; }
          .lv-une-l img { width: 58px; height: 58px; border-radius: calc(10px * var(--lb-rayon, 1)); object-fit: cover; flex: none; }
          .lv-ville-l { padding: 8px 0; }
          .lv-ville-l:hover .lv-une-n { text-decoration: underline; }
          .lv-ville-r { width: 24px; height: 24px; border-radius: 50%; flex: none; display: grid; place-items: center; font-size: calc(11px * var(--lb-echelle, 1)); font-weight: bold; color: #F7F2E8; }
          .lv-une::-webkit-scrollbar { width: 6px; } .lv-une::-webkit-scrollbar-thumb { background: #4A3B31; border-radius: calc(6px * var(--lb-rayon, 1)); }
          .lv-une-n { font-size: calc(13px * var(--lb-echelle, 1)); font-weight: bold; margin: 0; line-height: 1.3; display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; overflow: hidden; }
          .lv-une-m { font-size: calc(11px * var(--lb-echelle, 1)); color: #C9B79F; margin: 2px 0 0; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
          .lv-corps .lotbo-grid-evenements { grid-template-columns: repeat(3, 1fr); }
        }
        /* Mobile < 768px — densité (29 nov. 2026) : images bord à bord, séparateurs fins */
        @media (max-width: 767px) {
          .lotbo-vue-liste { padding-left: 0 !important; padding-right: 0 !important; }
          .lotbo-vue-liste > *:not(.lv-hero):not(.lv-corps) { margin-left: 12px; margin-right: 12px; }
          .lv-principal > *:not(.lotbo-grid-evenements) { margin-left: 12px; margin-right: 12px; }
          .lotbo-grid-evenements { gap: 0 !important; }
          .lotbo-event-card {
            flex-direction: column; align-items: stretch; gap: 0;
            background: transparent; border: none; border-radius: 0; box-shadow: none;
            padding: 0 0 12px; margin: 0 0 12px; border-bottom: 1px solid var(--lb-bord, #E8DFD1);
          }
          .lotbo-event-card:hover { box-shadow: none; transform: none; }
          .lotbo-event-card .card-image,
          .lotbo-event-card .card-image-placeholder {
            width: 100%; height: auto; aspect-ratio: 16 / 9; border-radius: 0; font-size: calc(40px * var(--lb-echelle, 1));
          }
          .lotbo-event-card .card-body { padding: 8px 12px 0; }
          .card-titre { white-space: normal; font-size: calc(15px * var(--lb-echelle, 1)); }
          .card-actions { display: flex; align-items: center; gap: 16px; margin-top: 8px; }
          .card-actions button { display: inline-flex; align-items: center; gap: 5px; background: none; border: none; padding: 0; color: var(--lb-doux, #5C4A3E); font-size: calc(12px * var(--lb-echelle, 1)); font-weight: bold; cursor: pointer; }
          .card-voir { margin-left: auto; color: var(--lb-accent, #C8431A); font-size: calc(12px * var(--lb-echelle, 1)); font-weight: bold; }
        }

        /* Tablette — 2 colonnes ≥ 768px */
        @media (min-width: 768px) {
          .lotbo-grid-evenements {
            grid-template-columns: repeat(2, 1fr);
            gap: 16px;
          }
          .lotbo-event-card {
            flex-direction: column;
            gap: 0;
            padding: 0;
            border-radius: calc(14px * var(--lb-rayon, 1));
            align-items: stretch;
          }
          .lotbo-event-card .card-image {
            width: 100%;
            height: 160px;
            border-radius: 14px 14px 0 0;
            aspect-ratio: 16/9;
          }
          .lotbo-event-card .card-image-placeholder {
            width: 100%;
            height: 160px;
            border-radius: 14px 14px 0 0;
            font-size: calc(40px * var(--lb-echelle, 1));
            aspect-ratio: 16/9;
          }
          .lotbo-event-card .card-body {
            padding: 14px;
          }
          .card-titre {
            font-size: calc(15px * var(--lb-echelle, 1));
            white-space: normal;
            display: -webkit-box;
            -webkit-line-clamp: 2;
            -webkit-box-orient: vertical;
            overflow: hidden;
            text-overflow: unset;
          }
          .lotbo-vue-liste {
            padding-left: 32px !important;
            padding-right: 32px !important;
          }
        }

        /* Desktop — 3 colonnes ≥ 1024px */
        @media (min-width: 1024px) {
          .lotbo-grid-evenements {
            grid-template-columns: repeat(3, 1fr);
            gap: 20px;
          }
          .lotbo-event-card .card-image,
          .lotbo-event-card .card-image-placeholder {
            height: 170px;
          }
        }

        /* Grand écran — 4 colonnes ≥ 1280px */
        @media (min-width: 1280px) {
          .lotbo-grid-evenements {
            grid-template-columns: repeat(4, 1fr);
            gap: 20px;
          }
          .lotbo-vue-liste {
            padding-left: 48px !important;
            padding-right: 48px !important;
          }
        }

        /* ── À la une : carrousel mobile / grille tablette-desktop ── */
        .aune-carousel { display: block; }
        .aune-grid     { display: none;  }
        @media (min-width: 768px) {
          .aune-carousel { display: none; }
          .aune-grid     { display: grid; grid-template-columns: repeat(2, 1fr); gap: 16px; }
        }
        @media (min-width: 1024px) {
          .aune-grid { grid-template-columns: repeat(3, 1fr); }
        }

        /* ── À la une bottom sheet (carte mode) — masqué sur desktop ── */
        .aune-sheet {
          position: fixed;
          bottom: 64px;
          left: 0; right: 0;
          z-index: 40;
          background: var(--lb-fond, #F7F2E8);
          border-radius: 16px 16px 0 0;
          box-shadow: 0 -4px 24px rgba(26,20,16,0.16);
          pointer-events: auto;
          max-height: calc(50vh - 64px);
          overflow-y: auto;
          padding-bottom: 8px;
        }
        @media (min-width: 641px) {
          .aune-sheet {
            left: auto; right: 16px;
            bottom: auto; top: 50%;
            transform: translateY(-50%);
            width: 280px;
            border-radius: calc(16px * var(--lb-rayon, 1));
            box-shadow: 0 4px 24px rgba(26,20,16,0.18);
          }
        }
        /* Masquer le bottom sheet sur desktop — la sidebar prend le relais */
        @media (min-width: 1024px) {
          .aune-sheet { display: none !important; }
        }

        /* ── Sidebar desktop ── */
        .lotbo-sidebar {
          display: none;
        }
        @media (min-width: 1024px) {
          .lotbo-carte-wrapper {
            display: flex;
            flex: 1;
            min-height: 0;
            position: relative;
          }
          .lotbo-carte-inner {
            flex: 1;
            position: relative;
            min-width: 0;
          }
          .lotbo-sidebar {
            display: flex;
            flex-direction: column;
            width: 300px;
            flex-shrink: 0;
            background: var(--lb-fond, #F7F2E8);
            border-left: 1px solid var(--lb-bord, #E8E0D0);
            overflow-y: auto;
            padding: 16px 0 80px;
          }
        }
        @media (min-width: 1280px) {
          .lotbo-sidebar {
            width: 320px;
          }
        }

        /* ── Cards À la une dans la sidebar ── */
        .sidebar-aune-card {
          display: flex;
          gap: 10px;
          align-items: center;
          padding: 10px 16px;
          text-decoration: none;
          color: var(--lb-texte, #1A1410);
          border-bottom: 1px solid var(--lb-bord, #F0EBE3);
          transition: background 0.12s;
        }
        .sidebar-aune-card:last-child {
          border-bottom: none;
        }
        .sidebar-aune-card:hover {
          background: var(--lb-puce, #F0EBE3);
        }
        .sidebar-aune-card.active {
          background: color-mix(in srgb, var(--lb-accent, #C8431A) 6%, transparent);
          border-left: 3px solid var(--lb-accent, #C8431A);
          padding-left: 13px;
        }
        .sidebar-aune-img {
          width: 52px;
          height: 52px;
          object-fit: cover;
          border-radius: calc(8px * var(--lb-rayon, 1));
          flex-shrink: 0;
        }
        .sidebar-aune-titre {
          font-size: calc(13px * var(--lb-echelle, 1));
          font-weight: 600;
          color: var(--lb-texte, #1A1410);
          line-height: 1.3;
          display: -webkit-box;
          -webkit-line-clamp: 2;
          -webkit-box-orient: vertical;
          overflow: hidden;
          margin-bottom: 3px;
        }
        .sidebar-aune-meta {
          font-size: calc(11px * var(--lb-echelle, 1));
          color: var(--lb-doux, #8C5A40);
          white-space: nowrap;
          overflow: hidden;
          text-overflow: ellipsis;
        }

        /* ── Top villes dans la sidebar ── */
        .sidebar-ville-row {
          display: flex;
          align-items: center;
          justify-content: space-between;
          padding: 9px 16px;
          cursor: pointer;
          border-radius: calc(8px * var(--lb-rayon, 1));
          margin: 0 8px;
          transition: background 0.12s;
          text-decoration: none;
          color: var(--lb-texte, #1A1410);
        }
        .sidebar-ville-row:hover {
          background: var(--lb-puce, #F0EBE3);
        }
        .puce-rubrique {
          display: inline-flex; align-items: center; justify-content: center; flex-shrink: 0;
          width: 24px; height: 24px; border-radius: calc(8px * var(--lb-rayon, 1));
          background: color-mix(in srgb, var(--lb-accent, #C8431A) 10%, transparent); color: var(--lb-accent, #C8431A);
        }
        .pastille-alune {
          display: inline-flex; align-items: center; gap: 5px;
          background: var(--lb-accent, #C8431A); color: #F7F2E8; padding: 4px 10px; border-radius: 999px; font-size: calc(11px * var(--lb-echelle, 1)); font-weight: bold;
        }
        .pastille-alune.epinglee { background: var(--lb-fond, #F7F2E8); color: var(--lb-accent, #C8431A); }
        .sidebar-section-title {
          display: flex; align-items: center; gap: 8px;
          font-size: calc(10px * var(--lb-echelle, 1));
          font-weight: 700;
          color: var(--lb-doux, #8C5A40);
          text-transform: uppercase;
          letter-spacing: 0.08em;
          padding: 14px 16px 8px;
        }
        .sidebar-divider {
          height: 1px;
          background: var(--lb-puce, #E8E0D0);
          margin: 4px 0;
        }
      `}</style>

      {/* ══════════════════════════════════════
          DRAWER
      ══════════════════════════════════════ */}
      {drawerOuvert && (
        <>
          <div onClick={() => setDrawerOuvert(false)} style={{ position: 'fixed', inset: 0, zIndex: 50, background: 'rgba(0,0,0,0.6)', backdropFilter: 'blur(4px)' }} />
          <div style={{ position: 'fixed', top: 0, left: 0, bottom: 0, width: 280, zIndex: 51, background: '#1A1410', borderRight: '1px solid #2a2a2a', display: 'flex', flexDirection: 'column', padding: '24px 20px' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 32 }}>
              <div style={{ fontFamily: 'serif', fontStyle: 'italic', fontSize: 'calc(22px * var(--lb-echelle, 1))', fontWeight: 'bold' }}>
                <span style={{ color: '#F7F2E8' }}>lot</span><span style={{ color: 'var(--lb-accent, #C8431A)' }}>bo</span>
              </div>
              <button onClick={() => setDrawerOuvert(false)} aria-label={t.nav.choixAjout.fermer} style={{ background: 'color-mix(in srgb, var(--lb-surface, #FFFFFF) 6%, transparent)', border: 'none', color: '#F7F2E8', borderRadius: 999, width: 36, height: 36, cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center' }}><Icone nom="fermer" taille={18} /></button>
            </div>

            <div style={{ marginBottom: 24 }}>
              <p style={{ color: 'var(--lb-doux, #8C5A40)', fontSize: 'calc(11px * var(--lb-echelle, 1))', textTransform: 'uppercase', letterSpacing: 1, marginBottom: 8 }}>{t.nav.langue}</p>
              <select value={langue} onChange={e => setLangue(e.target.value as Langue)} style={{ background: 'color-mix(in srgb, var(--lb-surface, #FFFFFF) 6%, transparent)', color: '#F7F2E8', border: '1px solid #2a2a2a', borderRadius: 'calc(10px * var(--lb-rayon, 1))', padding: '10px 12px', fontSize: 'calc(14px * var(--lb-echelle, 1))', cursor: 'pointer', outline: 'none', width: '100%' }}>
                {Object.entries(langues).map(([code, info]) => (
                  <option key={code} value={code}>{info.drapeau} {String((info as Record<string, unknown>).nom ?? code)}</option>
                ))}
              </select>
            </div>

            <div style={{ height: 1, background: '#2a2a2a', marginBottom: 24 }} />

            <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
              {!user ? (
                <>
                  <a href="/login" onClick={() => setDrawerOuvert(false)} style={{ display: 'flex', alignItems: 'center', gap: 12, padding: '12px 16px', borderRadius: 'calc(12px * var(--lb-rayon, 1))', background: 'color-mix(in srgb, var(--lb-accent, #C8431A) 12%, transparent)', color: 'var(--lb-accent, #C8431A)', textDecoration: 'none', fontSize: 'calc(14px * var(--lb-echelle, 1))', fontWeight: 'bold' }}><Icone nom="cle" taille={18} />{t.nav.seConnecter}</a>
                  <a href="/inscription" onClick={() => setDrawerOuvert(false)} style={{ display: 'flex', alignItems: 'center', gap: 12, padding: '12px 16px', borderRadius: 'calc(12px * var(--lb-rayon, 1))', background: 'color-mix(in srgb, var(--lb-surface, #FFFFFF) 4%, transparent)', color: '#F7F2E8', textDecoration: 'none', fontSize: 'calc(14px * var(--lb-echelle, 1))' }}><Icone nom="cloche" taille={18} />{t.nav.recevoirEvenements}</a>
                </>
              ) : (
                <>
                  <a href="/profil" onClick={() => setDrawerOuvert(false)} style={{ display: 'flex', alignItems: 'center', gap: 12, padding: '12px 16px', borderRadius: 'calc(12px * var(--lb-rayon, 1))', background: 'color-mix(in srgb, var(--lb-surface, #FFFFFF) 4%, transparent)', color: '#F7F2E8', textDecoration: 'none', fontSize: 'calc(14px * var(--lb-echelle, 1))' }}><Icone nom="organisateur" taille={18} />{t.nav.profil}</a>
                  <a href="/inscription" onClick={() => setDrawerOuvert(false)} style={{ display: 'flex', alignItems: 'center', gap: 12, padding: '12px 16px', borderRadius: 'calc(12px * var(--lb-rayon, 1))', background: 'color-mix(in srgb, var(--lb-surface, #FFFFFF) 4%, transparent)', color: '#F7F2E8', textDecoration: 'none', fontSize: 'calc(14px * var(--lb-echelle, 1))' }}><Icone nom="cloche" taille={18} />{t.nav.recevoirEvenements}</a>
                  {isAdmin && <a href="/admin" onClick={() => setDrawerOuvert(false)} style={{ display: 'flex', alignItems: 'center', gap: 12, padding: '12px 16px', borderRadius: 'calc(12px * var(--lb-rayon, 1))', background: 'color-mix(in srgb, var(--lb-surface, #FFFFFF) 4%, transparent)', color: '#D4A820', textDecoration: 'none', fontSize: 'calc(14px * var(--lb-echelle, 1))' }}><Icone nom="admin" taille={18} />{t.nav.panelAdmin}</a>}
                  <a href="/classement" onClick={() => setDrawerOuvert(false)} style={{ display: 'flex', alignItems: 'center', gap: 12, padding: '12px 16px', borderRadius: 'calc(12px * var(--lb-rayon, 1))', background: 'color-mix(in srgb, var(--lb-surface, #FFFFFF) 4%, transparent)', color: '#F7F2E8', textDecoration: 'none', fontSize: 'calc(14px * var(--lb-echelle, 1))' }}><Icone nom="trophee" taille={18} />{t.nav.classement}</a>
                  <a href="/organisations" onClick={() => setDrawerOuvert(false)} style={{ display: 'flex', alignItems: 'center', gap: 12, padding: '12px 16px', borderRadius: 'calc(12px * var(--lb-rayon, 1))', background: 'color-mix(in srgb, var(--lb-surface, #FFFFFF) 4%, transparent)', color: '#F7F2E8', textDecoration: 'none', fontSize: 'calc(14px * var(--lb-echelle, 1))' }}><Icone nom="culture" taille={18} />{t.organisations.titre}</a>
                  <a href="/apropos" onClick={() => setDrawerOuvert(false)} style={{ display: 'flex', alignItems: 'center', gap: 12, padding: '12px 16px', borderRadius: 'calc(12px * var(--lb-rayon, 1))', background: 'color-mix(in srgb, var(--lb-surface, #FFFFFF) 4%, transparent)', color: '#F7F2E8', textDecoration: 'none', fontSize: 'calc(14px * var(--lb-echelle, 1))' }}><Icone nom="info" taille={18} />{t.nav.aPropos}</a>
                  <button onClick={async () => { await supabase.auth.signOut(); setUser(null); setDrawerOuvert(false) }} style={{ display: 'flex', alignItems: 'center', gap: 12, padding: '12px 16px', borderRadius: 'calc(12px * var(--lb-rayon, 1))', background: 'color-mix(in srgb, var(--lb-surface, #FFFFFF) 4%, transparent)', color: 'var(--lb-doux, #8C5A40)', border: 'none', fontSize: 'calc(14px * var(--lb-echelle, 1))', cursor: 'pointer', textAlign: 'left', width: '100%' }}><Icone nom="deconnexion" taille={18} />{t.nav.deconnexion}</button>
                </>
              )}
            </div>

            <div style={{ marginTop: 'auto', paddingTop: 24 }}>
              <a href="/politique-confidentialite" onClick={() => setDrawerOuvert(false)} style={{ display: 'flex', alignItems: 'center', gap: 12, padding: '12px 16px', borderRadius: 'calc(12px * var(--lb-rayon, 1))', background: 'color-mix(in srgb, var(--lb-surface, #FFFFFF) 4%, transparent)', color: 'var(--lb-doux, #8C5A40)', textDecoration: 'none', fontSize: 'calc(13px * var(--lb-echelle, 1))' }}><Icone nom="cadenas" taille={18} />{t.nav.confidentialite}</a>
              <a href="/aide" onClick={() => setDrawerOuvert(false)} style={{ display: 'flex', alignItems: 'center', gap: 12, padding: '12px 16px', borderRadius: 'calc(12px * var(--lb-rayon, 1))', background: 'color-mix(in srgb, var(--lb-surface, #FFFFFF) 4%, transparent)', color: 'var(--lb-doux, #8C5A40)', textDecoration: 'none', fontSize: 'calc(13px * var(--lb-echelle, 1))' }}><Icone nom="aide" taille={18} />{t.nav.aide}</a>
              <a href="/cgu" onClick={() => setDrawerOuvert(false)} style={{ display: 'flex', alignItems: 'center', gap: 12, padding: '12px 16px', borderRadius: 'calc(12px * var(--lb-rayon, 1))', background: 'color-mix(in srgb, var(--lb-surface, #FFFFFF) 4%, transparent)', color: 'var(--lb-doux, #8C5A40)', textDecoration: 'none', fontSize: 'calc(13px * var(--lb-echelle, 1))' }}><Icone nom="formulaire" taille={18} />{t.nav.cgu}</a>
              <p style={{ color: '#2a2a2a', fontSize: 'calc(11px * var(--lb-echelle, 1))', textAlign: 'center', marginTop: 12 }}>Lotbo v1.0 · né en Haïti 🇭🇹</p>
            </div>
          </div>
        </>
      )}

      {/* ══════════════════════════════════════
          HEADER
      ══════════════════════════════════════ */}
      <div ref={headerRef} style={{ position: 'relative', zIndex: 20, display: 'flex', flexDirection: 'column', gap: 8, padding: '10px 12px', flexShrink: 0, background: 'var(--lb-fond, #F7F2E8)', borderBottom: '1px solid var(--lb-bord, #E8E0D0)' }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexShrink: 0 }}>
            <button className="lotbo-hamburger" onClick={() => setDrawerOuvert(true)} aria-label={t.ansanm.menu.titre.replace('Ansanm', 'LOTBO')} style={{ background: '#1A1410', border: 'none', color: '#F7F2E8', borderRadius: 999, padding: '7px 10px', cursor: 'pointer', flexShrink: 0, display: 'inline-flex', alignItems: 'center' }}><Icone nom="menu" taille={18} /></button>
            <HorlogeLocale t={t.horloge} douze={langue === 'en'} />

            <div className="lotbo-mode-header lotbo-mode-switcher" style={{ gap: 2, background: 'var(--lb-puce, #E8E0D0)', borderRadius: 999, padding: 3, flexShrink: 0 }}>
              <button onClick={() => setMode('carte')} style={{ padding: '5px 10px', borderRadius: 999, fontSize: 'calc(11px * var(--lb-echelle, 1))', fontWeight: 'bold', border: 'none', cursor: 'pointer', background: mode === 'carte' ? 'var(--lb-accent, #C8431A)' : 'transparent', color: mode === 'carte' ? 'white' : 'var(--lb-doux, #8C5A40)', display: 'inline-flex', alignItems: 'center', gap: 4 }}><Icone nom="plan" taille={13} />{t.carte.carte}</button>
              <button onClick={() => setMode('liste')} style={{ padding: '5px 10px', borderRadius: 999, fontSize: 'calc(11px * var(--lb-echelle, 1))', fontWeight: 'bold', border: 'none', cursor: 'pointer', background: mode === 'liste' ? 'var(--lb-accent, #C8431A)' : 'transparent', color: mode === 'liste' ? 'white' : 'var(--lb-doux, #8C5A40)', display: 'inline-flex', alignItems: 'center', gap: 4 }}><Icone nom="liste" taille={13} />{t.carte.liste}</button>
            </div>
          </div>

          <div style={{ padding: '5px 0', fontSize: 'calc(18px * var(--lb-echelle, 1))', fontWeight: 'bold', fontFamily: 'serif', fontStyle: 'italic', flexShrink: 0 }}>
            <span style={{ color: 'var(--lb-texte, #1A1410)' }}>lot</span><span style={{ color: 'var(--lb-accent, #C8431A)' }}>bo</span>
          </div>

          <div style={{ display: 'flex', gap: 6, flexShrink: 0, alignItems: 'center' }}>
            <a href="/apropos" className="lotbo-mode-header" style={{ color: 'var(--lb-doux, #8C5A40)', fontSize: 'calc(12px * var(--lb-echelle, 1))', textDecoration: 'none', whiteSpace: 'nowrap', background: 'var(--lb-puce, #E8E0D0)', borderRadius: 999, padding: '5px 10px' }}>{t.nav.aPropos}</a>
            <a href="/classement" className="lotbo-mode-header" style={{ color: 'var(--lb-doux, #8C5A40)', fontSize: 'calc(12px * var(--lb-echelle, 1))', textDecoration: 'none', whiteSpace: 'nowrap', background: 'var(--lb-puce, #E8E0D0)', borderRadius: 999, padding: '5px 10px' }}>{t.nav.classement}</a>
            <a href="/organisations" className="lotbo-mode-header" style={{ color: 'var(--lb-doux, #8C5A40)', fontSize: 'calc(12px * var(--lb-echelle, 1))', textDecoration: 'none', whiteSpace: 'nowrap', background: 'var(--lb-puce, #E8E0D0)', borderRadius: 999, padding: '5px 10px' }}>{t.organisations.titre}</a>
            <div className="lotbo-langue-desktop">
              <select value={langue} onChange={e => setLangue(e.target.value as Langue)} style={{ background: 'var(--lb-puce, #E8E0D0)', color: 'var(--lb-texte, #1A1410)', border: '1px solid var(--lb-bord, #E8E0D0)', borderRadius: 999, padding: '5px 8px', fontSize: 'calc(12px * var(--lb-echelle, 1))', cursor: 'pointer', outline: 'none' }}>
                {Object.entries(langues).map(([code, info]) => (
                  <option key={code} value={code}>{info.drapeau}</option>
                ))}
              </select>
            </div>
            <div className="lotbo-mode-header" style={{ gap: 6 }}>
              {user ? (
                <>
                  {isAdmin && <a href="/admin" aria-label={t.nav.panelAdmin} title={t.nav.panelAdmin} style={{ background: 'rgba(212,168,32,0.15)', color: '#D4A820', padding: '6px 10px', borderRadius: 999, textDecoration: 'none', display: 'inline-flex', alignItems: 'center' }}><Icone nom="admin" taille={16} /></a>}
                  <div style={{ position: 'relative' }}>
                    <button
                      onClick={() => setShowDesktopMenu(v => !v)}
                      style={{ background: '#1A1410', color: '#F7F2E8', border: 'none', padding: '6px 12px', borderRadius: 999, fontSize: 'calc(12px * var(--lb-echelle, 1))', fontWeight: 'bold', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: 6 }}
                    >
                      {t.nav.profil} <span style={{ opacity: 0.7, display: 'inline-flex' }}><Icone nom="chevron" taille={14} /></span>
                    </button>
                    {showDesktopMenu && (
                      <>
                        <div onClick={() => setShowDesktopMenu(false)} style={{ position: 'fixed', inset: 0, zIndex: 98 }} />
                        <div style={{ position: 'absolute', top: '100%', right: 0, zIndex: 99, marginTop: 6, background: 'var(--lb-surface, #FFFFFF)', border: '1px solid var(--lb-bord, #E8E0D0)', borderRadius: 'calc(12px * var(--lb-rayon, 1))', overflow: 'hidden', boxShadow: '0 4px 24px rgba(0,0,0,0.10)', minWidth: 160 }}>
                          <a href="/profil" onClick={() => setShowDesktopMenu(false)} style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '11px 16px', textDecoration: 'none', color: 'var(--lb-texte, #1A1410)', fontSize: 'calc(13px * var(--lb-echelle, 1))', fontWeight: 'bold', borderBottom: '1px solid var(--lb-bord, #F0E8DC)' }}>
                            <Icone nom="organisateur" taille={16} />{t.nav.profil}
                          </a>
                          <button onClick={async () => { await supabase.auth.signOut(); setUser(null); setShowDesktopMenu(false) }} style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '11px 16px', background: 'none', border: 'none', color: 'var(--lb-doux, #8C5A40)', fontSize: 'calc(13px * var(--lb-echelle, 1))', cursor: 'pointer', width: '100%', textAlign: 'left' }}>
                            <Icone nom="deconnexion" taille={16} />{t.nav.deconnexion}
                          </button>
                        </div>
                      </>
                    )}
                  </div>
                </>
              ) : (
                <a href="/login" style={{ background: '#1A1410', color: '#F7F2E8', border: 'none', padding: '6px 12px', borderRadius: 999, fontSize: 'calc(12px * var(--lb-echelle, 1))', fontWeight: 'bold', textDecoration: 'none' }}>{t.nav.connexion}</a>
              )}
            </div>
            <NotifCloche userId={user?.id} />
            <MenuAjoutEntete estAdmin={userRole === 'admin'} l={t.nav.choixAjout} libelle={t.nav.ajouter} className="lotbo-ajouter-header" style={{ background: 'var(--lb-accent, #C8431A)', color: 'white', padding: '6px 12px', borderRadius: 999, fontSize: 'calc(12px * var(--lb-echelle, 1))', fontWeight: 'bold', textDecoration: 'none', whiteSpace: 'nowrap', flexShrink: 0 }} />
          </div>
        </div>

        <div style={{ display: mode === 'liste' ? 'none' : 'flex', gap: 8, alignItems: 'center' }}>
          <input
            ref={searchRef}
            type="text"
            placeholder={t.carte.recherche}
            value={recherche}
            onChange={e => setRecherche(e.target.value)}
            onKeyDown={async e => {
              if (e.key === 'Enter' && mapRef.current) {
                const token = process.env.NEXT_PUBLIC_MAPBOX_TOKEN
                const url   = `https://api.mapbox.com/geocoding/v5/mapbox.places/${encodeURIComponent(recherche)}.json?access_token=${token}&limit=1`
                const res   = await fetch(url)
                const data  = await res.json()
                if (data.features?.length > 0) {
                  const [lng, lat] = data.features[0].center as [number, number]
                  mapRef.current.flyTo({ center: [lng, lat], zoom: 12 })
                  envolerMascotte({ raison: 'ville', ville: (data.features[0].text as string | undefined) ?? recherche })
                }
              }
            }}
            className="lotbo-recherche"
            style={{ flex: 1, background: 'var(--lb-surface, #FFFFFF)', color: 'var(--lb-texte, #1A1410)', border: '1px solid var(--lb-bord, #E8E0D0)', borderRadius: 999, padding: '8px 16px', fontSize: 'calc(13px * var(--lb-echelle, 1))', outline: 'none', minWidth: 0 }}
          />
          <button onClick={() => setFiltresOuverts(!filtresOuverts)} style={{ background: nbFiltres > 0 ? 'var(--lb-accent, #C8431A)' : '#1A1410', color: 'white', border: 'none', borderRadius: 999, padding: '8px 14px', fontSize: 'calc(12px * var(--lb-echelle, 1))', fontWeight: 'bold', cursor: 'pointer', flexShrink: 0, display: 'flex', alignItems: 'center', gap: 6 }}>
            <Icone nom="filtres" taille={15} />{t.carte.filtres} {nbFiltres > 0 && <span style={{ background: 'var(--lb-surface, #FFFFFF)', color: 'var(--lb-accent, #C8431A)', borderRadius: 999, fontSize: 'calc(10px * var(--lb-echelle, 1))', fontWeight: 'bold', padding: '1px 6px' }}>{nbFiltres}</span>}
          </button>
        </div>
      </div>

      {/* ══════════════════════════════════════
          PANNEAU FILTRES
      ══════════════════════════════════════ */}
      {filtresOuverts && (
        <div style={{ position: 'absolute', top: headerHeight, left: 12, right: 12, zIndex: 30, background: 'var(--lb-fond, #F7F2E8)', border: '1px solid var(--lb-bord, #E8E0D0)', borderRadius: 'calc(20px * var(--lb-rayon, 1))', padding: 20, display: 'flex', flexDirection: 'column', gap: 16, maxHeight: 'calc(100dvh - 220px)', overflowY: 'auto', boxShadow: '0 4px 24px rgba(26,20,16,0.12)' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 4 }}>
            <p style={{ color: 'var(--lb-doux, #8C5A40)', fontSize: 'calc(12px * var(--lb-echelle, 1))', fontWeight: 'bold' }}>{t.carte.filtres}</p>
            <button onClick={() => setFiltresOuverts(false)} style={{ background: 'none', border: 'none', cursor: 'pointer', color: 'var(--lb-doux, #8C5A40)', fontSize: 'calc(20px * var(--lb-echelle, 1))', lineHeight: 1, padding: '2px 6px', borderRadius: 'calc(6px * var(--lb-rayon, 1))' }} aria-label="Fermer les filtres"><Icone nom="fermer" taille={18} /></button>
          </div>
          <div>
            <p style={{ color: 'var(--lb-doux, #8C5A40)', fontSize: 'calc(11px * var(--lb-echelle, 1))', marginBottom: 8, textTransform: 'uppercase', letterSpacing: 1 }}>{t.carte.categorie}</p>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
              {CATEGORIES.map(cat => <button key={cat} onClick={() => setCategorie(cat)} style={btnStyle(categorie === cat)}>{cat}</button>)}
            </div>
          </div>
          <div>
            <p style={{ color: 'var(--lb-doux, #8C5A40)', fontSize: 'calc(11px * var(--lb-echelle, 1))', marginBottom: 8, textTransform: 'uppercase', letterSpacing: 1 }}>{t.carte.acces}</p>
            <div style={{ display: 'flex', gap: 6 }}>
              {['tous', 'public', 'prive'].map(a => <button key={a} onClick={() => setAcces(a)} style={btnStyle(acces === a)}>{a === 'tous' ? t.carte.tous : a === 'public' ? t.carte.public : t.carte.prive}</button>)}
            </div>
          </div>
          <div>
            <p style={{ color: 'var(--lb-doux, #8C5A40)', fontSize: 'calc(11px * var(--lb-echelle, 1))', marginBottom: 8, textTransform: 'uppercase', letterSpacing: 1 }}>{t.carte.prix}</p>
            <div style={{ display: 'flex', gap: 6 }}>
              {['tous', 'gratuit', 'payant'].map(p => <button key={p} onClick={() => setPrix(p)} style={btnStyle(prix === p)}>{p === 'tous' ? t.carte.tous : p === 'gratuit' ? t.carte.gratuit : t.carte.payant}</button>)}
            </div>
          </div>
          <div>
            <p style={{ color: 'var(--lb-doux, #8C5A40)', fontSize: 'calc(11px * var(--lb-echelle, 1))', marginBottom: 8, textTransform: 'uppercase', letterSpacing: 1 }}>{t.carte.periode}</p>
            <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginBottom: 10 }}>
              {fetesVisibles.map(f => {
                const actif = feteActive?.id === f.id
                return (
                  <button key={f.id} onClick={() => { setDateDebut(f.debut); setDateFin(f.fin) }} style={{ padding: '6px 12px', borderRadius: 999, fontSize: 'calc(12px * var(--lb-echelle, 1))', fontWeight: 'bold', border: `1px solid ${actif ? 'var(--lb-accent, #C8431A)' : '#E8620A'}`, cursor: 'pointer', whiteSpace: 'nowrap', background: actif ? 'var(--lb-accent, #C8431A)' : 'var(--lb-puce, #FFF4EC)', color: actif ? 'white' : 'var(--lb-accent, #C8431A)', display: 'inline-flex', alignItems: 'center', gap: 5 }}>
                    <PictoFete id={f.id} taille={12} />{nomFete(f.id)} · {libellePeriodeFete(f, langue)}
                  </button>
                )
              })}
              {[
                { id: 'aujourdhui', label: t.carte.aujourdhui, fn: () => { const d = new Date().toISOString().split('T')[0]; setDateDebut(d); setDateFin(d) }, check: () => { const d = new Date().toISOString().split('T')[0]; return dateDebut === d && dateFin === d } },
                { id: 'cetteSemaine', label: t.carte.cetteSemaine, fn: () => { const d = new Date(); const debut = new Date(d); debut.setDate(d.getDate() - d.getDay() + 1); const fin = new Date(debut); fin.setDate(debut.getDate() + 6); setDateDebut(debut.toISOString().split('T')[0]); setDateFin(fin.toISOString().split('T')[0]) }, check: () => { const d = new Date(); const debut = new Date(d); debut.setDate(d.getDate() - d.getDay() + 1); return dateDebut === debut.toISOString().split('T')[0] } },
                { id: 'ceMois', label: t.carte.ceMois, fn: () => { const d = new Date(); const debut = new Date(d.getFullYear(), d.getMonth(), 1); const fin = new Date(d.getFullYear(), d.getMonth() + 1, 0); setDateDebut(debut.toISOString().split('T')[0]); setDateFin(fin.toISOString().split('T')[0]) }, check: () => { const d = new Date(); return dateDebut === new Date(d.getFullYear(), d.getMonth(), 1).toISOString().split('T')[0] } },
                { id: 'ceWeekend', label: t.carte.ceWeekend, fn: () => { const d = new Date(); const sam = new Date(d); sam.setDate(d.getDate() + (6 - d.getDay())); const dim = new Date(sam); dim.setDate(sam.getDate() + 1); setDateDebut(sam.toISOString().split('T')[0]); setDateFin(dim.toISOString().split('T')[0]) }, check: () => { const d = new Date(); const sam = new Date(d); sam.setDate(d.getDate() + (6 - d.getDay())); return dateDebut === sam.toISOString().split('T')[0] } },
              ].map(p => (
                <button key={p.id} onClick={p.fn} style={{ padding: '6px 12px', borderRadius: 999, fontSize: 'calc(12px * var(--lb-echelle, 1))', fontWeight: 'bold', border: p.check() ? 'none' : '1px solid var(--lb-bord, #E8E0D0)', cursor: 'pointer', whiteSpace: 'nowrap', background: p.check() ? 'var(--lb-accent, #C8431A)' : 'var(--lb-fond, #F7F2E8)', color: p.check() ? 'white' : 'var(--lb-doux, #8C5A40)' }}>{p.label}</button>
              ))}
            </div>
            <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 4, flex: 1 }}>
                <label style={{ color: 'var(--lb-doux, #8C5A40)', fontSize: 'calc(10px * var(--lb-echelle, 1))' }}>{t.carte.du}</label>
                <input type="date" value={dateDebut} onChange={e => setDateDebut(e.target.value)} style={{ background: 'var(--lb-surface, #FFFFFF)', border: '1px solid var(--lb-bord, #E8E0D0)', borderRadius: 'calc(10px * var(--lb-rayon, 1))', color: 'var(--lb-texte, #1A1410)', fontSize: 'calc(13px * var(--lb-echelle, 1))', padding: '6px 10px', outline: 'none', cursor: 'pointer', width: '100%', colorScheme: 'light', minWidth: 0 }} />
              </div>
              <span style={{ color: 'var(--lb-doux, #8C5A40)', fontSize: 'calc(14px * var(--lb-echelle, 1))', marginTop: 14 }}>→</span>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 4, flex: 1 }}>
                <label style={{ color: 'var(--lb-doux, #8C5A40)', fontSize: 'calc(10px * var(--lb-echelle, 1))' }}>{t.carte.au}</label>
                <input type="date" value={dateFin} onChange={e => setDateFin(e.target.value)} style={{ background: 'var(--lb-surface, #FFFFFF)', border: '1px solid var(--lb-bord, #E8E0D0)', borderRadius: 'calc(10px * var(--lb-rayon, 1))', color: 'var(--lb-texte, #1A1410)', fontSize: 'calc(13px * var(--lb-echelle, 1))', padding: '6px 10px', outline: 'none', cursor: 'pointer', width: '100%', colorScheme: 'light', minWidth: 0 }} />
              </div>
            </div>
          </div>
          <div style={{ display: 'flex', gap: 10, marginTop: 4 }}>
            <button onClick={() => { setCategorie('Toutes'); setAcces('tous'); setPrix('tous'); setDateDebut(''); setDateFin('') }} style={{ flex: 1, background: 'var(--lb-surface, #FFFFFF)', color: 'var(--lb-doux, #8C5A40)', border: '1px solid var(--lb-bord, #E8E0D0)', borderRadius: 999, padding: '10px', fontSize: 'calc(13px * var(--lb-echelle, 1))', cursor: 'pointer', fontWeight: 'bold' }}>{t.carte.reinitialiser}</button>
            <button onClick={() => setFiltresOuverts(false)} style={{ flex: 2, background: 'var(--lb-accent, #C8431A)', color: 'white', border: 'none', borderRadius: 999, padding: '10px', fontSize: 'calc(13px * var(--lb-echelle, 1))', cursor: 'pointer', fontWeight: 'bold' }}>{t.carte.appliquer}</button>
          </div>
        </div>
      )}

      {/* ══════════════════════════════════════
          VUE LISTE — UX4 grille responsive
      ══════════════════════════════════════ */}
      {mode === 'liste' && (
        <div className="lotbo-vue-liste" style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, background: 'var(--lb-fond, #F7F2E8)', zIndex: 5, overflowY: 'auto', paddingTop: headerHeight + 8, paddingLeft: 16, paddingRight: 16, paddingBottom: 80 }}>

          {/* ── Bandeau vue liste (29 nov. 2026) : espace façon accueil Google, photo en fond ── */}
          <section className={hero2027 ? 'lv-hero lv-hero-2027' : arriveeVille ? 'lv-hero lv-hero-court' : 'lv-hero'}>
            {!hero2027 && <div className="lv-hero-photo" />}
            {!hero2027 && <div className="lv-hero-voile" />}
            <div className="lv-hero-in">
              {hero2027 ? (
                <HeroNouvelAn><h2>{t.carte.tagline}</h2></HeroNouvelAn>
              ) : !arriveeVille && (
                <>
                  <p className="lv-kick">{t.carte.surtitre}</p>
                  <h2 className="lv-tag">{t.carte.tagline}</h2>
                  <div className="lv-cpt">
                    <div><b><CompteurAnime valeur={totalEvenementsBase || evenements.length} /></b><span>{t.sidebar.evenements}</span></div>
                    <div><b><CompteurAnime valeur={statsApp.villes} /></b><span>{t.carte.villes}</span></div>
                    <div><b><CompteurAnime valeur={statsApp.pays} /></b><span>{t.carte.pays}</span></div>
                  </div>
                </>
              )}
              <div className="lv-rech">
                <Icone nom="recherche" taille={20} />
                <input type="text" value={recherche} onChange={e => setRecherche(e.target.value)} placeholder={t.carte.recherche} aria-label={t.carte.recherche} />
                <button type="button" onClick={() => setFiltresOuverts(!filtresOuverts)} className={nbFiltres > 0 ? 'on' : undefined}>
                  <Icone nom="filtres" taille={16} />{t.listeAccueil.filtres}{nbFiltres > 0 ? ` · ${nbFiltres}` : ''}
                </button>
              </div>
              {!arriveeVille && <div className="lv-cats">
                {CATEGORIES.map(cat => (
                  <button key={cat} type="button" className={categorie === cat ? 'on' : undefined} onClick={() => setCategorie(cat)}>
                    <i>{cat === 'Toutes' ? <Icone nom="tout" taille={22} /> : <Icone3D nom={icone3DCategorie(cat)} taille={34} />}</i>
                    <span>{cat === 'Toutes' ? t.carte.tous : cat}</span>
                  </button>
                ))}
              </div>}
              <div className="lv-chips">
                {fetesVisibles.map(f => (
                  <button key={f.id} type="button" className={feteActive?.id === f.id ? 'fete on' : 'fete'} onClick={() => { setDateDebut(f.debut); setDateFin(f.fin) }}>
                    <PictoFete id={f.id} />{nomFete(f.id)} · {libellePeriodeFete(f, langue)}
                  </button>
                ))}
                {RACCOURCIS_DATES.map(r => {
                  const [d, f] = r.plage()
                  const actif = r.id === 'tout' ? (!dateDebut && !dateFin) : (dateDebut === d && dateFin === f)
                  return (
                    <button key={r.id} type="button" className={actif ? 'on' : undefined} onClick={() => { setDateDebut(d); setDateFin(f) }}>
                      {r.id === 'tout' ? t.listeAccueil.toutesDates : r.id === 'jour' ? t.carte.aujourdhui : r.id === 'weekend' ? t.carte.ceWeekend : t.carte.ceMois}
                    </button>
                  )
                })}
                <button type="button" className={prix === 'gratuit' ? 'on' : undefined} onClick={() => setPrix(prix === 'gratuit' ? 'tous' : 'gratuit')}>{t.carte.gratuit}</button>
              </div>
            </div>
          </section>

          <div className="lv-corps">
          <div className="lv-principal">
          {feteActive && (
            <div className="lv-fete">
              <div className="lv-fete-ic"><PictoFete id={feteActive.id} taille={18} /></div>
              <p>
                <b>{t.carte.fetes.surLotbo.replace('{fete}', nomFete(feteActive.id))}</b><br />
                <small>{libellePeriodeFete(feteActive, langue)} · {evenementsListeFiltres.length === 1 ? t.carte.fetes.unEvenement : t.carte.fetes.nbEvenements.replace('{n}', String(evenementsListeFiltres.length))}</small>
              </p>
              <button type="button" onClick={() => { setDateDebut(''); setDateFin('') }}>{t.carte.fetes.effacer}</button>
            </div>
          )}
          {/* ══ Section "À la une" — masquée quand un filtre est actif, pour laisser place aux résultats ══ */}
          {aLaUne.length > 0 && !filtreActifPourAffichage && (
            <div className="lv-une-haut" style={{ marginBottom: 32 }}>
              <p style={{ color: 'var(--lb-doux, #8C5A40)', fontSize: 'calc(11px * var(--lb-echelle, 1))', textTransform: 'uppercase', letterSpacing: '0.08em', marginBottom: 12, fontWeight: 'bold', display: 'flex', alignItems: 'center', gap: 8 }}><PuceRubrique nom="flamme" />{t.sidebar.alune}</p>

              {/* Mobile — carrousel */}
              <div className="aune-carousel">
                <div
                  style={{ position: 'relative', borderRadius: 'calc(16px * var(--lb-rayon, 1))', overflow: 'hidden', background: '#1A1410' }}
                  onTouchStart={e => { touchStartX.current = e.touches[0].clientX }}
                  onTouchEnd={e => {
                    const dx = e.changedTouches[0].clientX - touchStartX.current
                    if (Math.abs(dx) > 40) setCarouselIdx(prev =>
                      dx < 0 ? (prev + 1) % aLaUne.length : (prev - 1 + aLaUne.length) % aLaUne.length
                    )
                  }}
                >
                  {aLaUne.map((ev, i) => (
                    <a key={ev.id} href={'/evenement/' + ev.id} style={{ display: i === carouselIdx ? 'block' : 'none', position: 'relative', textDecoration: 'none' }}>
                      <img src={getEventImage(ev.image_url, ev.categorie)} alt={ev.titre} style={{ width: '100%', height: 220, objectFit: 'cover', display: 'block' }} onError={(e) => { if (ev.image_url) { (e.target as HTMLImageElement).style.display = 'none'; return; } const img = e.target as HTMLImageElement; const fb = FALLBACK_IMAGES[ev.categorie]; if (fb && img.src !== fb) img.src = fb }} />
                      <div style={{ position: 'absolute', inset: 0, background: 'linear-gradient(to top, rgba(26,20,16,0.93) 0%, rgba(26,20,16,0.25) 55%, transparent 100%)' }} />
                      <div style={{ position: 'absolute', top: 12, left: 12 }}>
                        <span className={ev.mis_en_avant ? 'pastille-alune epinglee' : 'pastille-alune'}>
                          <Icone nom={ev.mis_en_avant ? 'epingle' : 'flamme'} taille={12} />
                          {ev.mis_en_avant ? `${t.sidebar.epingle} · ${t.sidebar.alune}` : t.sidebar.alune}
                        </span>
                      </div>
                      <button onClick={(e) => toggleFavori(e, ev.id)} disabled={togglingFavori === ev.id} aria-label={favoris.has(ev.id) ? 'Retirer des favoris' : 'Ajouter aux favoris'}
                        style={{ position: 'absolute', top: 10, right: 12, background: 'color-mix(in srgb, var(--lb-surface, #FFFFFF) 90%, transparent)', border: 'none', borderRadius: '50%', width: 30, height: 30, display: 'flex', alignItems: 'center', justifyContent: 'center', cursor: 'pointer', padding: 0 }}>
                        <svg width="14" height="14" viewBox="0 0 24 24" fill="none">
                          <path d="M5 3h14a1 1 0 011 1v17l-7-4-7 4V4a1 1 0 011-1z" stroke={favoris.has(ev.id) ? '#C8431A' : '#8C5A40'} strokeWidth="1.8" fill={favoris.has(ev.id) ? '#C8431A' : 'none'} />
                        </svg>
                      </button>
                      <div style={{ position: 'absolute', bottom: 36, left: 14, right: 14 }}>
                        <p style={{ color: '#F7F2E8', fontWeight: 'bold', fontSize: 'calc(17px * var(--lb-echelle, 1))', marginBottom: 4, lineHeight: 1.3 }}>{ev.titre}</p>
                        <p style={{ color: 'rgba(247,242,232,0.8)', fontSize: 'calc(12px * var(--lb-echelle, 1))', marginBottom: 2, display: 'flex', alignItems: 'center', gap: 4 }}><Icone nom="lieu" taille={13} />{ev.lieu}</p>
                        <p style={{ color: 'rgba(247,242,232,0.8)', fontSize: 'calc(12px * var(--lb-echelle, 1))', display: 'flex', alignItems: 'center', gap: 4 }}><Icone nom="date" taille={13} />{afficherPeriode(ev, langue)}</p>
                      </div>
                    </a>
                  ))}
                  {aLaUne.length > 1 && (
                    <div style={{ position: 'absolute', bottom: 10, left: '50%', transform: 'translateX(-50%)', display: 'flex', gap: 6, zIndex: 2 }}>
                      {aLaUne.map((_, i) => (
                        <button key={i} onClick={e => { e.preventDefault(); setCarouselIdx(i) }}
                          style={{ width: i === carouselIdx ? 18 : 6, height: 6, borderRadius: 999, background: i === carouselIdx ? 'var(--lb-surface, #FFFFFF)' : 'color-mix(in srgb, var(--lb-surface, #FFFFFF) 45%, transparent)', border: 'none', cursor: 'pointer', padding: 0, transition: 'all 0.25s' }} />
                      ))}
                    </div>
                  )}
                </div>
              </div>

              {/* Tablette / Desktop — grille statique */}
              <div className="aune-grid">
                {aLaUne.map(ev => (
                  <a key={ev.id} href={'/evenement/' + ev.id} style={{ display: 'block', position: 'relative', borderRadius: 'calc(16px * var(--lb-rayon, 1))', overflow: 'hidden', background: '#1A1410', textDecoration: 'none' }}>
                    <img src={getEventImage(ev.image_url, ev.categorie)} alt={ev.titre} style={{ width: '100%', height: 200, objectFit: 'cover', display: 'block' }} onError={(e) => { if (ev.image_url) { (e.target as HTMLImageElement).style.display = 'none'; return; } const img = e.target as HTMLImageElement; const fb = FALLBACK_IMAGES[ev.categorie]; if (fb && img.src !== fb) img.src = fb }} />
                    <div style={{ position: 'absolute', inset: 0, background: 'linear-gradient(to top, rgba(26,20,16,0.93) 0%, rgba(26,20,16,0.2) 55%, transparent 100%)' }} />
                    <div style={{ position: 'absolute', top: 12, left: 12 }}>
                      <span className={ev.mis_en_avant ? 'pastille-alune epinglee' : 'pastille-alune'}>
                        <Icone nom={ev.mis_en_avant ? 'epingle' : 'flamme'} taille={12} />
                        {ev.mis_en_avant ? `${t.sidebar.epingle} · ${t.sidebar.alune}` : t.sidebar.alune}
                      </span>
                    </div>
                    <button onClick={(e) => toggleFavori(e, ev.id)} disabled={togglingFavori === ev.id} aria-label={favoris.has(ev.id) ? 'Retirer des favoris' : 'Ajouter aux favoris'}
                      style={{ position: 'absolute', top: 10, right: 12, background: 'color-mix(in srgb, var(--lb-surface, #FFFFFF) 90%, transparent)', border: 'none', borderRadius: '50%', width: 30, height: 30, display: 'flex', alignItems: 'center', justifyContent: 'center', cursor: 'pointer', padding: 0 }}>
                      <svg width="14" height="14" viewBox="0 0 24 24" fill="none">
                        <path d="M5 3h14a1 1 0 011 1v17l-7-4-7 4V4a1 1 0 011-1z" stroke={favoris.has(ev.id) ? '#C8431A' : '#8C5A40'} strokeWidth="1.8" fill={favoris.has(ev.id) ? '#C8431A' : 'none'} />
                      </svg>
                    </button>
                    <div style={{ position: 'absolute', bottom: 14, left: 14, right: 14 }}>
                      <p style={{ color: '#F7F2E8', fontWeight: 'bold', fontSize: 'calc(15px * var(--lb-echelle, 1))', marginBottom: 4, lineHeight: 1.3, display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical' as const, overflow: 'hidden' }}>{ev.titre}</p>
                      <p style={{ color: 'rgba(247,242,232,0.75)', fontSize: 'calc(12px * var(--lb-echelle, 1))', marginBottom: 2, display: 'flex', alignItems: 'center', gap: 4 }}><Icone nom="lieu" taille={13} />{ev.lieu}</p>
                      <p style={{ color: 'rgba(247,242,232,0.75)', fontSize: 'calc(12px * var(--lb-echelle, 1))', display: 'flex', alignItems: 'center', gap: 4 }}><Icone nom="date" taille={13} />{afficherPeriode(ev, langue)}</p>
                    </div>
                  </a>
                ))}
              </div>
            </div>
          )}

          {evenementsListeFiltres.length === 0 && (
            <div style={{ textAlign: 'center', padding: '32px 16px 24px' }}>
              {/* Emplacement où l'assistant vient se poser */}
              <div ref={etatVideListeRef} aria-hidden="true" style={{ width: 64, height: 64, margin: '0 auto 6px' }} />
              <div style={{ position: 'relative', display: 'inline-block', maxWidth: 360, background: '#1A1410', color: '#F7F2E8', fontSize: 'calc(13px * var(--lb-echelle, 1))', fontWeight: 600, lineHeight: 1.5, borderRadius: 'calc(14px * var(--lb-rayon, 1))', padding: '10px 14px', marginBottom: 18, animation: 'lotboConseilApparait .35s ease-out .25s both' }}>
                <span aria-hidden="true" style={{ position: 'absolute', top: -6, left: '50%', marginLeft: -6, width: 12, height: 12, background: '#1A1410', transform: 'rotate(45deg)', borderRadius: 'calc(2px * var(--lb-rayon, 1))' }} />
                {t.loyita.etat_vide_recherche}
              </div>
              <style>{`@keyframes lotboConseilApparait { from { opacity: 0; transform: translateY(-4px) scale(.97) } to { opacity: 1; transform: none } } @media (prefers-reduced-motion: reduce) { [style*="lotboConseilApparait"] { animation: none !important } }`}</style>
              <p style={{ color: 'var(--lb-texte, #1A1410)', fontWeight: 'bold', fontSize: 'calc(16px * var(--lb-echelle, 1))', marginBottom: 8 }}>{t.carte.aucunResultat}</p>
              <p style={{ color: 'var(--lb-doux, #8C5A40)', fontSize: 'calc(13px * var(--lb-echelle, 1))', marginBottom: 14, lineHeight: 1.6 }}>{t.carte.aucunResultatDesc}</p>
              <button onClick={() => { setRecherche(''); setCategorie('Toutes'); setAcces('tous'); setPrix('tous'); setDateDebut(''); setDateFin('') }} className="l-btn" style={{ padding: '10px 22px', fontSize: 'calc(13px * var(--lb-echelle, 1))' }}>
                {t.carte.reinitialiser}
              </button>
              {evenements.length > 0 && (
                <div style={{ textAlign: 'left' }}>
                  <p style={{ color: 'var(--lb-doux, #8C5A40)', fontSize: 'calc(11px * var(--lb-echelle, 1))', textTransform: 'uppercase', letterSpacing: '0.08em', marginBottom: 12, fontWeight: 'bold' }}>{t.carte.tuPourraisAimer}</p>
                  {evenements.slice(0, 3).map(ev => (
                    <a href={'/evenement/' + ev.id} key={ev.id} className="lotbo-event-card" style={{ marginBottom: 10 }}>
                      <img src={getEventImage(ev.image_url, ev.categorie)} alt={ev.titre} className="card-image" onError={(e) => { if (ev.image_url) { (e.target as HTMLImageElement).style.display = 'none'; return; } const img = e.target as HTMLImageElement; const fb = FALLBACK_IMAGES[ev.categorie]; if (fb && img.src !== fb) img.src = fb }} />
                      <div className="card-body">
                        <p className="card-titre">{ev.titre}</p>
                        <p style={{ color: 'var(--lb-doux, #8C5A40)', fontSize: 'calc(11px * var(--lb-echelle, 1))', display: 'flex', alignItems: 'center', gap: 4 }}><Icone nom="lieu" taille={13} />{ev.lieu}</p>
                        <span style={{ background: 'var(--lb-accent, #C8431A)', color: 'white', padding: '2px 8px', borderRadius: 'calc(20px * var(--lb-rayon, 1))', fontSize: 'calc(10px * var(--lb-echelle, 1))' }}>{ev.categorie}</span>
                      </div>
                    </a>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* ── Grille UX4 ── */}
          <div className="lotbo-grid-evenements">
            {evenementsListeFiltres.map(ev => (
              <a href={'/evenement/' + ev.id} key={ev.id} className="lotbo-event-card" onClick={() => trackEventClick(ev)} style={{ position: 'relative' }}>
                {ev.annule_at && <PastilleAnnule langue={langue} />}
                <img src={getEventImage(ev.image_url, ev.categorie)} alt={ev.titre} className="card-image" style={ev.annule_at ? IMAGE_ANNULEE : undefined} onError={(e) => { if (ev.image_url) { (e.target as HTMLImageElement).style.display = 'none'; return; } const img = e.target as HTMLImageElement; const fb = FALLBACK_IMAGES[ev.categorie]; if (fb && img.src !== fb) img.src = fb }} />
                <div className="card-body">
                  <p className="card-titre" style={ev.annule_at ? { textDecoration: 'line-through' } : undefined}>{ev.titre}</p>
                  <p style={{ color: 'var(--lb-doux, #8C5A40)', fontSize: 'calc(12px * var(--lb-echelle, 1))', marginBottom: 2, display: 'flex', alignItems: 'center', gap: 4 }}><Icone nom="lieu" taille={13} />{ev.lieu}</p>
                  <p style={{ color: 'var(--lb-doux, #8C5A40)', fontSize: 'calc(12px * var(--lb-echelle, 1))', marginBottom: 6, display: 'flex', alignItems: 'center', gap: 4 }}><Icone nom="date" taille={13} />{afficherPeriode(ev, langue)}</p>
                  <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                    <span style={{ background: 'var(--lb-accent, #C8431A)', color: 'white', padding: '2px 8px', borderRadius: 'calc(20px * var(--lb-rayon, 1))', fontSize: 'calc(10px * var(--lb-echelle, 1))' }}>{ev.categorie}</span>
                    {ev.date_fin && ev.date_fin !== ev.date && (
                      <span style={{ background: 'color-mix(in srgb, var(--lb-accent, #C8431A) 10%, transparent)', color: 'var(--lb-accent, #C8431A)', padding: '2px 8px', borderRadius: 'calc(20px * var(--lb-rayon, 1))', fontSize: 'calc(10px * var(--lb-echelle, 1))', fontWeight: 'bold', display: 'inline-flex', alignItems: 'center', gap: 4 }}><Icone nom="date" taille={11} />{t.carte.plusieursJours}</span>
                    )}
                    <span style={{ background: 'var(--lb-puce, #E8E0D0)', color: 'var(--lb-doux, #8C5A40)', padding: '2px 8px', borderRadius: 'calc(20px * var(--lb-rayon, 1))', fontSize: 'calc(10px * var(--lb-echelle, 1))' }}>{ev.prix}</span>
                  </div>
                  {/* Actions sous l'événement (mobile) */}
                  <div className="card-actions">
                    <button type="button" onClick={async (e) => {
                      e.preventDefault(); e.stopPropagation()
                      const url = urlEvenement(ev.id, ev.titre)
                      if (typeof navigator.share === 'function') {
                        try { await navigator.share({ title: ev.titre, url }) } catch { /* annulé */ }
                      } else {
                        try { await navigator.clipboard.writeText(url) } catch { /* indisponible */ }
                      }
                    }}>
                      <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M14 5l7 7-7 7" /><path d="M21 12H10a7 7 0 0 0-7 7" /></svg>
                      {t.evenement.partager}
                    </button>
                    <span className="card-voir">{t.evenement.voir} →</span>
                  </div>
                </div>
                <button
                  onClick={(e) => toggleFavori(e, ev.id)}
                  disabled={togglingFavori === ev.id}
                  aria-label={favoris.has(ev.id) ? 'Retirer des favoris' : 'Ajouter aux favoris'}
                  style={{
                    position: 'absolute', top: 8, right: 8,
                    background: 'color-mix(in srgb, var(--lb-surface, #FFFFFF) 92%, transparent)', border: 'none', borderRadius: '50%',
                    width: 30, height: 30, display: 'flex', alignItems: 'center', justifyContent: 'center',
                    cursor: 'pointer', padding: 0, flexShrink: 0,
                    boxShadow: '0 1px 4px rgba(26,20,16,0.12)',
                  }}
                >
                  <svg width="14" height="14" viewBox="0 0 24 24" fill="none">
                    <path d="M5 3h14a1 1 0 011 1v17l-7-4-7 4V4a1 1 0 011-1z"
                      stroke={favoris.has(ev.id) ? '#C8431A' : '#8C5A40'}
                      strokeWidth="1.8"
                      fill={favoris.has(ev.id) ? '#C8431A' : 'none'}
                    />
                  </svg>
                </button>
              </a>
            ))}
          </div>
          </div>
          {aLaUne.length > 0 && !filtreActifPourAffichage && (
            <aside className="lv-une">
              <p className="lv-une-t"><PuceRubrique nom="flamme" />{t.sidebar.alune}</p>
              {aLaUne.map(ev => (
                <a key={ev.id} href={'/evenement/' + ev.id} className="lv-une-l">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={getEventImage(ev.image_url, ev.categorie)} alt="" loading="lazy" />
                  <div>
                    <p className="lv-une-n">{ev.titre}</p>
                    <p className="lv-une-m">{afficherPeriode(ev, langue)}</p>
                    <p className="lv-une-m">{ev.lieu}</p>
                  </div>
                </a>
              ))}
              {([['date', t.sidebar.weekend, sectionsColonne.weekEnd], ['ticket', t.sidebar.gratuits, sectionsColonne.gratuits], ['etincelle', t.sidebar.nouveautes, sectionsColonne.nouveautes]] as const)
                .filter(([, , liste]) => liste.length > 0).map(([icone, titre, liste]) => (
                  <div key={titre}>
                    <p className="lv-une-t" style={{ marginTop: 16 }}><PuceRubrique nom={icone} />{titre}</p>
                    {liste.map(ev => (
                      <a key={ev.id} href={'/evenement/' + ev.id} className="lv-une-l">
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img src={getEventImage(ev.image_url, ev.categorie)} alt="" loading="lazy" />
                        <div style={{ minWidth: 0 }}>
                          <p className="lv-une-n">{ev.titre}</p>
                          <p className="lv-une-m">{afficherPeriode({ date: ev.date_debut || ev.date || '', date_fin: ev.date_fin }, langue)}</p>
                          <p className="lv-une-m">{ev.ville || ev.lieu}</p>
                        </div>
                      </a>
                    ))}
                  </div>
                ))}
              {topVilles.length > 0 && (
                <>
                  <p className="lv-une-t" style={{ marginTop: 16 }}><PuceRubrique nom="globe" />{t.sidebar.topvilles}</p>
                  {topVilles.map((v, i) => (
                    <a key={v.ville} href={`/ville/${encodeURIComponent(v.ville)}`} className="lv-une-l lv-ville-l">
                      <span className="lv-ville-r" style={{ background: i === 0 ? 'var(--lb-accent, #C8431A)' : i === 1 ? '#D4A820' : '#3A2E26' }}>{i + 1}</span>
                      <div style={{ minWidth: 0, flex: 1 }}>
                        <p className="lv-une-n">{v.ville}</p>
                        {v.pays && <p className="lv-une-m">{v.pays}</p>}
                      </div>
                      <span className="lv-une-m" style={{ margin: 0 }}>{v.count} {t.sidebar.evenements}</span>
                    </a>
                  ))}
                </>
              )}
            </aside>
          )}
          </div>

        </div>
      )}

      {/* ══════════════════════════════════════
          CARTE + SIDEBAR DESKTOP (mode carte)
      ══════════════════════════════════════ */}
      <div className="lotbo-carte-wrapper" style={{ flex: 1, position: 'relative', minHeight: 0 }}>

        {/* ── Carte Mapbox ── */}
        <div className="lotbo-carte-inner">
          <div ref={mapContainer} style={{ position: 'absolute', inset: 0 }} />
          {mode === 'carte' && evenementsFiltres.length === 0 && evenements.length > 0 && (
            <div ref={etatVideCarteRef} className="l-vagues" style={{ position: 'absolute', top: '50%', left: '50%', transform: 'translate(-50%, -50%)', zIndex: 10, borderRadius: 'calc(16px * var(--lb-rayon, 1))', padding: '24px 20px', boxShadow: '0 8px 32px rgba(26,20,16,0.18)', textAlign: 'center', maxWidth: 280, width: 'calc(100% - 40px)' }}>
              <button onClick={() => { setCategorie('Toutes'); setAcces('tous'); setPrix('tous'); setDateDebut(''); setDateFin('') }} style={{ position: 'absolute', top: 10, right: 12, background: 'none', border: 'none', cursor: 'pointer', color: 'var(--lb-doux, #8C5A40)', fontSize: 'calc(18px * var(--lb-echelle, 1))', lineHeight: 1, padding: '2px 6px' }} aria-label="Réinitialiser"><Icone nom="fermer" taille={16} /></button>
              <div style={{ display: 'flex', justifyContent: 'center', marginBottom: 8 }}><Icone3D nom="recherche" taille={56} anime /></div>
              <p style={{ color: 'var(--lb-texte, #1A1410)', fontWeight: 'bold', fontSize: 'calc(15px * var(--lb-echelle, 1))', marginBottom: 6 }}>{t.carte.aucunResultat}</p>
              <p style={{ color: 'var(--lb-doux, #8C5A40)', fontSize: 'calc(12px * var(--lb-echelle, 1))', marginBottom: 16, lineHeight: 1.6 }}>{t.carte.aucunResultatDesc}</p>
              <button onClick={() => { setCategorie('Toutes'); setAcces('tous'); setPrix('tous'); setDateDebut(''); setDateFin('') }} className="l-btn" style={{ padding: '10px 22px', fontSize: 'calc(13px * var(--lb-echelle, 1))' }}>{t.carte.reinitialiser}</button>
            </div>
          )}
        </div>

        {/* ── Sidebar desktop — visible uniquement ≥ 1024px en mode carte ── */}
        {mode === 'carte' && (
          <aside className="lotbo-sidebar">

            {/* ── Section À la une ── */}
            {aLaUne.length > 0 && (
              <>
                <div className="sidebar-section-title"><PuceRubrique nom="flamme" taille={13} />{t.sidebar.alune}</div>
                <div>
                  {aLaUne.map((ev, i) => (
                    <a
                      key={ev.id}
                      href={'/evenement/' + ev.id}
                      className={`sidebar-aune-card${i === carouselIdx ? ' active' : ''}`}
                      onMouseEnter={() => setCarouselIdx(i)}
                    >
                      <img
                        src={getEventImage(ev.image_url, ev.categorie)}
                        alt={ev.titre}
                        className="sidebar-aune-img"
                        onError={e2 => {
                          if (ev.image_url) { (e2.target as HTMLImageElement).style.display = 'none'; return }
                          const img = e2.target as HTMLImageElement
                          const fb  = FALLBACK_IMAGES[ev.categorie]
                          if (fb && img.src !== fb) img.src = fb
                        }}
                      />
                      <div style={{ flex: 1, minWidth: 0 }}>
                        <p className="sidebar-aune-titre">{ev.titre}</p>
                        <p className="sidebar-aune-meta" style={{ display: 'flex', alignItems: 'center', gap: 4 }}><Icone nom="lieu" taille={13} />{ev.lieu}</p>
                        <p className="sidebar-aune-meta" style={{ display: 'flex', alignItems: 'center', gap: 4 }}><Icone nom="date" taille={13} />{afficherPeriode(ev, langue)}</p>
                      </div>
                    </a>
                  ))}
                </div>
              </>
            )}

            {/* ── Séparateur ── */}
            {aLaUne.length > 0 && topVilles.length > 0 && (
              <div className="sidebar-divider" style={{ margin: '8px 0' }} />
            )}

            {/* ── Section Top villes ── */}
            {topVilles.length > 0 && (
              <>
                <div className="sidebar-section-title"><PuceRubrique nom="globe" taille={13} />{t.sidebar.topvilles}</div>
                <div>
                  {topVilles.map((v, i) => {
                    const estCelebration = celebrationVille?.active && v.ville === celebrationVille.ville
                    return (
                    <div
                      key={v.ville}
                      className="sidebar-ville-row"
                      onClick={() => allerVersVille(v.ville)}
                      role="button"
                      tabIndex={0}
                      onKeyDown={e => e.key === 'Enter' && allerVersVille(v.ville)}
                      aria-label={`Explorer ${v.ville}`}
                      style={estCelebration ? { background: 'rgba(212,168,32,0.12)', borderRadius: 'calc(8px * var(--lb-rayon, 1))' } : undefined}
                    >
                      <div style={{ display: 'flex', alignItems: 'center', gap: 10, minWidth: 0 }}>
                        <span style={{
                          width: 22, height: 22, borderRadius: '50%', flexShrink: 0,
                          background: estCelebration ? '#D4A820' : i === 0 ? 'var(--lb-accent, #C8431A)' : i === 1 ? '#D4A820' : 'var(--lb-puce, #E8E0D0)',
                          color: estCelebration ? 'white' : i < 2 ? 'white' : 'var(--lb-doux, #8C5A40)',
                          display: 'flex', alignItems: 'center', justifyContent: 'center',
                          fontSize: 'calc(10px * var(--lb-echelle, 1))', fontWeight: 'bold',
                        }}>
                          {estCelebration ? <Icone nom="trophee" taille={12} /> : i + 1}
                        </span>
                        <div style={{ minWidth: 0 }}>
                          <p style={{ fontSize: 'calc(13px * var(--lb-echelle, 1))', fontWeight: 600, color: 'var(--lb-texte, #1A1410)', margin: 0, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                            <a href={`/ville/${encodeURIComponent(v.ville)}`} onClick={e => e.stopPropagation()} style={{ color: 'var(--lb-texte, #1A1410)', textDecoration: 'none', borderBottom: '1px solid var(--lb-bord, #E8C9BC)' }}>{v.ville}</a>
                          </p>
                          {v.pays && <p style={{ fontSize: 'calc(10px * var(--lb-echelle, 1))', color: 'var(--lb-doux, #8C5A40)', margin: 0 }}>{v.pays}</p>}
                        </div>
                      </div>
                      <span style={{ fontSize: 'calc(11px * var(--lb-echelle, 1))', color: 'var(--lb-doux, #8C5A40)', whiteSpace: 'nowrap', flexShrink: 0 }}>
                        {v.count} {t.sidebar.evenements}
                      </span>
                    </div>
                    )
                  })}
                </div>

                {/* Lien vers vue liste filtrée */}
                <div style={{ padding: '12px 16px 0' }}>
                  <button
                    onClick={() => setMode('liste')}
                    style={{ width: '100%', background: 'transparent', border: '1px solid var(--lb-bord, #E8E0D0)', borderRadius: 999, padding: '8px', fontSize: 'calc(12px * var(--lb-echelle, 1))', color: 'var(--lb-doux, #8C5A40)', cursor: 'pointer', fontWeight: 600 }}
                  >
                    {t.sidebar.voirtous} →
                  </button>
                </div>
              </>
            )}

          </aside>
        )}
      </div>

      {/* ══════════════════════════════════════
          F3 — TOOLTIP FAVORI (non connecté)
      ══════════════════════════════════════ */}
      {favoriTooltipId && (
        <>
          <div onClick={() => setFavoriTooltipId(null)} style={{ position: 'fixed', inset: 0, zIndex: 44 }} />
          <div style={{ position: 'fixed', bottom: 72, left: 16, right: 16, zIndex: 45, background: '#1A1410', borderRadius: 'calc(14px * var(--lb-rayon, 1))', padding: '16px', boxShadow: '0 4px 24px rgba(26,20,16,0.3)' }}>
            <p style={{ color: '#F7F2E8', fontSize: 'calc(14px * var(--lb-echelle, 1))', fontWeight: 'bold', marginBottom: 4 }}>{t.carte.connecteToiTitre}</p>
            <p style={{ color: 'rgba(247,242,232,0.65)', fontSize: 'calc(12px * var(--lb-echelle, 1))', marginBottom: 14 }}>{t.carte.connecteToiDesc}</p>
            <div style={{ display: 'flex', gap: 10 }}>
              <a href="/login" onClick={() => setFavoriTooltipId(null)}
                style={{ flex: 1, background: 'color-mix(in srgb, var(--lb-surface, #FFFFFF) 10%, transparent)', color: '#F7F2E8', border: 'none', borderRadius: 999, padding: '9px 0', fontSize: 'calc(13px * var(--lb-echelle, 1))', fontWeight: 'bold', textAlign: 'center', textDecoration: 'none' }}>
                {t.nav.seConnecter}
              </a>
              <a href="/login?mode=inscription" onClick={() => setFavoriTooltipId(null)}
                style={{ flex: 1, background: 'var(--lb-accent, #C8431A)', color: '#F7F2E8', border: 'none', borderRadius: 999, padding: '9px 0', fontSize: 'calc(13px * var(--lb-echelle, 1))', fontWeight: 'bold', textAlign: 'center', textDecoration: 'none' }}>
                {t.carte.creerCompte}
              </a>
            </div>
          </div>
        </>
      )}

      {/* ══════════════════════════════════════
          F3 — BANNIÈRE INVITATION (vue liste)
      ══════════════════════════════════════ */}
      {mode === 'liste' && inviteVisible && !user && (
        <div style={{ position: 'fixed', bottom: 64, left: 0, right: 0, zIndex: 18, background: '#1A1410', padding: '14px 16px', display: 'flex', alignItems: 'center', gap: 12, boxShadow: '0 -2px 16px rgba(26,20,16,0.2)' }}>
          <p style={{ color: '#F7F2E8', fontSize: 'calc(13px * var(--lb-echelle, 1))', flex: 1, lineHeight: 1.4 }}>
            {t.carte.sauvegardezFavoris}
          </p>
          <a href="/login?mode=inscription"
            style={{ background: 'var(--lb-accent, #C8431A)', color: '#F7F2E8', borderRadius: 999, padding: '7px 14px', fontSize: 'calc(12px * var(--lb-echelle, 1))', fontWeight: 'bold', textDecoration: 'none', whiteSpace: 'nowrap', flexShrink: 0 }}>
            {t.carte.creerCompte}
          </a>
          <button onClick={dismissInvite}
            style={{ background: 'none', border: 'none', color: 'rgba(247,242,232,0.5)', fontSize: 'calc(18px * var(--lb-echelle, 1))', cursor: 'pointer', padding: '0 4px', flexShrink: 0, lineHeight: 1 }}
            aria-label="Fermer"><Icone nom="fermer" taille={16} /></button>
        </div>
      )}

      {/* ══════════════════════════════════════
          BOTTOM SHEET "À la une" (mode carte, mobile/tablette uniquement)
          Masqué sur desktop ≥ 1024px via CSS
      ══════════════════════════════════════ */}
      {mode === 'carte' && aLaUne.length > 0 && (
        <div
          className="aune-sheet"
          style={sheetReduit ? { maxHeight: 80, overflow: 'hidden', cursor: 'pointer' } : undefined}
          onClick={sheetReduit ? () => setSheetReduit(false) : undefined}
        >
          {sheetReduit ? (
            <div style={{ display: 'flex', alignItems: 'center', gap: 12, padding: '0 16px', height: 80 }}>
              {aLaUne[carouselIdx] && (
                <>
                  <img
                    src={getEventImage(aLaUne[carouselIdx].image_url, aLaUne[carouselIdx].categorie)}
                    alt={aLaUne[carouselIdx].titre}
                    style={{ width: 48, height: 48, objectFit: 'cover', borderRadius: 'calc(8px * var(--lb-rayon, 1))', flexShrink: 0 }}
                    onError={e => { if (aLaUne[carouselIdx]?.image_url) { (e.target as HTMLImageElement).style.display = 'none'; return; } const img = e.target as HTMLImageElement; const fb = FALLBACK_IMAGES[aLaUne[carouselIdx].categorie]; if (fb && img.src !== fb) img.src = fb }}
                  />
                  <p style={{ flex: 1, color: 'var(--lb-texte, #1A1410)', fontWeight: 'bold', fontSize: 'calc(14px * var(--lb-echelle, 1))', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', margin: 0 }}>
                    {aLaUne[carouselIdx].titre}
                  </p>
                  <button
                    onClick={e => { e.stopPropagation(); setSheetReduit(false) }}
                    style={{ background: 'none', border: 'none', cursor: 'pointer', color: 'var(--lb-doux, #8C5A40)', fontSize: 'calc(18px * var(--lb-echelle, 1))', padding: '4px', flexShrink: 0, lineHeight: 1 }}
                    aria-label="Agrandir le panneau">▲</button>
                </>
              )}
            </div>
          ) : (
            <>
              <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', paddingTop: 8, paddingBottom: 2, position: 'relative' }}>
                <div style={{ width: 36, height: 4, background: '#D4C8B8', borderRadius: 999 }} />
                <button
                  onClick={() => setSheetReduit(true)}
                  style={{ position: 'absolute', right: 12, background: 'none', border: 'none', cursor: 'pointer', color: 'var(--lb-doux, #8C5A40)', fontSize: 'calc(16px * var(--lb-echelle, 1))', padding: '4px', lineHeight: 1 }}
                  aria-label="Réduire le panneau">▼</button>
              </div>

              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '8px 16px 10px' }}>
                <span className="pastille-alune" style={{ padding: '3px 10px' }}>
                  <Icone nom="flamme" taille={12} />{t.sidebar.alune}
                </span>
                {aLaUne.length > 1 && (
                  <div style={{ display: 'flex', gap: 5, alignItems: 'center' }}>
                    {aLaUne.map((_, i) => (
                      <button key={i} onClick={() => setCarouselIdx(i)}
                        style={{ width: i === carouselIdx ? 16 : 6, height: 6, borderRadius: 999, background: i === carouselIdx ? 'var(--lb-accent, #C8431A)' : '#D4C8B8', border: 'none', cursor: 'pointer', padding: 0, transition: 'all 0.25s' }}
                        aria-label={`Événement ${i + 1}`} />
                    ))}
                  </div>
                )}
              </div>

              <div
                onTouchStart={e => { touchStartX.current = e.touches[0].clientX }}
                onTouchEnd={e => {
                  const dx = e.changedTouches[0].clientX - touchStartX.current
                  if (Math.abs(dx) > 40) setCarouselIdx(prev =>
                    dx < 0 ? (prev + 1) % aLaUne.length : (prev - 1 + aLaUne.length) % aLaUne.length
                  )
                }}
                style={{ padding: '8px 16px 16px' }}
              >
                {aLaUne.map((ev, i) => i === carouselIdx && (
                  <a key={ev.id} href={'/evenement/' + ev.id}
                    style={{ display: 'flex', gap: 12, alignItems: 'center', textDecoration: 'none' }}>
                    <img
                      src={getEventImage(ev.image_url, ev.categorie)} alt={ev.titre}
                      style={{ width: 64, height: 64, objectFit: 'cover', borderRadius: 'calc(10px * var(--lb-rayon, 1))', flexShrink: 0 }}
                      onError={e2 => { if (ev.image_url) { (e2.target as HTMLImageElement).style.display = 'none'; return; } const img = e2.target as HTMLImageElement; const fb = FALLBACK_IMAGES[ev.categorie]; if (fb && img.src !== fb) img.src = fb }}
                    />
                    <div style={{ flex: 1, minWidth: 0 }}>
                      <p style={{ color: 'var(--lb-texte, #1A1410)', fontWeight: 'bold', fontSize: 'calc(14px * var(--lb-echelle, 1))', marginBottom: 3 }}>{ev.titre}</p>
                      <p style={{ color: 'var(--lb-doux, #8C5A40)', fontSize: 'calc(12px * var(--lb-echelle, 1))', marginBottom: 2, display: 'flex', alignItems: 'center', gap: 4 }}><Icone nom="lieu" taille={13} />{ev.lieu}</p>
                      <p style={{ color: 'var(--lb-doux, #8C5A40)', fontSize: 'calc(12px * var(--lb-echelle, 1))', paddingBottom: 24, display: 'flex', alignItems: 'center', gap: 4 }}><Icone nom="date" taille={13} />{afficherPeriode(ev, langue)}</p>
                    </div>
                    <button
                      onClick={e2 => toggleFavori(e2, ev.id)} disabled={togglingFavori === ev.id}
                      aria-label={favoris.has(ev.id) ? 'Retirer des favoris' : 'Ajouter aux favoris'}
                      style={{ background: 'color-mix(in srgb, var(--lb-surface, #FFFFFF) 90%, transparent)', border: 'none', borderRadius: '50%', width: 32, height: 32, display: 'flex', alignItems: 'center', justifyContent: 'center', cursor: 'pointer', padding: 0, flexShrink: 0, boxShadow: '0 1px 4px rgba(26,20,16,0.1)' }}>
                      <svg width="14" height="14" viewBox="0 0 24 24" fill="none">
                        <path d="M5 3h14a1 1 0 011 1v17l-7-4-7 4V4a1 1 0 011-1z"
                          stroke={favoris.has(ev.id) ? '#C8431A' : '#8C5A40'} strokeWidth="1.8"
                          fill={favoris.has(ev.id) ? '#C8431A' : 'none'} />
                      </svg>
                    </button>
                  </a>
                ))}
              </div>
            </>
          )}
        </div>
      )}

      {modalOuvert && (
        <PrePermissionModal
          contexte={contexteModal}
          onActiver={activerPermission}
          onPasMaintenant={enregistrerRefusModal}
        />
      )}

    </main>
  )
}
