'use client'
import { useEffect, useMemo, useState } from 'react'
import { useParams } from 'next/navigation'
import { supabase } from '../../../lib/supabase'
import SuivreVilleBouton from '../../../components/SuivreVilleBouton'
import { normaliserVille } from '../../../lib/normalisation'
import { getEventImage } from '../../../lib/fallbackImages'
import { useLangue } from '../../../lib/useLangue'
import { getTraductions, type Langue } from '../../../lib/i18n'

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
}

interface PointVille {
  lieu: string | null
  pays: string | null
  latitude: number | null
  longitude: number | null
}

interface TextesVille {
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
  jours?: string[]
  mois?: string[]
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
}

/** Valeur dans la langue du visiteur, sinon français, sinon anglais */
function enLangue(v: ParLangue | null, langue: Langue): { texte: string, langue: Langue } | null {
  if (!v) return null
  for (const l of [langue, 'fr', 'en'] as Langue[]) if (v[l]) return { texte: v[l] as string, langue: l }
  return null
}

const CHAMPS = 'id, titre, date_debut, heure_debut, lieu, categorie, image_url'
const PAR_PAGE_PASSES = 12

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
        <img src={getEventImage(ev.image_url, ev.categorie || 'Autre')} alt="" loading="lazy" />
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
        <p className="vp-titre">{ev.titre}</p>
        <p className="vp-meta">
          {passe ? dateLongue(ev.date_debut, langue, t) : (ev.lieu || '')}
          {!passe && h ? `${ev.lieu ? ' · ' : ''}${h}` : ''}
          {passe && ev.lieu ? ` · ${ev.lieu}` : ''}
        </p>
      </div>
    </a>
  )
}

export default function FicheVillePage() {
  const params = useParams()
  const ville = normaliserVille(decodeURIComponent(String(params.nom || '')))
  const { langue } = useLangue()
  const t = getTraductions(langue).villePage as TextesVille

  const [aVenir, setAVenir] = useState<EvenementCarte[]>([])
  const [points, setPoints] = useState<PointVille[]>([])
  const [nbPasses, setNbPasses] = useState(0)
  const [passes, setPasses] = useState<EvenementCarte[]>([])
  const [passesOuverts, setPassesOuverts] = useState(false)
  const [chargePasses, setChargePasses] = useState(false)
  const [chargement, setChargement] = useState(true)
  const [fiches, setFiches] = useState<FicheVille[]>([])

  const aujourdhui = useMemo(() => new Date().toISOString().split('T')[0], [])

  useEffect(() => {
    if (!ville) return
    const charger = async () => {
      const [venir, pts, compte, infos] = await Promise.all([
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
          .select('pays, statut, population, population_annee, region, descriptions, extraits, liens_wikipedia, image_url, image_page, image_auteur, image_licence')
          .eq('ville', ville).neq('statut', 'introuvable').limit(5),
      ])
      setAVenir((venir.data as EvenementCarte[] | null) || [])
      setPoints((pts.data as PointVille[] | null) || [])
      setNbPasses(compte.count || 0)
      setFiches((infos.data as FicheVille[] | null) || [])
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
  const extrait = enLangue(fiche?.extraits ?? null, langue)
  const lienWiki = enLangue(fiche?.liens_wikipedia ?? null, langue)
  const regionBrute = enLangue(fiche?.region ?? null, langue)
  // Région identique au pays ou à la ville (« Mexique », « Glasgow ») : sans intérêt
  const memeNom = (a: string, b: string | null) => !!b && a.trim().toLowerCase() === b.trim().toLowerCase()
  const region = regionBrute && !memeNom(regionBrute.texte, pays) && !memeNom(regionBrute.texte, ville) ? regionBrute : null
  const description = enLangue(fiche?.descriptions ?? null, langue)
  const formatNombre = (n: number) => new Intl.NumberFormat(LOCALES[langue]).format(n)
  const nbLieux = new Set(points.map(p => (p.lieu || '').trim().toLowerCase()).filter(Boolean)).size
  const c = centre(points)
  const jeton = process.env.NEXT_PUBLIC_MAPBOX_TOKEN
  const carteUrl = c && jeton
    ? `https://api.mapbox.com/styles/v1/mapbox/streets-v12/static/pin-s+C8431A(${c.lng.toFixed(4)},${c.lat.toFixed(4)})/${c.lng.toFixed(4)},${c.lat.toFixed(4)},11,0/600x300@2x?access_token=${jeton}`
    : null
  const lienCarte = c ? `/?lat=${c.lat.toFixed(4)}&lng=${c.lng.toFixed(4)}&zoom=12` : '/'

  return (
    <div style={{ minHeight: '100vh', background: '#F7F2E8', paddingBottom: 80 }}>
      <style>{`
        .vp-wrap{max-width:1040px;margin:0 auto;padding:0 16px}
        .vp-hero{background:#1A1410;color:#F7F2E8}
        .vp-hero-in{display:grid;gap:16px;padding:22px 16px 20px;max-width:1040px;margin:0 auto}
        .vp-kick{font-size:12px;letter-spacing:.08em;color:#E8B49A;margin:0;text-transform:uppercase}
        .vp-nom{font-size:28px;font-weight:bold;margin:4px 0 14px;line-height:1.15}
        .vp-map{display:block;position:relative;border-radius:12px;overflow:hidden;background:#2E241D;height:120px}
        .vp-map img{width:100%;height:100%;object-fit:cover;display:block}
        .vp-map span{position:absolute;right:8px;bottom:8px;background:#F7F2E8;color:#C8431A;font-size:12px;font-weight:bold;padding:4px 10px;border-radius:14px}
        .vp-stats{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));background:#fff;border:1px solid #E8E0D0;border-radius:12px;margin:16px 0 0;max-width:460px}
        .vp-stat{padding:10px 6px;text-align:center}
        .vp-stat+.vp-stat{border-left:1px solid #E8E0D0}
        .vp-stat b{display:block;font-size:18px;color:#1A1410}
        .vp-stat span{font-size:12px;color:#8C5A40}
        .vp-h{font-size:17px;font-weight:bold;color:#1A1410;margin:22px 0 10px}
        .vp-liste{display:flex;gap:10px;overflow-x:auto;scroll-snap-type:x mandatory;padding-bottom:6px;margin:0 -16px;padding-left:16px;padding-right:16px}
        .vp-liste .vp-carte{flex:0 0 78%;scroll-snap-align:start}
        .vp-grille{display:grid;grid-template-columns:repeat(auto-fill,minmax(220px,1fr));gap:10px;margin-top:10px}
        .vp-carte{display:block;background:#fff;border:1px solid #E8E0D0;border-radius:12px;overflow:hidden;text-decoration:none;color:#1A1410}
        .vp-photo{position:relative;height:120px;background:#E9E1D2}
        .vp-photo img{width:100%;height:100%;object-fit:cover;display:block}
        .vp-date{position:absolute;top:8px;left:8px;background:#1A1410;color:#F7F2E8;border-radius:8px;padding:4px 8px;text-align:center;font-size:10px;line-height:1.2}
        .vp-date b{display:block;font-size:17px}
        .vp-corps{padding:10px 12px 12px}
        .vp-cat{display:inline-block;background:#F3E3D6;color:#8C3A18;font-size:11px;font-weight:bold;padding:2px 8px;border-radius:10px;margin-bottom:6px}
        .vp-titre{font-size:14px;font-weight:bold;margin:0 0 4px;line-height:1.3}
        .vp-meta{font-size:12px;color:#8C5A40;margin:0}
        .vp-passe{background:#FBF8F2}
        .vp-passe .vp-photo{height:90px}
        .vp-passe .vp-photo img{filter:saturate(.6)}
        .vp-passe .vp-titre{color:#5C4A3E}
        .vp-pli{display:flex;justify-content:space-between;align-items:center;width:100%;background:#fff;border:1px solid #E8E0D0;border-radius:12px;padding:12px 14px;font-size:14px;font-weight:bold;color:#1A1410;cursor:pointer;margin-top:24px}
        .vp-plus{display:block;margin:14px auto 0;background:transparent;border:1px solid #C8431A;color:#C8431A;border-radius:20px;padding:9px 20px;font-size:13px;font-weight:bold;cursor:pointer}
        .vp-vide{color:#8C5A40;font-size:13px}
        .vp-desc{font-size:14px;color:#F1E6D6;margin:-6px 0 14px;max-width:520px}
        .vp-credit{max-width:1040px;margin:0 auto;padding:0 16px 8px;font-size:11px;color:#D9C9B0}
        .vp-credit a{color:#F1E6D6}
        .vp-fiche-chiffres{display:flex;flex-wrap:wrap;gap:6px 16px;align-items:baseline;font-size:13px;color:#3A2E26;margin-top:10px}
        .vp-source{font-size:11px;color:#A08670}
        .vp-decouvrir{background:#fff;border:1px solid #E8E0D0;border-radius:12px;padding:16px;margin-top:24px}
        .vp-extrait{font-size:14px;line-height:1.6;color:#3A2E26;margin:0}
        .vp-wiki{display:inline-block;margin-top:12px;background:#1A1410;color:#F7F2E8;border-radius:20px;padding:8px 16px;font-size:13px;font-weight:bold;text-decoration:none}
        @media (min-width:768px){
          .vp-hero-in{grid-template-columns:minmax(0,1fr) 280px;align-items:center;padding:28px 16px}
          .vp-nom{font-size:36px}
          .vp-map{height:150px}
          .vp-liste{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));overflow:visible;margin:0;padding:0}
          .vp-liste .vp-carte{flex:none}
        }
      `}</style>

      <div className="vp-hero" style={fiche?.image_url ? {
        backgroundImage: `linear-gradient(rgba(26,20,16,.62), rgba(26,20,16,.78)), url(${fiche.image_url})`,
        backgroundSize: 'cover', backgroundPosition: 'center',
      } : undefined}>
        <div className="vp-hero-in">
          <div>
            {pays && <p className="vp-kick">{pays}</p>}
            <h1 className="vp-nom">{ville}</h1>
            {description && <p className="vp-desc">{description.texte}</p>}
            <SuivreVilleBouton ville={ville} pays={pays} variante="pilule"
              libelles={{ suivre: t.suivre, suivie: t.suivie }} />
          </div>
          {carteUrl && (
            <a href={lienCarte} className="vp-map" aria-label={t.voirCarte}>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={carteUrl} alt="" loading="lazy" />
              <span>{t.voirCarte} →</span>
            </a>
          )}
        </div>
        {fiche?.image_url && (
          <p className="vp-credit">
            📷 {t.creditPhoto} : {fiche.image_auteur ? `${fiche.image_auteur} · ` : ''}{fiche.image_licence} ·{' '}
            <a href={fiche.image_page || 'https://commons.wikimedia.org'} target="_blank" rel="noopener noreferrer">Wikimedia Commons</a>
          </p>
        )}
      </div>

      <div className="vp-wrap">
        {chargement ? (
          <p className="vp-vide" style={{ marginTop: 20 }}>{t.chargement}</p>
        ) : (
          <>
            <div className="vp-stats">
              <div className="vp-stat"><b>{aVenir.length}</b><span>{t.aVenir}</span></div>
              <div className="vp-stat"><b>{nbPasses}</b><span>{t.passes}</span></div>
              <div className="vp-stat"><b>{nbLieux}</b><span>{t.lieux}</span></div>
            </div>
            {(fiche?.population || region) && (
              <div className="vp-fiche-chiffres">
                {fiche?.population ? (
                  <span><b>{formatNombre(fiche.population)}</b> {t.habitants.toLowerCase()}{fiche.population_annee ? ` (${fiche.population_annee})` : ''}</span>
                ) : null}
                {region && <span>{t.region} : <b>{region.texte}</b></span>}
                <span className="vp-source">{t.sourceDonnees}</span>
              </div>
            )}

            <h2 className="vp-h">{remplacer(t.aVenirA, ville)}</h2>
            {aVenir.length === 0 ? (
              <p className="vp-vide">{remplacer(t.aucunAVenir, ville)}</p>
            ) : (
              <div className="vp-liste">
                {aVenir.map(ev => <CarteEvenement key={ev.id} ev={ev} langue={langue} t={t} />)}
              </div>
            )}

            {extrait && (
              <section className="vp-decouvrir" lang={extrait.langue}>
                <h2 className="vp-h" style={{ marginTop: 0 }}>{remplacer(t.decouvrir, ville)}</h2>
                <p className="vp-extrait">{extrait.texte}</p>
                {lienWiki && (
                  <a className="vp-wiki" href={lienWiki.texte} target="_blank" rel="noopener noreferrer">{t.enSavoirPlus} →</a>
                )}
                <p className="vp-source" style={{ marginTop: 8 }}>{t.creditTexte}</p>
              </section>
            )}

            {nbPasses > 0 && (
              <>
                <button className="vp-pli" onClick={basculerPasses} aria-expanded={passesOuverts}>
                  <span>{t.evenementsPasses} · {nbPasses}</span>
                  <span style={{ color: '#8C5A40' }}>{passesOuverts ? '▲' : '▼'}</span>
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
          </>
        )}
      </div>
    </div>
  )
}
