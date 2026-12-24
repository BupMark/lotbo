'use client'

import { useEffect, useState, useRef, useCallback } from 'react'
import { usePathname } from 'next/navigation'
import { useLangue } from '../lib/useLangue'
import { getTraductions } from '../lib/i18n'
import { supabase } from '../lib/supabase'
import type { ActionCelebrable, ActionAmbiante } from '../lib/celebrerAction'
import { selectionnerContexte } from '../lib/contexteAnsanm'
import { jouerBipLoyita } from '../lib/sonLoyita'
import { EVT_PREFERENCES_APPAREIL, messagesSpontanesActifs, animationsReduites } from '../lib/preferencesAppareil'
import { EVT_VOL_MASCOTTE, DELAI_MIN_ENTRE_VOLS_MS, type DetailVolMascotte, type Point } from '../lib/mascotteVol'
import MascotteEnVol, { type ControleMascotte } from './MascotteEnVol'
import { useLoyitaEtatVide } from '../lib/contexteLoyitaEtatVide'
import { Icone } from './IconesEvenement'
import { lireChoixCookies, EVT_COOKIES_CHANGES } from '../lib/consentementCookies'
import { lancerConfettis, depuisElement } from '../lib/confettis'
import { voeuDuJour, voeuDejaVu, marquerVoeuVu, type Voeu } from '../lib/voeuxFetes'

const CLE_SALUT_VU = 'lotbo_guide_salut_vu'
const CLE_GESTE_AJOUT_VU = 'lotbo_guide_geste_ajout_vu'
const CLE_TOUR_VU = 'lotbo_guide_tour_vu'

// Mascotte animée (phase 3) : pages où elle ne vole jamais (saisie, connexion, administration).
// Sur /ajouter, seul le vol « badge gagné » est permis, une fois le formulaire envoyé.
const PAGES_SANS_VOL = ['/admin', '/login', '/inscription', '/mot-de-passe-oublie', '/nouveau-mot-de-passe']

// Vœux de fêtes : pages où l'assistant ne les dit pas (il attend la page suivante).
const PAGES_SANS_VOEU = [...PAGES_SANS_VOL, '/ajouter', '/consent', '/enquete', '/partenaire']

/** Centre de la tête du guide dans son bouton de 56 px (même dessin que le SVG du bouton). */
const centreDuBouton = (gauche: number, haut: number): Point => ({ x: gauche + 28, y: haut + 27 })

function saisieEnCours(): boolean {
  const actif = document.activeElement
  if (!actif) return false
  return actif instanceof HTMLInputElement || actif instanceof HTMLTextAreaElement || actif instanceof HTMLSelectElement
    || (actif instanceof HTMLElement && actif.isContentEditable)
}

const attendre = (ms: number) => new Promise<void>(r => setTimeout(r, ms))

interface DonneesWikivoyage {
  extrait: string | null
  lien: string | null
}

interface SourceWeb {
  titre: string
  uri: string
}

interface MessageChat {
  role: 'user' | 'assistant'
  content: string
  sources?: SourceWeb[]
  suggestionsHtml?: string | null
}

interface ReponseApiChat {
  success?: boolean
  reponse?: string
  sources?: SourceWeb[]
  suggestionsHtml?: string | null
}

const MAPPING_ACTION_CLE: Record<ActionCelebrable, string> = {
  inscription: 'celebration_inscription',
  premier_favori: 'celebration_premier_favori',
  premier_commentaire: 'celebration_premier_commentaire',
  premiere_organisation_suivie: 'celebration_premiere_organisation',
}

const MAPPING_AMBIANT_CLES: Record<ActionAmbiante, string[]> = {
  favori_repete: ['ambiant_favori_1', 'ambiant_favori_2'],
  commentaire_repete: ['ambiant_commentaire_1', 'ambiant_commentaire_2'],
  partage: ['ambiant_partage_1', 'ambiant_partage_2'],
  ville_suivie_repetee: ['ambiant_ville_1', 'ambiant_ville_2'],
  organisation_suivie_repetee: ['ambiant_organisation_1', 'ambiant_organisation_2'],
}

export default function GuideLotboGlobal() {
  const { etatVideActif: etatVideSignale, positionCible, message } = useLoyitaEtatVide()
  // N° 18 : « Messages spontanés » (Profil › Paramètres › Assistant IA LOTBO). Coupé = l'assistant ne parle
  // plus de lui-même (bonjour, bravo, conseils, état vide) ; son bouton reste toujours là.
  const [spontanes, setSpontanes] = useState(true)
  useEffect(() => {
    const lire = () => setSpontanes(messagesSpontanesActifs())
    lire()
    window.addEventListener(EVT_PREFERENCES_APPAREIL, lire)
    return () => window.removeEventListener(EVT_PREFERENCES_APPAREIL, lire)
  }, [])
  const etatVideActif = etatVideSignale && spontanes

  // ── Mascotte animée : vols entre deux points de l'écran ──
  const controleVolRef = useRef<ControleMascotte | null>(null)
  const boutonRef = useRef<HTMLButtonElement>(null)
  const [enVol, setEnVol] = useState(false)
  const [fondu, setFondu] = useState(0)
  const volEnCoursRef = useRef(false)
  const dernierVolRef = useRef(0)
  const dernierDefilementRef = useRef(0)
  const centreMaisonRef = useRef<Point | null>(null)
  const etatVidePrecedentRef = useRef(false)
  useEffect(() => {
    if (etatVideActif && !etatVidePrecedentRef.current) {
      jouerBipLoyita()
    }
    etatVidePrecedentRef.current = etatVideActif
  }, [etatVideActif])
  const pathname = usePathname()
  const pathnameRef = useRef(pathname)
  useEffect(() => { pathnameRef.current = pathname }, [pathname])
  const { langue } = useLangue()
  const t = getTraductions(langue)
  const [visible, setVisible] = useState(false)
  const [bulleSalut, setBulleSalut] = useState(false)
  const [guideFabActif, setGuideFabActif] = useState(false)
  const [bulleCelebration, setBulleCelebration] = useState<string | null>(null)
  const [variante] = useState(() => Math.floor(Math.random() * 3))
  const [messageSalutContextuel, setMessageSalutContextuel] = useState<string | null>(null)
  const [toastAmbiant, setToastAmbiant] = useState<string | null>(null)
  const [voeu, setVoeu] = useState<Voeu | null>(null)
  const [panneauOuvert, setPanneauOuvert] = useState(false)
  const [wikivoyage, setWikivoyage] = useState<DonneesWikivoyage | null>(null)
  const [conseilGenerique, setConseilGenerique] = useState('')
  const [messages, setMessages] = useState<MessageChat[]>([])
  const [saisie, setSaisie] = useState('')
  const [chatEnCours, setChatEnCours] = useState(false)

  const langueRef = useRef(langue)
  useEffect(() => { langueRef.current = langue }, [langue])

  const panneauOuvertRef = useRef(false)
  useEffect(() => { panneauOuvertRef.current = panneauOuvert }, [panneauOuvert])

  // Défilement récent (page ou liste interne) : pas de vol pendant qu'on fait défiler.
  useEffect(() => {
    const surDefilement = () => { dernierDefilementRef.current = Date.now() }
    window.addEventListener('scroll', surDefilement, { passive: true, capture: true })
    return () => window.removeEventListener('scroll', surDefilement, { capture: true })
  }, [])

  /** Centre de la tête quand le guide est dans son coin (mesuré une fois posé, sinon calculé). */
  const centreMaison = useCallback((): Point => {
    if (centreMaisonRef.current) return centreMaisonRef.current
    return centreDuBouton(window.innerWidth - 20 - 56, window.innerHeight - 76 - 56)
  }, [])

  /** Garde-fous de la maquette validée le 19 déc. 2026. */
  const peutVoler = useCallback((options: { ignorerDelai?: boolean; permisSurAjouter?: boolean } = {}): boolean => {
    if (volEnCoursRef.current || panneauOuvertRef.current) return false
    if (animationsReduites()) return false
    const chemin = pathnameRef.current ?? ''
    if (PAGES_SANS_VOL.some(p => chemin.startsWith(p))) return false
    if (chemin.startsWith('/ajouter') && !options.permisSurAjouter) return false
    if (!options.permisSurAjouter && saisieEnCours()) return false
    const maintenant = Date.now()
    if (maintenant - dernierDefilementRef.current < 400) return false
    if (!options.ignorerDelai && maintenant - dernierVolRef.current < DELAI_MIN_ENTRE_VOLS_MS) return false
    return true
  }, [])

  /** Enchaîne des étapes de vol ; le bouton est masqué pendant ce temps et les touches passent à travers. */
  const jouerVol = useCallback(async (etapes: (c: ControleMascotte) => Promise<void>) => {
    const controle = controleVolRef.current
    if (!controle) return
    volEnCoursRef.current = true
    dernierVolRef.current = Date.now()
    setEnVol(true)
    try {
      await etapes(controle)
    } finally {
      controle.cacher()
      setEnVol(false)
      volEnCoursRef.current = false
    }
  }, [])

  useEffect(() => {
    setVisible(true)
    const dejaVu = localStorage.getItem(CLE_SALUT_VU)
    if (!dejaVu && messagesSpontanesActifs()) {
      let annule = false
      // Premier lancement : la mascotte fait un tour de l'écran puis se pose dans son coin, et dit bonjour.
      const tourDejaVu = localStorage.getItem(CLE_TOUR_VU)
      if (!tourDejaVu && peutVoler({ ignorerDelai: true })) {
        const w = window.innerWidth
        const h = window.innerHeight
        setTimeout(() => {
          if (annule) return
          localStorage.setItem(CLE_TOUR_VU, '1')
          jouerVol(async c => {
            await c.voler({ x: w * 0.25, y: h * 0.35 }, { x: w * 0.7, y: h * 0.22 })
            await c.voler({ x: w * 0.7, y: h * 0.22 }, centreMaison())
          }).then(() => { if (!annule) setBulleSalut(true) })
        }, 2300) // après l'écran de chargement (Preloader : 2 s)
      } else {
        setBulleSalut(true)
      }
      const gesteAjoutDejaVu = localStorage.getItem(CLE_GESTE_AJOUT_VU)
      if (!gesteAjoutDejaVu) {
        setGuideFabActif(true)
        localStorage.setItem(CLE_GESTE_AJOUT_VU, '1')
      }
      fetch('/api/ansanm/contexte')
        .then(res => res.json())
        .then(data => {
          if (annule) return
          const resultat = selectionnerContexte(data.contextes || [], langueRef.current)
          if (resultat) setMessageSalutContextuel(resultat.message)
        })
        .catch(() => {})
        .finally(() => {
          if (!annule) setTimeout(() => setBulleSalut(false), 9000)
        })
      return () => { annule = true }
    }
  }, [peutVoler, jouerVol, centreMaison])

  // Vœux de fêtes : une fois par période, après l'écran de chargement et le choix des cookies.
  useEffect(() => {
    if (PAGES_SANS_VOEU.some(p => pathname?.startsWith(p))) return
    let timer: ReturnType<typeof setTimeout> | undefined
    const programmer = () => {
      clearTimeout(timer)
      timer = setTimeout(() => {
        const duJour = voeuDuJour()
        if (!duJour || voeuDejaVu(duJour) || !messagesSpontanesActifs()) return
        if (!lireChoixCookies() || panneauOuvertRef.current) return
        marquerVoeuVu(duJour)
        setVoeu(duJour)
        jouerBipLoyita()
      }, 2600)
    }
    programmer()
    window.addEventListener(EVT_COOKIES_CHANGES, programmer)
    return () => {
      clearTimeout(timer)
      window.removeEventListener(EVT_COOKIES_CHANGES, programmer)
    }
  }, [pathname])
  useEffect(() => {
    if (!voeu) return
    const timer = setTimeout(() => setVoeu(null), 15000)
    return () => clearTimeout(timer)
  }, [voeu])

  // Coin du guide : mesuré une fois posé (tient compte de la zone sûre de l'iPhone), oublié si l'écran change.
  useEffect(() => {
    if (!visible || etatVideActif || enVol) return
    if (centreMaisonRef.current) return
    const r = boutonRef.current?.getBoundingClientRect()
    if (r && r.width) centreMaisonRef.current = centreDuBouton(r.left, r.top)
  }, [visible, etatVideActif, enVol])
  useEffect(() => {
    const oublier = () => { centreMaisonRef.current = null }
    window.addEventListener('resize', oublier)
    return () => window.removeEventListener('resize', oublier)
  }, [])

  // Écran vide : le guide vole jusqu'à la cible au lieu de glisser, puis revient en volant.
  const centreCourantRef = useRef<Point | null>(null)
  const etatVideVolRef = useRef(false)
  useEffect(() => {
    const arrivee: Point = etatVideActif && positionCible
      ? (positionCible.placement === 'dedans'
        ? { x: positionCible.x, y: positionCible.y - 1 }
        : { x: positionCible.x, y: positionCible.y - 143 })
      : centreMaison()
    const depart = centreCourantRef.current
    const bascule = etatVideActif !== etatVideVolRef.current
    etatVideVolRef.current = etatVideActif
    centreCourantRef.current = arrivee
    if (!bascule || !depart) return
    if (Math.hypot(arrivee.x - depart.x, arrivee.y - depart.y) < 40) return
    if (peutVoler({ ignorerDelai: true })) jouerVol(c => c.voler(depart, arrivee))
    else if (animationsReduites()) requestAnimationFrame(() => setFondu(n => n + 1))
  }, [etatVideActif, positionCible, centreMaison, peutVoler, jouerVol])

  // Vols demandés par les pages (changement de ville, badge gagné).
  const etatVideActifRef = useRef(etatVideActif)
  useEffect(() => { etatVideActifRef.current = etatVideActif }, [etatVideActif])
  useEffect(() => {
    const surVol = (e: Event) => {
      const detail = (e as CustomEvent<DetailVolMascotte>).detail
      if (!detail || etatVideActifRef.current) return
      const badge = detail.raison === 'badge'
      if (!peutVoler({ permisSurAjouter: badge })) return
      const w = window.innerWidth
      const h = window.innerHeight
      const maison = centreMaison()
      const cible: Point = detail.cible ?? (badge
        ? { x: Math.min(w - 40, w / 2 + 120), y: Math.max(80, h / 2 - 220) }
        : { x: w / 2, y: h * 0.42 })
      const modele = (t.loyita as Record<string, string>).vol_bienvenue_ville
      const texte = detail.raison === 'ville' && detail.ville && modele && messagesSpontanesActifs()
        ? modele.replace('{ville}', detail.ville)
        : null
      jouerVol(async c => {
        await c.voler(maison, cible)
        if (badge) {
          // Petit saut de fête au-dessus du badge.
          await attendre(500)
          await c.voler(cible, cible)
          await attendre(500)
        } else if (texte) {
          await c.parler(texte, 2200)
        } else {
          await attendre(900)
        }
        await c.voler(cible, maison)
      })
    }
    window.addEventListener(EVT_VOL_MASCOTTE, surVol)
    return () => window.removeEventListener(EVT_VOL_MASCOTTE, surVol)
  }, [t, peutVoler, jouerVol, centreMaison])

  useEffect(() => {
    if (!guideFabActif) return
    const fab = document.querySelector('.lotbo-tabbar-fab')
    if (!fab) return
    fab.classList.add('lotbo-tabbar-fab-guide')
    const eteindre = () => setGuideFabActif(false)
    const lienAjouter = fab.closest('a[href="/ajouter"]')
    lienAjouter?.addEventListener('click', eteindre)
    const timer = setTimeout(eteindre, 9000)
    return () => {
      fab.classList.remove('lotbo-tabbar-fab-guide')
      lienAjouter?.removeEventListener('click', eteindre)
      clearTimeout(timer)
    }
  }, [guideFabActif])

  useEffect(() => {
    const ecouter = (e: Event) => {
      if (!messagesSpontanesActifs()) return
      const detail = (e as CustomEvent).detail as { action: ActionCelebrable }
      const cle = MAPPING_ACTION_CLE[detail.action]
      const texte = (t.loyita as Record<string, string>)[cle]
      if (!texte) return
      setBulleSalut(false)
      setBulleCelebration(texte)
      jouerBipLoyita()
      const timer = setTimeout(() => setBulleCelebration(null), 6000)
      return () => clearTimeout(timer)
    }
    window.addEventListener('lotbo:premiere_fois', ecouter)
    return () => window.removeEventListener('lotbo:premiere_fois', ecouter)
  }, [t])

  const ouvrirPanneau = async () => {
    setBulleSalut(false)
    setVoeu(null)
    setPanneauOuvert(true)
    jouerBipLoyita()
    localStorage.setItem(CLE_SALUT_VU, new Date().toISOString())

    const matchVille = pathname?.match(/^\/ville\/([^/]+)/)
    if (matchVille) {
      const nomVille = decodeURIComponent(matchVille[1])
      try {
        const res = await fetch(`/api/wikivoyage-ville?ville=${encodeURIComponent(nomVille)}`)
        const data = await res.json()
        if (data.trouve) {
          setWikivoyage({ extrait: data.extrait, lien: data.lien })
          return
        }
      } catch { /* silencieux, fallback générique */ }
    }
    setWikivoyage(null)
    const clesConseils = ['conseil_suivre_ville', 'conseil_proposer_correction', 'conseil_swipe_alune', 'conseil_profil_contributions', 'conseil_bouton_ajouter', 'conseil_scan_publie']
    const cleChoisie = clesConseils[Math.floor(Math.random() * clesConseils.length)]
    setConseilGenerique((t.loyita as Record<string, string>)[cleChoisie])
  }

  const fermerPanneau = () => setPanneauOuvert(false)

  useEffect(() => {
    const ecouterAmbiant = (e: Event) => {
      if (!messagesSpontanesActifs()) return
      const detail = (e as CustomEvent).detail as { action: ActionAmbiante }
      const cles = MAPPING_AMBIANT_CLES[detail.action]
      if (!cles) return
      const cleChoisie = cles[Math.floor(Math.random() * cles.length)]
      const texte = (t.loyita as Record<string, string>)[cleChoisie]
      if (!texte) return
      setToastAmbiant(texte)
      const timer = setTimeout(() => setToastAmbiant(null), 4500)
      return () => clearTimeout(timer)
    }
    window.addEventListener('lotbo:toast_ambiant', ecouterAmbiant)
    return () => window.removeEventListener('lotbo:toast_ambiant', ecouterAmbiant)
  }, [t])

  useEffect(() => {
    const ecouterChat = (e: Event) => {
      const detail = (e as CustomEvent).detail as { message?: string }
      setBulleSalut(false)
      setVoeu(null)
      setBulleCelebration(null)
      setPanneauOuvert(true)
      if (detail.message) {
        envoyerMessage(detail.message)
      }
    }
    window.addEventListener('lotbo:ouvrir_chat', ecouterChat)
    return () => window.removeEventListener('lotbo:ouvrir_chat', ecouterChat)
  }, [])

  const envoyerMessage = async (texteOverride?: string) => {
    const texte = (texteOverride ?? saisie).trim()
    if (!texte || chatEnCours) return

    const nouveauxMessages: MessageChat[] = [...messages, { role: 'user', content: texte }]
    setMessages(nouveauxMessages)
    setSaisie('')
    setChatEnCours(true)

    try {
      // SEC M1 — la session (si connecté) donne droit au quota membre
      const { data: { session } } = await supabase.auth.getSession()
      const res = await fetch('/api/loyita-chat', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(session ? { Authorization: `Bearer ${session.access_token}` } : {}),
        },
        body: JSON.stringify({
          messages: nouveauxMessages.map(m => ({ role: m.role, content: m.content })),
          langue,
        }),
      })
      const data = (await res.json()) as ReponseApiChat
      if (data.success && data.reponse) {
        const reponse = data.reponse
        setMessages(prev => [...prev, {
          role: 'assistant',
          content: reponse,
          sources: Array.isArray(data.sources) ? data.sources : undefined,
          suggestionsHtml: data.suggestionsHtml ?? null,
        }])
      } else {
        setMessages(prev => [...prev, { role: 'assistant', content: data.reponse || '...' }])
      }
    } catch {
      setMessages(prev => [...prev, { role: 'assistant', content: '...' }])
    }
    setChatEnCours(false)
  }

  const voeuAffiche = voeu && !panneauOuvert && !enVol && !etatVideActif && !bulleCelebration && !toastAmbiant ? voeu : null
  // Petite pluie de confettis qui part de la mascotte, une seule fois par vœu (rien si « Réduire les animations »).
  const voeuFeteRef = useRef<string | null>(null)
  useEffect(() => {
    if (!voeuAffiche || voeuFeteRef.current === voeuAffiche.periode) return
    voeuFeteRef.current = voeuAffiche.periode
    lancerConfettis({ ...depuisElement(boutonRef.current), nombre: 60 })
  }, [voeuAffiche])

  // Espace partenaire : page professionnelle, sans mascotte
  if (!visible || pathname?.startsWith('/partenaire')) return null

  return (
    <>
      <style>{`
        @keyframes lotboGuideBlink { 0%, 88%, 100% { transform: scaleY(1) } 92% { transform: scaleY(0.15) } }
        @keyframes lotboGuideFloat { 0%, 100% { transform: translateY(0) } 50% { transform: translateY(-3px) } }
        @keyframes lotboGuideGlow { 0%, 100% { opacity: 0.2 } 50% { opacity: 0.35 } }
        .lotbo-guide-svg { animation: lotboGuideFloat 3s ease-in-out infinite }
        .lotbo-guide-halo { animation: lotboGuideGlow 2.4s ease-in-out infinite }
        .lotbo-guide-eye { animation: lotboGuideBlink 3.6s ease-in-out infinite; transform-origin: center }
        @keyframes lotboGuideBulleApparait { from { transform: scale(0.9); opacity: 0 } to { transform: scale(1); opacity: 1 } }
        @keyframes lotboGuideClinOeil { 0%, 85%, 100% { transform: scaleY(1) } 90% { transform: scaleY(0.15) } }
        .lotbo-guide-eye-clin-droit { animation: lotboGuideBlink 3.6s ease-in-out infinite; transform-origin: center }
        .lotbo-guide-eye-clin-gauche { animation: lotboGuideClinOeil 4.2s ease-in-out infinite; transform-origin: center }
        @keyframes lotboGuideRebond { 0%, 100% { transform: scale(1) } 50% { transform: scale(1.25) } }
        .lotbo-guide-eye-rebond { animation: lotboGuideRebond 2.8s ease-in-out infinite; transform-origin: center }
        @keyframes lotboGuideFloatJoyeux { 0%, 100% { transform: translateY(0) rotate(0deg) } 50% { transform: translateY(-6px) rotate(-2deg) } }
        .lotbo-guide-svg-joyeux { animation: lotboGuideFloatJoyeux 2.2s ease-in-out infinite }
        @keyframes lotboGuideFondu { from { opacity: 0 } to { opacity: 1 } }
      `}</style>

      <MascotteEnVol controleRef={controleVolRef} />

      {voeuAffiche && (
        <div role="status" style={{
          position: 'fixed', bottom: 'calc(150px + env(safe-area-inset-bottom))', right: 20, zIndex: 998,
          background: '#1A1410', color: '#F7F2E8', fontSize: 'calc(14px * var(--lb-echelle, 1))', lineHeight: 1.4,
          padding: '12px 4px 4px 14px', borderRadius: '14px 14px 2px 14px', border: '1px solid #D4A820',
          maxWidth: 270, boxShadow: '0 4px 12px rgba(0,0,0,0.2)',
          animation: 'lotboGuideBulleApparait 0.3s ease-out',
          display: 'flex', alignItems: 'flex-start',
        }}>
          <div>
            {(t.loyita as Record<string, string>)[`voeu_${voeuAffiche.id}`]}
            {/* Vrai chargement de page : l'accueil lit ?fete= seulement à l'ouverture. */}
            <a href={`/?fete=${voeuAffiche.fete}`} style={{ display: 'flex', alignItems: 'center', minHeight: 44, color: '#F0A07C', fontWeight: 'bold' }}>
              {(t.loyita as Record<string, string>).voeu_bouton}
            </a>
          </div>
          <button type="button" onClick={() => setVoeu(null)} aria-label={t.evenement.fermer}
            style={{ flexShrink: 0, width: 44, height: 44, marginTop: -12, background: 'none', border: 'none', color: '#F7F2E8', cursor: 'pointer', fontSize: 'calc(15px * var(--lb-echelle, 1))' }}>✕</button>
        </div>
      )}

      {bulleSalut && !voeuAffiche && !panneauOuvert && !enVol && (
        <div style={{
          position: 'fixed', bottom: 'calc(150px + env(safe-area-inset-bottom))', right: 20, zIndex: 998,
          background: '#1A1410', color: '#F7F2E8', fontSize: 'calc(13px * var(--lb-echelle, 1))',
          padding: '10px 14px', borderRadius: '14px 14px 2px 14px',
          maxWidth: 200, boxShadow: '0 4px 12px rgba(0,0,0,0.2)',
        }}>
          {messageSalutContextuel ?? "Bonjour ! Je suis là pour t'aider à explorer LOTBO"}
        </div>
      )}

      {bulleCelebration && !panneauOuvert && !enVol && (
        <div style={{
          position: 'fixed', bottom: 'calc(150px + env(safe-area-inset-bottom))', right: 20, zIndex: 998,
          background: '#1A1410', color: '#F7F2E8', fontSize: 'calc(13px * var(--lb-echelle, 1))',
          padding: '10px 14px', borderRadius: '14px 14px 2px 14px',
          maxWidth: 200, boxShadow: '0 4px 12px rgba(0,0,0,0.2)',
          border: '1px solid #D4A820',
        }}>
          {bulleCelebration}
        </div>
      )}

      {toastAmbiant && !panneauOuvert && !enVol && (
        <div style={{
          position: 'fixed', bottom: 'calc(150px + env(safe-area-inset-bottom))', right: 20, zIndex: 998,
          background: '#1A1410', color: '#F7F2E8', fontSize: 'calc(13px * var(--lb-echelle, 1))', fontWeight: 'bold',
          padding: '10px 14px', borderRadius: '14px 14px 2px 14px', maxWidth: 200,
          boxShadow: '0 4px 12px rgba(0,0,0,0.2)',
          animation: 'lotboGuideBulleApparait 0.2s ease-out',
          display: 'flex', alignItems: 'center', gap: 8,
        }}>
          <svg width="20" height="20" viewBox="0 0 56 56" style={{ flexShrink: 0 }}>
            <path d="M28 6 C40 6 48 15 48 27 C48 37 41 45 30 47 C29 47.3 27.5 47.3 26.5 46.5 C22 43 8 40 8 27 C8 15 16 6 28 6 Z" fill="#C8431A" />
            <circle cx="20" cy="25" r="3" fill="#F7F2E8" />
            <circle cx="36" cy="25" r="3" fill="#F7F2E8" />
          </svg>
          <span>{toastAmbiant}</span>
        </div>
      )}

      {!panneauOuvert && (
        <button
          ref={boutonRef}
          onClick={ouvrirPanneau}
          aria-label="Ouvrir le guide LOTBO"
          className="lb-guide-flottant"
          style={{
            ...(etatVideActif && positionCible
              ? positionCible.placement === 'dedans'
                ? { position: 'fixed', top: positionCible.y - 28, left: positionCible.x - 28, zIndex: 998, width: 56, height: 56, background: 'none', border: 'none', cursor: 'pointer', padding: 0, transition: 'top 0.12s linear, left 0.12s linear' }
                : { position: 'fixed', top: positionCible.y - 170, left: positionCible.x - 28, zIndex: 998, width: 56, height: 56, background: 'none', border: 'none', cursor: 'pointer', padding: 0, transition: 'top 0.6s cubic-bezier(0.4, 0, 0.2, 1), left 0.6s cubic-bezier(0.4, 0, 0.2, 1)' }
              : { position: 'fixed', bottom: 'calc(76px + env(safe-area-inset-bottom))', right: 20, zIndex: 998, width: 56, height: 56, background: 'none', border: 'none', cursor: 'pointer', padding: 0, transition: 'top 0.6s cubic-bezier(0.4, 0, 0.2, 1), left 0.6s cubic-bezier(0.4, 0, 0.2, 1)' }),
            // En vol, la mascotte est dessinée par le calque de vol : le bouton attend, invisible, à l'arrivée.
            ...(enVol ? { visibility: 'hidden' as const, transition: 'none' } : {}),
            ...(fondu > 0 ? { animation: 'lotboGuideFondu 0.35s ease-out' } : {}),
          }}
          key={`guide-${fondu}`}
        >
          <svg className={variante === 2 ? "lotbo-guide-svg lotbo-guide-svg-joyeux" : "lotbo-guide-svg"} viewBox="0 0 56 56" width="56" height="56">
            <circle className="lotbo-guide-halo" cx="28" cy="28" r="26" fill="#D4A820" opacity="0.25" />
            <path d="M28 6 C40 6 48 15 48 27 C48 37 41 45 30 47 C29 47.3 27.5 47.3 26.5 46.5 C22 43 8 40 8 27 C8 15 16 6 28 6 Z" fill="#C8431A" />
            {variante === 0 && (
              <>
                <circle className="lotbo-guide-eye" cx="20" cy="25" r="3" fill="#F7F2E8" />
                <circle className="lotbo-guide-eye" cx="36" cy="25" r="3" fill="#F7F2E8" />
              </>
            )}
            {variante === 1 && (
              <>
                <circle className="lotbo-guide-eye-clin-gauche" cx="20" cy="25" r="3" fill="#F7F2E8" />
                <circle className="lotbo-guide-eye-clin-droit" cx="36" cy="25" r="3" fill="#F7F2E8" />
              </>
            )}
            {variante === 2 && (
              <>
                <circle className="lotbo-guide-eye-rebond" cx="20" cy="25" r="3" fill="#F7F2E8" />
                <circle className="lotbo-guide-eye-rebond" cx="36" cy="25" r="3" fill="#F7F2E8" />
              </>
            )}
          </svg>
        </button>
      )}

      {etatVideActif && !enVol && positionCible && positionCible.placement !== 'dedans' && (
        <div style={{
          position: 'fixed',
          top: positionCible.y - 106,
          left: positionCible.x - 28,
          transform: 'translateX(-50%)',
          zIndex: 997,
          background: '#1A1410',
          color: '#F7F2E8',
          fontSize: 'calc(12px * var(--lb-echelle, 1))',
          fontWeight: 'bold',
          padding: '8px 12px',
          borderRadius: 'calc(12px * var(--lb-rayon, 1))',
          boxShadow: '0 4px 12px rgba(0,0,0,0.2)',
          maxWidth: 220,
          textAlign: 'center',
          animation: 'lotboGuideBulleApparait 0.3s ease-out',
        }}>
          {message}
        </div>
      )}

      {panneauOuvert && (
        <div style={{
          position: 'fixed', bottom: 'calc(76px + env(safe-area-inset-bottom))', right: 20, left: 20, maxWidth: 340, marginLeft: 'auto', zIndex: 999,
          background: 'var(--lb-surface, #FFFFFF)', borderRadius: 'calc(16px * var(--lb-rayon, 1))', boxShadow: '0 8px 24px rgba(0,0,0,0.2)',
          display: 'flex', flexDirection: 'column', maxHeight: '60vh',
        }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '16px 16px 10px' }}>
            <span style={{ fontSize: 'calc(13px * var(--lb-echelle, 1))', fontWeight: 'bold', color: 'var(--lb-texte, #1A1410)' }}>Guide LOTBO</span>
            <button onClick={fermerPanneau} aria-label="Fermer" style={{ background: 'none', border: 'none', cursor: 'pointer', color: 'var(--lb-doux, #8C5A40)', fontSize: 'calc(16px * var(--lb-echelle, 1))' }}>✕</button>
          </div>

          <div style={{ overflowY: 'auto', padding: '0 16px', flex: 1 }}>
            <p style={{ fontSize: 'calc(12px * var(--lb-echelle, 1))', color: 'var(--lb-doux, #4A3830)', lineHeight: 1.5, marginBottom: wikivoyage ? 10 : 12 }}>
              {wikivoyage ? wikivoyage.extrait : conseilGenerique}
            </p>
            {wikivoyage?.lien && (
              <a href={wikivoyage.lien} target="_blank" rel="noopener noreferrer" style={{ display: 'block', background: 'var(--lb-fond, #F7F2E8)', borderRadius: 'calc(8px * var(--lb-rayon, 1))', padding: '8px 10px', fontSize: 'calc(11px * var(--lb-echelle, 1))', color: 'var(--lb-doux, #8C5A40)', textDecoration: 'none', marginBottom: 12 }}>
                <Icone nom="livre" taille={15} />{' '}Source Wikivoyage
              </a>
            )}
            {messages.map((m, i) => (
              <div key={i} style={{
                marginBottom: 8, display: 'flex',
                justifyContent: m.role === 'user' ? 'flex-end' : 'flex-start',
              }}>
                <div style={{
                  maxWidth: '85%', padding: '8px 12px', borderRadius: 'calc(12px * var(--lb-rayon, 1))', fontSize: 'calc(12px * var(--lb-echelle, 1))', lineHeight: 1.5,
                  background: m.role === 'user' ? 'var(--lb-accent, #C8431A)' : 'var(--lb-fond, #F7F2E8)',
                  color: m.role === 'user' ? 'white' : 'var(--lb-texte, #1A1410)',
                }}>
                  <div style={{ whiteSpace: 'pre-wrap' }}>{m.content}</div>
                  {m.role === 'assistant' && m.sources && m.sources.length > 0 && (
                    <div style={{ marginTop: 8, fontSize: 'calc(11px * var(--lb-echelle, 1))', color: 'var(--lb-doux, #8C5A40)' }}>
                      {m.sources.map(s => (
                        <a key={s.uri} href={s.uri} target="_blank" rel="noopener noreferrer"
                          style={{ display: 'block', color: 'var(--lb-doux, #8C5A40)', textDecoration: 'underline', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                          {s.titre}
                        </a>
                      ))}
                    </div>
                  )}
                  {m.role === 'assistant' && m.suggestionsHtml && (
                    <iframe
                      title="Google Search Suggestions"
                      sandbox=""
                      srcDoc={m.suggestionsHtml}
                      style={{ width: '100%', height: 56, border: 'none', marginTop: 8, background: 'transparent' }}
                    />
                  )}
                </div>
              </div>
            ))}
            {chatEnCours && (
              <div style={{ fontSize: 'calc(12px * var(--lb-echelle, 1))', color: 'var(--lb-doux, #8C5A40)', fontStyle: 'italic', marginBottom: 8 }}>...</div>
            )}
          </div>

          <div style={{ display: 'flex', gap: 8, padding: 16, borderTop: '1px solid var(--lb-bord, #E8E0D0)' }}>
            <input
              type="text"
              value={saisie}
              onChange={e => setSaisie(e.target.value)}
              onKeyDown={e => { if (e.key === 'Enter') envoyerMessage() }}
              placeholder="Écris ton message..."
              disabled={chatEnCours}
              style={{ flex: 1, border: '1px solid var(--lb-bord, #E8E0D0)', borderRadius: 999, padding: '8px 14px', fontSize: 'calc(13px * var(--lb-echelle, 1))', outline: 'none' }}
            />
            <button
              onClick={() => envoyerMessage()}
              disabled={chatEnCours || !saisie.trim()}
              style={{ background: 'var(--lb-accent, #C8431A)', color: 'white', border: 'none', borderRadius: '50%', width: 44, height: 44, cursor: 'pointer', flexShrink: 0, opacity: (chatEnCours || !saisie.trim()) ? 0.5 : 1, display: 'flex', alignItems: 'center', justifyContent: 'center' }}
            >
              →
            </button>
          </div>
        </div>
      )}
    </>
  )
}
