'use client'
import { cssUrl } from '../../../lib/cssUrl'
import { useEffect, useMemo, useState } from 'react'
import { useParams } from 'next/navigation'
import { supabase } from '../../../lib/supabase'
import SuivreVilleBouton from '../../../components/SuivreVilleBouton'
import Icone3D from '../../../components/Icone3D'
import MeteoVille, { type TextesMeteo } from '../../../components/MeteoVille'
import { normaliserVille } from '../../../lib/normalisation'
import { nomVilleAffiche } from '../../../lib/nomsVilles'
import { getEventImage } from '../../../lib/fallbackImages'
import PastilleAnnule, { IMAGE_ANNULEE } from '../../../components/evenement/PastilleAnnule'
import { useLangue } from '../../../lib/useLangue'
import { getTraductions, type Langue } from '../../../lib/i18n'
import CarteVilleCelebration from '../../../components/CarteVilleCelebration'
import { Couverture, TitreAnime } from '../../../components/mouvement/Couverture'
import CompteurAnime from '../../../components/CompteurAnime'
import ChercherVille from '../../../components/ville/ChercherVille'
import { Icone as IconeLotbo } from '../../../components/IconesEvenement'

// Page ville — étape 1 (29 nov. 2026) : bandeau, chiffres, à venir en cartes,
// mini-carte Mapbox, événements passés repliés, dates et textes en 5 langues.

interface EvenementCarte {
  id: string
  titre: string
  date_debut: string
  heure_debut: string | null
  lieu: string | null
  categorie: string | null
  image_url: string | null
  image_focus_x?: number | null
  image_focus_y?: number | null
  annule_at?: string | null
  created_at?: string | null
}

interface PointVille {
  lieu: string | null
  pays: string | null
  latitude: number | null
  longitude: number | null
}

interface TextesVille extends TextesMeteo {
  aVenir: string
  passes: string
  lieux: string
  aVenirA: string
  aucunAVenir: string
  chargement: string
  voirCarte: string
  evenementsPasses: string
  voirPlus: string
  suivre: string
  suivie: string
  introuvable: string
  habitants: string
  region: string
  decouvrir: string
  enSavoirPlus: string
  creditTexte: string
  creditPhoto: string
  sourceDonnees: string
  lireLaSuite: string
  reduire: string
  carte: string
  numeroUn: string
  depuisLe: string
  foisNumeroUn: string
  premiereFois: string
  aEteNumeroUn: string
  partagerCelebration: string
  derniereFois: string
  voirLesAutres: string
  jours?: string[]
  mois?: string[]
  languesOfficielles: string
  weekendA: string
  nouveautes: string
  procheDe: string
  rangMondial: string
  voirClassement: string
  chercherVille: string
  aucuneVille: string
  nbEvenementsVille: string
  aKm: string
}

type ParLangue = Partial<Record<Langue, string>>
interface FicheVille {
  pays: string
  statut: string
  population: number | null
  population_annee: number | null
  region: ParLangue | null
  descriptions: ParLangue | null
  extraits: ParLangue | null
  liens_wikipedia: ParLangue | null
  image_url: string | null
  image_page: string | null
  image_auteur: string | null
  image_licence: string | null
  image_source: string | null
  latitude: number | null
  longitude: number | null
  langues_officielles: ParLangue | null
}

/** Valeur dans la langue du visiteur, sinon français, sinon anglais */
function enLangue(v: ParLangue | null, langue: Langue): { texte: string, langue: Langue } | null {
  if (!v) return null
  for (const l of [langue, 'fr', 'en'] as Langue[]) if (v[l]) return { texte: v[l] as string, langue: l }
  return null
}

const CHAMPS = 'id, titre, date_debut, heure_debut, lieu, categorie, image_url, image_focus_x, image_focus_y, annule_at, created_at'
const PAR_PAGE_PASSES = 12
// Mobile : 4 événements à venir, puis « Voir les N autres »
const NB_A_VENIR = 4

const LOCALES: Record<Langue, string> = {
  fr: 'fr-FR', en: 'en-GB', es: 'es-ES', pt: 'pt-BR', ht: 'fr-FR',
}

function lireDate(iso: string): Date | null {
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(iso || '')
  if (!m) return null
  return new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]))
}

/** Pastille : { jour: 'SAM.', num: '5', mois: 'DÉC.' } dans la langue choisie */
function pastille(iso: string, langue: Langue, t: TextesVille) {
  const d = lireDate(iso)
  if (!d) return null
  if (langue === 'ht' && t.jours && t.mois) {
    return { jour: t.jours[d.getDay()], num: String(d.getDate()), mois: t.mois[d.getMonth()] }
  }
  const loc = LOCALES[langue]
  return {
    jour: new Intl.DateTimeFormat(loc, { weekday: 'short' }).format(d),
    num: String(d.getDate()),
    mois: new Intl.DateTimeFormat(loc, { month: 'short' }).format(d),
  }
}

/** Date longue pour les événements passés : « 21 juin 2026 » */
function dateLongue(iso: string, langue: Langue, t: TextesVille): string {
  const d = lireDate(iso)
  if (!d) return iso
  if (langue === 'ht' && t.mois) return `${d.getDate()} ${t.mois[d.getMonth()]} ${d.getFullYear()}`
  return new Intl.DateTimeFormat(LOCALES[langue], { day: 'numeric', month: 'long', year: 'numeric' }).format(d)
}

function heure(h: string | null): string | null {
  const m = /^(\d{1,2}):(\d{2})/.exec(h || '')
  return m ? `${m[1].padStart(2, '0')}:${m[2]}` : null
}

function remplacer(modele: string, ville: string): string {
  return modele.replace('{ville}', ville)
}

/** Centre de la ville : médiane des coordonnées (résiste aux points aberrants) */
function centre(points: PointVille[]): { lat: number; lng: number } | null {
  const lats = points.map(p => p.latitude).filter((v): v is number => typeof v === 'number').sort((a, b) => a - b)
  const lngs = points.map(p => p.longitude).filter((v): v is number => typeof v === 'number').sort((a, b) => a - b)
  if (lats.length === 0 || lngs.length === 0) return null
  return { lat: lats[Math.floor(lats.length / 2)], lng: lngs[Math.floor(lngs.length / 2)] }
}

function CarteEvenement({ ev, langue, t, passe }: { ev: EvenementCarte; langue: Langue; t: TextesVille; passe?: boolean }) {
  const p = pastille(ev.date_debut, langue, t)
  const h = heure(ev.heure_debut)
  return (
    <a href={`/evenement/${ev.id}`} className={passe ? 'vp-carte vp-passe' : 'vp-carte'}>
      <div className="vp-photo">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={getEventImage(ev.image_url, ev.categorie || 'Autre')} alt="" loading="lazy"
          style={{ ...(ev.image_url ? { objectPosition: `${ev.image_focus_x ?? 50}% ${ev.image_focus_y ?? 50}%` } : {}), ...(ev.annule_at ? IMAGE_ANNULEE : {}) }} />
        {ev.annule_at && <PastilleAnnule langue={langue} />}
        {p && !passe && (
          <div className="vp-date">
            <span>{p.jour.replace('.', '').toUpperCase()}</span>
            <b>{p.num}</b>
            <span>{p.mois.replace('.', '').toUpperCase()}</span>
          </div>
        )}
      </div>
      <div className="vp-corps">
        {ev.categorie && <span className="vp-cat">{ev.categorie}</span>}
        <p className="vp-titre" style={ev.annule_at ? { textDecoration: 'line-through' } : undefined}>{ev.titre}</p>
        <p className="vp-meta">
          {passe ? dateLongue(ev.date_debut, langue, t) : (ev.lieu || '')}
          {!passe && h ? `${ev.lieu ? ' · ' : ''}${h}` : ''}
          {passe && ev.lieu ? ` · ${ev.lieu}` : ''}
        </p>
      </div>
    </a>
  )
}

// Icônes au trait (couleur héritée), pour les chiffres de la fiche
function Icone({ nom }: { nom: 'habitants' | 'aVenir' | 'passes' | 'lieux' | 'region' | 'langues' }) {
  const traces: Record<typeof nom, React.ReactNode> = {
    habitants: <><circle cx="9" cy="8" r="3" /><path d="M3 20c0-3.3 2.7-6 6-6s6 2.7 6 6" /><circle cx="17" cy="9" r="2.5" /><path d="M15.5 14.2c2.9.4 5.5 2.6 5.5 5.8" /></>,
    aVenir: <><rect x="3" y="5" width="18" height="16" rx="2" /><path d="M3 10h18M8 3v4M16 3v4" /></>,
    passes: <><path d="M3 12a9 9 0 1 0 3-6.7" /><path d="M3 4v5h5" /><path d="M12 8v4l3 2" /></>,
    lieux: <><path d="M12 21s-7-6.2-7-11.5a7 7 0 0 1 14 0C19 14.8 12 21 12 21z" /><circle cx="12" cy="9.5" r="2.5" /></>,
    region: <><path d="M3 6l6-2 6 2 6-2v14l-6 2-6-2-6 2z" /><path d="M9 4v14M15 6v14" /></>,
    langues: <><path d="M4 5h16v10H10l-4 4v-4H4z" /><path d="M8 9h8M8 12h5" /></>,
  }
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8"
      strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{traces[nom]}</svg>
  )
}

export default function FicheVillePage() {
  const params = useParams()
  const ville = normaliserVille(decodeURIComponent(String(params.nom || '')))
  const { langue } = useLangue()
  const t = getTraductions(langue).villePage as TextesVille
  const nomAffiche = nomVilleAffiche(ville, langue)

  const [aVenir, setAVenir] = useState<EvenementCarte[]>([])
  const [points, setPoints] = useState<PointVille[]>([])
  const [nbPasses, setNbPasses] = useState(0)
  const [passes, setPasses] = useState<EvenementCarte[]>([])
  const [passesOuverts, setPassesOuverts] = useState(false)
  const [chargePasses, setChargePasses] = useState(false)
  const [chargement, setChargement] = useState(true)
  const [fiches, setFiches] = useState<FicheVille[]>([])
  const [texteOuvert, setTexteOuvert] = useState(false)
  const [aVenirTous, setAVenirTous] = useState(false)
  // Ville n° 1 (29 nov. 2026) : statut actuel et historique (classement_villes_historique)
  const [numeroUn, setNumeroUn] = useState<{ actuel: boolean, depuis: string | null, fois: number, nb: number | null, derniere: string | null } | null>(null)
  const [celebrationOuverte, setCelebrationOuverte] = useState(false)

  const aujourdhui = useMemo(() => new Date().toISOString().split('T')[0], [])

  useEffect(() => {
    if (!ville) return
    const charger = async () => {
      const [venir, pts, compte, infos, top, historique] = await Promise.all([
        supabase.from('evenements').select(CHAMPS)
          .eq('statut', 'approuve').eq('ville', ville)
          .gte('date_debut', aujourdhui)
          .order('date_debut', { ascending: true })
          .limit(200),
        supabase.from('evenements').select('lieu, pays, latitude, longitude')
          .eq('statut', 'approuve').eq('ville', ville)
          .limit(2000),
        supabase.from('evenements').select('id', { count: 'exact', head: true })
          .eq('statut', 'approuve').eq('ville', ville)
          .lt('date_debut', aujourdhui),
        supabase.from('villes_infos')
          .select('pays, statut, population, population_annee, region, descriptions, extraits, liens_wikipedia, image_url, image_page, image_auteur, image_licence, image_source, latitude, longitude, langues_officielles')
          .eq('ville', ville).neq('statut', 'introuvable').limit(5),
        supabase.from('classement_villes_historique').select('ville, devenue_top_le, nb_evenements')
          .order('devenue_top_le', { ascending: false }).limit(1).maybeSingle(),
        supabase.from('classement_villes_historique').select('devenue_top_le')
          .eq('ville', ville).order('devenue_top_le', { ascending: false }).limit(200),
      ])
      setAVenir((venir.data as EvenementCarte[] | null) || [])
      setPoints((pts.data as PointVille[] | null) || [])
      setNbPasses(compte.count || 0)
      setFiches((infos.data as FicheVille[] | null) || [])
      const dernier = top.data as { ville: string, devenue_top_le: string, nb_evenements: number } | null
      const fois = (historique.data || []).length
      if (fois > 0) {
        setNumeroUn({
          actuel: dernier?.ville === ville,
          depuis: dernier?.ville === ville ? dernier.devenue_top_le : null,
          fois,
          nb: dernier?.ville === ville ? dernier.nb_evenements : null,
          derniere: ((historique.data || [])[0] as { devenue_top_le?: string } | undefined)?.devenue_top_le ?? null,
        })
      }
      setChargement(false)
    }
    charger()
  }, [ville, aujourdhui])

  const chargerPasses = async (depart: number) => {
    setChargePasses(true)
    const { data } = await supabase.from('evenements').select(CHAMPS)
      .eq('statut', 'approuve').eq('ville', ville)
      .lt('date_debut', aujourdhui)
      .order('date_debut', { ascending: false })
      .range(depart, depart + PAR_PAGE_PASSES - 1)
    setPasses(prev => [...prev, ...((data as EvenementCarte[] | null) || [])])
    setChargePasses(false)
  }

  const basculerPasses = () => {
    const ouvrir = !passesOuverts
    setPassesOuverts(ouvrir)
    if (ouvrir && passes.length === 0) chargerPasses(0)
  }

  const pays = points.find(p => p.pays)?.pays || null
  const fiche = fiches.find(f => f.pays === pays) || (fiches.length === 1 ? fiches[0] : null)

  // Colonne enrichie (12 déc. 2026) : ce week-end, nouveautés, autres villes du pays
  // Rang mondial (12 déc. 2026) : « 12e au classement mondial » pour les villes qui ne sont pas n° 1
  const [rang, setRang] = useState<{ rang: number | null; total: number } | null>(null)
  useEffect(() => {
    if (!ville) return
    let actif = true
    fetch(`/api/classement-villes/rang?ville=${encodeURIComponent(ville)}`).then(r => r.ok ? r.json() : null)
      .then((d: { rang: number | null; total: number } | null) => { if (actif) setRang(d) }).catch(() => {})
    return () => { actif = false }
  }, [ville])
  const ordinal = (n: number) => {
    if (langue === 'en') { const d = n % 100; return `${n}${d >= 11 && d <= 13 ? 'th' : ['th', 'st', 'nd', 'rd'][n % 10] ?? 'th'}` }
    return String(n)
  }

  // « Proche de {ville} » : événements à venir dans les villes voisines, les plus proches d'abord (~80 km)
  const [proches, setProches] = useState<(EvenementCarte & { ville: string; km: number })[]>([])
  const centreVille = useMemo(() => centre(points), [points])
  useEffect(() => {
    if (!centreVille) return
    let actif = true
    const D = 0.75
    void (async () => {
      const { data } = await supabase.from('evenements').select(`${CHAMPS}, ville, latitude, longitude`)
        .eq('statut', 'approuve').gte('date_debut', aujourdhui).neq('ville', ville)
        .gte('latitude', centreVille.lat - D).lte('latitude', centreVille.lat + D)
        .gte('longitude', centreVille.lng - D).lte('longitude', centreVille.lng + D)
        .order('date_debut', { ascending: true }).limit(300)
      const rad = (x: number) => x * Math.PI / 180
      const km = (lat: number, lng: number) => {
        const a = Math.sin(rad(lat - centreVille.lat) / 2) ** 2 + Math.cos(rad(centreVille.lat)) * Math.cos(rad(lat)) * Math.sin(rad(lng - centreVille.lng) / 2) ** 2
        return 6371 * 2 * Math.asin(Math.sqrt(a))
      }
      const liste = ((data ?? []) as (EvenementCarte & { ville: string | null; latitude: number | null; longitude: number | null })[])
        .filter(e => !e.annule_at && e.ville && typeof e.latitude === 'number' && typeof e.longitude === 'number')
        .map(e => ({ ...e, ville: e.ville as string, km: km(e.latitude as number, e.longitude as number) }))
        .filter(e => e.km >= 2 && e.km <= 80)
        // Les plus proches d'abord (puis les plus tôt) ; une ville ne prend pas toute la liste (2 max)
        .sort((a, b) => a.km - b.km || a.date_debut.localeCompare(b.date_debut))
      const parVille = new Map<string, number>()
      const retenus = liste.filter(e => { const n = parVille.get(e.ville) ?? 0; if (n >= 2) return false; parVille.set(e.ville, n + 1); return true }).slice(0, 6)
      if (actif) setProches(retenus)
    })()
    return () => { actif = false }
  }, [centreVille, ville, aujourdhui])
  const colonne = useMemo(() => {
    const jour = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
    const auj = new Date()
    const sam = new Date(auj); sam.setDate(auj.getDate() + ((6 - auj.getDay() + 7) % 7))
    if (auj.getDay() === 0) sam.setDate(auj.getDate() - 1)
    const dim = new Date(sam); dim.setDate(sam.getDate() + 1)
    const debut = jour(sam) < aujourdhui ? aujourdhui : jour(sam), fin = jour(dim)
    const actifs = aVenir.filter(e => !e.annule_at)
    const weekEnd = actifs.filter(e => { const d = (e.date_debut || '').slice(0, 10); return d >= debut && d <= fin })
      .sort((a, b) => Number(!!b.image_url) - Number(!!a.image_url)).slice(0, 4)
    const deja = new Set(weekEnd.map(e => e.id))
    const nouveautes = [...actifs].filter(e => !deja.has(e.id) && e.created_at)
      .sort((a, b) => (b.created_at || '').localeCompare(a.created_at || '')).slice(0, 4)
    return { weekEnd, nouveautes }
  }, [aVenir, aujourdhui])
  const extrait = enLangue(fiche?.extraits ?? null, langue)
  const lienWiki = enLangue(fiche?.liens_wikipedia ?? null, langue)
  const regionBrute = enLangue(fiche?.region ?? null, langue)
  // Région identique au pays ou à la ville (« Mexique », « Glasgow ») : sans intérêt
  const memeNom = (a: string, b: string | null) => !!b && a.trim().toLowerCase() === b.trim().toLowerCase()
  const region = regionBrute && !memeNom(regionBrute.texte, pays) && !memeNom(regionBrute.texte, ville) ? regionBrute : null
  const description = enLangue(fiche?.descriptions ?? null, langue)
  const languesOff = enLangue(fiche?.langues_officielles ?? null, langue)
  const formatNombre = (n: number) => new Intl.NumberFormat(LOCALES[langue]).format(n)
  const nbLieux = new Set(points.map(p => (p.lieu || '').trim().toLowerCase()).filter(Boolean)).size
  const c = centre(points)
  const jeton = process.env.NEXT_PUBLIC_MAPBOX_TOKEN
  const carteUrl = c && jeton
    ? `https://api.mapbox.com/styles/v1/mapbox/streets-v12/static/pin-s+C8431A(${c.lng.toFixed(4)},${c.lat.toFixed(4)})/${c.lng.toFixed(4)},${c.lat.toFixed(4)},11,0/600x300@2x?access_token=${jeton}`
    : null
  // Météo et heure locale : coordonnées de la fiche Wikidata, sinon centre des événements
  const posMeteo = fiche && typeof fiche.latitude === 'number' && typeof fiche.longitude === 'number'
    ? { lat: fiche.latitude, lng: fiche.longitude } : c
  const lienCarte = c ? `/?lat=${c.lat.toFixed(4)}&lng=${c.lng.toFixed(4)}&zoom=12` : '/'

  return (
    <div style={{ minHeight: '100vh', background: 'var(--lb-fond, #F7F2E8)', paddingBottom: 80 }}>
      <style>{`
        .vp-wrap{padding:0 12px}
        .vp-hero{background:#1A1410;color:#F7F2E8}
        .vp-hero-in{padding:22px 12px 16px;display:grid;grid-template-columns:minmax(0,1fr);grid-template-areas:"kick" "nom" "desc" "meteo" "suivre"}
        .vp-hero-in>.vp-kick{grid-area:kick}.vp-hero-in>.vp-nom{grid-area:nom}.vp-hero-in>.vp-desc{grid-area:desc}
        .vp-suivre{grid-area:suivre;margin-top:12px}
        .vp-kick{font-size:calc(12px * var(--lb-echelle, 1));letter-spacing:.08em;color:#E8B49A;margin:0;text-transform:uppercase}
        .vp-nom{font-size:calc(26px * var(--lb-echelle, 1));font-weight:bold;margin:4px 0 10px;line-height:1.15}
        .vp-desc{font-size:calc(14px * var(--lb-echelle, 1));color:#F1E6D6;margin:0 0 14px;max-width:560px}
        .vp-credit{padding:0 12px 8px;font-size:calc(11px * var(--lb-echelle, 1));color:#D9C9B0}
        .vp-credit a{color:#F1E6D6}
        .vp-layout{display:block;margin-top:14px}
        .vp-aside{display:flex;flex-direction:column;gap:12px}
        .vp-boite{background:var(--lb-surface, #fff);border:1px solid var(--lb-bord, #E8E0D0);border-radius:calc(12px * var(--lb-rayon, 1));padding:12px 14px}
        .vp-chiffres{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:6px;text-align:center}
        .vp-chiffre{display:flex;flex-direction:column;align-items:center;gap:2px;color:var(--lb-accent, #C8431A)}
        .vp-chiffre b{font-size:calc(16px * var(--lb-echelle, 1));color:var(--lb-texte, #1A1410)}
        .vp-chiffre span{font-size:calc(11px * var(--lb-echelle, 1));color:var(--lb-doux, #8C5A40)}
        .vp-region{display:flex;align-items:center;gap:6px;font-size:calc(13px * var(--lb-echelle, 1));color:var(--lb-texte, #3A2E26);margin:10px 0 0}
        .vp-region svg{color:var(--lb-accent, #C8431A);flex:none}
        .vp-region-k{display:block;font-size:calc(11px * var(--lb-echelle, 1));color:var(--lb-doux, #8C5A40)}
        .vp-aside .vp-region-k{color:#C9B79F}
        .vp-source{font-size:calc(11px * var(--lb-echelle, 1));color:#A08670;margin:8px 0 0}
        .vp-map{display:none;position:relative;border-radius:calc(12px * var(--lb-rayon, 1));overflow:hidden;background:var(--lb-puce, #E9E1D2);height:170px}
        .vp-map img{width:100%;height:100%;object-fit:cover;display:block}
        .vp-map span{position:absolute;right:8px;bottom:8px;background:var(--lb-fond, #F7F2E8);color:var(--lb-accent, #C8431A);font-size:calc(12px * var(--lb-echelle, 1));font-weight:bold;padding:4px 10px;border-radius:calc(14px * var(--lb-rayon, 1))}
        .vp-dtitre{font-size:calc(15px * var(--lb-echelle, 1));font-weight:bold;color:var(--lb-texte, #1A1410);margin:0 0 6px}
        .vp-extrait{font-size:calc(13px * var(--lb-echelle, 1));line-height:1.6;color:var(--lb-texte, #3A2E26);margin:0}
        .vp-extrait.replie{display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden}
        .vp-liens{display:flex;flex-wrap:wrap;gap:6px 14px;align-items:center;margin-top:8px}
        .vp-lien{background:none;border:none;padding:0;color:var(--lb-accent, #C8431A);font-size:calc(13px * var(--lb-echelle, 1));font-weight:bold;cursor:pointer;text-decoration:none}
        .vp-wiki{display:inline-block;background:#1A1410;color:#F7F2E8;border-radius:calc(20px * var(--lb-rayon, 1));padding:7px 14px;font-size:calc(12px * var(--lb-echelle, 1));font-weight:bold;text-decoration:none}
        .vp-carte-mobile{display:inline}
        .vp-plier{display:inline}
        .vp-h{font-size:calc(17px * var(--lb-echelle, 1));font-weight:bold;color:var(--lb-texte, #1A1410);margin:22px 0 10px}
        .vp-liste{display:flex;flex-direction:column;gap:12px}
        .vp-liste .vp-carte{display:grid;grid-template-columns:116px minmax(0,1fr)}
        .vp-liste .vp-photo{height:100%;min-height:104px}
        .vp-cache-mobile{display:none}
        .vp-plus-mobile{display:block}
        .vp-grille{display:grid;grid-template-columns:repeat(auto-fill,minmax(200px,1fr));gap:10px;margin-top:10px}
        .vp-carte{display:block;background:var(--lb-surface, #fff);border:1px solid var(--lb-bord, #E8E0D0);border-radius:calc(12px * var(--lb-rayon, 1));overflow:hidden;text-decoration:none;color:var(--lb-texte, #1A1410)}
        .vp-photo{position:relative;height:120px;background:var(--lb-puce, #E9E1D2)}
        .vp-photo img{width:100%;height:100%;object-fit:cover;display:block}
        .vp-date{position:absolute;top:8px;left:8px;background:#1A1410;color:#F7F2E8;border-radius:calc(8px * var(--lb-rayon, 1));padding:4px 8px;text-align:center;font-size:calc(10px * var(--lb-echelle, 1));line-height:1.2}
        .vp-date b{display:block;font-size:calc(17px * var(--lb-echelle, 1))}
        .vp-corps{padding:10px 12px 12px}
        .vp-cat{display:inline-block;background:var(--lb-puce, #F3E3D6);color:var(--lb-doux, #8C3A18);font-size:calc(11px * var(--lb-echelle, 1));font-weight:bold;padding:2px 8px;border-radius:calc(10px * var(--lb-rayon, 1));margin-bottom:6px}
        .vp-titre{font-size:calc(14px * var(--lb-echelle, 1));font-weight:bold;margin:0 0 4px;line-height:1.3}
        .vp-meta{font-size:calc(12px * var(--lb-echelle, 1));color:var(--lb-doux, #8C5A40);margin:0}
        .vp-passe{background:var(--lb-puce, #FBF8F2)}
        .vp-passe .vp-photo{height:90px}
        .vp-passe .vp-photo img{filter:saturate(.6)}
        .vp-passe .vp-titre{color:var(--lb-doux, #5C4A3E)}
        .vp-pli{display:flex;justify-content:space-between;align-items:center;width:100%;background:var(--lb-surface, #fff);border:1px solid var(--lb-bord, #E8E0D0);border-radius:calc(12px * var(--lb-rayon, 1));padding:12px 14px;font-size:calc(14px * var(--lb-echelle, 1));font-weight:bold;color:var(--lb-texte, #1A1410);cursor:pointer;margin-top:24px}
        .vp-plus{display:block;margin:14px auto 0;background:transparent;border:1px solid var(--lb-accent, #C8431A);color:var(--lb-accent, #C8431A);border-radius:calc(20px * var(--lb-rayon, 1));padding:9px 20px;font-size:calc(13px * var(--lb-echelle, 1));font-weight:bold;cursor:pointer}
        .vp-vide{color:var(--lb-doux, #8C5A40);font-size:calc(13px * var(--lb-echelle, 1))}
        .vp-n1{display:flex;align-items:center;gap:12px;background:var(--lb-accent, #C8431A);color:#fff;border-radius:calc(14px * var(--lb-rayon, 1));padding:12px 14px;margin-top:14px;animation:vp-n1 .5s ease-out both}
        .vp-n1-ic{font-size:calc(26px * var(--lb-echelle, 1));flex:none}
        .vp-n1-t{font-size:calc(15px * var(--lb-echelle, 1));font-weight:bold;margin:0}
        .vp-n1-s{font-size:calc(12px * var(--lb-echelle, 1));color:#FBE3D8;margin:2px 0 0}
        .vp-n1-b{flex:none;background:var(--lb-surface, #fff);color:var(--lb-accent, #C8431A);border:none;border-radius:calc(18px * var(--lb-rayon, 1));padding:8px 14px;font-size:calc(13px * var(--lb-echelle, 1));font-weight:bold;cursor:pointer}
        .vp-rang{display:flex;align-items:center;gap:12px;background:var(--lb-surface, #fff);border:1px solid var(--lb-bord, #E8E0D0);border-radius:calc(14px * var(--lb-rayon, 1));padding:10px 14px;margin-top:14px;animation:vp-n1 .5s ease-out both}
        .vp-rang-ic{width:36px;height:36px;border-radius:50%;flex:none;display:grid;place-items:center;font-size:calc(18px * var(--lb-echelle, 1));background:radial-gradient(circle at 35% 30%,#F2D36E,#D4A820 55%,#B98C14)}
        .vp-rang-b{margin-left:auto;flex:none;background:var(--lb-accent, #C8431A);color:#fff;border-radius:999px;padding:8px 14px;font-size:calc(13px * var(--lb-echelle, 1));font-weight:700;text-decoration:none;white-space:nowrap}
        .vp-rang-b:hover{background:#A93614}
        .vp-rang-t{flex:1;min-width:0;margin:0;display:flex;flex-wrap:wrap;gap:2px 8px;align-items:baseline;font-size:calc(15px * var(--lb-echelle, 1));color:var(--lb-texte, #1A1410)}
        .vp-rang-t span{font-size:calc(12.5px * var(--lb-echelle, 1));color:var(--lb-doux, #8C5A40)}
        .vp-n1-passe{display:flex;align-items:center;gap:12px;background:var(--lb-puce, #FBF1E6);border:1px solid var(--lb-bord, #EBD9C3);border-radius:calc(14px * var(--lb-rayon, 1));padding:12px 14px;margin:14px 0 4px}
        .vp-n1p-t{font-size:calc(14px * var(--lb-echelle, 1));font-weight:bold;color:var(--lb-texte, #1A1410);margin:0}
        .vp-n1p-s{font-size:calc(12px * var(--lb-echelle, 1));color:var(--lb-doux, #8C5A40);margin:2px 0 0}
        @media (min-width:900px){.vp-n1-passe{margin-top:0;margin-bottom:16px}}
        .vp-col{display:none}
        .vp-col-t{display:inline-flex;align-items:center;gap:6px;font-size:calc(13px * var(--lb-echelle, 1));font-weight:bold;color:var(--lb-texte, #1A1410);background:var(--lb-fond, #F7F2E8);border-radius:calc(12px * var(--lb-rayon, 1));padding:6px 12px;margin:6px 0 6px}
        .vp-col-l{display:flex;gap:10px;align-items:center;padding:9px 0;border-top:1px solid #3A2E26;text-decoration:none;color:#F7F2E8}
        .vp-col-t+.vp-col-l{border-top:none}
        .vp-col-l img{width:52px;height:52px;border-radius:calc(10px * var(--lb-rayon, 1));object-fit:cover;flex:none}
        .vp-col-v{padding:8px 0}.vp-col-v:hover .vp-col-n{text-decoration:underline}
        .vp-col-r{width:24px;height:24px;border-radius:50%;flex:none;display:grid;place-items:center;font-size:calc(11px * var(--lb-echelle, 1));font-weight:bold;color:#F7F2E8}
        .vp-col-n{font-size:calc(13px * var(--lb-echelle, 1));font-weight:bold;margin:0;line-height:1.3;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden}
        .vp-col-m{font-size:calc(11px * var(--lb-echelle, 1));color:#C9B79F;margin:2px 0 0;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
        @keyframes vp-n1{from{opacity:0;transform:translateY(-6px)}to{opacity:1;transform:none}}
        @media (prefers-reduced-motion:reduce){.vp-n1{animation:none}}
        /* Mêmes marges que la liste des événements : 12 px · 32 px (≥ 768) · 48 px (≥ 1280) */
        @media (min-width:768px){.vp-wrap{padding:0 32px}.vp-hero-in{padding-left:32px;padding-right:32px}.vp-credit{padding:0 32px 8px}}
        @media (min-width:900px){
          .vp-nom{font-size:calc(40px * var(--lb-echelle, 1))}
          .vp-hero-in{padding:44px 32px 26px;grid-template-columns:minmax(0,1fr) auto;column-gap:28px;align-items:end;
            grid-template-areas:"kick meteo" "nom meteo" "desc meteo" "suivre meteo"}
          .vp-suivre{margin-top:0}
          .vp-layout{display:grid;grid-template-columns:290px minmax(0,1fr);gap:24px;align-items:start;margin-top:20px}
          /* 12 déc. 2026 : colonne fixe qui défile toute seule, comme dans Ansanm et l'accueil */
          .vp-aside{max-height:calc(100dvh - 112px);overflow-y:auto;overscroll-behavior:contain;scrollbar-width:thin;scrollbar-color:#4A3B31 transparent}
          .vp-aside::-webkit-scrollbar{width:6px}.vp-aside::-webkit-scrollbar-thumb{background:#4A3B31;border-radius:calc(6px * var(--lb-rayon, 1))}
          .vp-col{display:block}
          .vp-aside{position:sticky;top:16px;background:linear-gradient(160deg,#2C1E16 0%,#1A1410 100%);border-radius:calc(18px * var(--lb-rayon, 1));padding:14px;box-shadow:inset 0 1px 0 rgba(255,255,255,.06),0 12px 30px rgba(26,20,16,.28)}
          .vp-aside .vp-boite{background:#2A211B;border-color:#3A2E26}
          .vp-aside .vp-chiffre b,.vp-aside .vp-dtitre{color:#F7F2E8}
          .vp-aside .vp-chiffre span,.vp-aside .vp-source{color:#C9B79F}
          .vp-aside .vp-chiffre{color:#E8865F}
          .vp-aside .vp-region{color:#E8DCCB}
          .vp-aside .vp-region svg{color:#E8865F}
          .vp-aside .vp-extrait{color:#E8DCCB}
          .vp-aside .vp-wiki{background:var(--lb-accent, #C8431A);color:#fff}
          .vp-chiffres{grid-template-columns:repeat(2,minmax(0,1fr));gap:12px;text-align:left}
          .vp-chiffre{flex-direction:row;flex-wrap:wrap;align-items:center;column-gap:8px;row-gap:0}
          .vp-chiffre b{font-size:calc(18px * var(--lb-echelle, 1))}
          .vp-chiffre span{width:100%;padding-left:26px;margin-top:-2px}
          .vp-map{display:block}
          .vp-carte-mobile,.vp-plier{display:none}
          .vp-extrait.replie{display:block;-webkit-line-clamp:unset;overflow:visible}
          .vp-main .vp-h:first-child{margin-top:0}
          .vp-liste{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:10px}
          .vp-liste .vp-carte{display:block}
          .vp-liste .vp-photo{height:120px;min-height:0}
          .vp-cache-mobile{display:block}
          .vp-plus-mobile{display:none}
        }
              @media (min-width:1280px){.vp-wrap{padding:0 48px}.vp-hero-in{padding-left:48px;padding-right:48px}.vp-credit{padding:0 48px 8px}.vp-liste{grid-template-columns:repeat(4,minmax(0,1fr))}}
      `}</style>

      <Couverture className="vp-hero" flux fond={fiche?.image_url
        ? `linear-gradient(rgba(26,20,16,.55), rgba(26,20,16,.75)), ${cssUrl(fiche.image_url)} center/cover no-repeat`
        : '#1A1410'}>
        <div className="vp-hero-in">
          {pays && <p className="vp-kick">{pays}</p>}
          <h1 className="vp-nom"><TitreAnime texte={nomAffiche} /></h1>
          {description && <p className="vp-desc">{description.texte}</p>}
          {posMeteo && <MeteoVille lat={posMeteo.lat} lng={posMeteo.lng} t={t} />}
          <div className="vp-suivre">
            <SuivreVilleBouton ville={ville} pays={pays} variante="pilule"
              libelles={{ suivre: t.suivre, suivie: t.suivie }} />
          </div>
        </div>
        {fiche?.image_url && fiche.image_source !== 'manuelle' && (
          <p className="vp-credit">
            <IconeLotbo nom="appareil" taille={15} />{' '}{t.creditPhoto} : {fiche.image_auteur ? `${fiche.image_auteur} · ` : ''}{fiche.image_licence} ·{' '}
            <a href={fiche.image_page || 'https://commons.wikimedia.org'} target="_blank" rel="noopener noreferrer">Wikimedia Commons</a>
          </p>
        )}
      </Couverture>

      <div className="vp-wrap">
        {chargement ? (
          <p className="vp-vide" style={{ marginTop: 20 }}>{t.chargement}</p>
        ) : (
          <>
          {numeroUn?.actuel && (
            <section className="vp-n1">
              <span className="vp-n1-ic"><IconeLotbo nom="trophee" taille={26} /></span>
              <div style={{ minWidth: 0, flex: 1 }}>
                <p className="vp-n1-t">{remplacer(t.numeroUn, nomAffiche)}</p>
                <p className="vp-n1-s">
                  {numeroUn.depuis ? t.depuisLe.replace('{date}', dateLongue(numeroUn.depuis.slice(0, 10), langue, t)) : ''}
                  {' · '}
                  {numeroUn.fois > 1 ? t.foisNumeroUn.replace('{n}', String(numeroUn.fois)) : t.premiereFois}
                </p>
              </div>
              <button type="button" className="vp-n1-b" onClick={() => setCelebrationOuverte(true)}>{t.partagerCelebration}</button>
            </section>
          )}
          {!numeroUn?.actuel && rang?.rang && rang.rang > 1 && (
            <section className="vp-rang">
              <span className="vp-rang-ic" aria-hidden="true"><IconeLotbo nom="globe" taille={18} /></span>
              <p className="vp-rang-t">
                <b>{t.rangMondial.replace('{rang}', ordinal(rang.rang))}</b>
              </p>
              <a href="/classement?onglet=villes" className="vp-rang-b">{t.voirClassement} →</a>
            </section>
          )}
          <div className="vp-layout">
            <aside className="vp-aside">
              <ChercherVille villeActuelle={ville} textes={{ placeholder: t.chercherVille, aucune: t.aucuneVille, nb: t.nbEvenementsVille }} />
              <div className="vp-boite">
                <div className="vp-chiffres">
                  {fiche?.population ? (
                    <div className="vp-chiffre"><Icone nom="habitants" /><b>{formatNombre(fiche.population)}</b>
                      <span>{t.habitants}{fiche.population_annee ? ` (${fiche.population_annee})` : ''}</span></div>
                  ) : null}
                  <div className="vp-chiffre"><Icone nom="aVenir" /><b><CompteurAnime valeur={aVenir.length} locale={LOCALES[langue]} /></b><span>{t.aVenir}</span></div>
                  <div className="vp-chiffre"><Icone nom="passes" /><b><CompteurAnime valeur={nbPasses} locale={LOCALES[langue]} /></b><span>{t.passes}</span></div>
                  <div className="vp-chiffre"><Icone nom="lieux" /><b><CompteurAnime valeur={nbLieux} locale={LOCALES[langue]} /></b><span>{t.lieux}</span></div>
                </div>
                {region && <div className="vp-region"><Icone nom="region" /><div><span className="vp-region-k">{t.region}</span><b>{region.texte}</b></div></div>}
                {languesOff && <div className="vp-region"><Icone nom="langues" /><div><span className="vp-region-k">{t.languesOfficielles}</span><b>{languesOff.texte}</b></div></div>}
                {fiche && <p className="vp-source">{t.sourceDonnees}</p>}
              </div>

              {carteUrl && (
                <a href={lienCarte} className="vp-map" aria-label={t.voirCarte}>
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={carteUrl} alt="" loading="lazy" />
                  <span>{t.voirCarte} →</span>
                </a>
              )}

              {extrait ? (
                <section className="vp-boite" lang={extrait.langue}>
                  <h2 className="vp-dtitre">{remplacer(t.decouvrir, nomAffiche)}</h2>
                  <p className={texteOuvert ? 'vp-extrait' : 'vp-extrait replie'}>{extrait.texte}</p>
                  <div className="vp-liens">
                    <button type="button" className="vp-lien vp-plier" onClick={() => setTexteOuvert(o => !o)} aria-expanded={texteOuvert}>
                      {texteOuvert ? `${t.reduire} ▴` : `${t.lireLaSuite} ▾`}
                    </button>
                    {carteUrl && <a href={lienCarte} className="vp-lien vp-carte-mobile">{t.carte}</a>}
                    {lienWiki && <a className="vp-wiki" href={lienWiki.texte} target="_blank" rel="noopener noreferrer">{t.enSavoirPlus} →</a>}
                  </div>
                  <p className="vp-source">{t.creditTexte}</p>
                </section>
              ) : carteUrl ? (
                <a href={lienCarte} className="vp-lien vp-carte-mobile">{t.voirCarte} →</a>
              ) : null}

              {/* Colonne enrichie (ordinateur seulement) */}
              {([['date', remplacer(t.weekendA, nomAffiche), colonne.weekEnd], ['etincelle', t.nouveautes, colonne.nouveautes]] as const)
                .filter(([, , liste]) => liste.length > 0).map(([icone, titre, liste]) => (
                  <section key={titre} className="vp-col">
                    <p className="vp-col-t"><IconeLotbo nom={icone} taille={15} />{titre}</p>
                    {liste.map(ev => (
                      <a key={ev.id} href={'/evenement/' + ev.id} className="vp-col-l">
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img src={getEventImage(ev.image_url, ev.categorie || 'Autre')} alt="" loading="lazy" />
                        <div style={{ minWidth: 0 }}>
                          <p className="vp-col-n">{ev.titre}</p>
                          <p className="vp-col-m">{dateLongue(ev.date_debut.slice(0, 10), langue, t)}{heure(ev.heure_debut) ? ` · ${heure(ev.heure_debut)}` : ''}</p>
                          {ev.lieu && <p className="vp-col-m">{ev.lieu}</p>}
                        </div>
                      </a>
                    ))}
                  </section>
                ))}
              {proches.length > 0 && (
                <section className="vp-col">
                  <p className="vp-col-t"><IconeLotbo nom="lieu" taille={15} />{' '}{remplacer(t.procheDe, nomAffiche)}</p>
                  {proches.map(ev => (
                    <a key={ev.id} href={'/evenement/' + ev.id} className="vp-col-l">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img src={getEventImage(ev.image_url, ev.categorie || 'Autre')} alt="" loading="lazy" />
                      <div style={{ minWidth: 0 }}>
                        <p className="vp-col-n">{ev.titre}</p>
                        <p className="vp-col-m">{dateLongue(ev.date_debut.slice(0, 10), langue, t)}</p>
                        <p className="vp-col-m">{nomVilleAffiche(ev.ville, langue)} · {t.aKm.replace('{n}', formatNombre(Math.round(ev.km)))}</p>
                      </div>
                    </a>
                  ))}
                </section>
              )}
            </aside>

            <div className="vp-main">
              {numeroUn && !numeroUn.actuel && (
                <section className="vp-n1-passe">
                  <span style={{ fontSize: 'calc(24px * var(--lb-echelle, 1))' }}><IconeLotbo nom="trophee" taille={24} /></span>
                  <div>
                    <p className="vp-n1p-t">{t.aEteNumeroUn.replace('{n}', String(numeroUn.fois))}</p>
                    {numeroUn.derniere && <p className="vp-n1p-s">{t.derniereFois.replace('{date}', dateLongue(numeroUn.derniere.slice(0, 10), langue, t))}</p>}
                  </div>
                </section>
              )}
              <h2 className="vp-h">{remplacer(t.aVenirA, nomAffiche)}</h2>
              {aVenir.length === 0 ? (
                <div className="l-carte l-vagues" style={{ display: 'flex', alignItems: 'center', gap: 12, padding: '14px 16px', overflow: 'hidden' }}>
                  <Icone3D nom="calendrier" taille={44} anime />
                  <p className="vp-vide" style={{ margin: 0, fontSize: 'calc(14px * var(--lb-echelle, 1))' }}>{remplacer(t.aucunAVenir, nomAffiche)}</p>
                </div>
              ) : (
                <>
                  <div className="vp-liste">
                    {aVenir.map((ev, i) => (
                      <div key={ev.id} className={i >= NB_A_VENIR && !aVenirTous ? 'lb-apparait vp-cache-mobile' : 'lb-apparait'}>
                        <CarteEvenement ev={ev} langue={langue} t={t} />
                      </div>
                    ))}
                  </div>
                  {aVenir.length > NB_A_VENIR && (
                    <button className="vp-plus vp-plus-mobile" onClick={() => setAVenirTous(v => !v)}>
                      {aVenirTous ? t.reduire : t.voirLesAutres.replace('{n}', String(aVenir.length - NB_A_VENIR))}
                    </button>
                  )}
                </>
              )}

              {nbPasses > 0 && (
                <>
                  <button className="vp-pli" onClick={basculerPasses} aria-expanded={passesOuverts}>
                    <span>{t.evenementsPasses} · {formatNombre(nbPasses)}</span>
                    <span style={{ color: 'var(--lb-doux, #8C5A40)' }}>{passesOuverts ? '▲' : '▼'}</span>
                  </button>
                  {passesOuverts && (
                    <>
                      <div className="vp-grille">
                        {passes.map(ev => <CarteEvenement key={ev.id} ev={ev} langue={langue} t={t} passe />)}
                      </div>
                      {chargePasses && <p className="vp-vide" style={{ marginTop: 10 }}>{t.chargement}</p>}
                      {!chargePasses && passes.length < nbPasses && (
                        <button className="vp-plus" onClick={() => chargerPasses(passes.length)}>{t.voirPlus}</button>
                      )}
                    </>
                  )}
                </>
              )}
            </div>
          </div>
          </>
        )}
      </div>
      {celebrationOuverte && (
        <CarteVilleCelebration ville={ville} pays={pays} nbEvenements={numeroUn?.nb ?? nbPasses + aVenir.length}
          imageUrl={fiche?.image_url ?? null} auteur={fiche?.image_auteur ?? null} licence={fiche?.image_licence ?? null}
          onClose={() => setCelebrationOuverte(false)} />
      )}
    </div>
  )
}
