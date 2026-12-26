'use client'

import { useCallback, useEffect, useState, useRef } from 'react'
import { supabase } from '../../lib/supabase'
import { getEventImage } from '../../lib/fallbackImages'
import { normaliserPays, codeVersNomPays } from '../../lib/normalisation'
import { regrouperVilles } from '../../lib/classementVilles'
import { useRouter } from 'next/navigation'
import TableauBordAdmin from './TableauBordAdmin'
import CadreAdmin, { type TypeRecherche } from './CadreAdmin'
import AccueilAdmin, { type LigneATraiter, type LigneFait, type Activite } from './AccueilAdmin'
import { type OngletAdmin, type CleCompteur, resoudreChemin, rubriquesPourRole } from './vuesAdmin'
import OrganisationsAdmin, { type FiltreOrganisations } from './vues/OrganisationsAdmin'
import VillesAdmin, { type FiltreVilles } from './vues/VillesAdmin'
import CampagnesAdmin, { type FiltreCampagnes } from './vues/CampagnesAdmin'
import AvisAdmin from './vues/AvisAdmin'
import ModaleDecisionModeration, { type ChoixDecision } from './ModaleDecisionModeration'
import { motifDepuisRaisonRejet } from '../../lib/motifsModeration'
import FonctionnalitesAdmin from './vues/FonctionnalitesAdmin'
import dynamic from 'next/dynamic'
import { JOURS_URGENTS, aujourdhuiLocal } from '../../lib/comptabilite'
import type { VueComptabilite } from './vues/ComptabiliteAdmin'
import { etatCampagne, type Campagne } from '../../lib/campagnesAnsanm'
import DoublonsAdmin from './vues/DoublonsAdmin'
import AgentDeposerAdmin from './vues/AgentDeposerAdmin'
import AgentFileAdmin, { type VueAgent } from './vues/AgentFileAdmin'
import AgentTachesAdmin, { type VueTaches } from './vues/AgentTachesAdmin'
import AuditSourcesAdmin from './vues/AuditSourcesAdmin'
import ScrapersAdmin from './vues/ScrapersAdmin'
import ParametresAdmin from './vues/ParametresAdmin'
import EvenementsAdmin from './vues/EvenementsAdmin'
import { SignalementsAdmin, ReclamationsAdmin, ReclamationsOrgAdmin } from './vues/ModerationAdmin'
import SignalementsSociauxAdmin from './vues/SignalementsSociauxAdmin'
import type { Signalement, Reclamation, ReclamationOrganisation, EnqueteurCandidature, PropositionModification, BadgeEnAttente, EntreeRevisionGeo, UserAdmin, FiltreRole, FiltreStatutUser } from './typesAdmin'
import { ImportAdmin, UtilisateursAdmin } from './vues/MembresImportAdmin'
import StatistiquesEnquetes from './vues/StatistiquesEnquetes'
import { FichesSansNom, ProgressionEnqueteurs, type SuiviEnqueteurs } from './vues/EnqueteursAdmin'
import { CandidaturesAdmin, PropositionsAdmin, RevisionGeoAdmin } from './vues/QualiteAdmin'
import { type PreferencesAdmin, PREFERENCES_DEFAUT, lirePreferences } from './preferencesAdmin'
import { useLangue } from '../../lib/useLangue'
import { jourEvenement } from '../../lib/dateEvenement'
import { Icone } from '../IconesEvenement'
import { getTextesAdmin, pluriel as plurielTexte, remplir, LOCALE_ADMIN } from '../../lib/textesAdmin'

// Chargée seulement quand le fondateur ouvre la Comptabilité
const PartenairesAdmin = dynamic(() => import('./vues/PartenairesAdmin'), { ssr: false })
const ComptabiliteAdmin = dynamic(() => import('./vues/ComptabiliteAdmin'), { ssr: false })

// ─── Types ────────────────────────────────────────────────────────────────────

interface Evenement {
  id: string
  titre: string
  lieu: string
  ville: string
  organisateur: string | null
  date: string
  heure_debut: string | null
  categorie: string
  acces: string
  prix: string
  statut: 'en_attente' | 'approuve' | 'rejete' | string
  visibilite?: string | null
  image_url: string | null
  latitude: number | null
  longitude: number | null
  source: string | null
  created_at: string
  mis_en_avant?: boolean
  mis_en_avant_ville?: string | null
  mis_en_avant_jusqu_au?: string | null
  date_fin?: string | null
  date_debut?: string | null
  user_id?: string | null
  soumis_en_tant_que?: string | null
  profiles?: { nom: string | null; role: string | null } | null
}








type FiltreStatut  = 'en_attente' | 'approuve' | 'en_cours' | 'rejete' | 'hors_ligne' | 'archive' | 'tous'
type FiltreTemporel = 'aujourd_hui' | 'cette_semaine' | 'ce_mois' | 'tous'
type Onglet        = OngletAdmin


// ─── Helpers ──────────────────────────────────────────────────────────────────

const couleurStatut = (s: string): { bg: string; color: string } => {
  if (s === 'approuve') return { bg: 'rgba(45,158,107,0.15)', color: '#2D9E6B' }
  if (s === 'rejete')   return { bg: 'rgba(180,40,40,0.2)',   color: '#e57373' }
  return                       { bg: 'rgba(212,168,32,0.15)', color: '#D4A820' }
}

const labelStatut = (s: string): string => {
  if (s === 'approuve')   return '✓ Approuvé'
  if (s === 'rejete')     return '✗ Rejeté'
  if (s === 'en_attente') return 'En attente'
  return s
}

const matchTemporel = (dateStr: string, filtre: FiltreTemporel): boolean => {
  if (filtre === 'tous') return true
  if (!dateStr) return false
  const now  = new Date()
  const date = jourEvenement(dateStr)
  if (filtre === 'aujourd_hui') {
    return date.getDate() === now.getDate() && date.getMonth() === now.getMonth() && date.getFullYear() === now.getFullYear()
  }
  if (filtre === 'cette_semaine') {
    const debut = new Date(now); debut.setDate(now.getDate() - now.getDay()); debut.setHours(0, 0, 0, 0)
    const fin   = new Date(debut); fin.setDate(debut.getDate() + 6); fin.setHours(23, 59, 59, 999)
    return date >= debut && date <= fin
  }
  if (filtre === 'ce_mois') {
    return date.getMonth() === now.getMonth() && date.getFullYear() === now.getFullYear()
  }
  return true
}

// ─── Drapeaux pays (affichage modal) ─────────────────────────────────────────
const DRAPEAUX_PAYS: Record<string, string> = {
  'Haiti':                  '🇭🇹',
  'États-Unis':             '🇺🇸',
  'France':                 '🇫🇷',
  'Canada':                 '🇨🇦',
  'Nigeria':                '🇳🇬',
  'Martinique':             '🇲🇶',
  'Guadeloupe':             '🇬🇵',
  'République Dominicaine': '🇩🇴',
  'Jamaïque':               '🇯🇲',
  "Côte d'Ivoire":          '🇨🇮',
  'Sénégal':                '🇸🇳',
  'Philippines':            '🇵🇭',
  'Suisse':                 '🇨🇭',
  'Bahamas':                '🇧🇸',
  'Belgique':               '🇧🇪',
  'Royaume-Uni':            '🇬🇧',
  'Espagne':                '🇪🇸',
  'Italie':                 '🇮🇹',
  'Allemagne':              '🇩🇪',
  'Brésil':                 '🇧🇷',
  'Argentine':              '🇦🇷',
  'Mexique':                '🇲🇽',
  'Colombie':               '🇨🇴',
  'Cuba':                   '🇨🇺',
  'Porto Rico':             '🇵🇷',
  'Trinité-et-Tobago':      '🇹🇹',
  'Barbade':                '🇧🇧',
  'Sainte-Lucie':           '🇱🇨',
  'Suriname':               '🇸🇷',
  'Haïti':                  '🇭🇹',
}

// Les valeurs « ville » qui sont des pays ou codes ISO sont écartées par regrouperVilles.

// Total des villes depuis le début (tous les événements approuvés, passés compris),
// lu par pages de 1 000 lignes : une seule lecture était plafonnée par la base.
// Regroupement identique au classement à venir (lib/classementVilles.ts, 19 déc. 2026).
async function lireVillesDepuisLeDebut(): Promise<{ ville: string; nb: number }[]> {
  const lignes: { ville: string | null; pays: string | null }[] = []
  for (let debut = 0; debut < 100000; debut += 1000) {
    const { data, error } = await supabase.from('evenements').select('ville, pays')
      .eq('statut', 'approuve').not('ville', 'is', null)
      .order('id', { ascending: true }).range(debut, debut + 999)
    if (error) break
    const lot = (data ?? []) as { ville: string | null; pays: string | null }[]
    lignes.push(...lot)
    if (lot.length < 1000) break
  }
  return regrouperVilles(lignes).map(v => ({ ville: v.ville, nb: v.evenements }))
}

// ─── Coordonnées villes (carte bubbles) ──────────────────────────────────────

const COORDS_VILLES: Record<string, [number, number]> = {
  'Port-au-Prince':      [-72.3388, 18.5425],
  'Pétionville':         [-72.2894, 18.5116],
  'Delmas':              [-72.3000, 18.5454],
  'Tabarre':             [-72.2788, 18.5845],
  'Croix-des-Bouquets':  [-72.2138, 18.5783],
  'Kenscoff':            [-72.2875, 18.4478],
  'Léogâne':             [-72.6333, 18.5122],
  'Cap-Haïtien':         [-72.2014, 19.7578],
  'Gonaïves':            [-72.6877, 19.4489],
  'Saint-Marc':          [-72.7014, 19.1189],
  'Les Cayes':           [-73.7473, 18.1936],
  'Jacmel':              [-72.5353, 18.2342],
  'Jérémie':             [-74.1201, 18.6480],
  'Port-de-Paix':        [-72.8341, 19.9319],
  'Hinche':              [-71.9874, 19.1492],
  'Fort-Liberté':        [-71.8400, 19.6626],
  'Miragoâne':           [-73.0877, 18.4444],
  'Trou-du-Nord':        [-71.9983, 19.6302],
  'Ouanaminthe':         [-71.7333, 19.5500],
  'Aquin':               [-73.0823, 18.2774],
  'Saint-Louis-du-Sud':  [-73.5167, 18.2667],
}

// ─── Carte choroplèthe bubbles ────────────────────────────────────────────────

function CarteVillesMap({ villes }: { villes: { ville: string; nb: number }[] }) {
  const containerRef = useRef<HTMLDivElement>(null)
  const mapRef       = useRef<any>(null)

  useEffect(() => {
    if (!containerRef.current) return
    const points = villes
      .filter(v => COORDS_VILLES[v.ville])
      .map(v => ({
        type: 'Feature' as const,
        geometry: { type: 'Point' as const, coordinates: COORDS_VILLES[v.ville] },
        properties: { nom: v.ville, nb: v.nb },
      }))

    let destroyed = false
    const maxNb = points.length > 0 ? Math.max(...points.map(p => p.properties.nb)) : 1

    import('mapbox-gl').then(({ default: mapboxgl }) => {
      if (destroyed || !containerRef.current) return
      import('mapbox-gl/dist/mapbox-gl.css').catch(() => {})
      mapboxgl.accessToken = process.env.NEXT_PUBLIC_MAPBOX_TOKEN!

      const map = new mapboxgl.Map({
        container: containerRef.current,
        style: 'mapbox://styles/mapbox/light-v11',
        center: [-72.8, 18.9],
        zoom: 6.2,
        interactive: true,
        attributionControl: false,
      })
      mapRef.current = map

      map.on('load', () => {
        if (destroyed) return
        map.addSource('villes-src', {
          type: 'geojson',
          data: { type: 'FeatureCollection', features: points },
        })
        map.addLayer({
          id: 'villes-bubbles',
          type: 'circle',
          source: 'villes-src',
          paint: {
            'circle-radius':       ['interpolate', ['linear'], ['get', 'nb'], 1, 8, maxNb, 36],
            'circle-color':        ['interpolate', ['linear'], ['get', 'nb'], 1, '#F7C4A0', maxNb, '#C8431A'],
            'circle-opacity':       0.82,
            'circle-stroke-width': 1.5,
            'circle-stroke-color': '#fff',
          },
        })
        map.addLayer({
          id: 'villes-labels',
          type: 'symbol',
          source: 'villes-src',
          layout: {
            'text-field':          ['get', 'nom'],
            'text-size':           10,
            'text-offset':         [0, 2.4],
            'text-anchor':         'top',
            'text-allow-overlap':  false,
          },
          paint: {
            'text-color':       '#1A1410',
            'text-halo-color':  'rgba(247,242,232,0.9)',
            'text-halo-width':  1.5,
          },
        })

        const popup = new mapboxgl.Popup({ closeButton: false, closeOnClick: false, offset: 12 })
        map.on('mouseenter', 'villes-bubbles', e => {
          map.getCanvas().style.cursor = 'pointer'
          const feat = e.features?.[0]
          if (!feat) return
          const { nom, nb } = feat.properties as { nom: string; nb: number }
          popup.setLngLat(e.lngLat)
            .setHTML(`<div style="font-family:sans-serif;padding:6px 10px"><strong style="font-size:calc(13px * var(--lb-echelle, 1));color:var(--lb-texte, #1A1410)">${nom}</strong><br/><span style="color:var(--lb-accent, #C8431A);font-weight:bold;font-size:calc(12px * var(--lb-echelle, 1))">${nb} événement${nb > 1 ? 's' : ''}</span></div>`)
            .addTo(map)
        })
        map.on('mouseleave', 'villes-bubbles', () => {
          map.getCanvas().style.cursor = ''
          popup.remove()
        })
      })
    })

    return () => {
      destroyed = true
      if (mapRef.current) { mapRef.current.remove(); mapRef.current = null }
    }
  }, []) // eslint-disable-line react-hooks/exhaustive-deps

  const nbSurCarte = villes.filter(v => COORDS_VILLES[v.ville]).length

  return (
    <div style={{ flexShrink: 0 }}>
      <div ref={containerRef} style={{ height: 210, background: 'var(--lb-puce, #E8E0D0)' }} />
      {nbSurCarte < villes.length && (
        <p style={{ color: 'var(--lb-doux, #8C5A40)', fontSize: 'calc(10px * var(--lb-echelle, 1))', padding: '4px 12px', background: 'color-mix(in srgb, var(--lb-accent, #C8431A) 5%, transparent)', textAlign: 'center', margin: 0 }}>
          {nbSurCarte} / {villes.length} villes avec coordonnées · les autres apparaissent dans la liste
        </p>
      )}
    </div>
  )
}

// ─── Composant principal ──────────────────────────────────────────────────────

export default function Admin() {
  const router = useRouter()
  const [evenements, setEvenements]         = useState<Evenement[]>([])
  const [signalements, setSignalements]     = useState<Signalement[]>([])
  const [reclamations, setReclamations]     = useState<Reclamation[]>([])
  const [reclamationsOrg, setReclamationsOrg] = useState<ReclamationOrganisation[]>([])
  const [loading, setLoading]               = useState(true)
  const [userEmail, setUserEmail]           = useState<string>('')
  const [filtreStatut, setFiltreStatut]     = useState<FiltreStatut>('en_attente')
  const [filtreTemporel, setFiltreTemporel] = useState<FiltreTemporel>('tous')
  const [recherche, setRecherche]           = useState('')
  const [onglet, setOnglet]                 = useState<Onglet>('accueil')
  const [chemin, setChemin]                 = useState('/admin')
  const [prenom, setPrenom]                 = useState('')
  const [instantOuverture]                  = useState(() => Date.now())
  const [preferences, setPreferences]       = useState<PreferencesAdmin>(PREFERENCES_DEFAUT)
  const [userId, setUserId]                 = useState('')
  const { langue: langueSite } = useLangue()
  const langueAdmin = preferences.langueAdmin || langueSite
  const ta = getTextesAdmin(langueAdmin)
  const locale = LOCALE_ADMIN[langueAdmin]
  const [compteursOrg, setCompteursOrg]     = useState<Record<FiltreOrganisations, number> | null>(null)
  const recevoirCompteursOrg = useCallback((c: Record<FiltreOrganisations, number>) => setCompteursOrg(c), [])
  const [echecsScrapers, setEchecsScrapers] = useState<number | undefined>(undefined)
  const recevoirEchecs = useCallback((n: number) => setEchecsScrapers(n), [])
  const [compteurDoublons, setCompteurDoublons] = useState<number | undefined>(undefined)
  const recevoirCompteurDoublons = useCallback((n: number) => setCompteurDoublons(n), [])
  const [compteursVilles, setCompteursVilles] = useState<Partial<Record<'fiches' | 'aVerifier' | 'sansFiche', number>>>({})
  // Campagnes Ansanm (n° 13) : tâches à traiter et retards (date de début dans moins de 7 jours, ou rappel dépassé)
  const [campagnesTaches, setCampagnesTaches] = useState<{ n: number; enRetard: number }>({ n: 0, enRetard: 0 })
  const recevoirCompteurCampagnes = useCallback((n: number) => setCampagnesTaches(p => ({ ...p, n })), [])
  // Avis signalés (n° 14) : délai 72 h
  const [avisSignales, setAvisSignales] = useState<{ n: number; enRetard: number }>({ n: 0, enRetard: 0 })
  const recevoirCompteurAvis = useCallback((n: number) => setAvisSignales(p => ({ ...p, n })), [])
  const recevoirCompteursVilles = useCallback((c: Partial<Record<'fiches' | 'aVerifier' | 'sansFiche', number>>) => setCompteursVilles(p => ({ ...p, ...c })), [])
  // Agent de collecte : compteurs du menu (fiches par statut, échecs, dépôts en cours)
  const [sourcesAFaire, setSourcesAFaire] = useState<number | null>(null)
  const [compteursAgent, setCompteursAgent] = useState<Record<'pret' | 'a_completer' | 'doublon' | 'publie' | 'echec' | 'en_cours' | 'a_transferer' | 'scraper_demande' | 'verif_juridique', number> | null>(null)

  // ── Counts exacts (indépendants de la liste chargée) ──────────────────────
  const [countTotal,     setCountTotal]     = useState(0)
  const [countApprouves, setCountApprouves] = useState(0)
  const [countEnAttente, setCountEnAttente] = useState(0)
  const [countRejetes,   setCountRejetes]   = useState(0)
  const [countHorsLigne, setCountHorsLigne] = useState(0)
  const [countVilles,    setCountVilles]    = useState(0)
  const [countPays,      setCountPays]      = useState(0)
  const [repartitionVilles, setRepartitionVilles] = useState<{ ville: string; nb: number }[]>([])
  const [modalGeo,       setModalGeo]       = useState<'villes' | 'pays' | 'regions' | null>(null)
  const [celebrationVille, setCelebrationVille] = useState<{
    active: boolean
    ville: string
  } | null>(null)

  useEffect(() => {
    fetch('/api/classement-villes/etat')
      .then(r => r.json())
      .then(d => setCelebrationVille(d))
      .catch(() => {})
  }, [])

  const [misEnAvantConfigs, setMisEnAvantConfigs] = useState<Record<string, { ville: string; jusqu_au: string }>>({})
  const [misEnAvantSaveStatus, setMisEnAvantSaveStatus] = useState<Record<string, 'saving' | 'ok' | 'error'>>({})
  const [misEnAvantToggling, setMisEnAvantToggling] = useState<Record<string, boolean>>({})

  // SC7 — Dashboard import
  const [statsImport,      setStatsImport]      = useState<{ source: string; nb: number; dernierImport: string | null }[]>([])
  const [repartitionPays,  setRepartitionPays]  = useState<{ pays: string; nb: number }[]>([])
  const [nbRegionsPublic, setNbRegionsPublic] = useState(0)
  const [repartitionRegionsPublic, setRepartitionRegionsPublic] = useState<{ region: string; nb: number }[]>([])
  const [loadingImport,    setLoadingImport]     = useState(false)
  const [loadingBelgium,   setLoadingBelgium]    = useState(false)

  // F2 — Onglet Utilisateurs
  const [countMembres,     setCountMembres]     = useState(0)
  const [parRole,          setParRole]          = useState<Record<string, number>>({})
  const [users,            setUsers]            = useState<UserAdmin[]>([])
  const [loadingUsers,     setLoadingUsers]     = useState(false)
  const [filtreRole,       setFiltreRole]       = useState<FiltreRole>('tous')
  const [filtreStatutUser, setFiltreStatutUser] = useState<FiltreStatutUser>('tous')
  const [rechercheUser,    setRechercheUser]    = useState('')
  const [changingRole,     setChangingRole]     = useState<string | null>(null)
  const [inviteStates,     setInviteStates]     = useState<Record<string, 'idle' | 'loading' | 'copied' | 'error'>>({})

  // Soumetteur — map profiles indexée par user_id
  const [profilesMap, setProfilesMap] = useState<Map<string, { nom: string | null; role: string | null }>>(new Map())

  // T-7 — Validation candidatures enquêteur
  const [accessToken,         setAccessToken]         = useState<string | null>(null)
  // Phase 2 (29 nov.) : le jeton est aussi gardé dans une ref. chargerDonnees() est
  // appelé dans le même effet que setAccessToken : l'état n'était pas encore à jour,
  // donc les premiers appels API partaient SANS session (401) → « Membres 0 » et
  // profilesMap vide (cause de la rétrogradation d'admin du 28 nov.).
  const jetonRef = useRef<string>('')
  const [userRole, setUserRole] = useState<string | null>(null)
  const [comptaAutorisee, setComptaAutorisee] = useState<boolean | null>(null)
  const [echeancesProches, setEcheancesProches] = useState<{ n: number; enRetard: number }>({ n: 0, enRetard: 0 })
  const [candidatures,        setCandidatures]        = useState<EnqueteurCandidature[]>([])
  const [suiviEnqueteurs,     setSuiviEnqueteurs]     = useState<SuiviEnqueteurs | null>(null)
  const [erreurSuivi,         setErreurSuivi]         = useState(false)
  const [entreesRevisionGeo,    setEntreesRevisionGeo]    = useState<EntreeRevisionGeo[]>([])
  const [loadingRevisionGeo,    setLoadingRevisionGeo]    = useState(false)
  const [traitementRevisionId,  setTraitementRevisionId]  = useState<string | null>(null)
  const [modeSaisie,            setModeSaisie]            = useState<Record<string, 'adresse' | 'coordonnees'>>({})
  const [saisieAdresse,         setSaisieAdresse]         = useState<Record<string, string>>({})
  const [saisieVille,           setSaisieVille]           = useState<Record<string, string>>({})
  const [saisieLatLon,          setSaisieLatLon]          = useState<Record<string, string>>({})
  const [ajouterLieuxConnus,    setAjouterLieuxConnus]    = useState<Record<string, boolean>>({})
  const [fichesInitiales,     setFichesInitiales]     = useState<Record<string, number>>({})
  const [loadingCandidatures, setLoadingCandidatures]  = useState(false)
  const [traitementId,        setTraitementId]        = useState<string | null>(null)
  const [badgesEnAttente,     setBadgesEnAttente]     = useState<BadgeEnAttente[]>([])
  const [loadingBadges,       setLoadingBadges]       = useState(false)
  const [propositions,             setPropositions]             = useState<PropositionModification[]>([])
  const [loadingPropositions,      setLoadingPropositions]       = useState(false)
  const [traitementPropositionId,  setTraitementPropositionId]   = useState<string | null>(null)

  // F5 — Modal rejet
  const [modalRejet,    setModalRejet]    = useState<{ id: string; titre: string; userId: string | null } | null>(null)
  const [raisonRejet,   setRaisonRejet]   = useState('')
  const [raisonAutre,   setRaisonAutre]   = useState('')
  const [loadingRejet,  setLoadingRejet]  = useState(false)

  // T-7 — Auth par session vérifiée serveur (pas de secret exposé au navigateur)
  // Décision Conseiller Stratégique 11 juillet 2026 — voir SEC-ADMIN-ROUTES-1
  // pour l'audit du pattern hi (secret NEXT_PUBLIC) sur les autres routes admin.
  const hiAuth = (): Record<string, string> => ({
    'Content-Type': 'application/json',
    ...((jetonRef.current || accessToken) ? { Authorization: `Bearer ${jetonRef.current || accessToken}` } : {}),
  })

  useEffect(() => {
    supabase.auth.getSession().then(async ({ data }) => {
      if (!data.session) { router.push('/login'); return }
      const { data: prof } = await supabase
        .from('profiles')
        .select('role, nom')
        .eq('id', data.session.user.id)
        .single()
      const role = prof?.role ?? null
      setPrenom(((prof?.nom as string | null) ?? '').trim().split(/\s+/)[0] ?? '')
      if (role !== 'admin' && role !== 'admin_enqueteur') { router.push('/'); return }
      const token = data.session.access_token
      jetonRef.current = token
      setUserEmail(data.session.user.email ?? '')
      setAccessToken(token)
      setUserRole(role)
      setUserId(data.session.user.id)
      const prefs = await lirePreferences(data.session.user.id)
      setPreferences(prefs)
      // Page d'ouverture choisie dans les paramètres (seulement quand on arrive sur /admin)
      const cheminDepart = window.location.pathname.replace(/\/$/, '') === '/admin' && prefs.pageOuverture !== '/admin'
        ? prefs.pageOuverture : window.location.pathname
      if (cheminDepart !== window.location.pathname) window.history.replaceState(null, '', cheminDepart)
      appliquerChemin(cheminDepart, role, token)
      if (role === 'admin_enqueteur') {
        chargerCandidatures(token)
        chargerStatsPubliques()
        setLoading(false)
      } else {
        chargerDonnees()
      }
    })
  }, [])

  // The Supabase access token expires after one hour. supabase-js refreshes it in the
  // background, but the copy kept here was never updated, so every admin action made more
  // than an hour after opening the page failed with 401 ("Une erreur est survenue").
  useEffect(() => {
    const { data: { subscription } } = supabase.auth.onAuthStateChange((evenement, session) => {
      if ((evenement === 'TOKEN_REFRESHED' || evenement === 'SIGNED_IN') && session?.access_token) {
        jetonRef.current = session.access_token
        setAccessToken(session.access_token)
      }
    })
    return () => subscription.unsubscribe()
  }, [])

  // Phase 2 (29 nov.) : villes et pays comptés par la base (stats_app), comme la
  // page d'accueil. Les listes locales sont plafonnées par Supabase (2 000 à
  // 5 000 lignes) : elles servaient de compteur et affichaient 853 villes / 23 pays.
  const appliquerComptesExacts = async () => {
    const { data } = await supabase.rpc('stats_app')
    const ligne = (data as { villes: number; pays: number }[] | null)?.[0]
    if (ligne) {
      setCountVilles(Number(ligne.villes) || 0)
      setCountPays(Number(ligne.pays) || 0)
    }
  }

  // ── Navigation à trois niveaux : la vue suit l'adresse /admin/<rubrique>/<vue> ──
  const chargesFaitsRef = useRef<Set<string>>(new Set())
  const chargerUneFois = (cle: string, charger: () => void) => {
    if (chargesFaitsRef.current.has(cle)) return
    chargesFaitsRef.current.add(cle)
    charger()
  }
  const appliquerChemin = (cheminBrut: string, role: string | null, jeton?: string) => {
    const { vue } = resoudreChemin(cheminBrut, role)
    setChemin(cheminBrut)
    const cible: Onglet = vue ? vue.onglet : 'accueil'
    setOnglet(cible)
    if (vue?.statut) setFiltreStatut(vue.statut)
    // Chargé à l'ouverture de la rubrique seulement, pas avec l'accueil (limite CPU, erreur 1102)
    if (cible === 'enq_progression' || cible === 'enq_fiches' || cible === 'candidatures') chargerUneFois('suivi_enqueteurs', () => chargerSuiviEnqueteurs(jeton))
    if (role === 'admin_enqueteur') return
    if (cible === 'utilisateurs') chargerUneFois('utilisateurs', () => chargerUtilisateurs())
    if (cible === 'candidatures' || cible === 'accueil') chargerUneFois('candidatures', () => chargerCandidatures(jeton))
    if (cible === 'propositions' || cible === 'accueil') chargerUneFois('propositions', () => chargerPropositions())
    if (cible === 'revision_geo' || cible === 'accueil') chargerUneFois('revision_geo', () => chargerRevisionGeo())
  }
  const naviguer = (cheminCible: string) => {
    if (cheminCible !== window.location.pathname) window.history.pushState(null, '', cheminCible)
    appliquerChemin(cheminCible, userRole, jetonRef.current || accessToken || undefined)
    window.scrollTo({ top: 0 })
  }
  useEffect(() => {
    const surRetour = () => appliquerChemin(window.location.pathname, userRole, jetonRef.current || undefined)
    window.addEventListener('popstate', surRetour)
    return () => window.removeEventListener('popstate', surRetour)
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [userRole])
  const rechercherAdmin = (type: TypeRecherche, q: string) => {
    if (type === 'ville') { window.open(`/ville/${encodeURIComponent(q)}`, '_blank'); return }
    if (type === 'membres') { setRechercheUser(q); naviguer('/admin/membres/utilisateurs'); return }
    setRecherche(q)
    naviguer('/admin/evenements/tous')
  }

  const chargerDonnees = async () => {
    // ── 1. Counts exacts via count:exact — pas de limite 1000 ────────────────
    const [
      { count: total },
      { count: approuves },
      { count: enAttente },
      { count: rejetes },
      { count: horsLigne },
    ] = await Promise.all([
      supabase.from('evenements').select('*', { count: 'exact', head: true }),
      supabase.from('evenements').select('*', { count: 'exact', head: true }).eq('statut', 'approuve'),
      supabase.from('evenements').select('*', { count: 'exact', head: true }).eq('statut', 'en_attente'),
      supabase.from('evenements').select('*', { count: 'exact', head: true }).eq('statut', 'rejete'),
      supabase.from('evenements').select('*', { count: 'exact', head: true }).eq('statut', 'hors_ligne'),
    ])
    setCountTotal(total || 0)
    setCountApprouves(approuves || 0)
    setCountEnAttente(enAttente || 0)
    setCountRejetes(rejetes || 0)
    setCountHorsLigne(horsLigne || 0)

    // ── 2. Répartition par ville : une cinquantaine de lectures à la suite (1 000 lignes chacune).
    // Elle se remplit en arrière-plan, sans retenir l'écran ; le compteur exact vient de stats_app.
    void lireVillesDepuisLeDebut().then(villesArr => {
      setCountVilles(n => n || villesArr.length)
      setRepartitionVilles(villesArr)
    })

    // ── 3. Liste événements — limit 2000 pour dépasser la limite par défaut ──
    const [{ data: evs }, { data: sigs }, { data: reclsData }, { data: reclsOrgData }] = await Promise.all([
      supabase.from('evenements').select('*').order('created_at', { ascending: false }).limit(2000),
      supabase.from('signalements').select('*').order('created_at', { ascending: false }),
      supabase.from('reclamations_evenements').select('*, evenements(titre, user_id)').order('created_at', { ascending: false }),
      supabase.from('reclamations_organisations').select('*, organisations(nom, owner_id)').order('created_at', { ascending: false }),
    ])
    const { data: rejetesData } = await supabase
      .from('evenements').select('*').eq('statut', 'rejete').order('created_at', { ascending: false })
    const baseEvs   = (evs as Evenement[]) || []
    const seenIds   = new Set(baseEvs.map(e => e.id))
    const allEvs    = [...baseEvs, ...((rejetesData as Evenement[]) || []).filter(e => !seenIds.has(e.id))]
    setEvenements(allEvs)

    // ── Profils soumetteurs — via API service role (contourne RLS anon) ────────
    const userIds = [...new Set(allEvs.map(e => e.user_id).filter(Boolean))] as string[]
    if (userIds.length > 0) {
      try {
        const res = await fetch(`/api/admin/profiles?ids=${userIds.join(',')}`, { headers: hiAuth() })
        const json = await res.json()
        setProfilesMap(new Map((json.profiles || []).map((p: { id: string; nom: string | null; role: string | null }) => [p.id, p])))
      } catch { /* si fetch échoue, la map reste vide — non bloquant */ }
    }

    // Pré-remplir les configs pour les événements déjà mis en avant
    const cfgs: Record<string, { ville: string; jusqu_au: string }> = {}
    for (const ev of allEvs) {
      if (ev.mis_en_avant) cfgs[ev.id] = { ville: ev.mis_en_avant_ville || '', jusqu_au: ev.mis_en_avant_jusqu_au || '' }
    }
    setMisEnAvantConfigs(cfgs)
    // N° 16 : les signalements sociaux (profil, félicitation, suivi) ont leur propre bloc
    setSignalements(((sigs as Signalement[]) || []).filter(x => !['profil', 'felicitation', 'suivi', 'partage'].includes(x.cible_type ?? 'evenement')))
    const reclsBase = (reclsData as Reclamation[]) || []
    const reclsOrgBase = (reclsOrgData as ReclamationOrganisation[]) || []
    const reclamantIds = [...new Set([...reclsBase.map(r => r.reclamant_id), ...reclsOrgBase.map(r => r.reclamant_id)])]
    if (reclamantIds.length > 0) {
      const { data: profilsReclamants } = await supabase.from('profiles').select('id, nom').in('id', reclamantIds)
      const profilMap = new Map((profilsReclamants || []).map(p => [p.id, p.nom]))
      setReclamations(reclsBase.map(r => ({ ...r, profiles: { nom: profilMap.get(r.reclamant_id) ?? null } })))
      setReclamationsOrg(reclsOrgBase.map(r => ({ ...r, profiles: { nom: profilMap.get(r.reclamant_id) ?? null } })))
    } else {
      setReclamations(reclsBase)
      setReclamationsOrg(reclsOrgBase)
    }

    // Les listes à traiter sont là : l'écran s'ouvre, les statistiques suivantes le complètent
    setLoading(false)

    // ── 4. SC7 — Stats import par source ─────────────────────────────────────
    const { data: statsSource } = await supabase
      .from('evenements')
      .select('source, created_at')
      .eq('statut', 'approuve')
      .not('source', 'is', null)
      .limit(2000)

    if (statsSource) {
      const map: Record<string, { nb: number; dernierImport: string }> = {}
      for (const ev of statsSource) {
        if (!ev.source) continue
        if (!map[ev.source]) map[ev.source] = { nb: 0, dernierImport: ev.created_at }
        map[ev.source].nb++
        if (ev.created_at > map[ev.source].dernierImport) map[ev.source].dernierImport = ev.created_at
      }
      setStatsImport(
        Object.entries(map)
          .map(([source, v]) => ({ source, nb: v.nb, dernierImport: v.dernierImport }))
          .sort((a, b) => b.nb - a.nb)
      )
    }

    // ── 5. SC7 — Répartition par pays ────────────────────────────────────────
    const { data: statsPays } = await supabase
      .from('evenements')
      .select('pays')
      .eq('statut', 'approuve')
      .not('pays', 'is', null)
      .limit(2000)

    if (statsPays) {
      const map: Record<string, number> = {}
      for (const ev of statsPays) {
        if (!ev.pays) continue
        const paysNorm = codeVersNomPays(normaliserPays(ev.pays))
        map[paysNorm] = (map[paysNorm] || 0) + 1
      }
      const allPays = Object.entries(map).map(([pays, nb]) => ({ pays, nb })).sort((a, b) => b.nb - a.nb)
      setCountPays(allPays.length)
      setRepartitionPays(allPays)
    }
    await appliquerComptesExacts()

    // ── 6. Count membres (auth.users) via endpoint léger ─────────────────────
    try {
      const resMembres = await fetch('/api/admin/users?count=true', { headers: hiAuth() })
      const jsonMembres = await resMembres.json()
      setCountMembres(jsonMembres.total || 0)
      setParRole(jsonMembres.parRole || {})
    } catch { /* non bloquant */ }
  }

  const chargerUtilisateurs = async () => {
    setLoadingUsers(true)
    try {
      const res = await fetch('/api/admin/users', { headers: hiAuth() })
      const data = await res.json()
      if (data.users) {
        setUsers(data.users)
        setCountMembres(data.users.length)  // auth.users = total réel, pas seulement profiles
      }
    } catch { /* ignore */ }
    setLoadingUsers(false)
  }

  const chargerCandidatures = async (tokenOverride?: string) => {
    setLoadingCandidatures(true)
    const headers = tokenOverride
      ? { 'Content-Type': 'application/json', Authorization: `Bearer ${tokenOverride}` }
      : hiAuth()
    try {
      const res  = await fetch('/api/admin/enqueteurs/candidatures', { headers })
      const data = await res.json()
      setCandidatures(data.candidatures || [])
    } catch { /* ignore */ }
    setLoadingCandidatures(false)

    setLoadingBadges(true)
    try {
      const resB  = await fetch('/api/admin/enqueteurs/badges', { headers })
      const dataB = await resB.json()
      setBadgesEnAttente(dataB.badges || [])
    } catch { /* ignore */ }
    setLoadingBadges(false)
  }

  const chargerSuiviEnqueteurs = async (tokenOverride?: string) => {
    setErreurSuivi(false)
    try {
      const res = await fetch('/api/admin/enqueteurs/suivi', { headers: { Authorization: `Bearer ${tokenOverride || jetonRef.current || accessToken}` } })
      if (!res.ok) throw new Error(String(res.status))
      setSuiviEnqueteurs(await res.json() as SuiviEnqueteurs)
    } catch {
      setErreurSuivi(true)
      chargesFaitsRef.current.delete('suivi_enqueteurs')
    }
  }

  const attribuerFiches = async (enqueteurId: string, ficheIds: string[]): Promise<number | null> => {
    try {
      const res = await fetch('/api/admin/enqueteurs/attribuer', { method: 'POST', headers: hiAuth(), body: JSON.stringify({ enqueteurId, ficheIds }) })
      if (!res.ok) return null
      const { attribuees } = await res.json() as { attribuees: string[] }
      await chargerSuiviEnqueteurs()
      return attribuees.length
    } catch {
      return null
    }
  }

  const chargerStatsPubliques = async () => {
    const [
      // total_recu — reçu depuis le début, tous statuts confondus (stratégie mobilisation)
      { count: total_recu },
      { count: approuves },
    ] = await Promise.all([
      supabase.from('evenements').select('*', { count: 'exact', head: true }),
      supabase.from('evenements').select('*', { count: 'exact', head: true }).eq('statut', 'approuve'),
    ])
    setCountTotal(total_recu || 0)
    setCountApprouves(approuves || 0)

    const villesArr = await lireVillesDepuisLeDebut()
    setCountVilles(villesArr.length)
    setRepartitionVilles(villesArr)

    const { data: statsPays } = await supabase
      .from('evenements')
      .select('pays')
      .eq('statut', 'approuve')
      .not('pays', 'is', null)
      .limit(2000)
    if (statsPays) {
      const map: Record<string, number> = {}
      for (const ev of statsPays) {
        if (!ev.pays) continue
        const paysNorm = codeVersNomPays(normaliserPays(ev.pays))
        map[paysNorm] = (map[paysNorm] || 0) + 1
      }
      const allPays = Object.entries(map).map(([pays, nb]) => ({ pays, nb })).sort((a, b) => b.nb - a.nb)
      setCountPays(allPays.length)
      setRepartitionPays(allPays)
    }
    await appliquerComptesExacts()

    const { data: statsLong } = await supabase
      .from('evenements')
      .select('longitude')
      .eq('statut', 'approuve')
      .not('longitude', 'is', null)
      .limit(2000)
    if (statsLong) {
      const map: Record<string, number> = {}
      for (const ev of statsLong) {
        if (ev.longitude === null) continue
        const r = ev.longitude < -30 ? 'Amériques' : ev.longitude < 60 ? 'Europe/Afrique' : 'Asie/Pacifique'
        map[r] = (map[r] || 0) + 1
      }
      const regionsArr = Object.entries(map).map(([region, nb]) => ({ region, nb })).sort((a, b) => b.nb - a.nb)
      setNbRegionsPublic(regionsArr.length)
      setRepartitionRegionsPublic(regionsArr)
    }
  }

  const chargerPropositions = async () => {
    setLoadingPropositions(true)
    try {
      const res  = await fetch('/api/admin/propositions', { headers: hiAuth() })
      const data = await res.json()
      setPropositions(data.propositions || [])
    } catch { /* ignore */ }
    setLoadingPropositions(false)
  }

  const traiterProposition = async (id: string, action: 'appliquer' | 'rejeter') => {
    setTraitementPropositionId(id)
    try {
      const res  = await fetch('/api/admin/propositions', { method: 'POST', headers: hiAuth(), body: JSON.stringify({ propositionId: id, action }) })
      const data = await res.json()
      if (data.error) { alert('Erreur : ' + data.error); setTraitementPropositionId(null); return }
      setPropositions(prev => prev.filter(p => p.id !== id))
    } catch {
      alert('Erreur lors du traitement')
    }
    setTraitementPropositionId(null)
  }

  const chargerRevisionGeo = async () => {
    setLoadingRevisionGeo(true)
    try {
      const res  = await fetch('/api/admin/revision-geolocalisation', { headers: hiAuth() })
      const data = await res.json()
      setEntreesRevisionGeo(data.entrees || [])
    } catch { /* ignore */ }
    setLoadingRevisionGeo(false)
  }

  const skipperEntreeRevisionGeo = async (id: string) => {
    if (!confirm('Ignorer cet événement ? Il ne sera pas publié.')) return
    setTraitementRevisionId(id)
    try {
      const res  = await fetch('/api/admin/revision-geolocalisation', { method: 'POST', headers: hiAuth(), body: JSON.stringify({ id, action: 'skip' }) })
      const data = await res.json()
      if (data.error) { alert('Erreur : ' + data.error); setTraitementRevisionId(null); return }
      setEntreesRevisionGeo(prev => prev.filter(e => e.id !== id))
    } catch {
      alert('Erreur lors du traitement')
    }
    setTraitementRevisionId(null)
  }

  const publierEntreeRevisionGeo = async (entree: EntreeRevisionGeo) => {
    const mode = modeSaisie[entree.id] || 'adresse'
    setTraitementRevisionId(entree.id)
    try {
      const body: Record<string, unknown> = {
        id: entree.id,
        action: 'publier',
        mode,
        ville: saisieVille[entree.id] || entree.ville_brute || '',
        ajouter_a_lieux_connus: !!ajouterLieuxConnus[entree.id],
      }
      if (mode === 'adresse') {
        body.adresse = saisieAdresse[entree.id] || ''
        if (!body.adresse) { alert('Adresse requise'); setTraitementRevisionId(null); return }
      } else {
        const brut = (saisieLatLon[entree.id] || '').split(',').map(s => s.trim())
        const lat = parseFloat(brut[0]), lon = parseFloat(brut[1])
        if (isNaN(lat) || isNaN(lon)) { alert('Coordonnées invalides — format attendu : "lat, lon"'); setTraitementRevisionId(null); return }
        body.latitude = lat
        body.longitude = lon
      }
      const res  = await fetch('/api/admin/revision-geolocalisation', { method: 'POST', headers: hiAuth(), body: JSON.stringify(body) })
      const data = await res.json()
      if (data.error) { alert('Erreur : ' + data.error); setTraitementRevisionId(null); return }
      setEntreesRevisionGeo(prev => prev.filter(e => e.id !== entree.id))
    } catch {
      alert('Erreur lors de la publication')
    }
    setTraitementRevisionId(null)
  }

  const validerCandidature = async (c: EnqueteurCandidature) => {
    if (!confirm(`Valider la candidature de ${c.nom_complet} ? Elle apparaîtra publiquement sur lotbo.app/enqueteurs.`)) return
    setTraitementId(c.id)
    try {
      const res  = await fetch('/api/admin/enqueteurs/valider', { method: 'POST', headers: hiAuth(), body: JSON.stringify({ consentementId: c.id, fiches_total_initial: fichesInitiales[c.id] ?? 0 }) })
      const data = await res.json()
      if (data.error) { alert('Erreur : ' + data.error); setTraitementId(null); return }
      setCandidatures(prev => prev.filter(x => x.id !== c.id))
      void chargerSuiviEnqueteurs()
    } catch {
      alert('Erreur lors de la validation')
    }
    setTraitementId(null)
  }

  const rejeterCandidature = async (c: EnqueteurCandidature) => {
    if (!confirm(`Rejeter la candidature de ${c.nom_complet} ?`)) return
    setTraitementId(c.id)
    try {
      const res  = await fetch('/api/admin/enqueteurs/rejeter', { method: 'POST', headers: hiAuth(), body: JSON.stringify({ consentementId: c.id }) })
      const data = await res.json()
      if (data.error) { alert('Erreur : ' + data.error); setTraitementId(null); return }
      setCandidatures(prev => prev.filter(x => x.id !== c.id))
    } catch {
      alert('Erreur lors du rejet')
    }
    setTraitementId(null)
  }

  const marquerBadgeEnvoye = async (id: string) => {
    setTraitementId(id)
    try {
      await fetch('/api/admin/enqueteurs/badges', { method: 'PATCH', headers: hiAuth(), body: JSON.stringify({ id }) })
      setBadgesEnAttente(prev => prev.filter(b => b.id !== id))
    } catch { /* ignore */ }
    setTraitementId(null)
  }

  const changerRole = async (id: string, role: string) => {
    setChangingRole(id)
    try {
      const res  = await fetch('/api/admin/users', { method: 'PATCH', headers: hiAuth(), body: JSON.stringify({ id, role }) })
      const data = await res.json()
      setUsers(prev => prev.map(u => u.id === id ? { ...u, role } : u))
    } catch { /* ignore */ }
    setChangingRole(null)
  }

  // Coche « compte vérifié » (12 déc. 2026) : donnée ou retirée par un admin. Visible du public
  // seulement quand l'interrupteur « compte_verifie » sera ouvert (futur plan payant).
  const basculerVerifie = async (user: UserAdmin) => {
    const verifie = !user.verifie
    if (verifie && !confirm(remplir(ta.membresVue.confirmerVerifier, { nom: user.nom || user.email }))) return
    setChangingRole(user.id)
    try {
      const res = await fetch('/api/admin/users', { method: 'PATCH', headers: hiAuth(), body: JSON.stringify({ id: user.id, verifie }) })
      if (res.ok) setUsers(prev => prev.map(u => u.id === user.id ? { ...u, verifie } : u))
    } catch { /* ignore */ }
    setChangingRole(null)
  }

  // N° 15 : suspendre passe par la fenêtre de décision (motif) ; notification + e-mail à la personne
  const [decisionCompte, setDecisionCompte] = useState<UserAdmin | null>(null)
  const toggleSuspendre = async (user: UserAdmin, choix?: ChoixDecision) => {
    const suspendre = !user.banned_until
    if (suspendre && !choix) { setDecisionCompte(user); return }
    if (!suspendre && !confirm(`Réactiver ${user.email} ?`)) return
    setDecisionCompte(null)
    setChangingRole(user.id)
    try {
      await fetch('/api/admin/users', {
        method: 'PATCH',
        headers: hiAuth(),
        body: JSON.stringify({ id: user.id, suspendu: suspendre, motif: choix?.motif, precision: choix?.precision }),
      })
      const newBannedUntil = suspendre ? new Date(Date.now() + 876600 * 3600000).toISOString() : null
      setUsers(prev => prev.map(u => u.id === user.id ? { ...u, banned_until: newBannedUntil } : u))
    } catch { /* ignore */ }
    setChangingRole(null)
  }

  const genererInvitation = async (userId: string, email: string) => {
    setInviteStates(prev => ({ ...prev, [userId]: 'loading' }))
    try {
      const res  = await fetch('/api/admin/users', { method: 'POST', headers: hiAuth(), body: JSON.stringify({ email }) })
      const data = await res.json()
      if (data.error) throw new Error(data.error)
      await navigator.clipboard.writeText(data.link)
      setInviteStates(prev => ({ ...prev, [userId]: 'copied' }))
      setTimeout(() => setInviteStates(prev => ({ ...prev, [userId]: 'idle' })), 2500)
    } catch {
      setInviteStates(prev => ({ ...prev, [userId]: 'error' }))
      setTimeout(() => setInviteStates(prev => ({ ...prev, [userId]: 'idle' })), 2500)
    }
  }

  const ROLES_INFERIEURS = ['visiteur', 'membre', 'contributeur']

  const approuver = async (id: string) => {
    await supabase.from('evenements').update({ statut: 'approuve' }).eq('id', id)
    setEvenements(prev => prev.map(ev => ev.id === id ? { ...ev, statut: 'approuve' } : ev))
    setCountApprouves(c => c + 1)
    setCountEnAttente(c => Math.max(0, c - 1))
    const ev = evenements.find(e => e.id === id)
    if (ev) {
      // Annonce unique (le serveur refuse de réannoncer). Plus de push ni d'e-mail par
      // événement : les villes suivies reçoivent un résumé le lundi et le jeudi.
      fetch('/api/notify-abonnes', { method: 'POST', headers: hiAuth(), body: JSON.stringify({ id: ev.id }) }).catch(() => {})
      if (ev.user_id) {
        await fetch('/api/admin/notifications', {
          method: 'POST', headers: hiAuth(),
          body: JSON.stringify({
            user_id: ev.user_id,
            type: 'evenement_approuve',
            titre: 'Événement approuvé',
            message: `Votre événement "${ev.titre}" est maintenant en ligne.`,
            lien: `/evenement/${ev.id}`,
          }),
        }).catch(() => {})
        const typeRole = ev.soumis_en_tant_que === 'contributeur' ? 'utilisateur' : 'organisateur'
        fetch('/api/attributer-points', {
          method: 'POST', headers: hiAuth(),
          body: JSON.stringify({ user_id: ev.user_id, action: 'evenement_approuve', evenement_id: ev.id, type_role: typeRole }),
        }).catch(() => {})

        // Promotion automatique du rôle au premier événement approuvé
        const profilActuel = profilesMap.get(ev.user_id)
        const roleActuel   = profilActuel?.role ?? 'visiteur'
        if (ROLES_INFERIEURS.includes(roleActuel)) {
          const nouveauRole = ev.soumis_en_tant_que === 'organisateur' ? 'organisateur' : 'contributeur'
          // Anti-rétrogradation : ne jamais promouvoir vers un rôle identique ou inférieur
          if (nouveauRole !== roleActuel) fetch('/api/admin/users', {
            method: 'PATCH', headers: hiAuth(),
            body: JSON.stringify({ id: ev.user_id, role: nouveauRole, raison: 'Promotion automatique — premier événement approuvé', promotion_auto: true }),
          }).then(async (res) => {
            if (res.ok) {
              // Mettre à jour profilesMap local
              setProfilesMap(prev => {
                const next = new Map(prev)
                const existing = next.get(ev.user_id!) ?? { nom: null, role: null }
                next.set(ev.user_id!, { ...existing, role: nouveauRole })
                return next
              })
              // Mettre à jour la liste utilisateurs si elle est chargée
              setUsers(prev => prev.map(u => u.id === ev.user_id && ROLES_INFERIEURS.includes(u.role) ? { ...u, role: nouveauRole } : u))
              // Notifier l'utilisateur de sa promotion
              await fetch('/api/admin/notifications', {
                method: 'POST', headers: hiAuth(),
                body: JSON.stringify({
                  user_id: ev.user_id,
                  type: 'badge_debloque',
                  titre: nouveauRole === 'organisateur' ? 'Tu es Organisateur !' : 'Tu es Contributeur !',
                  message: nouveauRole === 'organisateur'
                    ? 'Ton premier événement a été approuvé. Bienvenue parmi les organisateurs LOTBO !'
                    : 'Ton premier événement a été approuvé. Tu rejoins les contributeurs LOTBO !',
                  lien: '/profil',
                }),
              }).catch(() => {})
            }
          }).catch(() => {})
        }

        // GM-BADGE-WIKI1 — Badge Contributeur Wikimedia
        if (ev.source === 'wikimedia') {
          fetch('/api/admin/notifications', {
            method: 'POST', headers: hiAuth(),
            body: JSON.stringify({
              user_id: ev.user_id,
              type: 'badge_debloque',
              titre: 'Badge Contributeur Wikimedia !',
              message: 'Ton événement Wikimedia a été approuvé. Badge débloqué sur LOTBO !',
              lien: '/profil?onglet=badges',
            }),
          }).catch(() => {})
        }

        // notif_scan_publie — notification dédiée si l'événement vient d'un scan IA
        if (ev.source === 'scan_publie') {
          // La préférence notif_scan_publie est vérifiée côté serveur
          fetch('/api/admin/notifications', {
            method: 'POST', headers: hiAuth(),
            body: JSON.stringify({
              user_id: ev.user_id,
              type: 'scan_publie',
              titre: 'Ton scan a été publié !',
              message: `"${ev.titre}" est maintenant en ligne, généré depuis ton scan.`,
              lien: `/evenement/${ev.id}`,
            }),
          }).catch(() => {})
        }

        // Détection badge débloqué — recalcul sur les mêmes bases que /profil (comptage d'événements, pas points)
        try {
          const estContrib = ev.soumis_en_tant_que === 'contributeur'
          const { count: nbContribApres } = await supabase
            .from('evenements')
            .select('*', { count: 'exact', head: true })
            .eq('user_id', ev.user_id)
            .eq('soumis_en_tant_que', 'contributeur')
          const { count: nbApprouvesApres } = await supabase
            .from('evenements')
            .select('*', { count: 'exact', head: true })
            .eq('user_id', ev.user_id)
            .eq('statut', 'approuve')

          const SEUILS_CONTRIBUTEUR: [string, number][] = [['decouvreur',1],['actif',5],['contributeur',10],['top_contributeur',25],['elite',50],['legende',100]]
          const SEUILS_ORGANISATEUR: [string, number][] = [['organisateur',1],['regulier',3],['premium',10],['vedette',25],['champion',50]]

          const badgeFranchiContrib = estContrib ? SEUILS_CONTRIBUTEUR.find(([, seuil]) => nbContribApres === seuil) : null
          const badgeFranchiOrga    = SEUILS_ORGANISATEUR.find(([, seuil]) => nbApprouvesApres === seuil)

          const badgeFranchi = badgeFranchiContrib || badgeFranchiOrga
          if (badgeFranchi) {
            fetch('/api/activite-communautaire/log', {
              method: 'POST',
              headers: hiAuth(),
              body: JSON.stringify({
                type: 'badge_debloque',
                user_id: ev.user_id,
                ville: null,
                contenu: { badge: badgeFranchi[0], type: badgeFranchiContrib ? 'contributeur' : 'organisateur', points: badgeFranchi[1] },
              }),
            }).catch(() => {})
          }
        } catch { /* non-bloquant */ }
      }
    }
  }

  const ouvrirModalRejet = (ev: Evenement) => {
    setModalRejet({ id: ev.id, titre: ev.titre, userId: ev.user_id ?? null })
    setRaisonRejet('')
    setRaisonAutre('')
  }

  const confirmerRejet = async () => {
    if (!modalRejet) return
    const raison = raisonRejet === 'Autre' ? raisonAutre.trim() : raisonRejet
    if (!raison) return
    setLoadingRejet(true)

    const { error } = await supabase.from('evenements')
      .update({ statut: 'rejete', raison_rejet: raison })
      .eq('id', modalRejet.id)

    if (error?.code === '42703') {
      // colonne raison_rejet absente — fallback sans raison_rejet
      // Migration à exécuter : ALTER TABLE evenements ADD COLUMN IF NOT EXISTS raison_rejet TEXT
      await supabase.from('evenements').update({ statut: 'rejete' }).eq('id', modalRejet.id)
    }

    setEvenements(prev => prev.map(ev => ev.id === modalRejet.id ? { ...ev, statut: 'rejete' } : ev))
    setCountRejetes(c => c + 1)
    setCountEnAttente(c => Math.max(0, c - 1))

    fetch('/api/notify-rejet', {
      method: 'POST',
      headers: hiAuth(),
      body: JSON.stringify({ evenementId: modalRejet.id, titre: modalRejet.titre, raison, userId: modalRejet.userId }),
    }).catch(() => {})

    // N° 15 : notification dans la langue de l'auteur (motif, durée, recours)
    if (modalRejet.userId) {
      await fetch('/api/admin/moderation/decision', {
        method: 'POST', headers: hiAuth(),
        body: JSON.stringify({
          evenementId: modalRejet.id, decision: 'refuse', motif: motifDepuisRaisonRejet(raison),
          precision: raisonRejet === 'Autre' ? raison : null,
        }),
      }).catch(() => {})
    }

    setLoadingRejet(false)
    setModalRejet(null)
  }

  // Passer un événement hors ligne (ou le remettre en ligne) sans le supprimer
  const basculerHorsLigne = async (ev: Evenement) => {
    const versHorsLigne = ev.statut !== 'hors_ligne'
    if (versHorsLigne && !confirm(`Passer « ${ev.titre} » hors ligne ? Il ne sera plus visible sur LOTBO.`)) return
    const statut = versHorsLigne ? 'hors_ligne' : 'approuve'
    const { error } = await supabase.from('evenements').update({ statut }).eq('id', ev.id)
    if (error) { alert("Le changement n'a pas pu être enregistré."); return }
    setEvenements(prev => prev.map(e => e.id === ev.id ? { ...e, statut } : e))
    setCountHorsLigne(c => Math.max(0, c + (versHorsLigne ? 1 : -1)))
    if (ev.statut === 'approuve') setCountApprouves(c => Math.max(0, c - 1))
    if (!versHorsLigne) setCountApprouves(c => c + 1)
    if (ev.statut === 'en_attente') setCountEnAttente(c => Math.max(0, c - 1))
  }

  const supprimer = async (id: string) => {
    if (!confirm('Supprimer cet événement ?')) return
    await supabase.from('evenements').delete().eq('id', id)
    setEvenements(prev => prev.filter(ev => ev.id !== id))
    setCountTotal(c => Math.max(0, c - 1))
  }

  const toggleMisEnAvant = async (id: string, actuel: boolean) => {
    if (misEnAvantToggling[id]) return
    const val = !actuel
    setMisEnAvantToggling(prev => ({ ...prev, [id]: true }))
    const { error } = await supabase.from('evenements').update({ mis_en_avant: val }).eq('id', id)
    if (error) {
      setMisEnAvantToggling(prev => ({ ...prev, [id]: false }))
      alert('Erreur épinglage : ' + error.message)
      return
    }
    setEvenements(prev => prev.map(ev => ev.id === id ? { ...ev, mis_en_avant: val } : ev))
    if (val) {
      setMisEnAvantConfigs(prev => ({ ...prev, [id]: prev[id] ?? { ville: '', jusqu_au: '' } }))
    } else {
      await supabase.from('evenements').update({ mis_en_avant_ville: null, mis_en_avant_jusqu_au: null }).eq('id', id)
      setMisEnAvantConfigs(prev => { const next = { ...prev }; delete next[id]; return next })
      setMisEnAvantSaveStatus(prev => { const next = { ...prev }; delete next[id]; return next })
    }
    setMisEnAvantToggling(prev => ({ ...prev, [id]: false }))
  }

  const saveMisEnAvantConfig = async (id: string) => {
    const cfg = misEnAvantConfigs[id]
    if (!cfg) return
    setMisEnAvantSaveStatus(prev => ({ ...prev, [id]: 'saving' }))
    const { error } = await supabase.from('evenements').update({
      mis_en_avant_ville:    cfg.ville || null,
      mis_en_avant_jusqu_au: cfg.jusqu_au || null,
    }).eq('id', id)
    if (error) {
      setMisEnAvantSaveStatus(prev => ({ ...prev, [id]: 'error' }))
      return
    }
    setMisEnAvantSaveStatus(prev => ({ ...prev, [id]: 'ok' }))
    setTimeout(() => setMisEnAvantSaveStatus(prev => { const next = { ...prev }; delete next[id]; return next }), 2000)
  }

  // N° 15 : « retiré » passe par la fenêtre de décision (motif) ; l'auteur reçoit motif, durée et recours,
  // la personne qui a signalé reçoit seulement « Ton signalement a été traité ».
  const [decisionSignalement, setDecisionSignalement] = useState<Signalement | null>(null)
  const traiterSignalement = async (sig: Signalement, decision: 'maintenu' | 'retire', choix?: ChoixDecision) => {
    if (decision === 'retire' && !choix) { setDecisionSignalement(sig); return }
    const { data: { session } } = await supabase.auth.getSession()

    await supabase.from('signalements').update({
      statut:     decision,
      traite_par: session?.user?.id ?? null,
      traite_le:  new Date().toISOString(),
      decision,
    }).eq('id', sig.id)

    if (decision === 'retire') {
      await supabase.from('evenements').update({ statut: 'hors_ligne' }).eq('id', sig.evenement_id)
    }

    await fetch('/api/admin/moderation/decision', {
      method: 'POST', headers: hiAuth(),
      body: JSON.stringify({
        evenementId: sig.evenement_id, decision: decision === 'retire' ? 'hors_ligne' : 'maintenu',
        motif: choix?.motif ?? null, precision: choix?.precision || null, signalantId: sig.user_id,
      }),
    }).catch(() => {})

    setDecisionSignalement(null)
    chargerDonnees()
  }

  // ─── Stats affichées — counts exacts + dérivés de la liste ───────────────

  const nbRegions = new Set(
    evenements
      .filter(e => e.statut === 'approuve' && e.longitude !== null)
      .map(e => (e.longitude! < -30 ? 'Amériques' : e.longitude! < 60 ? 'Europe/Afrique' : 'Asie/Pacifique'))
  ).size

  const repartitionRegions = (() => {
    const map: Record<string, number> = {}
    for (const ev of evenements) {
      if (ev.statut !== 'approuve' || ev.longitude === null) continue
      const r = ev.longitude < -30 ? 'Amériques' : ev.longitude < 60 ? 'Europe/Afrique' : 'Asie/Pacifique'
      map[r] = (map[r] || 0) + 1
    }
    return Object.entries(map).map(([region, nb]) => ({ region, nb })).sort((a, b) => b.nb - a.nb)
  })()

  const repartitionRegionsActuelle = userRole === 'admin_enqueteur' ? repartitionRegionsPublic : repartitionRegions

  // ─── Classification temporelle ───────────────────────────────────────────

  const getStatutTemporel = (ev: Evenement): 'a_venir' | 'en_cours' | 'archive' => {
    const dateRef = ev.date_fin || ev.date_debut || ev.date
    if (!dateRef) return 'a_venir'
    const debut      = jourEvenement(ev.date_debut || ev.date || dateRef)
    const fin        = jourEvenement(ev.date_fin   || ev.date_debut || ev.date || dateRef)
    const aujourdhui = new Date(); aujourdhui.setHours(0, 0, 0, 0)
    const demain     = new Date(aujourdhui);  demain.setDate(demain.getDate() + 1); demain.setHours(12) // les jours sont lus à midi
    if (fin < aujourdhui)                    return 'archive'
    if (debut <= demain && fin >= aujourdhui) return 'en_cours'
    return 'a_venir'
  }

  const nbAVenir   = evenements.filter(ev => ev.statut === 'approuve' && getStatutTemporel(ev) === 'a_venir').length
  const nbEnCours  = evenements.filter(ev => ev.statut === 'approuve' && getStatutTemporel(ev) === 'en_cours').length
  const nbArchives = evenements.filter(ev => ev.statut === 'approuve' && getStatutTemporel(ev) === 'archive').length

  // ─── Filtre combiné ───────────────────────────────────────────────────────

  const matchStatutFn = (ev: Evenement): boolean => {
    if (filtreStatut === 'approuve') return ev.statut === 'approuve' && getStatutTemporel(ev) === 'a_venir'
    if (filtreStatut === 'en_cours') return ev.statut === 'approuve' && getStatutTemporel(ev) === 'en_cours'
    if (filtreStatut === 'archive')  return ev.statut === 'approuve' && getStatutTemporel(ev) === 'archive'
    if (filtreStatut === 'tous')     return true
    return ev.statut === filtreStatut
  }

  const evenementsFiltres = evenements.filter(ev => {
    const matchTemps     = matchTemporel(ev.date || ev.date_debut || '', filtreTemporel)
    const q              = recherche.toLowerCase()
    const matchRecherche = q === '' ||
      ev.titre?.toLowerCase().includes(q) ||
      ev.lieu?.toLowerCase().includes(q) ||
      ev.organisateur?.toLowerCase().includes(q)
    return matchStatutFn(ev) && matchTemps && matchRecherche
  })

  const nbParTemps = (f: FiltreTemporel) =>
    evenements.filter(ev => matchStatutFn(ev) && matchTemporel(ev.date || ev.date_debut || '', f)).length

  // ─── Navigation : vue courante, compteurs, accueil ─────────────────────────
  // Agent de collecte : compteurs chargés pour l'admin, rafraîchis chaque minute et à chaque vue de l'agent
  useEffect(() => {
    if (userRole !== 'admin' || !accessToken) return
    const charger = () => {
      fetch('/api/admin/collecte/compteurs', { headers: { Authorization: `Bearer ${jetonRef.current || accessToken}` } })
        .then(r => (r.ok ? r.json() : null))
        .then((c: Record<'pret' | 'a_completer' | 'doublon' | 'publie' | 'echec' | 'en_cours' | 'a_transferer' | 'scraper_demande' | 'verif_juridique', number> | null) => { if (c) setCompteursAgent(c) })
        .catch(() => {})
    }
    const premier = setTimeout(charger, 0)
    // Onglet en arrière-plan : aucun appel (économise les ressources du serveur)
    const minuterie = setInterval(() => { if (!document.hidden) charger() }, 60000)
    return () => { clearTimeout(premier); clearInterval(minuterie) }
  }, [userRole, accessToken, onglet])

  // Campagnes Ansanm : compteur des tâches (rail, sous-menu, accueil)
  useEffect(() => {
    if (userRole !== 'admin' || !accessToken) return
    const minuterie = setTimeout(() => {
      fetch('/api/admin/campagnes', { headers: { Authorization: `Bearer ${jetonRef.current || accessToken}` } })
        .then(r => (r.ok ? r.json() : null))
        .then((d: { campagnes?: Campagne[] } | null) => {
          if (!d?.campagnes) return
          const taches = d.campagnes.filter(c => etatCampagne(c) === 'a_traiter')
          const dans7j = new Date(Date.now() + 7 * 24 * 3600 * 1000).toISOString().slice(0, 10)
          const auj = new Date().toISOString().slice(0, 10)
          setCampagnesTaches({ n: taches.length, enRetard: taches.filter(c => c.date_debut <= dans7j || (!!c.rappel_le && c.rappel_le < auj)).length })
        })
        .catch(() => {})
    }, 0)
    return () => clearTimeout(minuterie)
  }, [userRole, accessToken, onglet])

  // Avis signalés : compteur (rail, sous-menu, accueil)
  useEffect(() => {
    if (userRole !== 'admin' || !accessToken) return
    const minuterie = setTimeout(() => {
      fetch('/api/admin/avis', { headers: { Authorization: `Bearer ${jetonRef.current || accessToken}` } })
        .then(r => (r.ok ? r.json() : null))
        .then((d: { signalements?: { premier_le: string }[] } | null) => {
          if (!d?.signalements) return
          const limite = Date.now() - 72 * 3600 * 1000
          setAvisSignales({ n: d.signalements.length, enRetard: d.signalements.filter(s => new Date(s.premier_le).getTime() < limite).length })
        })
        .catch(() => {})
    }, 0)
    return () => clearTimeout(minuterie)
  }, [userRole, accessToken, onglet])

  // Audit des sources (T-JURIDIQUE-5) : compteur du sous-menu
  useEffect(() => {
    if (userRole !== 'admin' || !accessToken) return
    const minuterie = setTimeout(() => {
      fetch('/api/admin/sources-audit?compteur=1', { headers: { Authorization: `Bearer ${jetonRef.current || accessToken}` } })
        .then(r => (r.ok ? r.json() : null))
        .then((c: { a_faire: number } | null) => { if (c) setSourcesAFaire(c.a_faire) })
        .catch(() => {})
    }, 0)
    return () => clearTimeout(minuterie)
  }, [userRole, accessToken])

  // Comptabilité privée : la rubrique n'apparaît que si la base autorise ce compte.
  // Avant l'exécution du SQL, la fonction n'existe pas : la rubrique reste cachée.
  useEffect(() => {
    if (userRole !== 'admin' || !accessToken) return
    let annule = false
    const charger = async () => {
      const { data } = await supabase.rpc('comptabilite_autorisee')
      if (annule) return
      setComptaAutorisee(data === true)
      if (data !== true) return
      // Échéances en retard ou dans les 7 jours : annoncées sur l'accueil de l'admin
      const auj = aujourdhuiLocal()
      const limite = aujourdhuiLocal(new Date(Date.now() + JOURS_URGENTS * 86_400_000))
      const { data: proches } = await supabase.from('comptabilite_echeances').select('echeance').eq('terminee', false).neq('decision', 'abandonner').lte('echeance', limite)
      if (!annule && proches) setEcheancesProches({ n: proches.length, enRetard: proches.filter((e: { echeance: string }) => e.echeance < auj).length })
    }
    void charger()
    return () => { annule = true }
  }, [userRole, accessToken])
  const rubriquesVisibles = rubriquesPourRole(userRole).filter(r => !r.privee || comptaAutorisee === true)

  const vueResolue = resoudreChemin(chemin, userRole)
  const enAttenteSig = signalements.filter(x => !x.traite_le).length
  const enAttenteRecl = reclamations.filter(r => r.statut === 'en_attente').length
  const enAttenteReclOrg = reclamationsOrg.filter(r => r.statut === 'en_attente').length
  const compteursAdmin: Partial<Record<CleCompteur, number>> = {
    enAttente: countEnAttente, approuves: countApprouves, aVenir: nbAVenir, enCours: nbEnCours, archives: nbArchives, horsLigne: countHorsLigne, rejetes: countRejetes, total: countTotal,
    revisionGeo: entreesRevisionGeo.length, propositions: propositions.length,
    signalements: enAttenteSig, reclamations: enAttenteRecl, reclamationsOrg: enAttenteReclOrg,
    membres: countMembres, candidatures: candidatures.length, fichesSansNom: suiviEnqueteurs?.fichesSansNom.length ?? 0, sources: statsImport.length,
    doublons: compteurDoublons,
    scrapersEchecs: echecsScrapers,
    ...(sourcesAFaire !== null ? { sourcesAFaire } : {}),
    villesFiches: compteursVilles.fiches, villesSansFiche: compteursVilles.sansFiche, villesAVerifier: compteursVilles.aVerifier,
    campagnesATraiter: campagnesTaches.n,
    avisSignales: avisSignales.n,
    ...(compteursAgent ? {
      agentPrets: compteursAgent.pret, agentACompleter: compteursAgent.a_completer, agentDoublons: compteursAgent.doublon,
      agentEchecs: compteursAgent.echec, agentPublies: compteursAgent.publie, agentEnCours: compteursAgent.en_cours,
      agentATraiter: compteursAgent.pret + compteursAgent.a_completer + compteursAgent.doublon,
      agentATransferer: compteursAgent.a_transferer, agentScrapers: compteursAgent.scraper_demande, agentVerifJuridique: compteursAgent.verif_juridique,
    } : {}),
    ...(compteursOrg ? { orgToutes: compteursOrg.toutes, orgVerifiees: compteursOrg.verifiees, orgSansProprietaire: compteursOrg['sans-proprietaire'], orgSuspendues: compteursOrg.suspendues } : {}),
  }
  const aTraiterParRubrique: Record<string, boolean> = {
    evenements: countEnAttente + entreesRevisionGeo.length + propositions.length > 0,
    moderation: enAttenteSig + enAttenteRecl + enAttenteReclOrg + avisSignales.n > 0,
    enqueteurs: candidatures.length > 0 || (suiviEnqueteurs?.fichesSansNom.length ?? 0) > 0,
    campagnes: campagnesTaches.n > 0,
    comptabilite: echeancesProches.n > 0,
  }
  // « En retard » : en attente depuis plus de 48 h
  const limiteRetard = instantOuverture - preferences.retardHeures * 3600 * 1000
  const ancien = (iso: string | null | undefined) => !!iso && new Date(iso).getTime() < limiteRetard
  const aujourdHui = (iso: string | null | undefined) => !!iso && new Date(iso).toDateString() === new Date().toDateString()
  const lignesATraiter: LigneATraiter[] = (userRole === 'admin_enqueteur'
    ? [
        { cle: 'candidatures', icone: 'equipe', libelle: n => plurielTexte(n, ta.accueil.lignes.candidatures, locale), n: candidatures.length, enRetard: candidatures.filter(c => ancien(c.signature_at)).length, chemin: '/admin/enqueteurs/candidatures' },
      ]
    : [
        { cle: 'evenements', icone: 'date', libelle: n => plurielTexte(n, ta.accueil.lignes.evenements, locale), n: countEnAttente, enRetard: evenements.filter(ev => ev.statut === 'en_attente' && ancien(ev.created_at)).length, chemin: '/admin/evenements/en-attente' },
        { cle: 'signalements', icone: 'signaler', libelle: n => plurielTexte(n, ta.accueil.lignes.signalements, locale), n: enAttenteSig, enRetard: signalements.filter(x => !x.traite_le && ancien(x.created_at)).length, chemin: '/admin/moderation/signalements' },
        { cle: 'reclamations', icone: 'reclamer', libelle: n => plurielTexte(n, ta.accueil.lignes.reclamations, locale), n: enAttenteRecl, enRetard: reclamations.filter(r => r.statut === 'en_attente' && ancien(r.created_at)).length, chemin: '/admin/moderation/reclamations' },
        { cle: 'reclamationsOrg', icone: 'reclamer', libelle: n => plurielTexte(n, ta.accueil.lignes.reclamationsOrg, locale), n: enAttenteReclOrg, enRetard: reclamationsOrg.filter(r => r.statut === 'en_attente' && ancien(r.created_at)).length, chemin: '/admin/moderation/reclamations-organisations' },
        { cle: 'candidatures', icone: 'equipe', libelle: n => plurielTexte(n, ta.accueil.lignes.candidatures, locale), n: candidatures.length, enRetard: candidatures.filter(c => ancien(c.signature_at)).length, chemin: '/admin/enqueteurs/candidatures' },
        { cle: 'revisionGeo', icone: 'lieu', libelle: n => plurielTexte(n, ta.accueil.lignes.revisionGeo, locale), n: entreesRevisionGeo.length, enRetard: entreesRevisionGeo.filter(x => ancien(x.created_at)).length, chemin: '/admin/evenements/revision-geo' },
        { cle: 'propositions', icone: 'modifier', libelle: n => plurielTexte(n, ta.accueil.lignes.propositions, locale), n: propositions.length, enRetard: propositions.filter(x => ancien(x.created_at)).length, chemin: '/admin/evenements/propositions' },
        { cle: 'campagnes', icone: 'carte', libelle: n => plurielTexte(n, ta.accueil.lignes.campagnes, locale), n: campagnesTaches.n, enRetard: campagnesTaches.enRetard, chemin: '/admin/campagnes/a-traiter' },
        { cle: 'avis', icone: 'favori', libelle: n => plurielTexte(n, ta.accueil.lignes.avis, locale), n: avisSignales.n, enRetard: avisSignales.enRetard, chemin: '/admin/moderation/avis' },
        ...(comptaAutorisee ? [{ cle: 'comptabilite', icone: 'recu' as const, libelle: (n: number) => plurielTexte(n, ta.accueil.lignes.comptabilite, locale), n: echeancesProches.n, enRetard: echeancesProches.enRetard, chemin: '/admin/comptabilite/echeances' }] : []),
      ])
  const lignesFait: LigneFait[] = userRole === 'admin_enqueteur' ? [] : [
    { cle: 'signalements', icone: 'signaler', libelle: n => plurielTexte(n, ta.accueil.lignes.signalementsFaits, locale), n: signalements.filter(x => aujourdHui(x.traite_le)).length, chemin: '/admin/moderation/signalements' },
    { cle: 'reclamations', icone: 'reclamer', libelle: n => plurielTexte(n, ta.accueil.lignes.reclamationsFaites, locale), n: reclamations.filter(r => aujourdHui(r.traite_le)).length, chemin: '/admin/moderation/reclamations' },
    { cle: 'reclamationsOrg', icone: 'reclamer', libelle: n => plurielTexte(n, ta.accueil.lignes.reclamationsOrgFaites, locale), n: reclamationsOrg.filter(r => aujourdHui(r.traite_le)).length, chemin: '/admin/moderation/reclamations-organisations' },
  ]
  const activitesRecentes: Activite[] = userRole === 'admin_enqueteur' ? [] : evenements.slice(0, 6).map(ev => ({
    id: ev.id,
    texte: [ev.titre, ev.source === 'scan_publie' ? 'Scan & Publie' : ev.source, ev.ville].filter(Boolean).join(' · '),
    quand: ev.created_at,
    lien: `/evenement/${ev.id}`,
  }))

  // ─── Loading ──────────────────────────────────────────────────────────────

  if (loading) return (
    <main style={{ minHeight: '100dvh', background: 'var(--lb-fond, #F7F2E8)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
      <p style={{ color: 'var(--lb-doux, #8C5A40)', fontFamily: 'serif', fontStyle: 'italic' }}>{ta.fenetres.chargement}</p>
    </main>
  )

  // ─── Render ───────────────────────────────────────────────────────────────

  return (
    <CadreAdmin
      rubriques={rubriquesVisibles}
      rubrique={vueResolue.rubrique}
      vue={vueResolue.vue}
      estRacine={vueResolue.estRacine}
      compteurs={compteursAdmin}
      aTraiterParRubrique={aTraiterParRubrique}
      prenom={prenom}
      email={userEmail}
      preferences={preferences}
      ta={ta}
      locale={locale}
      onNaviguer={naviguer}
      onRecherche={rechercherAdmin}
    >
      <div style={{ maxWidth: 1180 }}>

        {/* ── Accueil : salutation, à traiter, activité, chiffres ─────────── */}
        {onglet === 'accueil' && (
          <AccueilAdmin prenom={prenom} aTraiter={lignesATraiter} fait={lignesFait} activites={activitesRecentes} retardHeures={preferences.retardHeures} ta={ta} locale={locale} onNaviguer={naviguer}>
        {userRole === 'admin_enqueteur' && (
          <button
            onClick={chargerStatsPubliques}
            style={{ background: 'color-mix(in srgb, var(--lb-accent, #C8431A) 10%, transparent)', color: 'var(--lb-accent, #C8431A)', border: '1px solid color-mix(in srgb, var(--lb-accent, #C8431A) 30%, transparent)', borderRadius: 'calc(8px * var(--lb-rayon, 1))', padding: '6px 14px', fontSize: 'calc(12px * var(--lb-echelle, 1))', fontWeight: 'bold', cursor: 'pointer', marginBottom: 12 }}
          >
            {ta.accueil.stats.actualiser}
          </button>
        )}

        {/* ── Chiffres de la plateforme (tuiles + graphiques variés) ─────────── */}
        {(() => {
          const verrouEnqueteur = (cle: string) => userRole === 'admin_enqueteur' && ['villes', 'pays', 'regions', 'total', 'approuves'].includes(cle)
          const tuiles = ([
            { cle: 'total', label: ta.accueil.stats.total,      valeur: countTotal,     couleur: 'var(--lb-texte, #1A1410)', onClick: () => naviguer('/admin/evenements/tous'), public: true },
            { cle: 'enAttente', label: ta.accueil.stats.enAttente, valeur: countEnAttente, couleur: '#D4A820', onClick: () => naviguer('/admin/evenements/en-attente'), public: false },
            { cle: 'approuves', label: ta.accueil.stats.approuves,  valeur: countApprouves, couleur: 'var(--lb-texte, #1A1410)', onClick: () => naviguer('/admin/evenements/approuves'), public: true },
            { cle: 'rejetes', label: ta.accueil.stats.rejetes,    valeur: countRejetes,   couleur: 'var(--lb-doux, #8C5A40)', onClick: () => naviguer('/admin/evenements/rejetes'), public: false },
            { cle: 'membres', label: ta.accueil.stats.membres,    valeur: countMembres,   couleur: 'var(--lb-texte, #1A1410)', onClick: () => naviguer('/admin/membres/utilisateurs'), public: false },
            { cle: 'villes', label: ta.accueil.stats.villes,     valeur: countVilles,    couleur: '#C8431A', onClick: () => setModalGeo('villes'), public: true },
            { cle: 'pays', label: ta.accueil.stats.pays,       valeur: countPays,      couleur: 'var(--lb-doux, #8C5A40)', onClick: () => setModalGeo('pays'), public: true },
            { cle: 'regions', label: ta.accueil.stats.regions,    valeur: userRole === 'admin_enqueteur' ? nbRegionsPublic : nbRegions, couleur: 'var(--lb-doux, #8C5A40)', onClick: () => setModalGeo('regions'), public: true },
          ] as Array<{ cle: string; label: string; valeur: number; couleur: string; onClick: () => void; public: boolean }>)
            .filter(c => userRole !== 'admin_enqueteur' || c.public)
            .map(c => ({ cle: c.cle, label: c.label, valeur: c.valeur, couleur: c.couleur, onClick: verrouEnqueteur(c.cle) ? undefined : c.onClick }))
          return accessToken
            ? <TableauBordAdmin accessToken={accessToken} tuiles={tuiles} villes={repartitionVilles} ta={ta} locale={locale} onNaviguer={naviguer} onEchecsScrapers={recevoirEchecs} />
            : null
        })()}
          </AccueilAdmin>
        )}

        {/* ── Organisations ─────────────────────────────────────────────── */}
        {onglet === 'avis' && accessToken && (
          <AvisAdmin ta={ta} langue={langueAdmin} jeton={accessToken} onCompteur={recevoirCompteurAvis} />
        )}
        {onglet === 'fonctionnalites' && accessToken && userRole === 'admin' && (
          <FonctionnalitesAdmin ta={ta} locale={locale} jeton={accessToken} />
        )}
        {onglet === 'partenaires' && accessToken && userRole === 'admin' && (
          <PartenairesAdmin ta={ta} locale={locale} jeton={accessToken} />
        )}
        {onglet === 'comptabilite' && comptaAutorisee === true && (
          <ComptabiliteAdmin ta={ta} locale={locale} vue={(vueResolue.vue?.filtre ?? 'synthese') as VueComptabilite} onNaviguer={naviguer} />
        )}
        {onglet === 'comptabilite' && comptaAutorisee !== true && (
          <p style={{ color: 'var(--lb-doux, #8C5A40)' }}>{comptaAutorisee === null ? ta.comptabilite.chargement : ta.comptabilite.reserve}</p>
        )}
        {onglet === 'parametres' && userId && (
          <ParametresAdmin userId={userId} preferences={preferences} rubriques={rubriquesVisibles} ta={ta} onEnregistre={setPreferences} />
        )}

        {onglet === 'scrapers' && accessToken && (
          <ScrapersAdmin jeton={accessToken} ta={ta} onEchecs={recevoirEchecs} />
        )}

        {onglet === 'agent_deposer' && accessToken && (
          <AgentDeposerAdmin jeton={accessToken} ta={ta} locale={locale} />
        )}

        {onglet === 'audit_sources' && accessToken && (
          <AuditSourcesAdmin jeton={accessToken} ta={ta} locale={locale} onAFaire={setSourcesAFaire} />
        )}

        {onglet === 'agent_taches' && accessToken && (
          <AgentTachesAdmin key={vueResolue.vue?.filtre} jeton={accessToken} ta={ta} locale={locale} vue={(vueResolue.vue?.filtre ?? 'a_transferer') as VueTaches} />
        )}

        {onglet === 'agent_file' && accessToken && (
          <AgentFileAdmin key={vueResolue.vue?.filtre} jeton={accessToken} ta={ta} locale={locale} vue={(vueResolue.vue?.filtre ?? 'pret') as VueAgent} />
        )}

        {onglet === 'doublons' && accessToken && (
          <DoublonsAdmin jeton={accessToken} ta={ta} locale={locale} onCompteur={recevoirCompteurDoublons} />
        )}

        {onglet === 'campagnes' && accessToken && (
          <CampagnesAdmin key={vueResolue.vue?.filtre} ta={ta} locale={locale} langue={langueAdmin} filtre={(vueResolue.vue?.filtre ?? 'a-traiter') as FiltreCampagnes} jeton={accessToken} onCompteur={recevoirCompteurCampagnes} />
        )}
        {onglet === 'villes' && accessToken && (
          <VillesAdmin key={vueResolue.vue?.filtre} ta={ta} locale={locale} filtre={(vueResolue.vue?.filtre ?? 'fiches') as FiltreVilles} jeton={accessToken} onCompteurs={recevoirCompteursVilles} />
        )}

        {onglet === 'organisations' && accessToken && (
          <OrganisationsAdmin ta={ta} locale={locale} filtre={(vueResolue.vue?.filtre ?? 'toutes') as FiltreOrganisations} jeton={accessToken} parPage={preferences.lignesParPage} onCompteurs={recevoirCompteursOrg} />
        )}

        {/* ══════════════════════════════════════════════════════════════
            ONGLET ÉVÉNEMENTS
        ══════════════════════════════════════════════════════════════ */}
        {onglet === 'evenements' && (
          <EvenementsAdmin
            evenements={evenementsFiltres}
            maintenant={instantOuverture}
            retardHeures={preferences.retardHeures}
            recherche={recherche}
            setRecherche={setRecherche}
            filtreTemporel={filtreTemporel}
            setFiltreTemporel={setFiltreTemporel}
            nbParTemps={nbParTemps}
            statutTemporel={ev => getStatutTemporel(ev as Evenement)}
            soumetteur={id => profilesMap.get(id)}
            onVoirMembre={nom => { setRechercheUser(nom); naviguer('/admin/membres/utilisateurs') }}
            approuver={approuver}
            rejeter={ev => ouvrirModalRejet(ev as Evenement)}
            supprimer={supprimer}
            basculerHorsLigne={ev => basculerHorsLigne(ev as Evenement)}
            basculerUne={toggleMisEnAvant}
            uneEnCours={misEnAvantToggling}
            ta={ta}
            locale={locale}
            renduUne={ev => (
              <>
                  {/* Formulaire config mis_en_avant — pleine largeur */}
                  {ev.mis_en_avant && misEnAvantConfigs[ev.id] !== undefined && (
                    <div style={{ flexBasis: '100%', borderTop: '1px solid var(--lb-bord, #F0E8DA)', paddingTop: 12, marginTop: 12, display: 'flex', gap: 10, alignItems: 'flex-end', flexWrap: 'wrap' }}>
                      <div style={{ display: 'flex', flexDirection: 'column', gap: 4, flex: 1, minWidth: 140 }}>
                        <label style={{ color: 'var(--lb-doux, #8C5A40)', fontSize: 'calc(10px * var(--lb-echelle, 1))', textTransform: 'uppercase', letterSpacing: '0.06em' }}>{ta.evenementsVue.villeCiblee}</label>
                        <input
                          type="text"
                          value={misEnAvantConfigs[ev.id].ville}
                          onChange={e => setMisEnAvantConfigs(prev => ({ ...prev, [ev.id]: { ...prev[ev.id], ville: e.target.value } }))}
                          placeholder="ex: Port-au-Prince"
                          style={{ background: 'var(--lb-surface, #FFFFFF)', border: '1px solid var(--lb-bord, #E8E0D0)', borderRadius: 'calc(8px * var(--lb-rayon, 1))', padding: '6px 10px', color: 'var(--lb-texte, #1A1410)', fontSize: 'calc(12px * var(--lb-echelle, 1))', outline: 'none' }}
                        />
                      </div>
                      <div style={{ display: 'flex', flexDirection: 'column', gap: 4, flex: 1, minWidth: 140 }}>
                        <label style={{ color: 'var(--lb-doux, #8C5A40)', fontSize: 'calc(10px * var(--lb-echelle, 1))', textTransform: 'uppercase', letterSpacing: '0.06em' }}>{ta.evenementsVue.jusquAu}</label>
                        <input
                          type="date"
                          value={misEnAvantConfigs[ev.id].jusqu_au}
                          onChange={e => setMisEnAvantConfigs(prev => ({ ...prev, [ev.id]: { ...prev[ev.id], jusqu_au: e.target.value } }))}
                          style={{ background: 'var(--lb-surface, #FFFFFF)', border: '1px solid var(--lb-bord, #E8E0D0)', borderRadius: 'calc(8px * var(--lb-rayon, 1))', padding: '6px 10px', color: 'var(--lb-texte, #1A1410)', fontSize: 'calc(12px * var(--lb-echelle, 1))', outline: 'none', colorScheme: 'light' }}
                        />
                      </div>
                      <div style={{ display: 'flex', flexDirection: 'column', gap: 4, alignItems: 'flex-end' }}>
                        <button
                          onClick={() => saveMisEnAvantConfig(ev.id)}
                          disabled={misEnAvantSaveStatus[ev.id] === 'saving'}
                          style={{
                            background: misEnAvantSaveStatus[ev.id] === 'ok' ? '#8C5A40' : misEnAvantSaveStatus[ev.id] === 'error' ? '#c0392b' : 'var(--lb-accent, #C8431A)',
                            color: 'white', border: 'none', borderRadius: 999, padding: '7px 16px', fontSize: 'calc(12px * var(--lb-echelle, 1))', fontWeight: 'bold',
                            cursor: misEnAvantSaveStatus[ev.id] === 'saving' ? 'wait' : 'pointer', flexShrink: 0,
                            transition: 'background 0.2s',
                          }}
                        >
                          {misEnAvantSaveStatus[ev.id] === 'saving' ? '...' : misEnAvantSaveStatus[ev.id] === 'ok' ? ta.evenementsVue.sauvegarde : misEnAvantSaveStatus[ev.id] === 'error' ? ta.evenementsVue.erreur : ta.evenementsVue.sauvegarder}
                        </button>
                        {misEnAvantSaveStatus[ev.id] === 'error' && (
                          <span style={{ color: 'var(--lb-accent, #C8431A)', fontSize: 'calc(10px * var(--lb-echelle, 1))' }}>{ta.evenementsVue.colonnesManquantes}</span>
                        )}
                      </div>
                    </div>
                  )}
              </>
            )}
          />
        )}

        {/* ══════════════════════════════════════════════════════════════
            ONGLET SIGNALEMENTS
        ══════════════════════════════════════════════════════════════ */}
        {onglet === 'signalements' && <>
          {accessToken && <SignalementsSociauxAdmin jeton={accessToken} ta={ta} locale={locale} />}
          <SignalementsAdmin ta={ta} locale={locale} signalements={signalements} evenements={evenements} traiterSignalement={traiterSignalement} />
        </>}

        {/* ══════════════════════════════════════════════════════════════
            ONGLET RÉCLAMATIONS — CLAIM-1
        ══════════════════════════════════════════════════════════════ */}
        {onglet === 'reclamations' && <ReclamationsAdmin ta={ta} locale={locale} reclamations={reclamations} setReclamations={setReclamations} hiAuth={hiAuth} />}
        {onglet === 'reclamations_org' && <ReclamationsOrgAdmin ta={ta} locale={locale} reclamationsOrg={reclamationsOrg} setReclamationsOrg={setReclamationsOrg} hiAuth={hiAuth} />}

        {onglet === 'enq_progression' && <ProgressionEnqueteurs suivi={suiviEnqueteurs} erreur={erreurSuivi} onReessayer={() => void chargerSuiviEnqueteurs()} ta={ta} locale={locale} />}
        {onglet === 'enq_stats' && accessToken && <StatistiquesEnquetes accessToken={accessToken} ta={ta} locale={locale} />}
        {onglet === 'enq_fiches' && <FichesSansNom suivi={suiviEnqueteurs} erreur={erreurSuivi} onReessayer={() => void chargerSuiviEnqueteurs()} ta={ta} locale={locale} onAttribuer={attribuerFiches} />}
        {onglet === 'candidatures' && <CandidaturesAdmin ta={ta} locale={locale} candidatures={candidatures} loadingCandidatures={loadingCandidatures} badgesEnAttente={badgesEnAttente} loadingBadges={loadingBadges} fichesInitiales={fichesInitiales} setFichesInitiales={setFichesInitiales} traitementId={traitementId} validerCandidature={validerCandidature} rejeterCandidature={rejeterCandidature} marquerBadgeEnvoye={marquerBadgeEnvoye} />}

        {onglet === 'propositions' && <PropositionsAdmin ta={ta} locale={locale} propositions={propositions} loadingPropositions={loadingPropositions} evenements={evenements} traitementPropositionId={traitementPropositionId} traiterProposition={traiterProposition} />}

        {onglet === 'revision_geo' && <RevisionGeoAdmin ta={ta} locale={locale} entreesRevisionGeo={entreesRevisionGeo} loadingRevisionGeo={loadingRevisionGeo} traitementRevisionId={traitementRevisionId} modeSaisie={modeSaisie} setModeSaisie={setModeSaisie} saisieAdresse={saisieAdresse} setSaisieAdresse={setSaisieAdresse} saisieVille={saisieVille} setSaisieVille={setSaisieVille} saisieLatLon={saisieLatLon} setSaisieLatLon={setSaisieLatLon} ajouterLieuxConnus={ajouterLieuxConnus} setAjouterLieuxConnus={setAjouterLieuxConnus} skipperEntreeRevisionGeo={skipperEntreeRevisionGeo} publierEntreeRevisionGeo={publierEntreeRevisionGeo} />}

        {/* ══════════════════════════════════════════════════════════════
            ONGLET IMPORT — SC7
        ══════════════════════════════════════════════════════════════ */}
        {onglet === 'import' && <ImportAdmin ta={ta} locale={locale} statsImport={statsImport} repartitionPays={repartitionPays} countApprouves={countApprouves} countEnAttente={countEnAttente} loadingImport={loadingImport} setLoadingImport={setLoadingImport} loadingBelgium={loadingBelgium} setLoadingBelgium={setLoadingBelgium} chargerDonnees={chargerDonnees} hiAuth={hiAuth} />}

        {/* ══════════════════════════════════════════════════════════════
            ONGLET UTILISATEURS — F2
        ══════════════════════════════════════════════════════════════ */}
        {onglet === 'utilisateurs' && <UtilisateursAdmin ta={ta} locale={locale} users={users} loadingUsers={loadingUsers} countMembres={countMembres} parRole={parRole} filtreRole={filtreRole} setFiltreRole={setFiltreRole} filtreStatutUser={filtreStatutUser} setFiltreStatutUser={setFiltreStatutUser} rechercheUser={rechercheUser} setRechercheUser={setRechercheUser} changingRole={changingRole} inviteStates={inviteStates} changerRole={changerRole} toggleSuspendre={toggleSuspendre} basculerVerifie={basculerVerifie} genererInvitation={genererInvitation} />}

      {/* ── Modal géo — Villes / Pays / Régions ─────────────────────── */}
      {modalGeo && (
        <div
          onClick={() => setModalGeo(null)}
          style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.45)', display: 'flex', alignItems: 'flex-end', justifyContent: 'center', zIndex: 1000 }}
        >
          <div
            onClick={e => e.stopPropagation()}
            style={{ background: 'var(--lb-fond, #F7F2E8)', borderRadius: '16px 16px 0 0', width: '100%', maxWidth: 600, maxHeight: '90vh', display: 'flex', flexDirection: 'column', overflow: 'hidden' }}
          >
            {/* Header */}
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '16px 20px', borderBottom: '1px solid var(--lb-bord, #E8E0D0)', flexShrink: 0 }}>
              <div>
                <h3 style={{ color: 'var(--lb-texte, #1A1410)', fontSize: 'calc(15px * var(--lb-echelle, 1))', fontWeight: 'bold', marginBottom: 2 }}>
                  {modalGeo === 'villes' ? `${ta.fenetres.villes}` : modalGeo === 'pays' ? `${ta.fenetres.pays}` : `${ta.fenetres.regions}`}
                </h3>
                <p style={{ color: 'var(--lb-doux, #8C5A40)', fontSize: 'calc(11px * var(--lb-echelle, 1))' }}>
                  {modalGeo === 'villes'   ? remplir(ta.fenetres.resumeVilles, { n: repartitionVilles.length })
                   : modalGeo === 'pays'   ? remplir(ta.fenetres.resumePays, { n: repartitionPays.length })
                   : remplir(ta.fenetres.resumeRegions[repartitionRegionsActuelle.length > 1 ? 1 : 0], { n: repartitionRegionsActuelle.length })}
                </p>
              </div>
              <button onClick={() => setModalGeo(null)} style={{ background: 'none', border: 'none', color: 'var(--lb-doux, #8C5A40)', fontSize: 'calc(20px * var(--lb-echelle, 1))', cursor: 'pointer', padding: '4px 8px', lineHeight: 1 }}>✕</button>
            </div>

            {/* Carte bubbles — villes uniquement */}
            {modalGeo === 'villes' && <CarteVillesMap villes={repartitionVilles} />}

            {/* Liste */}
            <div style={{ overflowY: 'auto', flex: 1, padding: '8px 20px 24px' }}>
              {(modalGeo === 'villes' ? repartitionVilles.map((v, i) => ({ nom: v.ville, nb: v.nb, i }))
                : modalGeo === 'pays' ? repartitionPays.map((p, i) => ({ nom: (DRAPEAUX_PAYS[p.pays] ? DRAPEAUX_PAYS[p.pays] + ' ' : '') + p.pays, nb: p.nb, i }))
                : repartitionRegionsActuelle.map((r, i) => ({ nom: r.region, nb: r.nb, i }))
              ).map(({ nom, nb, i }) => {
                const liste = modalGeo === 'villes' ? repartitionVilles : modalGeo === 'pays' ? repartitionPays : repartitionRegionsActuelle
                const maxNb = (liste[0] as { nb: number })?.nb || 1
                const pct   = Math.round((nb / maxNb) * 100)
                const estCelebrationVille = modalGeo === 'villes' && i === 0 &&
                  celebrationVille?.active && nom === celebrationVille.ville
                return (
                  <div key={i} style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '9px 0', borderBottom: '1px solid var(--lb-bord, #E8E0D0)', background: estCelebrationVille ? 'rgba(212,168,32,0.12)' : 'transparent', borderRadius: estCelebrationVille ? 8 : 0 }}>
                    <span style={{
                      color: estCelebrationVille ? 'var(--lb-texte, #1A1410)' : 'var(--lb-doux, #8C5A40)',
                      fontSize: 'calc(11px * var(--lb-echelle, 1))', width: 22, textAlign: 'right', flexShrink: 0,
                      fontWeight: estCelebrationVille ? 'bold' : 'normal',
                    }}>
                      {estCelebrationVille ? <Icone nom="trophee" taille={12} /> : i + 1}
                    </span>
                    <span style={{ color: 'var(--lb-texte, #1A1410)', fontSize: 'calc(13px * var(--lb-echelle, 1))', flex: 1, minWidth: 0, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{modalGeo === 'villes' ? <a href={`/ville/${encodeURIComponent(nom)}`} target="_blank" rel="noreferrer" style={{ color: 'var(--lb-texte, #1A1410)', textDecoration: 'none', borderBottom: '1px solid var(--lb-bord, #E8C9BC)' }}>{nom}</a> : nom}</span>
                    <div style={{ width: 80, background: 'var(--lb-puce, #E8E0D0)', borderRadius: 999, height: 5, overflow: 'hidden', flexShrink: 0 }}>
                      <div style={{ width: `${pct}%`, height: '100%', background: 'var(--lb-accent, #C8431A)', borderRadius: 999 }} />
                    </div>
                    <span style={{ color: 'var(--lb-accent, #C8431A)', fontSize: 'calc(12px * var(--lb-echelle, 1))', fontWeight: 'bold', width: 32, textAlign: 'right', flexShrink: 0 }}>{nb}</span>
                  </div>
                )
              })}
              {((modalGeo === 'villes' && repartitionVilles.length === 0)
                || (modalGeo === 'pays' && repartitionPays.length === 0)
                || (modalGeo === 'regions' && repartitionRegionsActuelle.length === 0)) && (
                <p style={{ color: 'var(--lb-doux, #8C5A40)', fontSize: 'calc(13px * var(--lb-echelle, 1))', padding: '24px 0', textAlign: 'center' }}>{ta.fenetres.aucuneDonnee}</p>
              )}
            </div>
          </div>
        </div>
      )}

      </div>

      {/* ── F5 — Modal raison de rejet ───────────────────────────────── */}
      {decisionSignalement && (
        <ModaleDecisionModeration objet="evenement" ta={ta} libelleAction={ta.decisionModeration.retirerEvenement}
          titreObjet={evenements.find(e => e.id === decisionSignalement.evenement_id)?.titre ?? ''}
          onConfirmer={choix => traiterSignalement(decisionSignalement, 'retire', choix)} onFermer={() => setDecisionSignalement(null)} />
      )}
      {decisionCompte && (
        <ModaleDecisionModeration objet="compte" ta={ta} libelleAction={ta.decisionModeration.suspendreCompte}
          titreObjet={decisionCompte.email ?? ''}
          onConfirmer={choix => toggleSuspendre(decisionCompte, choix)} onFermer={() => setDecisionCompte(null)} />
      )}
      {modalRejet && (
        <div
          onClick={() => setModalRejet(null)}
          style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.65)', display: 'flex', alignItems: 'flex-end', justifyContent: 'center', zIndex: 2000 }}
        >
          <div
            onClick={e => e.stopPropagation()}
            style={{ background: 'var(--lb-fond, #F7F2E8)', borderRadius: '16px 16px 0 0', width: '100%', maxWidth: 560, padding: '24px 20px 32px' }}
          >
            {/* En-tête */}
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 20 }}>
              <div>
                <h3 style={{ color: 'var(--lb-texte, #1A1410)', fontSize: 'calc(16px * var(--lb-echelle, 1))', fontWeight: 'bold', marginBottom: 4 }}>{ta.fenetres.rejeterTitre}</h3>
                <p style={{ color: 'var(--lb-doux, #8C5A40)', fontSize: 'calc(12px * var(--lb-echelle, 1))', lineHeight: 1.4, maxWidth: 360 }}>{modalRejet.titre}</p>
              </div>
              <button
                onClick={() => setModalRejet(null)}
                style={{ background: 'var(--lb-surface, #FFFFFF)', border: '1px solid var(--lb-bord, #E8E0D0)', color: 'var(--lb-doux, #8C5A40)', borderRadius: 'calc(8px * var(--lb-rayon, 1))', width: 32, height: 32, fontSize: 'calc(16px * var(--lb-echelle, 1))', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}
              >✕</button>
            </div>

            {/* Raison — liste déroulante */}
            <p style={{ color: 'var(--lb-doux, #8C5A40)', fontSize: 'calc(11px * var(--lb-echelle, 1))', textTransform: 'uppercase', letterSpacing: '0.06em', marginBottom: 8 }}>{ta.fenetres.raison} <span style={{ color: 'var(--lb-accent, #C8431A)' }}>*</span></p>
            <select
              value={raisonRejet}
              onChange={e => setRaisonRejet(e.target.value)}
              style={{ width: '100%', background: 'var(--lb-surface, #FFFFFF)', color: raisonRejet ? 'var(--lb-texte, #1A1410)' : 'var(--lb-doux, #8C5A40)', border: '1px solid var(--lb-bord, #E8E0D0)', borderRadius: 'calc(10px * var(--lb-rayon, 1))', padding: '11px 14px', fontSize: 'calc(14px * var(--lb-echelle, 1))', cursor: 'pointer', outline: 'none', marginBottom: 12, appearance: 'none' as const }}
            >
              <option value="" disabled>{ta.fenetres.choisirRaison}</option>
              <option value="Informations incorrectes ou incomplètes">{ta.fenetres.raisons.incorrect}</option>
              <option value="Contenu inapproprié ou non conforme aux CGU">{ta.fenetres.raisons.inapproprie}</option>
              <option value="Événement déjà passé">{ta.fenetres.raisons.passe}</option>
              <option value="Doublon d'un événement existant">{ta.fenetres.raisons.doublon}</option>
              <option value="Image non conforme">{ta.fenetres.raisons.image}</option>
              <option value="Événement annulé">{ta.fenetres.raisons.annule}</option>
              <option value="Lieu introuvable ou invalide">{ta.fenetres.raisons.lieu}</option>
              <option value="Autre">{ta.fenetres.raisons.autre}</option>
            </select>
            {langueAdmin !== 'fr' && <p style={{ color: 'var(--lb-doux, #8C5A40)', fontSize: 'calc(11px * var(--lb-echelle, 1))', margin: '6px 0 0' }}>{ta.fenetres.noteRaison}</p>}

            {/* Champ libre si "Autre" */}
            {raisonRejet === 'Autre' && (
              <textarea
                value={raisonAutre}
                onChange={e => setRaisonAutre(e.target.value)}
                placeholder={ta.fenetres.preciser}
                rows={3}
                style={{ width: '100%', background: 'var(--lb-surface, #FFFFFF)', color: 'var(--lb-texte, #1A1410)', border: '1px solid var(--lb-bord, #E8E0D0)', borderRadius: 'calc(10px * var(--lb-rayon, 1))', padding: '11px 14px', fontSize: 'calc(14px * var(--lb-echelle, 1))', outline: 'none', resize: 'none', marginBottom: 12, boxSizing: 'border-box' as const }}
              />
            )}

            {/* Boutons */}
            <div style={{ display: 'flex', gap: 10, marginTop: 4 }}>
              <button
                onClick={() => setModalRejet(null)}
                style={{ flex: 1, background: 'var(--lb-surface, #FFFFFF)', color: 'var(--lb-doux, #8C5A40)', border: '1px solid var(--lb-bord, #E8E0D0)', borderRadius: 'calc(10px * var(--lb-rayon, 1))', padding: '12px', fontSize: 'calc(14px * var(--lb-echelle, 1))', cursor: 'pointer', fontWeight: 'bold' }}
              >
                {ta.fenetres.annuler}
              </button>
              <button
                onClick={confirmerRejet}
                disabled={loadingRejet || !raisonRejet || (raisonRejet === 'Autre' && !raisonAutre.trim())}
                style={{ flex: 2, background: (!raisonRejet || (raisonRejet === 'Autre' && !raisonAutre.trim())) ? '#D9CDB8' : 'var(--lb-accent, #C8431A)', color: (!raisonRejet || (raisonRejet === 'Autre' && !raisonAutre.trim())) ? 'var(--lb-doux, #8C5A40)' : 'white', border: 'none', borderRadius: 'calc(10px * var(--lb-rayon, 1))', padding: '12px', fontSize: 'calc(14px * var(--lb-echelle, 1))', cursor: loadingRejet || !raisonRejet ? 'not-allowed' : 'pointer', fontWeight: 'bold' }}
              >
                {loadingRejet ? ta.fenetres.rejetEnCours : ta.fenetres.confirmerRejet}
              </button>
            </div>
          </div>
        </div>
      )}

    </CadreAdmin>
  )
}