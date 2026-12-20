'use client'

import { useState, useRef, useEffect, useCallback, useMemo, Suspense } from 'react'
import { useSearchParams } from 'next/navigation'
import { supabase } from '../../lib/supabase'
import { normaliserVille, normaliserPays, codeVersNomPays, nomVersCodePays } from '../../lib/normalisation'
import ChoixPointFocal from '../../components/ChoixPointFocal'
import { Icone } from '../../components/IconesEvenement'
import { FUSEAUX_PAR_REGION, REGIONS } from '../../lib/fuseauxEtCategories'
import { track } from '../../lib/amplitude'
import { type Langue, getTraductions } from '../../lib/i18n'
import { useLangue } from '../../lib/useLangue'
import { EVENT_TYPES } from '../../lib/typesEvenement'

import dynamicImport from 'next/dynamic'
const CarteBadge = dynamicImport(() => import('../../components/CarteBadge'), { ssr: false })
import { attributerPoints } from '../../lib/points'
import CarteInteractive, { Coords } from '../components/CarteInteractive'
import { BADGES_CONTRIBUTEUR, BADGES_ORGANISATEUR, getProchainBadge } from '../../lib/badges'
import { jouerBipLoyita } from '../../lib/sonLoyita'
import { lancerConfettis } from '../../lib/confettis'
import Icone3D from '../../components/Icone3D'
import { ouvrirChatLoyita } from '../../lib/celebrerAction'
import { useLoyitaEtatVide } from '../../lib/contexteLoyitaEtatVide'
import { texteAvecLimiteScan } from '../../lib/limiteScan'
import { envolerMascotte } from '../../lib/mascotteVol'
import MedailleVillesOuvertes from '../../components/MedailleVillesOuvertes'
import { POINTS_VILLE_OUVERTE } from '../../lib/villesOuvertes'

// ── Système de badges ─────────────────────────────────────────────────────────
const BADGE_PIONEER_SCAN: Badge = { id: 'pioneer_scan', emoji: '📸', label: 'Pioneer Scan & Publie', seuil: 0, desc: '1er scan publié' }

type Badge = { id: string; emoji: string; label: string; seuil: number; desc: string }

function getBadgeActuel(nb: number, badges: Badge[]): Badge | null {
  const obtenus = badges.filter(b => nb >= b.seuil)
  return obtenus[obtenus.length - 1] || null
}

function detecterNouveauBadge(avant: number, apres: number, badges: Badge[]): Badge | null {
  const badgeAvant = getBadgeActuel(avant, badges)
  const badgeApres = getBadgeActuel(apres, badges)
  if (!badgeApres) return null
  if (!badgeAvant) return badgeApres
  if (badgeApres.id !== badgeAvant.id) return badgeApres
  return null
}

// ── Types ─────────────────────────────────────────────────────────────────────

const PAYS_VERS_FUSEAU: Record<string, string> = {
  // — Amériques — (EN + FR accentué/non-accentué)
  'Haiti': 'America/Port-au-Prince', 'Haïti': 'America/Port-au-Prince',
  'Guadeloupe': 'America/Guadeloupe', 'Martinique': 'America/Guadeloupe',
  'Dominican Republic': 'America/Santo_Domingo', 'République Dominicaine': 'America/Santo_Domingo', 'République dominicaine': 'America/Santo_Domingo',
  'Jamaica': 'America/Jamaica', 'Jamaïque': 'America/Jamaica',
  'Cuba': 'America/Havana',
  'Puerto Rico': 'America/Puerto_Rico', 'Porto Rico': 'America/Puerto_Rico',
  'Mexico': 'America/Mexico_City', 'Mexique': 'America/Mexico_City',
  'Colombia': 'America/Bogota', 'Colombie': 'America/Bogota',
  'Peru': 'America/Lima', 'Pérou': 'America/Lima',
  'Chile': 'America/Santiago', 'Chili': 'America/Santiago',
  'Argentina': 'America/Argentina/Buenos_Aires', 'Argentine': 'America/Argentina/Buenos_Aires',
  'Brazil': 'America/Sao_Paulo', 'Brésil': 'America/Sao_Paulo',
  'Bahamas': 'America/Nassau', 'The Bahamas': 'America/Nassau',
  'Trinidad and Tobago': 'America/Port_of_Spain', 'Trinité-et-Tobago': 'America/Port_of_Spain',
  'Barbados': 'America/Port_of_Spain', 'Barbade': 'America/Port_of_Spain',
  'Antigua and Barbuda': 'America/Port_of_Spain', 'Antigua-et-Barbuda': 'America/Port_of_Spain',
  'Dominica': 'America/Port_of_Spain', 'Dominique': 'America/Port_of_Spain',
  'Saint Lucia': 'America/Port_of_Spain', 'Sainte-Lucie': 'America/Port_of_Spain',
  'Saint Vincent and the Grenadines': 'America/Port_of_Spain', 'Saint-Vincent-et-les-Grenadines': 'America/Port_of_Spain',
  'Grenada': 'America/Port_of_Spain', 'Grenade': 'America/Port_of_Spain',
  'Saint Kitts and Nevis': 'America/Port_of_Spain', 'Saint-Kitts-et-Nevis': 'America/Port_of_Spain',
  'Venezuela': 'America/Caracas',
  'Guyana': 'America/Guyana',
  'Suriname': 'America/Paramaribo',
  'Paraguay': 'America/Asuncion',
  'Uruguay': 'America/Montevideo',
  'Ecuador': 'America/Guayaquil', 'Équateur': 'America/Guayaquil',
  'Panama': 'America/Panama',
  'Guatemala': 'America/Guatemala',
  'Belize': 'America/Guatemala',
  'El Salvador': 'America/Guatemala', 'Salvador': 'America/Guatemala',
  'Honduras': 'America/Tegucigalpa',
  'Nicaragua': 'America/Managua',
  'Costa Rica': 'America/Costa_Rica',
  'Bolivia': 'America/La_Paz', 'Bolivie': 'America/La_Paz',

  // — Europe — (EN + FR accentué/non-accentué)
  'United Kingdom': 'Europe/London', 'Royaume-Uni': 'Europe/London',
  'Ireland': 'Europe/Dublin', 'Irlande': 'Europe/Dublin',
  'Iceland': 'Atlantic/Reykjavik', 'Islande': 'Atlantic/Reykjavik',
  'France': 'Europe/Paris',
  'Belgium': 'Europe/Paris', 'Belgique': 'Europe/Paris',
  'Switzerland': 'Europe/Paris', 'Suisse': 'Europe/Paris',
  'Monaco': 'Europe/Paris',
  'Andorra': 'Europe/Paris', 'Andorre': 'Europe/Paris',
  'Luxembourg': 'Europe/Paris',
  'Germany': 'Europe/Berlin', 'Allemagne': 'Europe/Berlin',
  'Netherlands': 'Europe/Berlin', 'Pays-Bas': 'Europe/Berlin',
  'Italy': 'Europe/Berlin', 'Italie': 'Europe/Berlin',
  'Austria': 'Europe/Berlin', 'Autriche': 'Europe/Berlin',
  'Denmark': 'Europe/Berlin', 'Danemark': 'Europe/Berlin',
  'Norway': 'Europe/Berlin', 'Norvège': 'Europe/Berlin',
  'Czech Republic': 'Europe/Berlin', 'Czechia': 'Europe/Berlin', 'République tchèque': 'Europe/Berlin', 'Tchéquie': 'Europe/Berlin',
  'Slovakia': 'Europe/Berlin', 'Slovaquie': 'Europe/Berlin',
  'Hungary': 'Europe/Berlin', 'Hongrie': 'Europe/Berlin',
  'Croatia': 'Europe/Berlin', 'Croatie': 'Europe/Berlin',
  'Slovenia': 'Europe/Berlin', 'Slovénie': 'Europe/Berlin',
  'Serbia': 'Europe/Berlin', 'Serbie': 'Europe/Berlin',
  'Bosnia and Herzegovina': 'Europe/Berlin', 'Bosnie-Herzégovine': 'Europe/Berlin',
  'North Macedonia': 'Europe/Berlin', 'Macédoine du Nord': 'Europe/Berlin',
  'Albania': 'Europe/Berlin', 'Albanie': 'Europe/Berlin',
  'Malta': 'Europe/Berlin', 'Malte': 'Europe/Berlin',
  'San Marino': 'Europe/Berlin', 'Saint-Marin': 'Europe/Berlin',
  'Vatican City': 'Europe/Berlin', 'Vatican': 'Europe/Berlin',
  'Liechtenstein': 'Europe/Berlin',
  'Sweden': 'Europe/Stockholm', 'Suède': 'Europe/Stockholm',
  'Poland': 'Europe/Warsaw', 'Pologne': 'Europe/Warsaw',
  'Spain': 'Europe/Madrid', 'Espagne': 'Europe/Madrid',
  'Portugal': 'Europe/Lisbon',
  'Russia': 'Europe/Moscow', 'Russie': 'Europe/Moscow',
  'Belarus': 'Europe/Moscow', 'Biélorussie': 'Europe/Moscow',
  'Turkey': 'Europe/Istanbul', 'Turquie': 'Europe/Istanbul',
  'Greece': 'Europe/Athens', 'Grèce': 'Europe/Athens',
  'Romania': 'Europe/Bucharest', 'Roumanie': 'Europe/Bucharest',
  'Bulgaria': 'Europe/Bucharest', 'Bulgarie': 'Europe/Bucharest',
  'Finland': 'Europe/Helsinki', 'Finlande': 'Europe/Helsinki',
  'Ukraine': 'Europe/Kyiv',
  'Lithuania': 'Europe/Vilnius', 'Lituanie': 'Europe/Vilnius',
  'Latvia': 'Europe/Vilnius', 'Lettonie': 'Europe/Vilnius',
  'Estonia': 'Europe/Vilnius', 'Estonie': 'Europe/Vilnius',

  // — Afrique — (EN + FR accentué/non-accentué)
  "Côte d'Ivoire": 'Africa/Abidjan', 'Ivory Coast': 'Africa/Abidjan',
  'Senegal': 'Africa/Abidjan', 'Sénégal': 'Africa/Abidjan',
  'Mali': 'Africa/Abidjan', 'Burkina Faso': 'Africa/Abidjan',
  'Guinea': 'Africa/Abidjan', 'Guinée': 'Africa/Abidjan',
  'Guinea-Bissau': 'Africa/Abidjan', 'Guinée-Bissau': 'Africa/Abidjan',
  'Sierra Leone': 'Africa/Abidjan', 'Liberia': 'Africa/Abidjan',
  'Gambia': 'Africa/Abidjan', 'Gambie': 'Africa/Abidjan',
  'Mauritania': 'Africa/Abidjan', 'Mauritanie': 'Africa/Abidjan',
  'Togo': 'Africa/Abidjan',
  'Ghana': 'Africa/Accra',
  'Nigeria': 'Africa/Lagos',
  'Cameroon': 'Africa/Lagos', 'Cameroun': 'Africa/Lagos',
  'Gabon': 'Africa/Lagos',
  'Chad': 'Africa/Lagos', 'Tchad': 'Africa/Lagos',
  'Central African Republic': 'Africa/Lagos', 'République centrafricaine': 'Africa/Lagos',
  'Republic of the Congo': 'Africa/Lagos', 'Congo': 'Africa/Lagos', 'Congo-Brazzaville': 'Africa/Lagos',
  'Equatorial Guinea': 'Africa/Lagos', 'Guinée équatoriale': 'Africa/Lagos',
  'Niger': 'Africa/Lagos',
  'Benin': 'Africa/Lagos', 'Bénin': 'Africa/Lagos',
  'Angola': 'Africa/Luanda',
  'Tunisia': 'Africa/Tunis', 'Tunisie': 'Africa/Tunis',
  'Algeria': 'Africa/Tunis', 'Algérie': 'Africa/Tunis',
  'Libya': 'Africa/Tunis', 'Libye': 'Africa/Tunis',
  'Democratic Republic of the Congo': 'Africa/Kinshasa', 'DR Congo': 'Africa/Kinshasa', 'Congo (RDC)': 'Africa/Kinshasa', 'République démocratique du Congo': 'Africa/Kinshasa',
  'Kenya': 'Africa/Nairobi',
  'Ethiopia': 'Africa/Nairobi', 'Éthiopie': 'Africa/Nairobi',
  'Tanzania': 'Africa/Nairobi', 'Tanzanie': 'Africa/Nairobi',
  'Uganda': 'Africa/Nairobi', 'Ouganda': 'Africa/Nairobi',
  'South Sudan': 'Africa/Nairobi', 'Soudan du Sud': 'Africa/Nairobi',
  'Madagascar': 'Africa/Nairobi',
  'Comoros': 'Africa/Nairobi', 'Comores': 'Africa/Nairobi',
  'Rwanda': 'Africa/Kigali', 'Burundi': 'Africa/Kigali',
  'Somalia': 'Africa/Mogadishu', 'Somalie': 'Africa/Mogadishu',
  'Djibouti': 'Africa/Mogadishu',
  'Eritrea': 'Africa/Mogadishu', 'Érythrée': 'Africa/Mogadishu',
  'Morocco': 'Africa/Casablanca', 'Maroc': 'Africa/Casablanca',
  'Egypt': 'Africa/Cairo', 'Égypte': 'Africa/Cairo',
  'Sudan': 'Africa/Khartoum', 'Soudan': 'Africa/Khartoum',
  'South Africa': 'Africa/Johannesburg', 'Afrique du Sud': 'Africa/Johannesburg',
  'Zimbabwe': 'Africa/Johannesburg', 'Botswana': 'Africa/Johannesburg',
  'Lesotho': 'Africa/Johannesburg',
  'Eswatini': 'Africa/Johannesburg', 'Swaziland': 'Africa/Johannesburg',
  'Mozambique': 'Africa/Maputo',
  'Zambia': 'Africa/Maputo', 'Zambie': 'Africa/Maputo',
  'Malawi': 'Africa/Maputo',
  'Namibia': 'Africa/Windhoek', 'Namibie': 'Africa/Windhoek',
  'Reunion': 'Indian/Reunion', 'Réunion': 'Indian/Reunion',
  'Mauritius': 'Indian/Reunion', 'Maurice': 'Indian/Reunion',
  'Seychelles': 'Indian/Reunion',

  // — Asie — (EN + FR accentué/non-accentué)
  'Lebanon': 'Asia/Beirut', 'Liban': 'Asia/Beirut',
  'Jordan': 'Asia/Amman', 'Jordanie': 'Asia/Amman',
  'Syria': 'Asia/Amman', 'Syrie': 'Asia/Amman',
  'Israel': 'Asia/Jerusalem', 'Israël': 'Asia/Jerusalem',
  'Palestine': 'Asia/Jerusalem',
  'Cyprus': 'Asia/Nicosia', 'Chypre': 'Asia/Nicosia',
  'Iraq': 'Asia/Baghdad', 'Irak': 'Asia/Baghdad',
  'Saudi Arabia': 'Asia/Riyadh', 'Arabie saoudite': 'Asia/Riyadh',
  'Kuwait': 'Asia/Riyadh', 'Koweït': 'Asia/Riyadh',
  'Yemen': 'Asia/Riyadh', 'Yémen': 'Asia/Riyadh',
  'Qatar': 'Asia/Qatar',
  'Bahrain': 'Asia/Qatar', 'Bahreïn': 'Asia/Qatar',
  'United Arab Emirates': 'Asia/Dubai', 'Émirats arabes unis': 'Asia/Dubai',
  'Oman': 'Asia/Dubai',
  'Iran': 'Asia/Tehran',
  'Afghanistan': 'Asia/Kabul',
  'Pakistan': 'Asia/Karachi',
  'Maldives': 'Asia/Karachi',
  'Uzbekistan': 'Asia/Tashkent', 'Ouzbékistan': 'Asia/Tashkent',
  'Tajikistan': 'Asia/Tashkent', 'Tadjikistan': 'Asia/Tashkent',
  'Turkmenistan': 'Asia/Tashkent', 'Turkménistan': 'Asia/Tashkent',
  'Kyrgyzstan': 'Asia/Almaty', 'Kirghizistan': 'Asia/Almaty',
  'Kazakhstan': 'Asia/Almaty',
  'India': 'Asia/Kolkata', 'Inde': 'Asia/Kolkata',
  'Sri Lanka': 'Asia/Kolkata',
  'Nepal': 'Asia/Kathmandu', 'Népal': 'Asia/Kathmandu',
  'Bangladesh': 'Asia/Dhaka',
  'Bhutan': 'Asia/Dhaka', 'Bhoutan': 'Asia/Dhaka',
  'Myanmar': 'Asia/Yangon', 'Burma': 'Asia/Yangon', 'Birmanie': 'Asia/Yangon',
  'Thailand': 'Asia/Bangkok', 'Thaïlande': 'Asia/Bangkok',
  'Vietnam': 'Asia/Bangkok', 'Viêt Nam': 'Asia/Bangkok',
  'Cambodia': 'Asia/Bangkok', 'Cambodge': 'Asia/Bangkok',
  'Laos': 'Asia/Bangkok',
  'Singapore': 'Asia/Singapore', 'Singapour': 'Asia/Singapore',
  'Malaysia': 'Asia/Singapore', 'Malaisie': 'Asia/Singapore',
  'Philippines': 'Asia/Singapore',
  'Brunei': 'Asia/Singapore',
  'Indonesia': 'Asia/Jakarta', 'Indonésie': 'Asia/Jakarta',
  'China': 'Asia/Shanghai', 'Chine': 'Asia/Shanghai',
  'Hong Kong': 'Asia/Shanghai',
  'Taiwan': 'Asia/Shanghai', 'Taïwan': 'Asia/Shanghai',
  'Mongolia': 'Asia/Ulaanbaatar', 'Mongolie': 'Asia/Ulaanbaatar',
  'South Korea': 'Asia/Seoul', 'Corée du Sud': 'Asia/Seoul',
  'North Korea': 'Asia/Seoul', 'Corée du Nord': 'Asia/Seoul',
  'Japan': 'Asia/Tokyo', 'Japon': 'Asia/Tokyo',
  'Azerbaijan': 'Asia/Baku', 'Azerbaïdjan': 'Asia/Baku',
  'Georgia': 'Asia/Baku', 'Géorgie': 'Asia/Baku',
  'Armenia': 'Asia/Baku', 'Arménie': 'Asia/Baku',

  // — Océanie — (EN + FR accentué/non-accentué)
  'New Zealand': 'Pacific/Auckland', 'Nouvelle-Zélande': 'Pacific/Auckland',
  'Fiji': 'Pacific/Fiji', 'Fidji': 'Pacific/Fiji',
  'Papua New Guinea': 'Pacific/Port_Moresby', 'Papouasie-Nouvelle-Guinée': 'Pacific/Port_Moresby',
  'Solomon Islands': 'Pacific/Port_Moresby', 'Îles Salomon': 'Pacific/Port_Moresby',
}

const VISIBILITES = [
  { value: 'public',  label: 'Public',  description: 'Visible sur la carte pour tout le monde',                        color: 'var(--lb-doux, #8C5A40)', bg: 'rgba(140,90,64,0.12)',  border: 'rgba(140,90,64,0.4)'  },
  { value: 'discret', label: 'Discret', description: 'Pin visible sur la carte — adresse révélée avec un code',       color: '#D4A820', bg: 'rgba(212,168,32,0.12)', border: 'rgba(212,168,32,0.4)' },
  { value: 'prive',   label: 'Privé',   description: 'Invisible sur la carte — accessible uniquement via lien secret', color: 'var(--lb-accent, #C8431A)', bg: 'color-mix(in srgb, var(--lb-accent, #C8431A) 12%, transparent)',  border: 'color-mix(in srgb, var(--lb-accent, #C8431A) 40%, transparent)'  },
]

const CATEGORIE_MAP: Record<string, string> = {
  'concert': 'Concert / Spectacle', 'spectacle': 'Concert / Spectacle',
  'festival': 'Festival', 'fête': 'Festival', 'fete': 'Festival',
  'conférence': 'Conférence / Sommet', 'conference': 'Conférence / Sommet', 'sommet': 'Conférence / Sommet',
  'exposition': 'Foire / Exposition', 'expo': 'Foire / Exposition', 'foire': 'Foire / Exposition',
  'formation': 'Formation / Séminaire', 'séminaire': 'Formation / Séminaire', 'seminaire': 'Formation / Séminaire',
  'tournoi': 'Tournoi / Compétition', 'compétition': 'Tournoi / Compétition', 'sport': 'Tournoi / Compétition',
  'culte': 'Culte / Cérémonie religieuse', 'messe': 'Culte / Cérémonie religieuse', 'église': 'Culte / Cérémonie religieuse',
  'assemblée': 'Assemblée / Réunion', 'réunion': 'Assemblée / Réunion',
  'inauguration': 'Inauguration / Lancement', 'lancement': 'Inauguration / Lancement',
  'communautaire': 'Célébration communautaire', 'célébration': 'Célébration communautaire',
}

// Sélecteurs heures / minutes : partagent la largeur à parts égales, marge intérieure réduite
// pour rester lisibles à 375 px ; 16 px évite le zoom automatique d'iOS au toucher
const selectHeureStyle = {
  background: 'var(--lb-surface, #FFFFFF)', border: '1px solid var(--lb-bord, #E8E0D0)', borderRadius: 'calc(10px * var(--lb-rayon, 1))',
  padding: '12px 10px', color: 'var(--lb-texte, #1A1410)', fontSize: 'calc(16px * var(--lb-echelle, 1))', outline: 'none',
  flex: 1, minWidth: 0, colorScheme: 'light' as const,
}

const inputStyle = {
  background: 'var(--lb-surface, #FFFFFF)', border: '1px solid var(--lb-bord, #E8E0D0)', borderRadius: 'calc(10px * var(--lb-rayon, 1))',
  padding: '12px 16px', color: 'var(--lb-texte, #1A1410)', fontSize: 'calc(14px * var(--lb-echelle, 1))', outline: 'none',
  width: '100%', colorScheme: 'light' as const,
}
const labelStyle = { color: 'var(--lb-doux, #8C5A40)', fontSize: 'calc(12px * var(--lb-echelle, 1))', marginBottom: 4 }

interface EventTheme {
  id: number
  nom: string
  icone: string | null
  parent_id: number | null
}

interface Suggestion {
  place_name: string
  center: [number, number]
  text: string
  context?: { id: string; text: string }[]
  place_id?: string
  _osm_lat?: string
  _osm_lon?: string
}

interface UnsplashPhoto {
  url: string
  thumb: string
  author: string
  authorLink: string
}

interface SuccesData {
  lienSecret?: string
  codeAcces?: string
  visibilite?: string
  role?: string
  nbContributions?: number
  evenementId?: string
  nouveauBadge?: Badge
  premierEnVille?: { ville: string; nb: number }
}

interface ScanEvent {
  titre: string | null
  organisateur: string | null
  date_debut: string | null
  date_fin: string | null
  heure_debut: string | null
  heure_fin: string | null
  lieu: string | null
  adresse: string | null
  ville: string | null
  pays: string | null
  description: string | null
  categorie: string | null
  prix: 'gratuit' | 'payant' | null
  lien_officiel: string | null
  est_recurrent: boolean
  type_recurrence: string | null
  jours_semaine: string[] | null
}

// ── Confetti ──────────────────────────────────────────────────────────────────
// ── Popup badge ───────────────────────────────────────────────────────────────
function PopupBadge({ badge, nbContributions, role, onContinuer, onCreerCarte, t }: {
  badge: Badge; nbContributions: number; role: string; onContinuer: () => void; onCreerCarte: () => void; t: any
})
{
  const isContrib = role === 'contributeur'

  useEffect(() => {
    jouerBipLoyita()
    lancerConfettis()
  }, [])

  return (
    <>
      <div style={{ position: 'fixed', inset: 0, zIndex: 1000, background: 'rgba(26,20,16,0.92)', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '24px 16px' }}>
        <style>{`
          @keyframes popIn     { from { transform: scale(0.7); opacity: 0 } to { transform: scale(1); opacity: 1 } }
          @keyframes badgePulse { 0%,100% { transform: scale(1) rotate(-3deg) } 50% { transform: scale(1.08) rotate(3deg) } }
        `}</style>
        <div style={{ background: '#1A1410', border: '1px solid rgba(212,168,32,0.4)', borderRadius: 'calc(24px * var(--lb-rayon, 1))', padding: '40px 32px', maxWidth: 380, width: '100%', textAlign: 'center', animation: 'popIn 0.4s cubic-bezier(0.175,0.885,0.32,1.275)', boxShadow: '0 0 60px rgba(212,168,32,0.15)' }}>
          <div style={{ position: 'relative', display: 'inline-block', marginBottom: 16 }}>
            <Icone3D nom="etoile" taille={96} anime />
            <span style={{ position: 'absolute', right: -6, bottom: -2, width: 40, height: 40, borderRadius: '50%', background: 'var(--lb-fond, #F7F2E8)', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 'calc(22px * var(--lb-echelle, 1))', boxShadow: '0 4px 12px rgba(0,0,0,.3)' }}>{badge.emoji}</span>
          </div>
          <p style={{ color: '#D4A820', fontSize: 'calc(12px * var(--lb-echelle, 1))', fontWeight: 'bold', textTransform: 'uppercase', letterSpacing: '0.12em', marginBottom: 8 }}><Icone nom="badge" taille={15} />{' '}{t.ajouter.popupBadge.titre}</p>
          <h2 style={{ color: '#F7F2E8', fontSize: 'calc(26px * var(--lb-echelle, 1))', fontWeight: 'bold', fontFamily: 'serif', fontStyle: 'italic', marginBottom: 8 }}>{t.profil.badges[isContrib ? 'contributeur' : 'organisateur'][badge.id]?.label ?? badge.label}</h2>
          <p style={{ color: 'var(--lb-doux, #8C5A40)', fontSize: 'calc(14px * var(--lb-echelle, 1))', lineHeight: 1.6, marginBottom: 24 }}>
            {(isContrib ? t.ajouter.popupBadge.felicitationsContrib : t.ajouter.popupBadge.felicitationsOrga).replace('{n}', String(nbContributions))}
          </p>
          <div style={{ display: 'flex', justifyContent: 'center', marginBottom: 28 }}>
            <span style={{ background: 'rgba(212,168,32,0.15)', border: '1px solid rgba(212,168,32,0.4)', color: '#D4A820', padding: '6px 18px', borderRadius: 999, fontSize: 'calc(13px * var(--lb-echelle, 1))', fontWeight: 'bold' }}>
              {badge.emoji} {t.profil.badges[isContrib ? 'contributeur' : 'organisateur'][badge.id]?.label ?? badge.label} · {t.profil.badges[isContrib ? 'contributeur' : 'organisateur'][badge.id]?.desc ?? badge.desc}
            </span>
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            <button onClick={onContinuer} style={{ background: 'var(--lb-accent, #C8431A)', color: '#F7F2E8', border: 'none', borderRadius: 'calc(12px * var(--lb-rayon, 1))', padding: '14px', fontSize: 'calc(14px * var(--lb-echelle, 1))', fontWeight: 'bold', cursor: 'pointer', width: '100%' }}>{t.ajouter.popupBadge.voirMesBadges}</button>
            <button onClick={onCreerCarte} style={{ background: 'rgba(247,242,232,0.1)', color: '#F7F2E8', border: '1px solid rgba(247,242,232,0.2)', borderRadius: 'calc(12px * var(--lb-rayon, 1))', padding: '11px', fontSize: 'calc(13px * var(--lb-echelle, 1))', fontWeight: 'bold', cursor: 'pointer', width: '100%', marginTop: 8 }}><Icone nom="art" taille={15} />{' '}{t.ajouter.popupBadge.creerCarteBadge}</button>
            <button onClick={() => { onContinuer(); ouvrirChatLoyita('Félicite-moi pour mon nouveau badge et donne-moi des idées pour mon prochain événement !') }} style={{ background: 'color-mix(in srgb, var(--lb-accent, #C8431A) 15%, transparent)', color: 'var(--lb-accent, #C8431A)', border: '1px solid color-mix(in srgb, var(--lb-accent, #C8431A) 30%, transparent)', borderRadius: 'calc(12px * var(--lb-rayon, 1))', padding: '11px', fontSize: 'calc(13px * var(--lb-echelle, 1))', fontWeight: 'bold', cursor: 'pointer', width: '100%', marginTop: 8 }}><Icone nom="commentaire" taille={15} />{' '}{t.ajouter.popupBadge.demanderLoyita ?? "Demander des idées à l'assistant LOTBO"}</button>
            <button onClick={onContinuer} style={{ background: 'transparent', color: 'var(--lb-doux, #8C5A40)', border: 'none', fontSize: 'calc(13px * var(--lb-echelle, 1))', cursor: 'pointer', padding: '6px' }}>{t.ajouter.popupBadge.continuer}</button>
          </div>
        </div>
      </div>
    </>
  )
}

// ── F10 — Bloc incitatif image ────────────────────────────────────────────────
function BlocIncitatiImage({
  t,
  titre,
  categorie,
  theme,
  onSelectUnsplash,
  onOwnImage,
  onSkip,
  imageDejaSelectionnee,
}: {
  t: Record<string, string>
  titre: string
  categorie: string
  theme: string | null
  onSelectUnsplash: (photo: UnsplashPhoto) => void
  onOwnImage: () => void
  onSkip: () => void
  imageDejaSelectionnee: boolean
}) {
  const [photos, setPhotos]         = useState<UnsplashPhoto[]>([])
  const [loading, setLoading]       = useState(false)
  const [selected, setSelected]     = useState<string | null>(null)

  const charger = useCallback(async () => {
    if (!categorie && !titre) return
    setLoading(true)
    try {
      const q   = encodeURIComponent(titre.slice(0, 40))
      const cat = encodeURIComponent(categorie)
      const themeParam = theme ? `&theme=${encodeURIComponent(theme)}` : ''
      const res = await fetch(`/api/unsplash?q=${q}&categorie=${cat}${themeParam}&count=3`)
      const data = await res.json()
      setPhotos(data.photos || [])
    } catch {
      setPhotos([])
    }
    setLoading(false)
  }, [titre, categorie, theme])

  useEffect(() => { charger() }, [charger])

  if (imageDejaSelectionnee) return null

  return (
    <div style={{
      background: 'linear-gradient(135deg, color-mix(in srgb, var(--lb-accent, #C8431A) 6%, transparent) 0%, rgba(212,168,32,0.06) 100%)',
      border: '1px solid color-mix(in srgb, var(--lb-accent, #C8431A) 25%, transparent)',
      borderRadius: 'calc(14px * var(--lb-rayon, 1))',
      padding: '20px 18px',
      marginTop: 4,
    }}>
      <div style={{ display: 'flex', gap: 10, alignItems: 'flex-start', marginBottom: 14 }}>
        <span style={{ fontSize: 'calc(24px * var(--lb-echelle, 1))', flexShrink: 0 }}><Icone nom="carte" taille={24} /></span>
        <div>
          <p style={{ color: 'var(--lb-texte, #1A1410)', fontSize: 'calc(14px * var(--lb-echelle, 1))', fontWeight: 'bold', lineHeight: 1.4, marginBottom: 3 }}>
            {t.titre}
          </p>
          <p style={{ color: 'var(--lb-doux, #8C5A40)', fontSize: 'calc(12px * var(--lb-echelle, 1))', lineHeight: 1.4 }}>
            {t.stat}
          </p>
        </div>
      </div>

      <p style={{ color: 'var(--lb-doux, #8C5A40)', fontSize: 'calc(12px * var(--lb-echelle, 1))', marginBottom: 10, fontWeight: 'bold', textTransform: 'uppercase', letterSpacing: '0.05em' }}>
        {t.suggestions}
      </p>

      {loading ? (
        <p style={{ color: 'var(--lb-doux, #8C5A40)', fontSize: 'calc(12px * var(--lb-echelle, 1))', textAlign: 'center', padding: '16px 0' }}>{t.chargement}</p>
      ) : (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 8, marginBottom: 14 }}>
          {photos.map((photo, i) => (
            <button
              key={i}
              type="button"
              onClick={() => {
                setSelected(photo.url)
                onSelectUnsplash(photo)
              }}
              style={{
                position: 'relative',
                padding: 0,
                border: selected === photo.url ? '3px solid var(--lb-accent, #C8431A)' : '2px solid transparent',
                borderRadius: 'calc(10px * var(--lb-rayon, 1))',
                overflow: 'hidden',
                cursor: 'pointer',
                background: 'none',
                aspectRatio: '16/9',
                transition: 'border-color 0.15s',
              }}
            >
              <img
                src={photo.thumb}
                alt={`suggestion ${i + 1}`}
                style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block' }}
              />
              {selected === photo.url && (
                <div style={{ position: 'absolute', inset: 0, background: 'color-mix(in srgb, var(--lb-accent, #C8431A) 30%, transparent)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                  <span style={{ color: 'white', fontSize: 'calc(20px * var(--lb-echelle, 1))', fontWeight: 'bold' }}>✓</span>
                </div>
              )}
              <div style={{ position: 'absolute', bottom: 0, left: 0, right: 0, background: 'rgba(0,0,0,0.5)', padding: '3px 6px' }}>
                <p style={{ color: 'rgba(255,255,255,0.7)', fontSize: 'calc(9px * var(--lb-echelle, 1))', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                  {t.credit} {photo.author}
                </p>
              </div>
            </button>
          ))}
        </div>
      )}

      {selected && (
        <p style={{ color: 'var(--lb-doux, #8C5A40)', fontSize: 'calc(12px * var(--lb-echelle, 1))', fontWeight: 'bold', marginBottom: 10 }}>
          {t.selectionnee}
        </p>
      )}

      <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
        <button
          type="button"
          onClick={onOwnImage}
          style={{
            background: 'var(--lb-accent, #C8431A)',
            color: 'white',
            border: 'none',
            borderRadius: 'calc(8px * var(--lb-rayon, 1))',
            padding: '10px 14px',
            fontSize: 'calc(13px * var(--lb-echelle, 1))',
            fontWeight: 'bold',
            cursor: 'pointer',
            width: '100%',
          }}
        >
          {t.ajouter}
        </button>
        <button
          type="button"
          onClick={onSkip}
          style={{
            background: 'transparent',
            color: 'var(--lb-doux, #8C5A40)',
            border: 'none',
            fontSize: 'calc(12px * var(--lb-echelle, 1))',
            cursor: 'pointer',
            padding: '6px',
            textDecoration: 'underline',
          }}
        >
          {t.continuer}
        </button>
      </div>
    </div>
  )
}

// ── Composant principal ───────────────────────────────────────────────────────
// ── Scan & Publie simplifié ──────────────────────────────────────────────
// Formats et taille acceptés par /api/scan-event (TYPES_MIME_ACCEPTES, TAILLE_MAX_BASE64 ≈ 12 Mo de fichier).
const TYPES_SCAN = ['image/jpeg', 'image/png', 'image/webp', 'image/heic', 'image/heif']
const TAILLE_MAX_SCAN = 12 * 1024 * 1024
const MIME_PAR_EXTENSION: Record<string, string> = {
  jpg: 'image/jpeg', jpeg: 'image/jpeg', png: 'image/png', webp: 'image/webp', heic: 'image/heic', heif: 'image/heif',
}
function typeMimeScan(file: File): string {
  if (file.type) return file.type
  const ext = file.name.split('.').pop()?.toLowerCase() ?? ''
  return MIME_PAR_EXTENSION[ext] ?? ''
}

type IdSection = 'essentiel' | 'date' | 'lieu' | 'image' | 'visibilite'
type StatutSection = 'rempli' | 'aConfirmer'

const CSS_SCAN = `
.scan-zone { transition: border-color .2s, background .2s, transform .2s; }
.scan-zone.glisse { border-color: var(--lb-accent, #C8431A) !important; background: color-mix(in srgb, var(--lb-accent, #C8431A) 9%, transparent) !important; transform: scale(1.01); }
.scan-bureau { display: none; }
.scan-mobile { display: flex; }
@media (hover: hover) and (pointer: fine) {
  .scan-bureau { display: block; }
  .scan-mobile-seul { display: none !important; }
}
@keyframes scanLigne { 0% { top: 4%; } 50% { top: 92%; } 100% { top: 4%; } }
@keyframes scanApparition { from { opacity: 0; transform: translateY(6px); } to { opacity: 1; transform: none; } }
@keyframes scanPoint { 0%, 100% { opacity: .35; } 50% { opacity: 1; } }
.scan-ligne { position: absolute; left: 6%; right: 6%; height: 3px; border-radius: calc(3px * var(--lb-rayon, 1)); background: var(--lb-accent, #C8431A); box-shadow: 0 0 14px 3px color-mix(in srgb, var(--lb-accent, #C8431A) 55%, transparent); animation: scanLigne 2.4s ease-in-out infinite; }
.scan-item { opacity: 0; animation: scanApparition .4s ease forwards; }
.scan-point { animation: scanPoint 1.2s ease-in-out infinite; }
@media (prefers-reduced-motion: reduce) {
  .scan-ligne, .scan-point { animation: none; }
  .scan-item { animation: none; opacity: 1; }
  .scan-zone.glisse { transform: none; }
}
`

function EtapesScan({ actuelle, libelles }: { actuelle: number; libelles: string[] }) {
  return (
    <ol style={{ display: 'flex', alignItems: 'center', gap: 6, listStyle: 'none', padding: 0, margin: '0 0 16px' }}>
      {libelles.map((lib, i) => {
        const n = i + 1
        const fait = n < actuelle
        const enCours = n === actuelle
        return (
          <li key={lib} style={{ display: 'flex', alignItems: 'center', gap: 6, flex: i < libelles.length - 1 ? 1 : 'none', minWidth: 0 }}>
            <span style={{
              width: 24, height: 24, borderRadius: '50%', flex: 'none', display: 'grid', placeItems: 'center',
              fontSize: 'calc(12px * var(--lb-echelle, 1))', fontWeight: 700,
              background: fait || enCours ? 'var(--lb-accent, #C8431A)' : 'var(--lb-surface, #FFFFFF)',
              color: fait || enCours ? '#F7F2E8' : 'var(--lb-doux, #8C5A40)',
              border: fait || enCours ? 'none' : '1px solid var(--lb-bord, #E8E0D0)',
            }}>
              {fait ? <Icone nom="coche" taille={13} /> : n}
            </span>
            <span style={{ fontSize: 'calc(12px * var(--lb-echelle, 1))', fontWeight: enCours ? 700 : 500, color: enCours ? 'var(--lb-texte, #1A1410)' : 'var(--lb-doux, #8C5A40)', whiteSpace: 'nowrap' }}>{lib}</span>
            {i < libelles.length - 1 && <span aria-hidden="true" style={{ flex: 1, height: 2, minWidth: 8, borderRadius: 'calc(2px * var(--lb-rayon, 1))', background: fait ? 'var(--lb-accent, #C8431A)' : 'var(--lb-puce, #E8E0D0)' }} />}
          </li>
        )
      })}
    </ol>
  )
}

function SectionFormulaire({ id, icone, titre, statut, ouvert, onBasculer, libelleRempli, libelleAConfirmer, children }: {
  id: IdSection
  icone: 'cible' | 'date' | 'lieu' | 'carte' | 'oeil'
  titre: string
  statut: StatutSection | null
  ouvert: boolean
  onBasculer: () => void
  libelleRempli: string
  libelleAConfirmer: string
  children: React.ReactNode
}) {
  return (
    <section data-section={id} style={{ background: 'var(--lb-surface, #FFFFFF)', border: `1px solid ${statut === 'aConfirmer' ? 'rgba(212,168,32,0.55)' : 'var(--lb-bord, #E8E0D0)'}`, borderRadius: 'calc(14px * var(--lb-rayon, 1))' }}>
      <button type="button" onClick={onBasculer} aria-expanded={ouvert}
        style={{ width: '100%', display: 'flex', alignItems: 'center', gap: 10, padding: '14px 16px', background: 'none', border: 'none', cursor: 'pointer', textAlign: 'left' }}>
        <span style={{ width: 32, height: 32, borderRadius: 'calc(9px * var(--lb-rayon, 1))', flex: 'none', display: 'grid', placeItems: 'center', background: 'color-mix(in srgb, var(--lb-accent, #C8431A) 8%, transparent)', color: 'var(--lb-accent, #C8431A)' }}>
          <Icone nom={icone} taille={17} />
        </span>
        <span style={{ flex: 1, minWidth: 0, fontWeight: 700, fontSize: 'calc(15px * var(--lb-echelle, 1))', color: 'var(--lb-texte, #1A1410)' }}>{titre}</span>
        {statut === 'rempli' && (
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4, fontSize: 'calc(11px * var(--lb-echelle, 1))', fontWeight: 700, color: 'var(--lb-doux, #8C5A40)', background: 'var(--lb-fond, #F7F2E8)', borderRadius: 999, padding: '4px 9px' }}>
            <Icone nom="coche" taille={12} />{libelleRempli}
          </span>
        )}
        {statut === 'aConfirmer' && (
          <span style={{ fontSize: 'calc(11px * var(--lb-echelle, 1))', fontWeight: 700, color: '#9A7A12', background: 'rgba(212,168,32,0.14)', borderRadius: 999, padding: '4px 9px' }}>{libelleAConfirmer}</span>
        )}
        <span style={{ color: 'var(--lb-doux, #8C5A40)', display: 'inline-flex', transform: ouvert ? 'rotate(180deg)' : 'none', transition: 'transform .2s' }}>
          <Icone nom="chevron" taille={18} />
        </span>
      </button>
      <div style={{ display: ouvert ? 'flex' : 'none', flexDirection: 'column', gap: 16, padding: '2px 16px 18px' }}>
        {children}
      </div>
    </section>
  )
}

function AjouterEvenement() {
  const searchParams = useSearchParams()
  const [loading, setLoading]               = useState(false)
  const [succes, setSucces]                 = useState(false)
  const [succesData, setSuccesData]         = useState<SuccesData | null>(null)
  // Kit visuel : confettis au premier événement publié (le badge a sa propre célébration)
  useEffect(() => {
    if (succes && (succesData?.nbContributions ?? 1) === 1 && !succesData?.nouveauBadge) lancerConfettis()
  }, [succes, succesData])
  const [showBadgePopup, setShowBadgePopup] = useState(false)
  const [showCarteBadge, setShowCarteBadge] = useState(false)
  const [nomUtilisateur, setNomUtilisateur] = useState('')

  // F10 — image state
  const [image, setImage]                     = useState<File | null>(null)
  const [imageUnsplash, setImageUnsplash]     = useState<UnsplashPhoto | null>(null)
  // Point focal de l'image (29 nov. 2026)
  const [focus, setFocus]                     = useState<{ cle: string, x: number, y: number } | null>(null)
  const [showImageBloc, setShowImageBloc]     = useState(false)
  const [imageBlocIgnore, setImageBlocIgnore] = useState(false)
  const fileInputRef                          = useRef<HTMLInputElement>(null)
  const scanInputRef                          = useRef<HTMLInputElement>(null)
  const [scanLoading, setScanLoading]         = useState(false)
  const [scanMessage, setScanMessage]         = useState<{ type: 'verifier' | 'erreur'; texte: string } | null>(null)
  const [filledByScan, setFilledByScan]       = useState(false)
  const [alerteRgpd, setAlerteRgpd]           = useState(false)
  const [scanMultiEvents, setScanMultiEvents]         = useState<ScanEvent[]>([])
  const [scanMultiIndex, setScanMultiIndex]           = useState(0)
  const [scanMultiTotal, setScanMultiTotal]           = useState(0)
  const [scanMultiSelectMode, setScanMultiSelectMode] = useState(false)
  const cameraInputRef                        = useRef<HTMLInputElement>(null)
  const [modeSaisie, setModeSaisie]           = useState<'scan' | 'formulaire'>('scan')
  const [zoneGlisse, setZoneGlisse]           = useState(false)
  const [affiche, setAffiche]                 = useState<{ fichier: File; url: string } | null>(null)
  // Affiche à plusieurs événements : même image pour tous (par défaut) ou une image pour chacun.
  // L'affiche n'est envoyée qu'une fois ; son adresse est réutilisée pour les événements suivants.
  const [imageMulti, setImageMulti]           = useState<'affiche' | 'chacun'>('affiche')
  const [urlAfficheEnvoyee, setUrlAfficheEnvoyee] = useState<{ fichier: File; url: string } | null>(null)
  const [scanReconnu, setScanReconnu]         = useState<{ cle: string; valeur: string }[] | null>(null)
  const [sectionsOuvertes, setSectionsOuvertes] = useState<Record<IdSection, boolean>>({
    essentiel: true, date: true, lieu: true, image: true, visibilite: true,
  })
  const basculerSection = (id: IdSection) => setSectionsOuvertes(o => ({ ...o, [id]: !o[id] }))
  const [scanMultiSelected, setScanMultiSelected]     = useState<Set<number>>(new Set())
  // Élément de la section photo, suivi en état (et non en ref) : le formulaire n'est pas
  // monté à l'ouverture (mode « scan » par défaut), l'observateur doit se brancher quand il apparaît
  const [imageSectionEl, setImageSectionEl]   = useState<HTMLDivElement | null>(null)

  const { langue, setLangue } = useLangue()
  const t = getTraductions(langue)

  const [selectedType, setSelectedType]       = useState<number | null>(null)
  const [selectedThemes, setSelectedThemes]   = useState<number[]>([])
  const [allThemes, setAllThemes]             = useState<EventTheme[]>([])
  const [multiJours, setMultiJours]           = useState(false)
  const [visibilite, setVisibilite]           = useState<'public' | 'discret' | 'prive'>('public')
  const [codeAcces, setCodeAcces]             = useState('')
  const [soumisEnTantQue, setSoumisEnTantQue] = useState<'organisateur' | 'contributeur'>('contributeur')
  const [aDoubleRole, setADoubleRole]         = useState(false)
  const [showCharteOrga, setShowCharteOrga]         = useState(false)
  const [charteOrgaAcceptee, setCharteOrgaAcceptee] = useState(false)
  const [scanConsentOk, setScanConsentOk]           = useState(false)
  const [pendingSubmit, setPendingSubmit]           = useState(false)
  const [fuseauModifieManuellement, setFuseauModifieManuellement] = useState(false)

  // F8 — Récurrence
  const [touteJournee, setTouteJournee]           = useState(false)
  const [mesOrgs, setMesOrgs]                     = useState<{ id: string; nom: string }[]>([])
  const [orgSelectionnee, setOrgSelectionnee]     = useState<string>('')
  // Copie d'un événement pour une autre ville (?dupliquer=<id>) : image de l'original réutilisée
  const [copie, setCopie]                     = useState<{ titre: string } | null>(null)
  const [imageCopie, setImageCopie]           = useState<string | null>(null)
  // Brouillons (2 déc. 2026) : enregistrés côté serveur, supprimés 30 jours après la dernière modification
  const [brouillonId, setBrouillonId]         = useState<string | null>(null)
  const [brouillonEtat, setBrouillonEtat]     = useState<'repos' | 'enregistrement' | 'enregistre' | 'repris'>('repos')
  const [brouillonErreur, setBrouillonErreur] = useState<string | null>(null)
  const [mesBrouillons, setMesBrouillons]     = useState<{ id: string, titre: string | null, updated_at: string }[]>([])
  const [estRecurrent, setEstRecurrent]           = useState(false)
  const [typeRecurrence, setTypeRecurrence]       = useState<'quotidien' | 'hebdomadaire' | 'mensuel' | 'annuel'>('hebdomadaire')
  const [joursRecurrence, setJoursRecurrence]     = useState<string[]>([])
  const [finRecurrenceType, setFinRecurrenceType] = useState<'date' | 'occurrences' | 'sans_fin'>('sans_fin')
  const [finRecurrenceDate, setFinRecurrenceDate] = useState('')
  const [finRecurrenceNb, setFinRecurrenceNb]     = useState(10)

  const [suggestions, setSuggestions]         = useState<Suggestion[]>([])
  const [showSuggestions, setShowSuggestions] = useState(false)
  const [coordsPin, setCoordsPin]             = useState<Coords | null>(null)
  const [pinConfirme, setPinConfirme]         = useState(false)
  const [rechercheTexte, setRechercheTexte]   = useState('')
  // Phase 2 (29 nov.) : pays réel du point vs pays indiqué (Bananier → Guadeloupe, etc.)
  const [paysDuPointBrut, setPaysDuPoint]     = useState<{ cle: string, code: string, nom: string, ville: string | null } | null>(null)
  const [aidePlacement, setAidePlacement]     = useState(false)
  const [rechercheEnPays, setRechercheEnPays] = useState<'idle' | 'encours' | 'introuvable'>('idle')
  const suggestionsRef = useRef<HTMLDivElement>(null)
  const debounceRef    = useRef<ReturnType<typeof setTimeout> | null>(null)
  const biaisGeoCacheRef = useRef<{ ville: string; pays: string; lat: number; lng: number } | null>(null)

  const { signalerEtatVide, signalerFinEtatVide } = useLoyitaEtatVide()
  const champsDejaSignalesRef = useRef<Set<string>>(new Set())

  const [form, setForm] = useState({
    titre: '', organisateur: '', nom_lieu: '', adresse: '', ville: '', pays: '',
    date: '', date_fin: '', heure_debut: '', heure_fin: '',
    fuseau_organisateur: 'America/Port-au-Prince',
    description: '', lien: '', acces: 'public', prix: 'gratuit',
    organisation_id: '',
  })

  const gererBlurChampObligatoire = (nomChamp: string, valeur: string, messageI18n: string) => (e: React.FocusEvent<HTMLInputElement>) => {
    if (valeur.trim() !== '') {
      signalerFinEtatVide()
      return
    }
    if (champsDejaSignalesRef.current.has(nomChamp)) return
    champsDejaSignalesRef.current.add(nomChamp)
    const cible = e.target
    cible.scrollIntoView({ behavior: 'smooth', block: 'center' })
    setTimeout(() => {
      const rect = cible.getBoundingClientRect()
      signalerEtatVide({ x: rect.left + rect.width / 2, y: rect.top }, messageI18n)
    }, 350)
  }

  const themesEffectifs = useMemo(() => {
    const parentsAvecEnfantCoche = new Set(
      selectedThemes
        .map(id => allThemes.find(t => t.id === id))
        .filter((t): t is EventTheme => !!t && t.parent_id !== null)
        .map(t => t.parent_id)
    )
    return selectedThemes.filter(id => !parentsAvecEnfantCoche.has(id))
  }, [selectedThemes, allThemes])

  const themePrincipal = allThemes.find(t => t.id === themesEffectifs[0])?.nom || null

  useEffect(() => {
    const handleClick = (e: MouseEvent) => {
      if (suggestionsRef.current && !suggestionsRef.current.contains(e.target as Node)) setShowSuggestions(false)
    }
    document.addEventListener('mousedown', handleClick)
    return () => document.removeEventListener('mousedown', handleClick)
  }, [])

  useEffect(() => {
    fetch('/api/event-themes')
      .then(r => r.json())
      .then(d => setAllThemes(d.themes || []))
      .catch(() => {})
  }, [])

  useEffect(() => {
    supabase.auth.getSession().then(async ({ data: { session } }) => {
      if (!session) {
        window.location.href = '/login?redirect=/ajouter'
        return
      }
      const { data: profile } = await supabase.from('profiles').select('role, charte_acceptee').eq('id', session.user.id).single()
      const { data: raRow1 } = await supabase.from('profiles').select('roles_actifs').eq('id', session.user.id).single()
      const rolesActifs: string[] = (raRow1 as any)?.roles_actifs?.length ? (raRow1 as any).roles_actifs : (profile?.role ? [profile.role] : [])
      const estContrib = rolesActifs.some(r => ['contributeur', 'contributeur_terrain', 'admin', 'ambassadeur'].includes(r))
      if (estContrib && profile?.charte_acceptee) setADoubleRole(true)

      // Orgs où l'utilisateur est owner (depuis table organisations)
      const { data: orgsOwner } = await supabase
        .from('organisations')
        .select('id, nom')
        .eq('owner_id', session.user.id)

      // Orgs où l'utilisateur est admin/éditeur (depuis organisation_membres)
      const { data: orgMembres } = await supabase
        .from('organisation_membres')
        .select('org_id, role')
        .eq('user_id', session.user.id)
        .in('role', ['admin', 'editeur'])

      const orgIdsFromMembres = (orgMembres || []).map((m: { org_id: string; role: string }) => m.org_id)
      let orgsFromMembres: { id: string; nom: string }[] = []
      if (orgIdsFromMembres.length > 0) {
        const { data } = await supabase.from('organisations').select('id, nom').in('id', orgIdsFromMembres)
        orgsFromMembres = data || []
      }

      // Fusionner sans doublon
      const toutesOrgs = [...(orgsOwner || []), ...orgsFromMembres]
      const unique = Array.from(new Map(toutesOrgs.map(o => [o.id, o])).values())
      setMesOrgs(unique)
    })
  }, [])

  useEffect(() => {
    const orgIdParam = searchParams.get('organisation_id')
    const orgNomParam = searchParams.get('organisateur')
    if (orgIdParam) setOrgSelectionnee(orgIdParam)
    if (orgNomParam) setForm(f => ({ ...f, organisateur: orgNomParam }))
  }, [searchParams])

  // Brouillon : reprise via ?brouillon=… ; sinon, liste de mes brouillons à reprendre
  useEffect(() => {
    const idBrouillon = searchParams.get('brouillon')
    let annule = false
    ;(async () => {
      const { data: { session } } = await supabase.auth.getSession()
      if (!session || annule) return
      const entetes = { Authorization: `Bearer ${session.access_token}` }
      if (!idBrouillon || !/^[0-9a-f-]{36}$/i.test(idBrouillon)) {
        const res = await fetch('/api/brouillons', { headers: entetes }).catch(() => null)
        const json = res && res.ok ? await res.json() as { brouillons?: { id: string, titre: string | null, updated_at: string }[] } : null
        if (!annule) setMesBrouillons(json?.brouillons ?? [])
        return
      }
      const res = await fetch(`/api/brouillons/${idBrouillon}`, { headers: entetes }).catch(() => null)
      if (!res || !res.ok || annule) return
      const { brouillon } = await res.json() as { brouillon: { id: string, organisation_id: string | null, image_url: string | null, donnees: Record<string, unknown> } }
      const d = brouillon.donnees as Partial<{
        form: typeof form, selectedType: number | null, selectedThemes: number[], multiJours: boolean, touteJournee: boolean,
        coordsPin: Coords | null, visibilite: 'public' | 'discret' | 'prive', soumisEnTantQue: 'organisateur' | 'contributeur',
        estRecurrent: boolean, typeRecurrence: 'quotidien' | 'hebdomadaire' | 'mensuel' | 'annuel', joursRecurrence: string[],
        finRecurrenceType: 'date' | 'occurrences' | 'sans_fin', finRecurrenceDate: string, finRecurrenceNb: number,
      }>
      if (d.form) setForm(f => ({ ...f, ...d.form }))
      if (typeof d.selectedType === 'number') setSelectedType(d.selectedType)
      if (Array.isArray(d.selectedThemes)) setSelectedThemes(d.selectedThemes.filter((x): x is number => typeof x === 'number'))
      if (typeof d.multiJours === 'boolean') setMultiJours(d.multiJours)
      if (typeof d.touteJournee === 'boolean') setTouteJournee(d.touteJournee)
      if (d.coordsPin && typeof d.coordsPin.latitude === 'number' && typeof d.coordsPin.longitude === 'number') setCoordsPin(d.coordsPin)
      if (d.visibilite === 'public' || d.visibilite === 'discret' || d.visibilite === 'prive') setVisibilite(d.visibilite)
      if (d.soumisEnTantQue === 'organisateur' || d.soumisEnTantQue === 'contributeur') setSoumisEnTantQue(d.soumisEnTantQue)
      if (typeof d.estRecurrent === 'boolean') setEstRecurrent(d.estRecurrent)
      if (d.typeRecurrence) setTypeRecurrence(d.typeRecurrence)
      if (Array.isArray(d.joursRecurrence)) setJoursRecurrence(d.joursRecurrence.filter((x): x is string => typeof x === 'string'))
      if (d.finRecurrenceType) setFinRecurrenceType(d.finRecurrenceType)
      if (typeof d.finRecurrenceDate === 'string') setFinRecurrenceDate(d.finRecurrenceDate)
      if (typeof d.finRecurrenceNb === 'number') setFinRecurrenceNb(d.finRecurrenceNb)
      if (brouillon.organisation_id) setOrgSelectionnee(brouillon.organisation_id)
      if (brouillon.image_url && /^https?:\/\//.test(brouillon.image_url)) setImageCopie(brouillon.image_url)
      setBrouillonId(brouillon.id)
      setBrouillonEtat('repris')
      setModeSaisie('formulaire')
    })()
    return () => { annule = true }
  }, [searchParams])

  // Dupliquer : formulaire pré-rempli depuis l'original ; ville, lieu et position restent à saisir
  useEffect(() => {
    const idCopie = searchParams.get('dupliquer')
    if (!idCopie || !/^[0-9a-f-]{36}$/i.test(idCopie)) return
    let annule = false
    ;(async () => {
      const [{ data: o }, { data: liaisons }, resThemes] = await Promise.all([
        supabase.from('evenements')
          .select('titre, organisateur, pays, date, date_fin, heure_debut, heure_fin, fuseau_organisateur, description, lien, acces, prix, image_url, categorie, event_type_id, organisation_id')
          .eq('id', idCopie).maybeSingle(),
        supabase.from('evenement_themes').select('theme_id').eq('evenement_id', idCopie),
        fetch('/api/event-themes').then(r => r.json()).catch(() => ({ themes: [] })) as Promise<{ themes?: EventTheme[] }>,
      ])
      const ev = o as {
        titre: string | null, organisateur: string | null, pays: string | null, date: string | null, date_fin: string | null,
        heure_debut: string | null, heure_fin: string | null, fuseau_organisateur: string | null, description: string | null,
        lien: string | null, acces: string | null, prix: string | null, image_url: string | null, categorie: string | null,
        event_type_id: number | null, organisation_id: string | null,
      } | null
      if (annule || !ev) return
      setForm(f => ({
        ...f,
        titre: ev.titre ?? '', organisateur: ev.organisateur ?? '',
        nom_lieu: '', adresse: '', ville: '', pays: ev.pays ?? '',
        date: ev.date?.slice(0, 10) ?? '', date_fin: ev.date_fin?.slice(0, 10) ?? '',
        heure_debut: ev.heure_debut ?? '', heure_fin: ev.heure_fin ?? '',
        fuseau_organisateur: ev.fuseau_organisateur || f.fuseau_organisateur,
        description: ev.description ?? '', lien: ev.lien ?? '',
        acces: ev.acces || 'public', prix: ev.prix || 'gratuit',
      }))
      if (ev.date_fin) setMultiJours(true)
      if (ev.organisation_id) setOrgSelectionnee(ev.organisation_id)
      const type = EVENT_TYPES.find(et => et.id === ev.event_type_id) ?? EVENT_TYPES.find(et => et.nom === ev.categorie)
      if (type) setSelectedType(type.id)
      const liste = resThemes.themes ?? []
      const actuels = ((liaisons as { theme_id: number }[] | null) ?? []).map(l => l.theme_id)
      setSelectedThemes(Array.from(new Set([
        ...actuels,
        ...actuels.map(tid => liste.find(th => th.id === tid)?.parent_id).filter((p): p is number => typeof p === 'number'),
      ])))
      if (ev.image_url && /^https?:\/\//.test(ev.image_url)) setImageCopie(ev.image_url)
      setCopie({ titre: ev.titre ?? '' })
      setModeSaisie('formulaire')
    })()
    return () => { annule = true }
  }, [searchParams])

  useEffect(() => {
    if (!imageSectionEl || imageBlocIgnore || image || imageUnsplash || imageCopie) return
    const observer = new IntersectionObserver(
      ([entry]) => { if (entry.isIntersecting) setShowImageBloc(true) },
      { threshold: 0.5 }
    )
    observer.observe(imageSectionEl)
    return () => observer.disconnect()
  }, [imageSectionEl, imageBlocIgnore, image, imageUnsplash, imageCopie])

  // Aperçu local de l'image choisie, pour le point focal (point remis au centre à chaque nouvelle image)
  const apercuImage = useMemo(() => (image ? URL.createObjectURL(image) : null), [image])
  useEffect(() => () => { if (apercuImage) URL.revokeObjectURL(apercuImage) }, [apercuImage])
  const cleImage = apercuImage || imageUnsplash?.url || ''
  const focusX = focus && focus.cle === cleImage ? focus.x : 50
  const focusY = focus && focus.cle === cleImage ? focus.y : 50

  const chargerEvenementScan = async (events: ScanEvent[], index: number, total: number) => {
    const d = events[index]
    if (!d) return
    const nouvelleVille = d.ville || ''
    const nouveauPays   = d.pays  || ''
    const nouveauLieu   = d.lieu  || ''
    setForm({
      titre:               d.titre         || '',
      organisateur:        d.organisateur  || '',
      nom_lieu:            nouveauLieu,
      adresse:             d.adresse       || '',
      ville:               nouvelleVille,
      pays:                nouveauPays,
      date:                d.date_debut    || '',
      date_fin:            d.date_fin      || '',
      heure_debut:         d.heure_debut   || '',
      heure_fin:           d.heure_fin     || '',
      fuseau_organisateur: 'America/Port-au-Prince',
      description:         d.description   || '',
      lien:                d.lien_officiel || '',
      acces:               'public',
      prix:                d.prix          || 'gratuit',
      organisation_id:     '',
    })
    setCoordsPin(null)
    setPinConfirme(false)
    setRechercheTexte('')
    setEstRecurrent(false)
    setJoursRecurrence([])
    setSelectedType(null)
    const afficheCommune = imageMulti === 'affiche' && affiche && !typeMimeScan(affiche.fichier).includes('hei')
    setImage(afficheCommune ? affiche.fichier : null)
    setImageUnsplash(null)
    setShowImageBloc(false)
    setImageBlocIgnore(false)
    const texteRecherche = `${d.categorie || ''} ${d.titre || ''}`.toLowerCase()
    for (const [key, val] of Object.entries(CATEGORIE_MAP)) {
      if (texteRecherche.includes(key)) {
        const typeMatch = EVENT_TYPES.find(et => et.nom === val)
        if (typeMatch) setSelectedType(typeMatch.id)
        break
      }
    }
    if (nouvelleVille) {
      const query = nouveauLieu
        ? `${nouveauLieu}, ${nouvelleVille}${nouveauPays ? ', ' + nouveauPays : ''}`
        : `${nouvelleVille}${nouveauPays ? ', ' + nouveauPays : ''}`
      setRechercheTexte(query)
      try {
        const geoRes  = await fetch(`/api/places-autocomplete?q=${encodeURIComponent(query)}`)
        const geoData = await geoRes.json()
        if (geoData.predictions?.length > 0) {
          const placeId = geoData.predictions[0].place_id
          const detRes  = await fetch(`/api/places-details?place_id=${placeId}`)
          const detData = await detRes.json()
          const loc     = detData.result?.geometry?.location
          if (loc) setCoordsPin({ longitude: loc.lng, latitude: loc.lat, adresse: query })
        }
      } catch { /* géocodage silencieux */ }
    }
    if (d.est_recurrent === true) {
      setEstRecurrent(true)
      if (d.type_recurrence) setTypeRecurrence(d.type_recurrence as 'quotidien' | 'hebdomadaire' | 'mensuel' | 'annuel')
      if (d.jours_semaine && Array.isArray(d.jours_semaine)) {
        const JOURS_NORM: Record<string, string> = {
          'lundi': 'Lundi', 'monday': 'Lundi', 'mardi': 'Mardi', 'tuesday': 'Mardi',
          'mercredi': 'Mercredi', 'wednesday': 'Mercredi', 'jeudi': 'Jeudi', 'thursday': 'Jeudi',
          'vendredi': 'Vendredi', 'friday': 'Vendredi', 'samedi': 'Samedi', 'saturday': 'Samedi',
          'dimanche': 'Dimanche', 'sunday': 'Dimanche',
        }
        const normalises = d.jours_semaine
          .map((j: string) => JOURS_NORM[j.toLowerCase()] ?? null)
          .filter((j: string | null): j is string => j !== null)
        if (normalises.length > 0) setJoursRecurrence(normalises)
      }
    }
    setFilledByScan(true)
    setAlerteRgpd(false)
    setScanMessage({ type: 'verifier', texte: `${t.ajouter.scanVerifier}` })
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  const handleScan = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    e.target.value = ''
    if (file) void lancerScan(file)
  }

  const deposerAffiche = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault()
    setZoneGlisse(false)
    if (scanLoading) return
    const file = e.dataTransfer.files?.[0]
    if (file) void lancerScan(file)
  }

  const lancerScan = async (file: File) => {
    const ss = t.ajouter.scanSimple
    const mimeScan = typeMimeScan(file)
    if (!TYPES_SCAN.includes(mimeScan)) {
      setScanMessage({ type: 'erreur', texte: ss.formatNonPris })
      return
    }
    if (file.size > TAILLE_MAX_SCAN) {
      setScanMessage({ type: 'erreur', texte: ss.tropLourd })
      return
    }
    setAffiche(prev => {
      if (prev) URL.revokeObjectURL(prev.url)
      return { fichier: file, url: URL.createObjectURL(file) }
    })
    setScanReconnu(null)
    setImageMulti('affiche')
    setScanLoading(true)
    setScanMessage(null)
    try {
      const reader = new FileReader()
      reader.onload = async () => {
        const base64 = (reader.result as string).split(',')[1]
        const mimeType = mimeScan
        try {
          // SEC C2 — la route exige la session du membre
          const { data: { session: sessionScan } } = await supabase.auth.getSession()
          const res = await fetch('/api/scan-event', {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              ...(sessionScan ? { Authorization: `Bearer ${sessionScan.access_token}` } : {}),
            },
            body: JSON.stringify({ imageBase64: base64, mimeType }),
          })
          if (res.status === 429) {
            setScanMessage({ type: 'erreur', texte: texteAvecLimiteScan(t.ajouter.image.scanLimite) })
            setScanLoading(false)
            return
          }
          if (!res.ok) throw new Error('service')
          const json = await res.json()
          if (json.alerte_rgpd) setAlerteRgpd(true)
          else setAlerteRgpd(false)

          // Gestion multi-événements
          if (json.mode === 'multi' && json.events && json.events.length > 1) {
            const events = json.events as ScanEvent[]
            setScanMultiEvents(events)
            setScanMultiSelected(new Set(events.map((_, i) => i)))
            setScanMultiSelectMode(true)
            setScanLoading(false)
            return
          }

          const d = json.data || {}
          if (Object.keys(d).length === 0) {
            setScanMessage({ type: 'erreur', texte: t.ajouter.image.scanErreurLecture })
          } else {
            let categorieDetectee: string | null = null
            const texteRecherche = `${d.categorie || ''} ${d.titre || ''}`.toLowerCase()
            for (const [key, val] of Object.entries(CATEGORIE_MAP)) {
              if (texteRecherche.includes(key)) { categorieDetectee = val; break }
            }

            const nouvelleVille = d.ville || ''
            const nouveauPays   = d.pays  || ''
            const nouveauLieu   = d.lieu  || ''

            setForm(f => ({
              ...f,
              titre:        d.titre           || f.titre,
              nom_lieu:     nouveauLieu        || f.nom_lieu,
              adresse:      d.adresse          || f.adresse,
              ville:        nouvelleVille      || f.ville,
              pays:         nouveauPays        || f.pays,
              date:         d.date_debut       || f.date,
              date_fin:     d.date_fin         || f.date_fin,
              heure_debut:  d.heure_debut      || f.heure_debut,
              heure_fin:    d.heure_fin        || f.heure_fin,
              description:  d.description      || f.description,
              lien:         d.lien_officiel    || f.lien,
              prix:         d.prix             || f.prix,
              organisateur: d.organisateur     || f.organisateur,
            }))

            // Mapping catégorie → event_type_id
            let typeTrouve = false
            if (categorieDetectee) {
              const typeMatch = EVENT_TYPES.find(et => et.nom === categorieDetectee)
              if (typeMatch) { setSelectedType(typeMatch.id); typeTrouve = true }
            }

            // Scan & Publie simplifié — ce qui a été lu, et sections à ouvrir
            const lieuLu = [nouveauLieu, nouvelleVille, nouveauPays].filter(Boolean).join(', ')
            setScanReconnu([
              { cle: ss.champTitre, valeur: d.titre || '' },
              { cle: ss.champDate, valeur: [d.date_debut, d.date_fin].filter(Boolean).join(' → ') },
              { cle: ss.champHeure, valeur: [d.heure_debut, d.heure_fin].filter(Boolean).join(' – ') },
              { cle: ss.champLieu, valeur: lieuLu },
              { cle: ss.champPrix, valeur: d.prix || '' },
              { cle: ss.champOrganisateur, valeur: d.organisateur || '' },
            ])
            setSectionsOuvertes({
              essentiel: !(d.titre && typeTrouve),
              date: !(d.date_debut && d.heure_debut),
              lieu: true,
              image: !d.description,
              visibilite: false,
            })

            // Géocodage automatique si ville trouvée
            if (nouvelleVille) {
              const query = nouveauLieu
                ? `${nouveauLieu}, ${nouvelleVille}${nouveauPays ? ', ' + nouveauPays : ''}`
                : `${nouvelleVille}${nouveauPays ? ', ' + nouveauPays : ''}`
              setRechercheTexte(query)
              try {
                const geoRes  = await fetch(`/api/places-autocomplete?q=${encodeURIComponent(query)}`)
                const geoData = await geoRes.json()
                if (geoData.predictions?.length > 0) {
                  const placeId = geoData.predictions[0].place_id
                  const detRes  = await fetch(`/api/places-details?place_id=${placeId}`)
                  const detData = await detRes.json()
                  const loc     = detData.result?.geometry?.location
                  if (loc) {
                    setCoordsPin({ longitude: loc.lng, latitude: loc.lat, adresse: query })
                    setPinConfirme(false)
                  }
                }
              } catch { /* géocodage silencieux */ }
            }

            setScanMessage({ type: 'verifier', texte: t.ajouter.image.scanVerifier })
            setFilledByScan(true)

            // FEAT-SCAN-RECURRENT-1 — Pré-remplissage récurrence depuis Scan & Publie
            if (d.est_recurrent === true) {
              setEstRecurrent(true)
              if (d.type_recurrence) setTypeRecurrence(d.type_recurrence)
              if (d.jours_semaine && Array.isArray(d.jours_semaine)) {
                const JOURS_NORM: Record<string, string> = {
                  'lundi': 'Lundi',     'monday': 'Lundi',
                  'mardi': 'Mardi',     'tuesday': 'Mardi',
                  'mercredi': 'Mercredi', 'wednesday': 'Mercredi',
                  'jeudi': 'Jeudi',     'thursday': 'Jeudi',
                  'vendredi': 'Vendredi', 'friday': 'Vendredi',
                  'samedi': 'Samedi',   'saturday': 'Samedi',
                  'dimanche': 'Dimanche', 'sunday': 'Dimanche',
                }
                const normalises = d.jours_semaine
                  .map((j: string) => JOURS_NORM[j.toLowerCase()] ?? null)
                  .filter((j: string | null): j is string => j !== null)
                if (normalises.length > 0) setJoursRecurrence(normalises)
              }
            }
          }
        } catch {
          setScanMessage({ type: 'erreur', texte: t.ajouter.image.scanErreurService })
        }
        setScanLoading(false)
      }
      reader.readAsDataURL(file)
    } catch {
      setScanMessage({ type: 'erreur', texte: t.ajouter.image.scanErreurService })
      setScanLoading(false)
    }
  }

  const handleChange = (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) => {
    setForm({ ...form, [e.target.name]: e.target.value })
  }

  const handleRechercheChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const value = e.target.value
    setRechercheTexte(value)
    setPinConfirme(false)
    if (debounceRef.current) clearTimeout(debounceRef.current)
    if (value.length < 3) { setSuggestions([]); setShowSuggestions(false); return }
    debounceRef.current = setTimeout(async () => {
      const query = `${value}${form.ville ? ', ' + form.ville : ''}${form.pays ? ', ' + form.pays : ''}`

      let biaisLat: number | null = null
      let biaisLng: number | null = null
      if (form.ville && form.pays) {
        const cache = biaisGeoCacheRef.current
        if (cache && cache.ville === form.ville && cache.pays === form.pays) {
          biaisLat = cache.lat
          biaisLng = cache.lng
        } else {
          try {
            const token = process.env.NEXT_PUBLIC_MAPBOX_TOKEN
            const bQuery = `${form.ville}, ${form.pays}`
            const bUrl   = `https://api.mapbox.com/geocoding/v5/mapbox.places/${encodeURIComponent(bQuery)}.json?access_token=${token}&limit=1`
            const bRes   = await fetch(bUrl)
            const bData  = await bRes.json()
            if (bData.features?.length > 0) {
              const [lng, lat] = bData.features[0].center
              biaisGeoCacheRef.current = { ville: form.ville, pays: form.pays, lat, lng }
              biaisLat = lat
              biaisLng = lng
            }
          } catch {}
        }
      }
      const biaisParams = (biaisLat !== null && biaisLng !== null) ? `&lat=${biaisLat}&lng=${biaisLng}` : ''

      try {
        const res  = await fetch(`/api/places-autocomplete?q=${encodeURIComponent(query)}${biaisParams}`)
        const data = await res.json()
        if (data.predictions?.length > 0) {
          setSuggestions(data.predictions.map((p: { description: string; structured_formatting?: { main_text: string }; place_id: string; _osm_lat?: string; _osm_lon?: string }) => ({
            place_name: p.description,
            text: p.structured_formatting?.main_text || p.description,
            center: [0, 0] as [number, number],
            place_id: p.place_id,
            _osm_lat: p._osm_lat,
            _osm_lon: p._osm_lon,
          })))
          setShowSuggestions(true)
        }
      } catch {}
    }, 350)
  }

  const handleSelectSuggestion = async (suggestion: Suggestion) => {
    setRechercheTexte(suggestion.place_name)
    setSuggestions([])
    setShowSuggestions(false)
    setPinConfirme(false)
    // Coordonnées OSM embarquées → pas besoin d'appeler places-details
    if (suggestion._osm_lat && suggestion._osm_lon) {
      setCoordsPin({ longitude: parseFloat(suggestion._osm_lon), latitude: parseFloat(suggestion._osm_lat), adresse: suggestion.place_name })
      return
    }
    if (suggestion.place_id) {
      try {
        const res  = await fetch(`/api/places-details?place_id=${suggestion.place_id}`)
        const data = await res.json()
        const loc  = data.result?.geometry?.location
        if (loc) {
          const comps     = data.result?.address_components || []
          const villeComp = comps.find((c: { types: string[]; long_name: string }) => c.types.includes('locality') || c.types.includes('administrative_area_level_1'))
          const paysComp  = comps.find((c: { types: string[]; long_name: string }) => c.types.includes('country'))
          if (villeComp && !form.ville) setForm(f => ({ ...f, ville: normaliserVille(villeComp.long_name) }))
          if (paysComp && !form.pays)   setForm(f => ({ ...f, pays: normaliserPays(paysComp.long_name) }))
          if (!fuseauModifieManuellement && paysComp?.long_name) {
            const tz = PAYS_VERS_FUSEAU[paysComp.long_name]
            if (tz) setForm(f => ({ ...f, fuseau_organisateur: tz }))
          }
          const nomLieuGoogle = data.result?.name
          if (nomLieuGoogle && !form.nom_lieu) setForm(f => ({ ...f, nom_lieu: nomLieuGoogle }))
          setCoordsPin({ longitude: loc.lng, latitude: loc.lat, adresse: suggestion.place_name })
          return
        }
      } catch {}
    }
    const token = process.env.NEXT_PUBLIC_MAPBOX_TOKEN
    const url   = `https://api.mapbox.com/geocoding/v5/mapbox.places/${encodeURIComponent(suggestion.place_name)}.json?access_token=${token}&limit=1`
    try {
      const res  = await fetch(url)
      const data = await res.json()
      if (data.features?.length > 0) {
        const [lng, lat] = data.features[0].center
        setCoordsPin({ longitude: lng, latitude: lat, adresse: suggestion.place_name })
      }
    } catch {
      // Fallback 3 : OSM Nominatim (gratuit, open source, max 1 req/seconde)
      try {
        const nomRes = await fetch(
          `https://nominatim.openstreetmap.org/search?q=${encodeURIComponent(suggestion.place_name)}&format=json&limit=1`,
          { headers: { 'User-Agent': 'Lotbo/1.0 (https://lotbo.app; contact@lotbo.app)' } }
        )
        const nomData = await nomRes.json()
        if (nomData.length > 0) {
          const { lon, lat, display_name } = nomData[0]
          setCoordsPin({
            longitude: parseFloat(lon),
            latitude: parseFloat(lat),
            adresse: display_name || suggestion.place_name,
          })
        }
      } catch {}
    }
  }

  const toggleTheme = (id: number) => {
    setSelectedThemes(prev => prev.includes(id) ? prev.filter(th => th !== id) : [...prev, id])
  }

  const handlePinChange = async (c: Coords) => {
    setCoordsPin(c)
    setPinConfirme(false)

    // Géocodage inverse — ne remplit que si ville/pays sont encore vides (jamais d'écrasement)
    if (!form.ville || !form.pays) {
      try {
        const token = process.env.NEXT_PUBLIC_MAPBOX_TOKEN
        const res   = await fetch(`https://api.mapbox.com/geocoding/v5/mapbox.places/${c.longitude},${c.latitude}.json?access_token=${token}&types=place,country`)
        const data  = await res.json()
        const villeFeature = data.features?.find((f: { place_type: string[] }) => f.place_type.includes('place'))
        const paysFeature  = data.features?.find((f: { place_type: string[] }) => f.place_type.includes('country'))
        if (villeFeature && !form.ville) setForm(f => ({ ...f, ville: normaliserVille(villeFeature.text) }))
        if (paysFeature && !form.pays)   setForm(f => ({ ...f, pays: normaliserPays(paysFeature.text) }))

        // Déduction du fuseau via PAYS_VERS_FUSEAU — jamais si l'utilisateur a déjà choisi manuellement
        if (!fuseauModifieManuellement && paysFeature?.text) {
          const tz = PAYS_VERS_FUSEAU[paysFeature.text]
          if (tz) setForm(f => ({ ...f, fuseau_organisateur: tz }))
        }
      } catch { /* non-bloquant — l'utilisateur peut toujours saisir manuellement */ }
    }
  }

  // Pays réel du point (géocodage inverse), relu à chaque déplacement du point
  useEffect(() => {
    if (!coordsPin) return
    const cle = `${coordsPin.latitude},${coordsPin.longitude}`
    let annule = false
    const verifier = async () => {
      try {
        const token = process.env.NEXT_PUBLIC_MAPBOX_TOKEN
        const res = await fetch(`https://api.mapbox.com/geocoding/v5/mapbox.places/${coordsPin.longitude},${coordsPin.latitude}.json?access_token=${token}&types=place,country`)
        const data = await res.json() as { features?: { place_type: string[], text: string, properties?: { short_code?: string } }[] }
        const pays = data.features?.find(f => f.place_type.includes('country'))
        const ville = data.features?.find(f => f.place_type.includes('place'))
        const code = pays?.properties?.short_code?.toUpperCase()
        if (!annule) setPaysDuPoint(code ? { cle, code, nom: codeVersNomPays(code), ville: ville?.text ?? null } : null)
      } catch {
        if (!annule) setPaysDuPoint(null)
      }
    }
    verifier()
    return () => { annule = true }
  }, [coordsPin])

  const nomPaysAffiche = (code: string, repli: string) => {
    try {
      const loc = langue === 'ht' ? 'fr' : langue
      return new Intl.DisplayNames([loc], { type: 'region' }).of(code) || repli
    } catch {
      return repli
    }
  }
  // Résultat valable seulement pour le point actuel (pas de reste d'un ancien point)
  const paysDuPoint = coordsPin && paysDuPointBrut?.cle === `${coordsPin.latitude},${coordsPin.longitude}` ? paysDuPointBrut : null
  const codePaysSaisi = useMemo(() => (form.pays ? nomVersCodePays(form.pays) : null), [form.pays])
  // Outre-mer français : Mapbox peut répondre « France » pour la Martinique, la Guadeloupe…
  const OUTRE_MER_FR = ['GP', 'MQ', 'GF', 'RE', 'YT', 'PM', 'BL', 'MF', 'NC', 'PF', 'WF']
  const memePays = (a: string, b: string) => a === b
    || (a === 'FR' && OUTRE_MER_FR.includes(b)) || (b === 'FR' && OUTRE_MER_FR.includes(a))
  const paysIncoherent = !!(paysDuPoint && codePaysSaisi && !memePays(paysDuPoint.code, codePaysSaisi))

  const chercherDansPaysSaisi = async () => {
    if (!codePaysSaisi) return
    setRechercheEnPays('encours')
    const lieu = (form.nom_lieu || rechercheTexte.split(',')[0] || '').trim()
    const texte = [lieu, form.ville].filter(Boolean).join(', ')
    try {
      const token = process.env.NEXT_PUBLIC_MAPBOX_TOKEN
      const res = await fetch(`https://api.mapbox.com/geocoding/v5/mapbox.places/${encodeURIComponent(texte)}.json?access_token=${token}&limit=1&country=${codePaysSaisi.toLowerCase()}`)
      const data = await res.json() as { features?: { center: [number, number], place_name: string }[] }
      const f = data.features?.[0]
      if (f) {
        setCoordsPin({ longitude: f.center[0], latitude: f.center[1], adresse: f.place_name })
        setPinConfirme(false)
        setRechercheEnPays('idle')
      } else {
        setRechercheEnPays('introuvable')
      }
    } catch {
      setRechercheEnPays('introuvable')
    }
  }

  const enregistrerBrouillon = async () => {
    setBrouillonErreur(null)
    if (!form.titre.trim()) { setBrouillonErreur(t.ajouter.brouillonTitreRequis); return }
    const { data: { session } } = await supabase.auth.getSession()
    if (!session) { window.location.href = '/login?redirect=/ajouter'; return }
    setBrouillonEtat('enregistrement')

    // Image : envoyée une seule fois, puis gardée comme image du brouillon
    let image_url: string | null = imageUnsplash?.url ?? imageCopie ?? null
    if (image) {
      if (urlAfficheEnvoyee && urlAfficheEnvoyee.fichier === image) {
        image_url = urlAfficheEnvoyee.url
      } else {
        const ext = image.name.split('.').pop()?.toLowerCase() || 'jpg'
        const safeName = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}.${ext}`
        const { data: up, error: errUp } = await supabase.storage.from('evenements').upload(safeName, image, { upsert: true })
        if (!errUp && up) {
          image_url = supabase.storage.from('evenements').getPublicUrl(up.path).data.publicUrl
          setUrlAfficheEnvoyee({ fichier: image, url: image_url })
        }
      }
    }

    const res = await fetch('/api/brouillons', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${session.access_token}` },
      body: JSON.stringify({
        id: brouillonId ?? undefined,
        organisation_id: orgSelectionnee || null,
        titre: form.titre, date_debut: form.date || null, ville: form.ville || null, image_url,
        donnees: {
          form, selectedType, selectedThemes, multiJours, touteJournee, coordsPin, visibilite, soumisEnTantQue,
          estRecurrent, typeRecurrence, joursRecurrence, finRecurrenceType, finRecurrenceDate, finRecurrenceNb,
        },
      }),
    }).catch(() => null)
    if (!res || !res.ok) {
      const json = res ? await res.json().catch(() => ({})) as { error?: string } : {}
      setBrouillonErreur(json.error === 'limite' ? t.ajouter.brouillonLimite : t.ajouter.brouillonErreur)
      setBrouillonEtat('repos')
      return
    }
    const { brouillon } = await res.json() as { brouillon: { id: string } }
    setBrouillonId(brouillon.id)
    setBrouillonEtat('enregistre')
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!selectedType) { alert(t.ajouter.erreurType); return }
    if (multiJours && form.date_fin && form.date_fin < form.date) { alert(t.ajouter.erreurDateFin); return }
    if (!coordsPin) { alert(t.ajouter.erreurPin); return }
    if (!pinConfirme) { alert(t.ajouter.erreurPinConfirme); return }
    if (paysIncoherent) { alert(t.ajouter.alertePaysTitre.replace('{paysPoint}', paysDuPoint?.nom || '')); return }
    if (visibilite === 'discret' && (!codeAcces || codeAcces.length < 4)) { alert(t.ajouter.erreurCode); return }
    setLoading(true)

    let image_url: string | null = null

    if (image && urlAfficheEnvoyee && urlAfficheEnvoyee.fichier === image) {
      image_url = urlAfficheEnvoyee.url                    // affiche déjà envoyée pour un événement précédent
    } else if (image) {
      const ext = image.name.split('.').pop()?.toLowerCase() || 'jpg'
      const safeName = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}.${ext}`
      const { data: uploadData, error: uploadError } = await supabase.storage
        .from('evenements').upload(safeName, image, { upsert: true })
      if (!uploadError && uploadData) {
        const { data: urlData } = supabase.storage.from('evenements').getPublicUrl(uploadData.path)
        image_url = urlData.publicUrl
        if (affiche && image === affiche.fichier) setUrlAfficheEnvoyee({ fichier: image, url: urlData.publicUrl })
      }
    } else if (imageUnsplash) {
      image_url = imageUnsplash.url
    } else if (imageCopie) {
      image_url = imageCopie                               // image de l'événement dupliqué
    }

    let { data: { session } } = await supabase.auth.getSession()
    if (!session) {
      const { data: refreshed } = await supabase.auth.refreshSession()
      session = refreshed.session
    }
    if (!session) {
      alert('Ta session a expiré. Reconnecte-toi puis réessaie de soumettre ton événement.')
      window.location.href = '/login?redirect=/ajouter'
      return
    }
    const categorieNom = EVENT_TYPES.find(et => et.id === selectedType)?.nom || ''
    const { data: profile } = await supabase.from('profiles').select('role, charte_acceptee, charte_organisateur, nom').eq('id', session?.user?.id || '').single()
    const nomResolu = profile?.nom
      || session?.user?.user_metadata?.full_name
      || session?.user?.user_metadata?.name
      || session?.user?.email?.split('@')[0]
      || ''
    setNomUtilisateur(nomResolu)
    if (!profile?.nom && nomResolu && session?.user?.id) {
      supabase.from('profiles').update({ nom: nomResolu })
        .eq('id', session.user.id)
        .then(() => {})
    }
    const { data: raRow2 } = await supabase.from('profiles').select('roles_actifs').eq('id', session?.user?.id || '').single()
    const rolesActifs: string[] = (raRow2 as any)?.roles_actifs?.length ? (raRow2 as any).roles_actifs : (profile?.role ? [profile.role] : [])
    const estContributeur        = rolesActifs.some(r => ['contributeur', 'contributeur_terrain', 'admin', 'ambassadeur'].includes(r))
    const peutPublierDirectement = rolesActifs.some(r => ['contributeur_terrain', 'admin'].includes(r))
    if (estContributeur && profile?.charte_acceptee) setADoubleRole(true)
    const choix           = soumisEnTantQue

    // FEAT-ONBOARDING-CONSENT-2 — Charte organisateur
    if (choix === 'organisateur' && !profile?.charte_organisateur && !pendingSubmit) {
      setPendingSubmit(true)
      setShowCharteOrga(true)
      setLoading(false)
      return
    }

    // FEAT-ONBOARDING-CONSENT-2 — Scan & Publie confirmation
    if (filledByScan && !scanConsentOk && !pendingSubmit) {
      setPendingSubmit(true)
      setShowCharteOrga(true)
      setLoading(false)
      return
    }

    // Reset pendingSubmit pour les soumissions suivantes
    setPendingSubmit(false)
    setScanConsentOk(false)

    // Sauvegarder charte organisateur si première fois
    if (choix === 'organisateur' && !profile?.charte_organisateur && session?.user?.id) {
      const now = new Date().toISOString()
      supabase.from('profiles').update({
        charte_organisateur:    true,
        charte_organisateur_at: now,
      }).eq('id', session.user.id).then(() => {})
    }

    const statutInsertion = peutPublierDirectement ? 'approuve' : 'en_attente'
    const lieuAffiche     = form.nom_lieu
      ? `${form.nom_lieu}${form.ville ? ', ' + form.ville : ''}`
      : `${form.adresse || form.ville}${form.ville ? ', ' + form.ville : ''}`

    const userId = session?.user?.id || ''
    const { count: nbAvant } = await supabase.from('evenements').select('id', { count: 'exact', head: true }).eq('user_id', userId).eq('soumis_en_tant_que', choix)

    const { data: inserted, error } = await supabase.from('evenements').insert([{
      titre: form.titre, organisateur: form.organisateur || null, user_id: session?.user?.id || null,
      nom_lieu: form.nom_lieu || null, adresse: form.adresse || null, lieu: lieuAffiche,
      // Phase 2 (29 nov.) : « JACMEL » / « HAÏTI » saisis tels quels créaient des doublons
      ville: normaliserVille(form.ville.trim()), pays: normaliserPays(form.pays.trim()), date: form.date, date_debut: form.date,
      date_fin: multiJours && form.date_fin ? form.date_fin : null,
      heure_debut: touteJournee ? null : form.heure_debut || null,
      heure_fin: touteJournee ? null : form.heure_fin || null,
      fuseau_organisateur: form.fuseau_organisateur, categorie: categorieNom,
      event_type_id: selectedType, description: form.description, lien: form.lien,
      longitude: coordsPin.longitude, latitude: coordsPin.latitude,
      acces: form.acces, prix: form.prix, image_url,
      image_focus_x: focusX, image_focus_y: focusY,
      statut: statutInsertion,
      soumis_en_tant_que: soumisEnTantQue,
      organisation_id: orgSelectionnee || null,
      visibilite, code_acces: visibilite === 'discret' ? codeAcces : null,
      est_recurrent: estRecurrent,
      source: filledByScan ? 'scan_publie' : null,
      recurrence_regle: estRecurrent ? {
        type: typeRecurrence,
        jours: joursRecurrence,
        fin_type: finRecurrenceType,
        fin_date: finRecurrenceType === 'date' ? finRecurrenceDate : null,
        fin_occurrences: finRecurrenceType === 'occurrences' ? finRecurrenceNb : null,
      } : null,
    }]).select('id, lien_secret').single()

    setLoading(false)
    if (error) { alert('Erreur: ' + error.message); return }

    // Publié : le brouillon n'a plus lieu d'être (l'image reste, elle sert à l'événement)
    if (brouillonId) {
      fetch(`/api/brouillons/${brouillonId}`, { method: 'DELETE', headers: { Authorization: `Bearer ${session.access_token}` } }).catch(() => {})
      setBrouillonId(null)
      setBrouillonEtat('repos')
    }

    // Thèmes — Option A : un enfant coché remplace son parent dans
    // le stockage (le parent reste déductible via parent_id à la lecture)
    if (selectedThemes.length > 0 && inserted?.id) {
      const parentsAvecEnfantCoche = new Set(
        selectedThemes
          .map(id => allThemes.find(t => t.id === id))
          .filter((t): t is EventTheme => !!t && t.parent_id !== null)
          .map(t => t.parent_id)
      )
      const themesAInserer = selectedThemes.filter(id => !parentsAvecEnfantCoche.has(id))
      const liaisons = themesAInserer.map(theme_id => ({
        evenement_id: inserted.id,
        theme_id,
      }))
      const { error: erreurThemes } = await supabase.from('evenement_themes').insert(liaisons)
      if (erreurThemes) {
        console.error('Erreur insertion evenement_themes:', erreurThemes.message)
      }
    }

    track('event_submitted', { event_id: inserted?.id, titre: form.titre, categorie: categorieNom })

    const { count: nbApres } = await supabase.from('evenements').select('id', { count: 'exact', head: true }).eq('user_id', userId).eq('soumis_en_tant_que', choix)
    const avant        = nbAvant || 0
    const apres        = nbApres || 1
    const badges       = choix === 'contributeur' ? BADGES_CONTRIBUTEUR : BADGES_ORGANISATEUR
    let   nouveauBadge = detecterNouveauBadge(avant, apres, badges)
    if (filledByScan && inserted?.id) {
      const { count: nbScan } = await supabase.from('evenements')
        .select('id', { count: 'exact', head: true })
        .eq('user_id', userId).eq('source', 'scan_publie')
      if ((nbScan || 0) === 1) nouveauBadge = BADGE_PIONEER_SCAN
    }

    // ── Notif admin dans l'app (fire & forget) — plus d'e-mail par événement ──
    if (inserted?.id) fetch('/api/notify-admin', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${session?.access_token}` },
      body: JSON.stringify({ id: inserted.id })
    }).catch(() => {})

    fetch('/api/push-notify-admins', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${session?.access_token}` },
      body: JSON.stringify({ titre: form.titre, lieu: lieuAffiche })
    }).catch(() => {})

    // ── F8 — Générer les occurrences si récurrent ─────────────────────────────
    if (estRecurrent && !multiJours && inserted?.id) {
      fetch('/api/generer-occurrences', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${session?.access_token}` },
        body: JSON.stringify({ parent_id: inserted.id }),
      }).catch(() => {})
    }

    // ── GM1/GM2 — Points soumission ───────────────────────────────────────────
    // Points attribués uniquement si l'événement est approuvé directement
    // (contributeur avec charte acceptée). Pour les événements en_attente,
    // les points seront attribués par l'admin au moment de l'approbation.
    // Badge « Premier à publier à [ville] » (19 déc. 2026) : la réponse dit si l'événement ouvre sa ville
    let premierEnVille: { ville: string; nb: number } | null = null
    if (statutInsertion === 'approuve' && userId && inserted?.id) {
      const repPoints = await attributerPoints({
        user_id: userId,
        action: 'evenement_approuve',
        evenement_id: inserted.id,
        type_role: choix === 'contributeur' ? 'utilisateur' : 'organisateur',
      })
      premierEnVille = repPoints?.premier_en_ville ?? null
    }

    // Ajouter 'organisateur' à roles_actifs si soumis en tant qu'organisateur
    if (choix === 'organisateur' && userId && !rolesActifs.includes('organisateur')) {
      supabase.from('profiles').update({
        roles_actifs: [...rolesActifs, 'organisateur'],
        updated_at: new Date().toISOString(),
      }).eq('id', userId).then(() => {})
    }

    // ── ENG3 — Badge débloqué ─────────────────────────────────────────────────
    if (nouveauBadge) {
      // ENG3-C — Push PWA ciblé
      fetch('/api/push-notify-badge', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${session?.access_token}` },
        body: JSON.stringify({
          user_id: userId,
          badge_emoji: nouveauBadge.emoji,
          badge_label: nouveauBadge.label,
          badge_desc: nouveauBadge.desc,
        }),
      }).catch(() => {})

      await supabase.from('notifications').insert([{
        user_id: userId,
        type: 'badge_debloque',
        titre: 'Nouveau badge débloqué',
        message: `Tu as débloqué un nouveau badge sur LOTBO !`,
        lien: '/profil?onglet=badges',
        lu: false,
      }])
      // ENG3-D — plus d'e-mail de badge (19 déc. 2026) : la notification ci-dessus suffit
    }

    if (scanMultiTotal > 1 && scanMultiIndex < scanMultiTotal - 1) {
      const nextIndex = scanMultiIndex + 1
      setScanMultiIndex(nextIndex)
      await chargerEvenementScan(scanMultiEvents, nextIndex, scanMultiTotal)
      return
    }

    setSuccesData({
      lienSecret: inserted?.lien_secret,
      codeAcces: visibilite === 'discret' ? codeAcces : undefined,
      visibilite, role: soumisEnTantQue,
      nbContributions: apres, evenementId: inserted?.id,
      nouveauBadge: nouveauBadge || undefined,
      premierEnVille: premierEnVille ?? undefined,
    })
    setSucces(true)
    if (nouveauBadge) {
      setShowBadgePopup(true)
      envolerMascotte({ raison: 'badge' })
    }
    else if (premierEnVille) envolerMascotte({ raison: 'badge' })
  }

  const handleContinuerApresBadge = () => {
    setShowBadgePopup(false)
    window.location.href = '/profil?onglet=badges'
  }

  // ── Écran succès ──────────────────────────────────────────────────────────
  if (succes) {
    const isContrib = succesData?.role === 'contributeur'
    const nb        = succesData?.nbContributions || 1
    const premierVille = succesData?.premierEnVille ?? null
    return (
      <main style={{ minHeight: '100dvh', background: '#1A1410', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '24px 16px' }}>
        {showBadgePopup && succesData?.nouveauBadge && (
          <PopupBadge
            badge={succesData.nouveauBadge}
            nbContributions={nb}
            role={succesData.role || 'organisateur'}
            onContinuer={handleContinuerApresBadge}
            onCreerCarte={() => { setShowBadgePopup(false); setShowCarteBadge(true) }}
            t={t}
          />
        )}
        {showCarteBadge && succesData?.nouveauBadge && (
          <CarteBadge
            badge={succesData.nouveauBadge}
            nom={nomUtilisateur || 'LOTBO'}
            onClose={() => setShowCarteBadge(false)}
          />
        )}

        <div style={{ maxWidth: 480, width: '100%' }}>
          <div style={{ display: 'flex', justifyContent: 'center', marginBottom: 16 }}>
            <Icone3D nom={premierVille ? 'lieu' : nb === 1 ? 'fete' : isContrib ? 'etoile' : 'festival'} taille={88} anime />
          </div>
          <h2 style={{ color: '#F7F2E8', fontSize: 'calc(24px * var(--lb-echelle, 1))', fontWeight: 'bold', textAlign: 'center', marginBottom: 12 }}>
            {premierVille
              ? t.ajouter.succes.premierVille.titre.replace('{ville}', premierVille.ville)
              : isContrib ? t.ajouter.succes.contributeur.replace('{n}', String(nb)) : t.ajouter.succes.organisateur}
          </h2>
          {premierVille && (
            <div className="l-pop" style={{ background: 'linear-gradient(135deg,rgba(232,98,10,0.22),color-mix(in srgb, var(--lb-accent, #C8431A) 12%, transparent))', border: '1px solid rgba(232,134,95,0.55)', borderRadius: 'calc(16px * var(--lb-rayon, 1))', padding: 16, marginBottom: 16, display: 'flex', gap: 14, alignItems: 'center' }}>
              <MedailleVillesOuvertes nb={premierVille.nb} taille={62} />
              <div style={{ minWidth: 0 }}>
                <p style={{ margin: 0, color: '#E8865F', fontSize: 'calc(11px * var(--lb-echelle, 1))', fontWeight: 'bold', textTransform: 'uppercase', letterSpacing: '0.05em' }}>
                  {t.ajouter.succes.premierVille.badge}
                  <span style={{ display: 'inline-block', background: 'var(--lb-accent, #C8431A)', color: '#fff', borderRadius: 999, padding: '2px 9px', marginLeft: 6, letterSpacing: 0 }}>+{POINTS_VILLE_OUVERTE} pts</span>
                </p>
                <p style={{ margin: '4px 0 0', color: '#F7F2E8', fontSize: 'calc(14px * var(--lb-echelle, 1))', lineHeight: 1.45 }}>
                  {(premierVille.nb > 1 ? t.ajouter.succes.premierVille.texteN : t.ajouter.succes.premierVille.texte1)
                    .replace('{ville}', premierVille.ville).replace('{n}', String(premierVille.nb))}
                </p>
              </div>
            </div>
          )}
          <div style={{ background: 'color-mix(in srgb, var(--lb-surface, #FFFFFF) 4%, transparent)', border: '1px solid #2a2a2a', borderRadius: 'calc(16px * var(--lb-rayon, 1))', padding: '20px 24px', marginBottom: 20 }}>
            <p style={{ color: '#F7F2E8', fontSize: 'calc(14px * var(--lb-echelle, 1))', lineHeight: 1.7 }}>
              {isContrib ? t.ajouter.succes.messageContrib : t.ajouter.succes.messageOrga}
            </p>
          </div>
          <div style={{ display: 'flex', justifyContent: 'center', marginBottom: 20 }}>
            <span style={{ background: isContrib ? 'rgba(212,168,32,0.15)' : 'color-mix(in srgb, var(--lb-accent, #C8431A) 15%, transparent)', color: isContrib ? '#D4A820' : 'var(--lb-accent, #C8431A)', padding: '6px 16px', borderRadius: 999, fontSize: 'calc(13px * var(--lb-echelle, 1))', fontWeight: 'bold' }}>
              {isContrib ? `${t.ajouter.succes.roleContrib.replace('{n}', String(nb))} ${t.ajouter.succes.contribution}` : `${t.ajouter.succes.roleOrga.replace('{n}', String(nb))} ${t.ajouter.succes.contribution}`}
            </span>
          </div>
          {succesData?.nouveauBadge && !showBadgePopup && (
            <div style={{ background: 'rgba(212,168,32,0.08)', border: '1px solid rgba(212,168,32,0.3)', borderRadius: 'calc(12px * var(--lb-rayon, 1))', padding: '14px 18px', marginBottom: 20, display: 'flex', alignItems: 'center', gap: 12 }}>
              <span style={{ fontSize: 'calc(28px * var(--lb-echelle, 1))' }}>{succesData.nouveauBadge.emoji}</span>
              <div>
                <p style={{ color: '#D4A820', fontSize: 'calc(12px * var(--lb-echelle, 1))', fontWeight: 'bold' }}>{t.ajouter.succes.badgeDebloque}</p>
                <p style={{ color: '#F7F2E8', fontSize: 'calc(14px * var(--lb-echelle, 1))', fontWeight: 'bold' }}>{t.profil.badges[isContrib ? 'contributeur' : 'organisateur'][succesData.nouveauBadge.id]?.label ?? succesData.nouveauBadge.label}</p>
              </div>
            </div>
          )}
          {!succesData?.nouveauBadge && (() => {
            const badgesActuels = isContrib ? BADGES_CONTRIBUTEUR : BADGES_ORGANISATEUR
            const prochain = getProchainBadge(nb, badgesActuels)
            if (!prochain) return null
            const restant = prochain.seuil - nb
            const badgeActuel = getBadgeActuel(nb, badgesActuels)
            const seuilPrecedent = badgeActuel?.seuil || 0
            const progression = Math.min(100, ((nb - seuilPrecedent) / (prochain.seuil - seuilPrecedent)) * 100)
            return (
              <div style={{
                background: 'color-mix(in srgb, var(--lb-accent, #C8431A) 6%, transparent)', border: '1px solid color-mix(in srgb, var(--lb-accent, #C8431A) 20%, transparent)',
                borderRadius: 'calc(12px * var(--lb-rayon, 1))', padding: '16px 18px', marginBottom: 20,
                animation: 'popIn 0.4s cubic-bezier(0.175,0.885,0.32,1.275)',
              }}>
                <style>{`
                  @keyframes popIn { from { transform: scale(0.95); opacity: 0 } to { transform: scale(1); opacity: 1 } }
                `}</style>
                <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 10 }}>
                  <span style={{ fontSize: 'calc(22px * var(--lb-echelle, 1))' }}>{prochain.emoji}</span>
                  <div>
                    <p style={{ color: 'var(--lb-accent, #C8431A)', fontSize: 'calc(11px * var(--lb-echelle, 1))', fontWeight: 'bold', textTransform: 'uppercase', letterSpacing: '0.05em' }}>{t.ajouter.popupBadge.prochainBadge}</p>
                    <p style={{ color: '#F7F2E8', fontSize: 'calc(14px * var(--lb-echelle, 1))', fontWeight: 'bold' }}>{t.profil.badges[isContrib ? 'contributeur' : 'organisateur'][prochain.id]?.label ?? prochain.label}</p>
                  </div>
                </div>
                <div style={{ background: 'color-mix(in srgb, var(--lb-surface, #FFFFFF) 8%, transparent)', borderRadius: 999, height: 6, overflow: 'hidden', marginBottom: 8 }}>
                  <div style={{
                    background: 'var(--lb-accent, #C8431A)', height: '100%', borderRadius: 999,
                    width: `${progression}%`, transition: 'width 0.6s ease',
                  }} />
                </div>
                <p style={{ color: 'var(--lb-doux, #8C5A40)', fontSize: 'calc(12px * var(--lb-echelle, 1))' }}>
                  {(() => {
                    const cle = isContrib
                      ? (restant === 1 ? 'plusQueContributionUn' : 'plusQueContributionPlusieurs')
                      : (restant === 1 ? 'plusQueEvenementUn' : 'plusQueEvenementPlusieurs')
                    return t.ajouter.succes[cle].replaceAll('{n}', String(restant))
                  })()}
                </p>
              </div>
            )
          })()}
          {succesData?.visibilite === 'prive' && succesData.lienSecret && (
            <div style={{ background: 'color-mix(in srgb, var(--lb-accent, #C8431A) 10%, transparent)', border: '1px solid color-mix(in srgb, var(--lb-accent, #C8431A) 30%, transparent)', borderRadius: 'calc(12px * var(--lb-rayon, 1))', padding: '16px 20px', marginBottom: 20, textAlign: 'left' }}>
              <p style={{ color: 'var(--lb-accent, #C8431A)', fontWeight: 'bold', fontSize: 'calc(13px * var(--lb-echelle, 1))', marginBottom: 8 }}>{t.ajouter.succes.lienSecret}</p>
              <div style={{ background: 'var(--lb-surface, #FFFFFF)', borderRadius: 'calc(8px * var(--lb-rayon, 1))', padding: '10px 12px', display: 'flex', alignItems: 'center', gap: 8 }}>
                <code style={{ color: 'var(--lb-texte, #1A1410)', fontSize: 'calc(11px * var(--lb-echelle, 1))', flex: 1, wordBreak: 'break-all' }}>{`https://app.lotbo.app/evenement/secret/${succesData.lienSecret}`}</code>
                <button onClick={() => navigator.clipboard.writeText(`https://app.lotbo.app/evenement/secret/${succesData.lienSecret}`)} style={{ background: 'var(--lb-accent, #C8431A)', color: 'white', border: 'none', borderRadius: 'calc(6px * var(--lb-rayon, 1))', padding: '6px 10px', fontSize: 'calc(12px * var(--lb-echelle, 1))', cursor: 'pointer', flexShrink: 0 }}>{t.ajouter.succes.copier}</button>
              </div>
            </div>
          )}
          {succesData?.visibilite === 'discret' && succesData.codeAcces && (
            <div style={{ background: 'rgba(212,168,32,0.1)', border: '1px solid rgba(212,168,32,0.3)', borderRadius: 'calc(12px * var(--lb-rayon, 1))', padding: '16px 20px', marginBottom: 20, textAlign: 'left' }}>
              <p style={{ color: '#D4A820', fontWeight: 'bold', fontSize: 'calc(13px * var(--lb-echelle, 1))', marginBottom: 8 }}>{t.ajouter.succes.codeAcces}</p>
              <div style={{ background: 'var(--lb-surface, #FFFFFF)', borderRadius: 'calc(8px * var(--lb-rayon, 1))', padding: '10px 12px', display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                <span style={{ color: 'var(--lb-texte, #1A1410)', fontSize: 'calc(24px * var(--lb-echelle, 1))', fontWeight: 'bold', letterSpacing: 8 }}>{succesData.codeAcces}</span>
                <button onClick={() => navigator.clipboard.writeText(succesData.codeAcces!)} style={{ background: '#D4A820', color: 'white', border: 'none', borderRadius: 'calc(6px * var(--lb-rayon, 1))', padding: '6px 10px', fontSize: 'calc(12px * var(--lb-echelle, 1))', cursor: 'pointer' }}>{t.ajouter.succes.copier}</button>
              </div>
            </div>
          )}
          <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            {succesData?.evenementId && (
              <a href={'/evenement/' + succesData.evenementId} style={{ background: 'var(--lb-accent, #C8431A)', color: 'white', padding: '13px 24px', borderRadius: 'calc(10px * var(--lb-rayon, 1))', fontSize: 'calc(14px * var(--lb-echelle, 1))', fontWeight: 'bold', textDecoration: 'none', display: 'block', textAlign: 'center' }}>{t.ajouter.voirEvenement}</a>
            )}
            {succesData?.evenementId && (
              <a href={`/ajouter?dupliquer=${succesData.evenementId}`} style={{ background: 'var(--lb-surface, #FFFFFF)', color: 'var(--lb-accent, #C8431A)', border: '1px solid var(--lb-accent, #C8431A)', padding: '13px 24px', borderRadius: 'calc(10px * var(--lb-rayon, 1))', fontSize: 'calc(14px * var(--lb-echelle, 1))', fontWeight: 'bold', textDecoration: 'none', display: 'block', textAlign: 'center' }}>
                ⧉ {t.ajouter.copie.publierAutreVille}
              </a>
            )}
            <a href="/ajouter" style={{ background: 'color-mix(in srgb, var(--lb-surface, #FFFFFF) 6%, transparent)', color: '#F7F2E8', border: '1px solid #2a2a2a', padding: '13px 24px', borderRadius: 'calc(10px * var(--lb-rayon, 1))', fontSize: 'calc(14px * var(--lb-echelle, 1))', fontWeight: 'bold', textDecoration: 'none', display: 'block', textAlign: 'center' }}>{t.ajouter.ajouterAutreEvenement}</a>
            <a href="/profil" style={{ background: 'color-mix(in srgb, var(--lb-surface, #FFFFFF) 10%, transparent)', color: '#F7F2E8', border: '1px solid #444', padding: '13px 24px', borderRadius: 'calc(10px * var(--lb-rayon, 1))', fontSize: 'calc(14px * var(--lb-echelle, 1))', textDecoration: 'none', display: 'block', textAlign: 'center' }}>{t.ajouter.monTableauDeBord}</a>
            <a href="/" style={{ color: 'var(--lb-accent, #C8431A)', fontSize: 'calc(13px * var(--lb-echelle, 1))', textDecoration: 'none', display: 'block', textAlign: 'center', marginTop: 4, fontWeight: 'bold' }}>{t.ajouter.retourCarte}</a>
          </div>
        </div>
      </main>
    )
  }

  const categorieNomSelectionnee = EVENT_TYPES.find(et => et.id === selectedType)?.nom || ''
  const imageConfirmee           = !!(image || imageUnsplash || imageCopie)

  const themesParents = allThemes.filter(t => t.parent_id === null)
  const themesEnfantsParParent = (parentId: number) =>
    allThemes.filter(t => t.parent_id === parentId)

  // ── Modale Charte Organisateur (Niveau 2) ──────────────────────────────
  if (showCharteOrga) {
    const isOrga  = soumisEnTantQue === 'organisateur'
    const isScan  = filledByScan
    const needOrga = isOrga && !charteOrgaAcceptee

    return (
      <main style={{ minHeight: '100dvh', background: 'var(--lb-fond, #F7F2E8)', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '24px 16px' }}>
        <div style={{ width: '100%', maxWidth: 420 }}>

          <div style={{ textAlign: 'center', marginBottom: 24 }}>
            <div style={{ fontFamily: 'serif', fontStyle: 'italic', fontSize: 'calc(32px * var(--lb-echelle, 1))', fontWeight: 'bold' }}>
              <span style={{ color: 'var(--lb-texte, #1A1410)' }}>lot</span><span style={{ color: 'var(--lb-accent, #C8431A)' }}>bo</span>
            </div>
          </div>

          <div style={{ background: 'var(--lb-surface, #FFFFFF)', border: '1px solid var(--lb-bord, #E8E0D0)', borderRadius: 'calc(16px * var(--lb-rayon, 1))', overflow: 'hidden' }}>

            {needOrga && (
              <div style={{ padding: '20px 20px 16px' }}>
                <p style={{ color: 'var(--lb-texte, #1A1410)', fontSize: 'calc(16px * var(--lb-echelle, 1))', fontWeight: 'bold', marginBottom: 8 }}>
                  <Icone nom="festival" taille={15} />{' '}Charte des organisateurs
                </p>
                <p style={{ color: 'var(--lb-doux, #8C5A40)', fontSize: 'calc(13px * var(--lb-echelle, 1))', lineHeight: 1.6, marginBottom: 16 }}>
                  En tant qu&apos;organisateur sur LOTBO, tu t&apos;engages à publier des événements réels,
                  à ne pas induire la communauté en erreur, et à respecter les droits de propriété intellectuelle.
                </p>
                <label style={{ display: 'flex', alignItems: 'flex-start', gap: 10, cursor: 'pointer' }}>
                  <input
                    type="checkbox"
                    checked={charteOrgaAcceptee}
                    onChange={e => setCharteOrgaAcceptee(e.target.checked)}
                    style={{ marginTop: 2, accentColor: '#C8431A', width: 16, height: 16, flexShrink: 0 }}
                  />
                  <span style={{ color: 'var(--lb-doux, #8C5A40)', fontSize: 'calc(12px * var(--lb-echelle, 1))', lineHeight: 1.5 }}>
                    J&apos;ai lu et j&apos;accepte la{' '}
                    <a href="/charte-organisateurs" target="_blank" style={{ color: 'var(--lb-accent, #C8431A)', textDecoration: 'underline' }}>
                      Charte des organisateurs
                    </a>
                    {' '}<span style={{ color: 'var(--lb-accent, #C8431A)' }}>*</span>
                  </span>
                </label>
              </div>
            )}

            {isScan && (
              <div style={{ padding: needOrga ? '0 20px 16px' : '20px 20px 16px', borderTop: needOrga ? '1px solid var(--lb-bord, #F0E8DC)' : 'none' }}>
                {needOrga && <div style={{ height: 12 }} />}
                <p style={{ color: 'var(--lb-texte, #1A1410)', fontSize: 'calc(14px * var(--lb-echelle, 1))', fontWeight: 'bold', marginBottom: 8 }}>
                  <Icone nom="appareil" taille={15} />{' '}Confirmation Scan & Publie
                </p>
                <label style={{ display: 'flex', alignItems: 'flex-start', gap: 10, cursor: 'pointer' }}>
                  <input
                    type="checkbox"
                    checked={scanConsentOk}
                    onChange={e => setScanConsentOk(e.target.checked)}
                    style={{ marginTop: 2, accentColor: '#C8431A', width: 16, height: 16, flexShrink: 0 }}
                  />
                  <span style={{ color: 'var(--lb-doux, #8C5A40)', fontSize: 'calc(12px * var(--lb-echelle, 1))', lineHeight: 1.5 }}>
                    Je confirme que cette affiche ne contient pas de données personnelles
                    (numéro de téléphone personnel, email personnel) ou que j&apos;ai supprimé
                    ces informations avant de soumettre.
                    {' '}<span style={{ color: 'var(--lb-accent, #C8431A)' }}>*</span>
                  </span>
                </label>
              </div>
            )}

            <div style={{ padding: '0 20px 20px', display: 'flex', flexDirection: 'column', gap: 8 }}>
              <button
                onClick={async () => {
                  const orgaOk  = !isOrga || charteOrgaAcceptee
                  const scanOk  = !isScan || scanConsentOk
                  if (!orgaOk || !scanOk) return
                  setShowCharteOrga(false)
                  setLoading(true)
                  await handleSubmit({ preventDefault: () => {} } as React.FormEvent)
                }}
                disabled={
                  (isOrga && !charteOrgaAcceptee) ||
                  (isScan && !scanConsentOk)
                }
                style={{
                  width: '100%',
                  background: ((isOrga && !charteOrgaAcceptee) || (isScan && !scanConsentOk)) ? 'var(--lb-puce, #E8E0D0)' : 'var(--lb-accent, #C8431A)',
                  color: ((isOrga && !charteOrgaAcceptee) || (isScan && !scanConsentOk)) ? 'var(--lb-doux, #8C5A40)' : 'white',
                  fontWeight: 'bold', padding: '14px', borderRadius: 'calc(10px * var(--lb-rayon, 1))', border: 'none',
                  fontSize: 'calc(15px * var(--lb-echelle, 1))', cursor: ((isOrga && !charteOrgaAcceptee) || (isScan && !scanConsentOk)) ? 'not-allowed' : 'pointer',
                }}
              >
                Publier mon événement →
              </button>
              <button
                onClick={() => { setShowCharteOrga(false); setPendingSubmit(false); setScanConsentOk(false) }}
                style={{ background: 'none', border: 'none', color: 'var(--lb-doux, #8C5A40)', fontSize: 'calc(13px * var(--lb-echelle, 1))', cursor: 'pointer', padding: '8px' }}
              >
                ← Retour au formulaire
              </button>
            </div>

          </div>

          <p style={{ color: 'var(--lb-doux, #8C5A40)', fontSize: 'calc(11px * var(--lb-echelle, 1))', textAlign: 'center', marginTop: 12 }}>
            Ces engagements s&apos;appliquent à chaque publication sur LOTBO.
          </p>
        </div>
      </main>
    )
  }

  // ── Scan & Publie simplifié — état des sections ───────────────────────────
  const afficherFormulaire = modeSaisie === 'formulaire' || filledByScan || scanMultiTotal > 0
  const statutsSections: Record<IdSection, StatutSection> = {
    essentiel:  form.titre.trim() && selectedType !== null ? 'rempli' : 'aConfirmer',
    date:       form.date && (touteJournee || form.heure_debut) ? 'rempli' : 'aConfirmer',
    lieu:       form.ville.trim() && form.pays.trim() && coordsPin && pinConfirme ? 'rempli' : 'aConfirmer',
    image:      form.description.trim() || image || imageUnsplash ? 'rempli' : 'aConfirmer',
    visibilite: 'rempli',
  }

  // ── Formulaire ────────────────────────────────────────────────────────────
  return (
    <main style={{ minHeight: '100dvh', background: 'var(--lb-fond, #F7F2E8)', padding: '32px 16px' }}>
      <div style={{ maxWidth: 720, margin: '0 auto' }}>

        <div style={{ marginBottom: 32 }}>
          <a href="/" style={{ color: 'var(--lb-doux, #8C5A40)', fontSize: 'calc(13px * var(--lb-echelle, 1))', textDecoration: 'none' }}>{t.ajouter.retourCarte}</a>
          <h1 style={{ color: 'var(--lb-texte, #1A1410)', fontSize: 'calc(26px * var(--lb-echelle, 1))', fontWeight: 'bold', marginTop: 12, marginBottom: 4 }}>{t.ajouter.titre_h1}</h1>
          <style>{CSS_SCAN}</style>

          {/* ── Scan & Publie simplifié — choix du mode ── */}
          <div role="tablist" style={{ display: 'flex', background: 'var(--lb-surface, #FFFFFF)', border: '1px solid var(--lb-bord, #E8E0D0)', borderRadius: 'calc(12px * var(--lb-rayon, 1))', padding: 4, marginTop: 16, marginBottom: 16 }}>
            {(['scan', 'formulaire'] as const).map(m => {
              const actif = modeSaisie === m
              return (
                <button key={m} type="button" role="tab" aria-selected={actif} onClick={() => setModeSaisie(m)}
                  style={{
                    flex: 1, display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 8,
                    padding: '10px 12px', borderRadius: 'calc(9px * var(--lb-rayon, 1))', border: 'none', cursor: 'pointer', fontSize: 'calc(14px * var(--lb-echelle, 1))', fontWeight: 700,
                    background: actif ? 'var(--lb-accent, #C8431A)' : 'transparent', color: actif ? '#F7F2E8' : 'var(--lb-doux, #8C5A40)',
                  }}>
                  <Icone nom={m === 'scan' ? 'scan' : 'formulaire'} taille={17} />
                  {m === 'scan' ? t.ajouter.scanSimple.modeScan : t.ajouter.scanSimple.modeFormulaire}
                </button>
              )
            })}
          </div>

          {/* Champs fichier : galerie / fichier, et appareil photo (mobile) */}
          <input ref={scanInputRef} type="file" accept={TYPES_SCAN.join(',')} onChange={handleScan} style={{ display: 'none' }} />
          <input ref={cameraInputRef} type="file" accept="image/*" capture="environment" onChange={handleScan} style={{ display: 'none' }} />

          {modeSaisie === 'scan' && (
            <EtapesScan
              actuelle={loading ? 4 : filledByScan || scanMultiSelectMode ? 3 : scanLoading ? 2 : 1}
              libelles={[t.ajouter.scanSimple.etapeAffiche, t.ajouter.scanSimple.etapeLecture, t.ajouter.scanSimple.etapeVerifier, t.ajouter.scanSimple.etapePublier]}
            />
          )}

          {/* Zone de dépôt (avant lecture) */}
          {modeSaisie === 'scan' && !scanLoading && !filledByScan && !scanMultiSelectMode && (
            <div
              className={`scan-zone${zoneGlisse ? ' glisse' : ''}`}
              onDragOver={e => { e.preventDefault(); e.dataTransfer.dropEffect = 'copy'; if (!zoneGlisse) setZoneGlisse(true) }}
              onDragEnter={e => { e.preventDefault(); setZoneGlisse(true) }}
              onDragLeave={e => { if (!e.currentTarget.contains(e.relatedTarget as Node | null)) setZoneGlisse(false) }}
              onDrop={deposerAffiche}
              style={{
                background: 'color-mix(in srgb, var(--lb-accent, #C8431A) 4%, transparent)', border: '2px dashed color-mix(in srgb, var(--lb-accent, #C8431A) 45%, transparent)', borderRadius: 'calc(18px * var(--lb-rayon, 1))',
                padding: '28px 18px', textAlign: 'center', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 12,
              }}
            >
              <span style={{ width: 60, height: 60, borderRadius: 'calc(18px * var(--lb-rayon, 1))', display: 'grid', placeItems: 'center', background: 'var(--lb-accent, #C8431A)', color: '#F7F2E8' }}>
                <Icone nom={zoneGlisse ? 'televerser' : 'appareil'} taille={30} />
              </span>
              <p style={{ fontSize: 'calc(18px * var(--lb-echelle, 1))', fontWeight: 800, color: 'var(--lb-texte, #1A1410)', margin: 0 }}>
                {zoneGlisse ? t.ajouter.scanSimple.zoneDeposer : t.ajouter.scanSimple.zoneTitre}
              </p>
              <p style={{ fontSize: 'calc(13px * var(--lb-echelle, 1))', color: 'var(--lb-doux, #8C5A40)', margin: 0, maxWidth: 420, lineHeight: 1.5 }}>{t.ajouter.scanSimple.zoneTexte}</p>

              <p className="scan-bureau" style={{ fontSize: 'calc(14px * var(--lb-echelle, 1))', fontWeight: 700, color: 'var(--lb-accent, #C8431A)', margin: '6px 0 0' }}>
                {t.ajouter.scanSimple.zoneGlisser} <span style={{ color: 'var(--lb-doux, #8C5A40)', fontWeight: 500 }}>{t.ajouter.scanSimple.ou}</span>
              </p>

              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10, justifyContent: 'center', width: '100%', marginTop: 4 }}>
                <button type="button" className="scan-mobile scan-mobile-seul" onClick={() => cameraInputRef.current?.click()}
                  style={{ alignItems: 'center', justifyContent: 'center', gap: 8, flex: '1 1 160px', maxWidth: 260, padding: '13px 16px', borderRadius: 'calc(12px * var(--lb-rayon, 1))', border: 'none', background: 'var(--lb-accent, #C8431A)', color: '#F7F2E8', fontSize: 'calc(14px * var(--lb-echelle, 1))', fontWeight: 700, cursor: 'pointer' }}>
                  <Icone nom="appareil" taille={18} />{t.ajouter.scanSimple.prendrePhoto}
                </button>
                <button type="button" onClick={() => scanInputRef.current?.click()}
                  style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 8, flex: '1 1 160px', maxWidth: 260, padding: '13px 16px', borderRadius: 'calc(12px * var(--lb-rayon, 1))', border: '1px solid var(--lb-accent, #C8431A)', background: 'var(--lb-surface, #FFFFFF)', color: 'var(--lb-accent, #C8431A)', fontSize: 'calc(14px * var(--lb-echelle, 1))', fontWeight: 700, cursor: 'pointer' }}>
                  <Icone nom="televerser" taille={18} />
                  <span className="scan-mobile-seul">{t.ajouter.scanSimple.choisirGalerie}</span>
                  <span className="scan-bureau">{t.ajouter.scanSimple.choisirFichier}</span>
                </button>
              </div>
              <p style={{ fontSize: 'calc(11px * var(--lb-echelle, 1))', color: 'var(--lb-doux, #8C5A40)', margin: 0 }}>{texteAvecLimiteScan(t.ajouter.scanSimple.limites)}</p>
            </div>
          )}

          {/* Lecture en cours */}
          {modeSaisie === 'scan' && scanLoading && (
            <div style={{ background: 'var(--lb-surface, #FFFFFF)', border: '1px solid var(--lb-bord, #E8E0D0)', borderRadius: 'calc(18px * var(--lb-rayon, 1))', padding: 16, display: 'flex', gap: 16, alignItems: 'center', flexWrap: 'wrap' }}>
              {affiche && (
                <div style={{ position: 'relative', width: 120, height: 160, borderRadius: 'calc(12px * var(--lb-rayon, 1))', overflow: 'hidden', flex: 'none', background: '#1A1410' }}>
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={affiche.url} alt="" style={{ width: '100%', height: '100%', objectFit: 'cover', opacity: 0.85 }} />
                  <span className="scan-ligne" />
                </div>
              )}
              <div style={{ flex: 1, minWidth: 180 }}>
                <p style={{ fontSize: 'calc(16px * var(--lb-echelle, 1))', fontWeight: 800, color: 'var(--lb-texte, #1A1410)', margin: '0 0 2px' }}>{t.ajouter.scanSimple.lectureTitre}</p>
                <p style={{ fontSize: 'calc(12px * var(--lb-echelle, 1))', color: 'var(--lb-doux, #8C5A40)', margin: '0 0 12px' }}>{t.ajouter.scanSimple.lectureTexte}</p>
                <ul style={{ listStyle: 'none', padding: 0, margin: 0, display: 'flex', flexDirection: 'column', gap: 7 }}>
                  {[t.ajouter.scanSimple.champTitre, t.ajouter.scanSimple.champDate, t.ajouter.scanSimple.champLieu, t.ajouter.scanSimple.champPrix].map((c, i) => (
                    <li key={c} className="scan-item" style={{ animationDelay: `${0.3 + i * 0.7}s`, display: 'flex', alignItems: 'center', gap: 8, fontSize: 'calc(13px * var(--lb-echelle, 1))', color: 'var(--lb-texte, #1A1410)' }}>
                      <span className="scan-point" style={{ width: 8, height: 8, borderRadius: '50%', background: 'var(--lb-accent, #C8431A)', animationDelay: `${i * 0.2}s` }} />
                      {c}…
                    </li>
                  ))}
                </ul>
              </div>
            </div>
          )}

          {scanMessage && (
            <div style={{
              padding: '10px 14px', borderRadius: 'calc(10px * var(--lb-rayon, 1))', fontSize: 'calc(13px * var(--lb-echelle, 1))', lineHeight: 1.5, marginTop: 10,
              background: scanMessage.type === 'verifier' ? 'var(--lb-surface, #FFFFFF)' : 'color-mix(in srgb, var(--lb-accent, #C8431A) 8%, transparent)',
              border: `1px solid ${scanMessage.type === 'verifier' ? 'var(--lb-bord, #E8E0D0)' : 'color-mix(in srgb, var(--lb-accent, #C8431A) 30%, transparent)'}`,
              color: scanMessage.type === 'verifier' ? 'var(--lb-texte, #1A1410)' : 'var(--lb-accent, #C8431A)',
            }}>
              {scanMessage.type === 'verifier' ? null : <Icone nom="alerte" taille={15} />}{' '}{scanMessage.texte}
            </div>
          )}

          {/* Ce que LOTBO a lu */}
          {filledByScan && scanReconnu && (
            <div style={{ background: 'var(--lb-surface, #FFFFFF)', border: '1px solid var(--lb-bord, #E8E0D0)', borderRadius: 'calc(18px * var(--lb-rayon, 1))', padding: 16, marginTop: 10, display: 'flex', gap: 16, flexWrap: 'wrap' }}>
              {affiche && (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={affiche.url} alt="" style={{ width: 96, height: 128, objectFit: 'cover', borderRadius: 'calc(10px * var(--lb-rayon, 1))', flex: 'none' }} />
              )}
              <div style={{ flex: 1, minWidth: 200 }}>
                <p style={{ fontSize: 'calc(11px * var(--lb-echelle, 1))', fontWeight: 800, color: 'var(--lb-doux, #8C5A40)', textTransform: 'uppercase', letterSpacing: '0.06em', margin: '0 0 8px' }}>{t.ajouter.scanSimple.reconnuTitre}</p>
                <ul style={{ listStyle: 'none', padding: 0, margin: 0, display: 'flex', flexDirection: 'column', gap: 6 }}>
                  {scanReconnu.map((r, i) => (
                    <li key={r.cle} className="scan-item" style={{ animationDelay: `${i * 0.12}s`, display: 'flex', gap: 8, alignItems: 'baseline', fontSize: 'calc(13px * var(--lb-echelle, 1))' }}>
                      <span style={{ color: r.valeur ? 'var(--lb-accent, #C8431A)' : '#B8A890', display: 'inline-flex', transform: 'translateY(2px)' }}>
                        <Icone nom={r.valeur ? 'coche' : 'autre'} taille={14} />
                      </span>
                      <span style={{ color: 'var(--lb-doux, #8C5A40)', minWidth: 86 }}>{r.cle}</span>
                      <span style={{ color: r.valeur ? 'var(--lb-texte, #1A1410)' : '#B8A890', fontWeight: r.valeur ? 600 : 400, minWidth: 0, overflowWrap: 'anywhere' }}>{r.valeur || t.ajouter.scanSimple.nonTrouve}</span>
                    </li>
                  ))}
                </ul>
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, marginTop: 12 }}>
                  {affiche && (image === affiche.fichier
                    ? <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6, fontSize: 'calc(12px * var(--lb-echelle, 1))', fontWeight: 700, color: 'var(--lb-doux, #8C5A40)', background: 'var(--lb-fond, #F7F2E8)', borderRadius: 999, padding: '7px 12px' }}><Icone nom="coche" taille={13} />{t.ajouter.scanSimple.afficheUtilisee}</span>
                    : !image && !imageUnsplash && !typeMimeScan(affiche.fichier).includes('hei') && (
                      <button type="button" onClick={() => { setImage(affiche.fichier); setImageUnsplash(null); setShowImageBloc(false) }}
                        style={{ display: 'inline-flex', alignItems: 'center', gap: 6, fontSize: 'calc(12px * var(--lb-echelle, 1))', fontWeight: 700, color: 'var(--lb-accent, #C8431A)', background: 'color-mix(in srgb, var(--lb-accent, #C8431A) 6%, transparent)', border: '1px solid color-mix(in srgb, var(--lb-accent, #C8431A) 35%, transparent)', borderRadius: 999, padding: '7px 12px', cursor: 'pointer' }}>
                        <Icone nom="carte" taille={14} />{t.ajouter.scanSimple.utiliserAffiche}
                      </button>
                    ))}
                  {scanMultiTotal <= 1 && (
                    <button type="button" onClick={() => scanInputRef.current?.click()}
                      style={{ display: 'inline-flex', alignItems: 'center', gap: 6, fontSize: 'calc(12px * var(--lb-echelle, 1))', fontWeight: 700, color: 'var(--lb-doux, #8C5A40)', background: 'var(--lb-surface, #FFFFFF)', border: '1px solid var(--lb-bord, #E8E0D0)', borderRadius: 999, padding: '7px 12px', cursor: 'pointer' }}>
                      <Icone nom="scan" taille={14} />{t.ajouter.scanSimple.nouvelleAffiche}
                    </button>
                  )}
                </div>
              </div>
            </div>
          )}

          {filledByScan && (
            <div style={{
              borderRadius: 'calc(12px * var(--lb-rayon, 1))',
              border: alerteRgpd ? '1px solid color-mix(in srgb, var(--lb-accent, #C8431A) 50%, transparent)' : '1px solid rgba(212,168,32,0.4)',
              background: alerteRgpd ? 'color-mix(in srgb, var(--lb-accent, #C8431A) 6%, transparent)' : 'rgba(212,168,32,0.06)',
              padding: '14px 16px',
              marginTop: 8,
            }}>
              <p style={{ fontWeight: 'bold', fontSize: 'calc(13px * var(--lb-echelle, 1))', color: alerteRgpd ? 'var(--lb-accent, #C8431A)' : '#D4A820', marginBottom: 8 }}>
                {t.ajouter.rgpd.verifieAvantPublier}
              </p>
              {alerteRgpd && (
                <p style={{ fontSize: 'calc(12px * var(--lb-echelle, 1))', color: 'var(--lb-accent, #C8431A)', marginBottom: 8, fontWeight: 'bold' }}>
                  {t.ajouter.rgpd.donneesMasquees}
                </p>
              )}
              <div style={{ display: 'flex', gap: 16, flexWrap: 'wrap' }}>
                <div style={{ flex: 1, minWidth: 140 }}>
                  <p style={{ fontSize: 'calc(11px * var(--lb-echelle, 1))', color: 'var(--lb-doux, #8C5A40)', fontWeight: 'bold', marginBottom: 4, textTransform: 'uppercase', letterSpacing: '0.05em' }}>{t.ajouter.rgpd.aRetirer}</p>
                  {[t.ajouter.rgpd.telephonePersonnel, t.ajouter.rgpd.emailPersonnel, t.ajouter.rgpd.adressePersonnelle].map(item => (
                    <p key={item} style={{ fontSize: 'calc(12px * var(--lb-echelle, 1))', color: 'var(--lb-accent, #C8431A)', marginBottom: 2 }}>✗ {item}</p>
                  ))}
                </div>
                <div style={{ flex: 1, minWidth: 140 }}>
                  <p style={{ fontSize: 'calc(11px * var(--lb-echelle, 1))', color: 'var(--lb-doux, #8C5A40)', fontWeight: 'bold', marginBottom: 4, textTransform: 'uppercase', letterSpacing: '0.05em' }}>{t.ajouter.rgpd.okAConserver}</p>
                  {[t.ajouter.rgpd.nomEvenement, t.ajouter.rgpd.lieuPublic, t.ajouter.rgpd.dateEtHeure, t.ajouter.rgpd.prix, t.ajouter.rgpd.siteWebOfficiel, t.ajouter.rgpd.pageOfficielle].map(item => (
                    <p key={item} style={{ fontSize: 'calc(12px * var(--lb-echelle, 1))', color: 'var(--lb-texte, #1A1410)', marginBottom: 2 }}>✓ {item}</p>
                  ))}
                </div>
              </div>
            </div>
          )}
          {modeSaisie === 'formulaire' && !filledByScan && (
            <p style={{ color: 'var(--lb-doux, #8C5A40)', fontSize: 'calc(13px * var(--lb-echelle, 1))' }}>{t.ajouter.sous_titre}</p>
          )}
        </div>

        {scanMultiSelectMode && scanMultiEvents.length > 0 && (
          <div style={{ background: 'var(--lb-surface, #FFFFFF)', border: '2px solid var(--lb-accent, #C8431A)', borderRadius: 'calc(16px * var(--lb-rayon, 1))', padding: 20, marginBottom: 24 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
              <h3 style={{ fontSize: 'calc(15px * var(--lb-echelle, 1))', fontWeight: 'bold', color: 'var(--lb-texte, #1A1410)', margin: 0 }}>
                <Icone nom="formulaire" taille={15} />{' '}{scanMultiEvents.length} {t.ajouter.multiScan.evenementsDetectes}
              </h3>
              <span style={{ fontSize: 'calc(12px * var(--lb-echelle, 1))', color: 'var(--lb-doux, #8C5A40)' }}>
                {scanMultiSelected.size} {t.ajouter.multiScan.selectionnes}
              </span>
            </div>
            <p style={{ fontSize: 'calc(13px * var(--lb-echelle, 1))', color: 'var(--lb-doux, #8C5A40)', marginBottom: 14 }}>
              {t.ajouter.multiScan.instructionSelection}
            </p>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 8, marginBottom: 16 }}>
              {scanMultiEvents.map((ev, i) => (
                <div
                  key={i}
                  onClick={() => setScanMultiSelected(prev => {
                    const next = new Set(prev)
                    if (next.has(i)) next.delete(i)
                    else next.add(i)
                    return next
                  })}
                  style={{
                    display: 'flex', gap: 12, alignItems: 'flex-start', cursor: 'pointer',
                    background: scanMultiSelected.has(i) ? 'color-mix(in srgb, var(--lb-accent, #C8431A) 6%, transparent)' : 'var(--lb-fond, #F7F2E8)',
                    border: `1px solid ${scanMultiSelected.has(i) ? 'color-mix(in srgb, var(--lb-accent, #C8431A) 30%, transparent)' : 'var(--lb-bord, #E8E0D0)'}`,
                    borderRadius: 'calc(10px * var(--lb-rayon, 1))', padding: '10px 14px',
                  }}
                >
                  <input type="checkbox" checked={scanMultiSelected.has(i)} onChange={() => {}}
                    style={{ marginTop: 2, accentColor: '#C8431A', flexShrink: 0 }} />
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <p style={{ fontWeight: 'bold', fontSize: 'calc(13px * var(--lb-echelle, 1))', color: 'var(--lb-texte, #1A1410)', marginBottom: 2 }}>
                      {ev.titre || 'Sans titre'}
                    </p>
                    <p style={{ fontSize: 'calc(11px * var(--lb-echelle, 1))', color: 'var(--lb-doux, #8C5A40)' }}>
                      {ev.date_debut && `${ev.date_debut}`}
                      {ev.heure_debut && ` · ${ev.heure_debut}`}
                      {ev.lieu && ` · ${ev.lieu}`}
                      {ev.ville && `, ${ev.ville}`}
                    </p>
                  </div>
                </div>
              ))}
            </div>
            {affiche && !typeMimeScan(affiche.fichier).includes('hei') && (
              <div style={{ borderTop: '1px dashed var(--lb-bord, #E8E0D0)', paddingTop: 12, marginBottom: 14 }}>
                <p style={{ fontSize: 'calc(11px * var(--lb-echelle, 1))', fontWeight: 800, color: 'var(--lb-doux, #8C5A40)', textTransform: 'uppercase', letterSpacing: '0.05em', margin: '0 0 8px' }}>
                  {t.ajouter.multiScan.imageTitre}
                </p>
                {([
                  { cle: 'affiche' as const, titre: t.ajouter.multiScan.garderAffiche.replace('{n}', String(scanMultiSelected.size)), aide: t.ajouter.multiScan.garderAfficheAide },
                  { cle: 'chacun' as const, titre: t.ajouter.multiScan.imageChacun, aide: t.ajouter.multiScan.imageChacunAide },
                ]).map(o => (
                  <label key={o.cle} style={{
                    display: 'flex', gap: 10, alignItems: 'center', cursor: 'pointer', marginBottom: 6,
                    border: `1px solid ${imageMulti === o.cle ? 'var(--lb-accent, #C8431A)' : 'var(--lb-bord, #E8E0D0)'}`,
                    background: imageMulti === o.cle ? 'color-mix(in srgb, var(--lb-accent, #C8431A) 6%, transparent)' : 'var(--lb-surface, #FFFFFF)',
                    borderRadius: 'calc(12px * var(--lb-rayon, 1))', padding: '8px 10px',
                  }}>
                    <input type="radio" name="image-multi" checked={imageMulti === o.cle} onChange={() => setImageMulti(o.cle)}
                      style={{ accentColor: '#C8431A', flexShrink: 0 }} />
                    {o.cle === 'affiche'
                      // eslint-disable-next-line @next/next/no-img-element
                      ? <img src={affiche.url} alt="" style={{ width: 34, height: 44, objectFit: 'cover', borderRadius: 'calc(6px * var(--lb-rayon, 1))', flex: 'none' }} />
                      : <span style={{ width: 34, height: 44, borderRadius: 'calc(6px * var(--lb-rayon, 1))', border: '1.5px dashed #C9B79F', color: '#C9B79F', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 'calc(16px * var(--lb-echelle, 1))', flex: 'none' }}>＋</span>}
                    <span style={{ fontSize: 'calc(13px * var(--lb-echelle, 1))', color: 'var(--lb-texte, #1A1410)', lineHeight: 1.3 }}>
                      {o.titre}
                      <small style={{ display: 'block', fontSize: 'calc(11px * var(--lb-echelle, 1))', color: 'var(--lb-doux, #8C5A40)' }}>{o.aide}</small>
                    </span>
                  </label>
                ))}
              </div>
            )}
            <div style={{ display: 'flex', gap: 10 }}>
              <button
                onClick={() => setScanMultiSelectMode(false)}
                style={{ flex: 1, background: 'var(--lb-surface, #FFFFFF)', color: 'var(--lb-doux, #8C5A40)', border: '1px solid var(--lb-bord, #E8E0D0)', borderRadius: 'calc(10px * var(--lb-rayon, 1))', padding: '10px', fontSize: 'calc(13px * var(--lb-echelle, 1))', cursor: 'pointer' }}
              >
                {t.ajouter.annuler}
              </button>
              <button
                disabled={scanMultiSelected.size === 0}
                onClick={async () => {
                  const selectedEvents = [...scanMultiSelected].sort().map(i => scanMultiEvents[i])
                  setScanMultiEvents(selectedEvents)
                  setScanMultiTotal(selectedEvents.length)
                  setScanMultiIndex(0)
                  setScanMultiSelectMode(false)
                  await chargerEvenementScan(selectedEvents, 0, selectedEvents.length)
                }}
                style={{
                  flex: 2, background: scanMultiSelected.size === 0 ? 'var(--lb-puce, #E8E0D0)' : 'var(--lb-accent, #C8431A)',
                  color: 'white', border: 'none', borderRadius: 'calc(10px * var(--lb-rayon, 1))', padding: '10px',
                  fontSize: 'calc(13px * var(--lb-echelle, 1))', fontWeight: 'bold', cursor: scanMultiSelected.size === 0 ? 'not-allowed' : 'pointer'
                }}
              >
                {String(t.ajouter.continuerAvec).replace('{n}', String(scanMultiSelected.size)).replace('{s}', scanMultiSelected.size > 1 ? 's' : '')}
              </button>
            </div>
          </div>
        )}

        {afficherFormulaire && (
        <form
          onSubmit={handleSubmit}
          onInvalidCapture={e => {
            // Un champ obligatoire dans une section repliée : on rouvre la section puis on le montre
            const champ = e.target as HTMLElement
            const id = champ.closest('[data-section]')?.getAttribute('data-section') as IdSection | null
            if (id && !sectionsOuvertes[id]) {
              setSectionsOuvertes(o => ({ ...o, [id]: true }))
              setTimeout(() => { if ('reportValidity' in champ) (champ as HTMLInputElement).reportValidity() }, 50)
            }
          }}
          style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>

          {brouillonEtat === 'repris' && (
            <p role="status" style={{ margin: 0, background: 'var(--lb-surface, #fff)', border: '1px solid var(--lb-bord, #E8E0D0)', borderRadius: 'calc(12px * var(--lb-rayon, 1))', padding: '10px 14px', fontSize: 'calc(13px * var(--lb-echelle, 1))', color: 'var(--lb-texte, #1A1410)' }}>
              {t.ajouter.brouillonRepris}
            </p>
          )}

          {!brouillonId && mesBrouillons.length > 0 && (
            <details style={{ background: 'var(--lb-surface, #fff)', border: '1px solid var(--lb-bord, #E8E0D0)', borderRadius: 'calc(12px * var(--lb-rayon, 1))', padding: '10px 14px' }}>
              <summary style={{ cursor: 'pointer', fontSize: 'calc(14px * var(--lb-echelle, 1))', fontWeight: 700, color: 'var(--lb-texte, #1A1410)' }}>
                {t.ajouter.brouillonsReprendre} ({mesBrouillons.length})
              </summary>
              <ul style={{ listStyle: 'none', padding: 0, margin: '8px 0 0', display: 'flex', flexDirection: 'column', gap: 4 }}>
                {mesBrouillons.slice(0, 20).map(b => (
                  <li key={b.id}>
                    <a href={`/ajouter?brouillon=${b.id}`} style={{ display: 'block', padding: '8px 10px', borderRadius: 'calc(8px * var(--lb-rayon, 1))', background: 'var(--lb-fond, #F7F2E8)', color: 'var(--lb-texte, #1A1410)', textDecoration: 'none', fontSize: 'calc(14px * var(--lb-echelle, 1))', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                      {b.titre?.trim() || t.organisation.gestion.sansTitre}
                    </a>
                  </li>
                ))}
              </ul>
            </details>
          )}

          {copie && (
            <div style={{ background: 'linear-gradient(160deg,var(--lb-accent, #C8431A),#8C3A18)', color: '#F7F2E8', borderRadius: 'calc(14px * var(--lb-rayon, 1))', padding: '12px 16px', marginBottom: 4 }}>
              <p style={{ margin: 0, fontWeight: 700, fontSize: 'calc(14px * var(--lb-echelle, 1))' }}>⧉ {t.ajouter.copie.bandeauTitre.replace('{titre}', copie.titre)}</p>
              <p style={{ margin: '4px 0 0', fontSize: 'calc(13px * var(--lb-echelle, 1))', opacity: 0.9 }}>{t.ajouter.copie.bandeauTexte}</p>
            </div>
          )}

          {scanMultiTotal > 1 && (
            <div style={{ background: 'var(--lb-accent, #C8431A)', color: 'white', borderRadius: 'calc(10px * var(--lb-rayon, 1))', padding: '12px 16px', marginBottom: 16 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 }}>
                <span style={{ fontWeight: 'bold', fontSize: 'calc(14px * var(--lb-echelle, 1))' }}><Icone nom="formulaire" taille={15} />{' '}Événement {scanMultiIndex + 1} / {scanMultiTotal}</span>
                <div style={{ display: 'flex', gap: 6 }}>
                  {Array.from({ length: scanMultiTotal }, (_, i) => (
                    <div key={i} style={{ width: 8, height: 8, borderRadius: '50%', background: i === scanMultiIndex ? 'var(--lb-surface, #FFFFFF)' : 'color-mix(in srgb, var(--lb-surface, #FFFFFF) 40%, transparent)' }} />
                  ))}
                </div>
              </div>
              <p style={{ fontSize: 'calc(12px * var(--lb-echelle, 1))', opacity: 0.85, margin: 0 }}>
                Vérifie et complète les infos, puis soumets ou passe au suivant.
              </p>
            </div>
          )}

          <SectionFormulaire id="essentiel" icone="cible" titre={t.ajouter.scanSimple.sectionEssentiel} statut={filledByScan ? statutsSections.essentiel : null}
            ouvert={sectionsOuvertes.essentiel} onBasculer={() => basculerSection('essentiel')}
            libelleRempli={t.ajouter.scanSimple.rempli} libelleAConfirmer={t.ajouter.scanSimple.aConfirmer}>
            <div>
              <label style={labelStyle}>{t.ajouter.titre}</label>
              <input name="titre" value={form.titre} placeholder={t.ajouter.placeholderTitre} onChange={handleChange} onBlur={gererBlurChampObligatoire('titre', form.titre, t.loyita.formulaire_titre)} style={inputStyle} required />
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                <button
                  type="button"
                  onClick={() => setSoumisEnTantQue('organisateur')}
                  style={{ display: 'flex', alignItems: 'center', gap: 14, padding: '14px 16px', borderRadius: 'calc(12px * var(--lb-rayon, 1))', textAlign: 'left', cursor: 'pointer', background: soumisEnTantQue === 'organisateur' ? 'color-mix(in srgb, var(--lb-accent, #C8431A) 10%, transparent)' : 'var(--lb-surface, #FFFFFF)', border: soumisEnTantQue === 'organisateur' ? '2px solid var(--lb-accent, #C8431A)' : '1px solid var(--lb-bord, #E8E0D0)', width: '100%' }}
                >
                  <span style={{ fontSize: 'calc(28px * var(--lb-echelle, 1))', flexShrink: 0 }}><Icone nom="festival" taille={28} /></span>
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <p style={{ color: 'var(--lb-texte, #1A1410)', fontSize: 'calc(14px * var(--lb-echelle, 1))', fontWeight: 'bold', marginBottom: 2 }}>{t.ajouter.roleOrganisateur}</p>
                    <p style={{ color: 'var(--lb-doux, #8C5A40)', fontSize: 'calc(12px * var(--lb-echelle, 1))' }}>{t.ajouter.roleOrganisateurDesc}</p>
                  </div>
                  {soumisEnTantQue === 'organisateur' && <span style={{ color: 'var(--lb-accent, #C8431A)', fontSize: 'calc(18px * var(--lb-echelle, 1))', flexShrink: 0 }}>✓</span>}
                </button>
                <button
                  type="button"
                  onClick={() => setSoumisEnTantQue('contributeur')}
                  style={{ display: 'flex', alignItems: 'center', gap: 14, padding: '14px 16px', borderRadius: 'calc(12px * var(--lb-rayon, 1))', textAlign: 'left', cursor: 'pointer', background: soumisEnTantQue === 'contributeur' ? 'rgba(212,168,32,0.10)' : 'var(--lb-surface, #FFFFFF)', border: soumisEnTantQue === 'contributeur' ? '2px solid #D4A820' : '1px solid var(--lb-bord, #E8E0D0)', width: '100%' }}
                >
                  <span style={{ fontSize: 'calc(28px * var(--lb-echelle, 1))', flexShrink: 0 }}><Icone nom="palier" taille={28} /></span>
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <p style={{ color: 'var(--lb-texte, #1A1410)', fontSize: 'calc(14px * var(--lb-echelle, 1))', fontWeight: 'bold', marginBottom: 2 }}>{t.ajouter.roleContributeur}</p>
                    <p style={{ color: 'var(--lb-doux, #8C5A40)', fontSize: 'calc(12px * var(--lb-echelle, 1))' }}>{t.ajouter.roleContributeurDesc}</p>
                  </div>
                  {soumisEnTantQue === 'contributeur' && <span style={{ color: '#D4A820', fontSize: 'calc(18px * var(--lb-echelle, 1))', flexShrink: 0 }}>✓</span>}
                </button>
              </div>

            <div>
              <label style={labelStyle}>{t.ajouter.organisateur}</label>
              <input name="organisateur" value={form.organisateur} onChange={handleChange} placeholder={t.ajouter.placeholderOrganisateur} style={inputStyle} />
            </div>

            <div>
              <label style={labelStyle}>{t.ajouter.type}</label>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8, marginTop: 4 }}>
                {EVENT_TYPES.map(type => (
                  <button key={type.id} type="button" onClick={() => setSelectedType(type.id)} style={{ display: 'flex', alignItems: 'center', gap: 8, padding: '10px 12px', borderRadius: 'calc(10px * var(--lb-rayon, 1))', fontSize: 'calc(13px * var(--lb-echelle, 1))', textAlign: 'left', cursor: 'pointer', background: selectedType === type.id ? 'color-mix(in srgb, var(--lb-accent, #C8431A) 15%, transparent)' : 'var(--lb-surface, #FFFFFF)', border: selectedType === type.id ? '1px solid var(--lb-accent, #C8431A)' : '1px solid var(--lb-bord, #E8E0D0)', color: selectedType === type.id ? 'var(--lb-texte, #1A1410)' : 'var(--lb-doux, #8C5A40)' }}>
                    <span style={{ display: 'inline-flex', color: selectedType === type.id ? 'var(--lb-accent, #C8431A)' : 'var(--lb-doux, #8C5A40)' }}><Icone nom={type.icone} taille={18} /></span><span>{(t.ajouter.typesItems as Record<string,string>)[String(type.id)] || type.nom}</span>
                  </button>
                ))}
              </div>
            </div>

            <div>
              <label style={labelStyle}>{t.ajouter.themesLabel} <span style={{ color: 'var(--lb-doux, #8C5A40)' }}>{t.ajouter.themesAide}</span></label>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, marginTop: 4 }}>
                {themesParents.map(theme => (
                  <button key={theme.id} type="button" onClick={() => toggleTheme(theme.id)} style={{ display: 'flex', alignItems: 'center', gap: 6, padding: '6px 12px', borderRadius: 999, fontSize: 'calc(12px * var(--lb-echelle, 1))', cursor: 'pointer', background: selectedThemes.includes(theme.id) ? 'color-mix(in srgb, var(--lb-accent, #C8431A) 15%, transparent)' : 'var(--lb-surface, #FFFFFF)', border: selectedThemes.includes(theme.id) ? '1px solid var(--lb-accent, #C8431A)' : '1px solid var(--lb-bord, #E8E0D0)', color: selectedThemes.includes(theme.id) ? 'var(--lb-texte, #1A1410)' : 'var(--lb-doux, #8C5A40)' }}>
                    <span>{theme.nom}</span>
                  </button>
                ))}
              </div>
              {themesParents
                .filter(parent => selectedThemes.includes(parent.id) && themesEnfantsParParent(parent.id).length > 0)
                .map(parent => (
                  <div key={parent.id} style={{ marginTop: 10, paddingLeft: 12, borderLeft: '2px solid var(--lb-bord, #E8E0D0)' }}>
                    <p style={{ color: 'var(--lb-doux, #8C5A40)', fontSize: 'calc(11px * var(--lb-echelle, 1))', marginBottom: 6 }}>{parent.nom} — précise si possible :</p>
                    <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
                      {themesEnfantsParParent(parent.id).map(enfant => (
                        <button key={enfant.id} type="button" onClick={() => toggleTheme(enfant.id)} style={{ display: 'flex', alignItems: 'center', gap: 6, padding: '5px 10px', borderRadius: 999, fontSize: 'calc(11px * var(--lb-echelle, 1))', cursor: 'pointer', background: selectedThemes.includes(enfant.id) ? 'color-mix(in srgb, var(--lb-accent, #C8431A) 15%, transparent)' : 'var(--lb-surface, #FFFFFF)', border: selectedThemes.includes(enfant.id) ? '1px solid var(--lb-accent, #C8431A)' : '1px solid var(--lb-bord, #E8E0D0)', color: selectedThemes.includes(enfant.id) ? 'var(--lb-texte, #1A1410)' : 'var(--lb-doux, #8C5A40)' }}>
                          <span>{enfant.nom}</span>
                        </button>
                      ))}
                    </div>
                  </div>
                ))}
            </div>
          </SectionFormulaire>

          <SectionFormulaire id="date" icone="date" titre={t.ajouter.scanSimple.sectionDate} statut={filledByScan ? statutsSections.date : null}
            ouvert={sectionsOuvertes.date} onBasculer={() => basculerSection('date')}
            libelleRempli={t.ajouter.scanSimple.rempli} libelleAConfirmer={t.ajouter.scanSimple.aConfirmer}>
            <div>
              <button type="button" onClick={() => { setMultiJours(!multiJours); if (multiJours) setForm(f => ({ ...f, date_fin: '' })) }} style={{ display: 'flex', alignItems: 'center', gap: 10, background: multiJours ? 'color-mix(in srgb, var(--lb-accent, #C8431A) 12%, transparent)' : 'var(--lb-surface, #FFFFFF)', border: multiJours ? '1px solid var(--lb-accent, #C8431A)' : '1px solid var(--lb-bord, #E8E0D0)', borderRadius: 'calc(10px * var(--lb-rayon, 1))', padding: '10px 14px', color: multiJours ? 'var(--lb-texte, #1A1410)' : 'var(--lb-doux, #8C5A40)', fontSize: 'calc(13px * var(--lb-echelle, 1))', cursor: 'pointer', width: '100%', textAlign: 'left' }}>
                <span style={{ display: 'inline-flex', width: 18, height: 18, borderRadius: 'calc(5px * var(--lb-rayon, 1))', border: '1.5px solid var(--lb-accent, #C8431A)', background: multiJours ? 'var(--lb-accent, #C8431A)' : 'var(--lb-surface, #FFFFFF)', color: '#F7F2E8', alignItems: 'center', justifyContent: 'center' }}>{multiJours && <Icone nom="coche" taille={13} />}</span>
                <span>{t.ajouter.multiJours}</span>
              </button>
            </div>

            <div style={{ display: 'flex', gap: 12 }}>
              <div style={{ flex: 1 }}>
                <label style={labelStyle}>{multiJours ? t.ajouter.dateDebut : t.ajouter.date}{copie && <span style={{ color: 'var(--lb-accent, #C8431A)', marginLeft: 6, textTransform: 'none' }}>· {t.ajouter.copie.aVerifier}</span>}</label>
                <input type="date" name="date" value={form.date} onChange={handleChange} onBlur={gererBlurChampObligatoire('date', form.date, t.loyita.formulaire_date)} style={inputStyle} required />
              </div>
              {multiJours && (
                <div style={{ flex: 1 }}>
                  <label style={labelStyle}>{t.ajouter.dateFin}</label>
                  <input type="date" name="date_fin" value={form.date_fin} min={form.date || undefined} onChange={handleChange} onBlur={multiJours ? gererBlurChampObligatoire('date_fin', form.date_fin, t.loyita.formulaire_date_fin) : undefined} style={inputStyle} required={multiJours} />
                </div>
              )}
            </div>

            <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 12 }}>
              <input
                type="checkbox"
                id="toute-journee"
                checked={touteJournee}
                onChange={e => {
                  setTouteJournee(e.target.checked)
                  if (e.target.checked) {
                    setForm(prev => ({ ...prev, heure_debut: '', heure_fin: '' }))
                  }
                }}
                style={{ width: 16, height: 16, cursor: 'pointer', accentColor: '#C8431A' }}
              />
              <label htmlFor="toute-journee" style={{ fontSize: 'calc(14px * var(--lb-echelle, 1))', color: 'var(--lb-texte, #1A1410)', cursor: 'pointer' }}>
                {t.ajouter.touteJournee}
              </label>
            </div>

            {!touteJournee && (
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 12 }}>
              <div style={{ flex: '1 1 200px', minWidth: 0 }}>
                <label style={labelStyle}>{t.ajouter.heureDebut}</label>
                <div style={{ display: 'flex', gap: 8 }}>
                  <select
                    value={form.heure_debut.split(':')[0] || ''}
                    onChange={e => setForm(prev => ({
                      ...prev,
                      heure_debut: e.target.value + ':' + (prev.heure_debut.split(':')[1] || '00'),
                    }))}
                    style={selectHeureStyle}
                  >
                    <option value="">HH</option>
                    {Array.from({ length: 24 }, (_, i) => (
                      <option key={i} value={String(i).padStart(2, '0')}>{String(i).padStart(2, '0')}</option>
                    ))}
                  </select>
                  <span style={{ alignSelf: 'center', color: 'var(--lb-doux, #8C5A40)' }}>:</span>
                  <select
                    value={form.heure_debut.split(':')[1] || ''}
                    onChange={e => setForm(prev => ({
                      ...prev,
                      heure_debut: (prev.heure_debut.split(':')[0] || '00') + ':' + e.target.value,
                    }))}
                    style={selectHeureStyle}
                  >
                    <option value="">MM</option>
                    <option value="00">00</option>
                    <option value="15">15</option>
                    <option value="30">30</option>
                    <option value="45">45</option>
                  </select>
                </div>
              </div>
              <div style={{ flex: '1 1 200px', minWidth: 0 }}>
                <label style={labelStyle}>{t.ajouter.heureFin} <span style={{ color: 'var(--lb-doux, #8C5A40)' }}>{t.ajouter.heureFinOptionnel}</span></label>
                <div style={{ display: 'flex', gap: 8 }}>
                  <select
                    value={form.heure_fin.split(':')[0] || ''}
                    onChange={e => setForm(prev => ({
                      ...prev,
                      heure_fin: e.target.value + ':' + (prev.heure_fin.split(':')[1] || '00'),
                    }))}
                    style={selectHeureStyle}
                  >
                    <option value="">HH</option>
                    {Array.from({ length: 24 }, (_, i) => (
                      <option key={i} value={String(i).padStart(2, '0')}>{String(i).padStart(2, '0')}</option>
                    ))}
                  </select>
                  <span style={{ alignSelf: 'center', color: 'var(--lb-doux, #8C5A40)' }}>:</span>
                  <select
                    value={form.heure_fin.split(':')[1] || ''}
                    onChange={e => setForm(prev => ({
                      ...prev,
                      heure_fin: (prev.heure_fin.split(':')[0] || '00') + ':' + e.target.value,
                    }))}
                    style={selectHeureStyle}
                  >
                    <option value="">MM</option>
                    <option value="00">00</option>
                    <option value="15">15</option>
                    <option value="30">30</option>
                    <option value="45">45</option>
                  </select>
                </div>
              </div>
            </div>
            )}

            {/* ── F8 — Récurrence ── */}
            <div>
              <button type="button" onClick={() => setEstRecurrent(!estRecurrent)} style={{ display: 'flex', alignItems: 'center', gap: 10, background: estRecurrent ? 'color-mix(in srgb, var(--lb-accent, #C8431A) 12%, transparent)' : 'var(--lb-surface, #FFFFFF)', border: estRecurrent ? '1px solid var(--lb-accent, #C8431A)' : '1px solid var(--lb-bord, #E8E0D0)', borderRadius: 'calc(10px * var(--lb-rayon, 1))', padding: '10px 14px', color: estRecurrent ? 'var(--lb-texte, #1A1410)' : 'var(--lb-doux, #8C5A40)', fontSize: 'calc(13px * var(--lb-echelle, 1))', cursor: 'pointer', width: '100%', textAlign: 'left' as const }}>
                <span style={{ display: 'inline-flex', width: 18, height: 18, borderRadius: 'calc(5px * var(--lb-rayon, 1))', border: '1.5px solid var(--lb-accent, #C8431A)', background: estRecurrent ? 'var(--lb-accent, #C8431A)' : 'var(--lb-surface, #FFFFFF)', color: '#F7F2E8', alignItems: 'center', justifyContent: 'center' }}>{estRecurrent && <Icone nom="coche" taille={13} />}</span>
                <span>{t.ajouter.recurrence.seRepete}</span>
              </button>

              {estRecurrent && (
                <div style={{ background: 'color-mix(in srgb, var(--lb-accent, #C8431A) 4%, transparent)', border: '1px solid color-mix(in srgb, var(--lb-accent, #C8431A) 20%, transparent)', borderRadius: 'calc(12px * var(--lb-rayon, 1))', padding: '16px', marginTop: 8, display: 'flex', flexDirection: 'column', gap: 14 }}>
                  <div>
                    <label style={labelStyle}>{t.ajouter.recurrence.frequence}</label>
                    <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, marginTop: 4 }}>
                      {[
                        { key: 'quotidien',    label: t.ajouter.recurrence.quotidien },
                        { key: 'hebdomadaire', label: t.ajouter.recurrence.hebdomadaire },
                        { key: 'mensuel',      label: t.ajouter.recurrence.mensuel },
                        { key: 'annuel',       label: t.ajouter.recurrence.annuel },
                      ].map(opt => (
                        <button key={opt.key} type="button" onClick={() => setTypeRecurrence(opt.key as typeof typeRecurrence)} style={{ padding: '7px 14px', borderRadius: 999, fontSize: 'calc(12px * var(--lb-echelle, 1))', fontWeight: 'bold', border: 'none', cursor: 'pointer', background: typeRecurrence === opt.key ? 'var(--lb-accent, #C8431A)' : 'color-mix(in srgb, var(--lb-surface, #FFFFFF) 60%, transparent)', color: typeRecurrence === opt.key ? 'white' : 'var(--lb-doux, #8C5A40)' }}>{opt.label}</button>
                      ))}
                    </div>
                  </div>

                  {typeRecurrence === 'hebdomadaire' && (
                    <div>
                      <label style={labelStyle}>{t.ajouter.recurrence.joursDeLaSemaine}</label>
                      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, marginTop: 4 }}>
                        {['Lundi','Mardi','Mercredi','Jeudi','Vendredi','Samedi','Dimanche'].map((jour, idx) => {
                          const actif = joursRecurrence.includes(jour)
                          const cles = ['lundi','mardi','mercredi','jeudi','vendredi','samedi','dimanche'] as const
                          const label = t.ajouter.recurrence[cles[idx]]
                          return (
                            <button key={jour} type="button" onClick={() => setJoursRecurrence(prev => actif ? prev.filter(j => j !== jour) : [...prev, jour])} style={{ padding: '6px 12px', borderRadius: 999, fontSize: 'calc(12px * var(--lb-echelle, 1))', fontWeight: 'bold', border: actif ? 'none' : '1px solid var(--lb-bord, #E8E0D0)', cursor: 'pointer', background: actif ? 'var(--lb-accent, #C8431A)' : 'var(--lb-surface, #FFFFFF)', color: actif ? 'white' : 'var(--lb-doux, #8C5A40)' }}>{label}</button>
                          )
                        })}
                      </div>
                    </div>
                  )}

                  <div>
                    <label style={labelStyle}>{t.ajouter.recurrence.finRecurrence}</label>
                    <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, marginTop: 4, marginBottom: 10 }}>
                      {[
                        { key: 'sans_fin',    label: t.ajouter.recurrence.sansFin },
                        { key: 'date',        label: t.ajouter.recurrence.finDate },
                        { key: 'occurrences', label: t.ajouter.recurrence.finOccurrences },
                      ].map(f => (
                        <button key={f.key} type="button" onClick={() => setFinRecurrenceType(f.key as typeof finRecurrenceType)} style={{ padding: '7px 14px', borderRadius: 999, fontSize: 'calc(12px * var(--lb-echelle, 1))', fontWeight: 'bold', border: 'none', cursor: 'pointer', background: finRecurrenceType === f.key ? '#1A1410' : 'color-mix(in srgb, var(--lb-surface, #FFFFFF) 60%, transparent)', color: finRecurrenceType === f.key ? '#F7F2E8' : 'var(--lb-doux, #8C5A40)' }}>{f.label}</button>
                      ))}
                    </div>
                    {finRecurrenceType === 'date' && (
                      <input type="date" value={finRecurrenceDate} onChange={e => setFinRecurrenceDate(e.target.value)} style={{ ...inputStyle, marginTop: 4 }} />
                    )}
                    {finRecurrenceType === 'occurrences' && (
                      <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginTop: 4 }}>
                        <input type="number" min={2} max={52} value={finRecurrenceNb} onChange={e => setFinRecurrenceNb(parseInt(e.target.value))} style={{ ...inputStyle, width: 80 }} />
                        <span style={{ color: 'var(--lb-doux, #8C5A40)', fontSize: 'calc(13px * var(--lb-echelle, 1))' }}>{t.ajouter.recurrence.occurrences}</span>
                      </div>
                    )}
                  </div>
                </div>
              )}
            </div>

            <div>
              <label style={labelStyle}>{t.ajouter.fuseau} <span style={{ color: 'var(--lb-doux, #8C5A40)', marginLeft: 4 }}>{t.ajouter.aideFuseau}</span></label>
              <select name="fuseau_organisateur" value={form.fuseau_organisateur} onChange={(e) => { handleChange(e); setFuseauModifieManuellement(true) }} style={inputStyle}>
                {Object.entries(FUSEAUX_PAR_REGION).map(([region, fuseaux]) => (
                  <optgroup key={region} label={REGIONS[region][langue]}>
                    {fuseaux.map(f => <option key={f.value} value={f.value}>{f.label[langue]}</option>)}
                  </optgroup>
                ))}
              </select>
            </div>
          </SectionFormulaire>

          <SectionFormulaire id="lieu" icone="lieu" titre={t.ajouter.scanSimple.sectionLieu} statut={filledByScan ? statutsSections.lieu : null}
            ouvert={sectionsOuvertes.lieu} onBasculer={() => basculerSection('lieu')}
            libelleRempli={t.ajouter.scanSimple.rempli} libelleAConfirmer={t.ajouter.scanSimple.aConfirmer}>
            <div style={{ display: 'flex', gap: 12 }}>
              <div style={{ flex: 1 }}>
                <label style={labelStyle}>{t.ajouter.ville}{copie && !form.ville && <span style={{ color: 'var(--lb-accent, #C8431A)', marginLeft: 6, textTransform: 'none' }}>· {t.ajouter.copie.aChanger}</span>}</label>
                <input name="ville" value={form.ville} placeholder={t.ajouter.placeholderVille} onChange={handleChange} onBlur={gererBlurChampObligatoire('ville', form.ville, t.loyita.formulaire_ville)} style={inputStyle} required />
              </div>
              <div style={{ flex: 1 }}>
                <label style={labelStyle}>{t.ajouter.pays}</label>
                <input name="pays" value={form.pays} placeholder={t.ajouter.placeholderPays} onChange={handleChange} onBlur={gererBlurChampObligatoire('pays', form.pays, t.loyita.formulaire_pays)} style={inputStyle} required />
              </div>
            </div>

            <div>
              <label style={labelStyle}>{t.ajouter.nomLieu}{copie && !form.nom_lieu && <span style={{ color: 'var(--lb-accent, #C8431A)', marginLeft: 6, textTransform: 'none' }}>· {t.ajouter.copie.aChanger}</span>}</label>
              <input name="nom_lieu" value={form.nom_lieu} placeholder={t.ajouter.placeholderNomLieu} onChange={handleChange} onBlur={gererBlurChampObligatoire('nom_lieu', form.nom_lieu, t.loyita.formulaire_nom_lieu)} style={inputStyle} required autoComplete="off" />
              <p style={{ color: 'var(--lb-doux, #8C5A40)', fontSize: 'calc(11px * var(--lb-echelle, 1))', marginTop: 4 }}>{t.ajouter.aideLieu}</p>
            </div>

            <div>
              <label style={labelStyle}>{t.ajouter.adresse} <span style={{ color: 'var(--lb-doux, #8C5A40)' }}>{t.ajouter.adresseOptionnel}</span></label>
              <input name="adresse" value={form.adresse} placeholder={t.ajouter.placeholderAdresse} onChange={handleChange} style={inputStyle} />
              <p style={{ color: 'var(--lb-doux, #8C5A40)', fontSize: 'calc(11px * var(--lb-echelle, 1))', marginTop: 4 }}>{t.ajouter.aideAdresse}</p>
            </div>

            <div>
              <label style={labelStyle}>{t.ajouter.localisation}</label>
              <p style={{ color: 'var(--lb-doux, #8C5A40)', fontSize: 'calc(11px * var(--lb-echelle, 1))', marginBottom: 8 }}>{t.ajouter.aideLocalisation}</p>
              <div style={{ position: 'relative' }} ref={suggestionsRef}>
                <input value={rechercheTexte} onChange={handleRechercheChange} onFocus={() => suggestions.length > 0 && setShowSuggestions(true)} placeholder={t.ajouter.placeholderRecherche} style={{ ...inputStyle, border: pinConfirme ? '1px solid #8C5A40' : coordsPin ? '1px solid #D4A820' : '1px solid var(--lb-bord, #E8E0D0)' }} autoComplete="off" />
                {pinConfirme && <span style={{ position: 'absolute', right: 14, top: 14, color: 'var(--lb-doux, #8C5A40)', fontSize: 'calc(16px * var(--lb-echelle, 1))' }}>✓</span>}
                {showSuggestions && suggestions.length > 0 && (
                  <div style={{ position: 'absolute', top: '100%', left: 0, right: 0, zIndex: 100, marginTop: 4, background: 'var(--lb-surface, #FFFFFF)', border: '1px solid var(--lb-bord, #E8E0D0)', borderRadius: 'calc(10px * var(--lb-rayon, 1))', overflow: 'hidden', boxShadow: '0 8px 24px rgba(0,0,0,0.12)' }}>
                    {suggestions.map((s, i) => (
                      <button key={i} type="button" onClick={() => handleSelectSuggestion(s)} style={{ width: '100%', textAlign: 'left', padding: '10px 14px', background: 'transparent', border: 'none', borderBottom: i < suggestions.length - 1 ? '1px solid var(--lb-bord, #E8E0D0)' : 'none', color: 'var(--lb-texte, #1A1410)', fontSize: 'calc(13px * var(--lb-echelle, 1))', cursor: 'pointer', display: 'flex', flexDirection: 'column', gap: 2 }}
                        onMouseEnter={e => (e.currentTarget.style.background = '#F7F2E8')}
                        onMouseLeave={e => (e.currentTarget.style.background = 'transparent')}
                      >
                        <span style={{ fontWeight: 'bold', fontSize: 'calc(13px * var(--lb-echelle, 1))' }}>{s.text || s.place_name.split(',')[0]}</span>
                        <span style={{ color: 'var(--lb-doux, #8C5A40)', fontSize: 'calc(11px * var(--lb-echelle, 1))' }}>{s.place_name}</span>
                      </button>
                    ))}
                  </div>
                )}
              </div>
              {coordsPin && (
                <div style={{ marginTop: 12 }}>
                  <CarteInteractive coords={coordsPin} onCoordsChange={handlePinChange} />
                  {paysIncoherent && paysDuPoint && (() => {
                    const paysPoint = nomPaysAffiche(paysDuPoint.code, paysDuPoint.nom)
                    const paysSaisi = codePaysSaisi ? nomPaysAffiche(codePaysSaisi, form.pays) : form.pays
                    const lieu = (form.nom_lieu || rechercheTexte.split(',')[0] || form.ville).trim()
                    return (
                      <div style={{ background: 'var(--lb-puce, #FBEDE4)', border: '1px solid #E9B79B', borderRadius: 'calc(12px * var(--lb-rayon, 1))', padding: '11px 12px', marginTop: 10 }}>
                        <p style={{ fontSize: 'calc(13px * var(--lb-echelle, 1))', fontWeight: 'bold', color: 'var(--lb-doux, #8C3A18)', margin: '0 0 4px' }}><Icone nom="alerte" taille={15} />{' '}{t.ajouter.alertePaysTitre.replace('{paysPoint}', paysPoint)}</p>
                        <p style={{ fontSize: 'calc(12px * var(--lb-echelle, 1))', color: 'var(--lb-doux, #6B3A22)', margin: 0, lineHeight: 1.45 }}>{t.ajouter.alertePaysTexte.replace('{pays}', paysSaisi)}</p>
                        <button type="button" onClick={chercherDansPaysSaisi} disabled={rechercheEnPays === 'encours'}
                          style={{ display: 'block', width: '100%', marginTop: 10, background: 'var(--lb-accent, #C8431A)', color: 'white', border: 'none', borderRadius: 'calc(20px * var(--lb-rayon, 1))', padding: '10px 12px', fontSize: 'calc(13px * var(--lb-echelle, 1))', fontWeight: 'bold', cursor: 'pointer' }}>
                          {t.ajouter.chercherEnPays.replace('{lieu}', lieu).replace('{pays}', paysSaisi)}
                        </button>
                        <button type="button" onClick={() => setAidePlacement(true)}
                          style={{ display: 'block', width: '100%', marginTop: 7, background: 'var(--lb-surface, #FFFFFF)', color: 'var(--lb-accent, #C8431A)', border: '1px solid var(--lb-accent, #C8431A)', borderRadius: 'calc(20px * var(--lb-rayon, 1))', padding: '9px 12px', fontSize: 'calc(13px * var(--lb-echelle, 1))', fontWeight: 'bold', cursor: 'pointer' }}>
                          {t.ajouter.placerALaMain}
                        </button>
                        {(aidePlacement || rechercheEnPays === 'introuvable') && (
                          <p style={{ fontSize: 'calc(12px * var(--lb-echelle, 1))', color: 'var(--lb-doux, #6B3A22)', margin: '8px 0 0' }}>
                            {rechercheEnPays === 'introuvable' ? t.ajouter.lieuIntrouvableEnPays.replace('{pays}', paysSaisi) : t.ajouter.aidePlacerALaMain}
                          </p>
                        )}
                        <button type="button" onClick={() => setForm(f => ({ ...f, pays: paysDuPoint.nom }))}
                          style={{ display: 'block', margin: '9px auto 0', background: 'none', border: 'none', color: 'var(--lb-doux, #8C5A40)', fontSize: 'calc(12px * var(--lb-echelle, 1))', textDecoration: 'underline', cursor: 'pointer' }}>
                          {t.ajouter.lieuBienEn.replace('{paysPoint}', paysPoint)}
                        </button>
                      </div>
                    )
                  })()}
                  {!paysIncoherent && paysDuPoint && codePaysSaisi && (
                    <p style={{ fontSize: 'calc(12px * var(--lb-echelle, 1))', color: 'var(--lb-texte, #3A2E26)', margin: '8px 0 0' }}>
                      ✓ {t.ajouter.pointVerifie
                        .replace('{pays}', nomPaysAffiche(paysDuPoint.code, paysDuPoint.nom))
                        .replace('{ville}', paysDuPoint.ville ? `, ${paysDuPoint.ville}` : '')}
                    </p>
                  )}
                  <div style={{ marginTop: 10, display: paysIncoherent ? 'none' : 'block' }}>
                    {!pinConfirme ? (
                      <div style={{ display: 'flex', gap: 8 }}>
                        <button type="button" onClick={() => setPinConfirme(true)} style={{ flex: 2, background: '#8C5A40', color: 'white', border: 'none', borderRadius: 'calc(8px * var(--lb-rayon, 1))', padding: '10px 12px', fontSize: 'calc(13px * var(--lb-echelle, 1))', fontWeight: 'bold', cursor: 'pointer' }}>{t.ajouter.confirmerEmplacement}</button>
                        <button type="button" onClick={() => { setCoordsPin(null); setPinConfirme(false); setRechercheTexte('') }} style={{ flex: 1, background: 'var(--lb-surface, #FFFFFF)', color: 'var(--lb-doux, #8C5A40)', border: '1px solid var(--lb-bord, #E8E0D0)', borderRadius: 'calc(8px * var(--lb-rayon, 1))', padding: '10px 12px', fontSize: 'calc(13px * var(--lb-echelle, 1))', cursor: 'pointer' }}>{t.ajouter.reinitialiser}</button>
                      </div>
                    ) : (
                      <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                        <span style={{ color: 'var(--lb-doux, #8C5A40)', fontSize: 'calc(13px * var(--lb-echelle, 1))', fontWeight: 'bold' }}>{t.ajouter.emplacementConfirme}</span>
                        <button type="button" onClick={() => setPinConfirme(false)} style={{ background: 'none', border: 'none', color: 'var(--lb-doux, #8C5A40)', fontSize: 'calc(12px * var(--lb-echelle, 1))', cursor: 'pointer', textDecoration: 'underline' }}>{t.ajouter.modifier}</button>
                      </div>
                    )}
                  </div>
                </div>
              )}
            </div>
          </SectionFormulaire>

          <SectionFormulaire id="image" icone="carte" titre={t.ajouter.scanSimple.sectionImage} statut={filledByScan ? statutsSections.image : null}
            ouvert={sectionsOuvertes.image} onBasculer={() => basculerSection('image')}
            libelleRempli={t.ajouter.scanSimple.rempli} libelleAConfirmer={t.ajouter.scanSimple.aConfirmer}>
            <div style={{ display: 'flex', gap: 12 }}>
              <div style={{ flex: 1 }}>
                <label style={labelStyle}>{t.ajouter.acces}</label>
                <select name="acces" value={form.acces} onChange={handleChange} style={inputStyle}>
                  <option value="public">{t.ajouter.accesPublic}</option>
                  <option value="prive">{t.ajouter.accesPrive}</option>
                </select>
              </div>
              <div style={{ flex: 1 }}>
                <label style={labelStyle}>{t.ajouter.prix}</label>
                <select name="prix" value={form.prix} onChange={handleChange} style={inputStyle}>
                  <option value="gratuit">{t.ajouter.prixGratuit}</option>
                  <option value="payant">{t.ajouter.prixPayant}</option>
                </select>
              </div>
            </div>

            <div>
              <label style={labelStyle}>{t.ajouter.description}</label>
              <textarea name="description" value={form.description} placeholder={t.ajouter.placeholderDescription} onChange={handleChange} rows={4} style={{ ...inputStyle, resize: 'vertical' }} />
            </div>

            <div>
              <label style={labelStyle}>{t.ajouter.lien}</label>
              <input name="lien" value={form.lien} placeholder="https://" onChange={handleChange} style={inputStyle} />
            </div>

            {/* ── F10 — Section image avec bloc incitatif ── */}
            <div ref={setImageSectionEl}>
              <label style={labelStyle}>
                {t.ajouter.photo}
                <span style={{ color: 'var(--lb-doux, #8C5A40)', marginLeft: 6 }}>{t.ajouter.photoOptionnel}</span>
              </label>

              {showImageBloc && !imageConfirmee && !imageBlocIgnore && (
                <BlocIncitatiImage
                  t={t.ajouter.image as Record<string, string>}
                  titre={form.titre}
                  categorie={categorieNomSelectionnee}
                  theme={themePrincipal}
                  imageDejaSelectionnee={imageConfirmee}
                  onSelectUnsplash={(photo) => {
                    setImageUnsplash(photo)
                    setShowImageBloc(false)
                  }}
                  onOwnImage={() => {
                    setShowImageBloc(false)
                    fileInputRef.current?.click()
                  }}
                  onSkip={() => {
                    setImageBlocIgnore(true)
                    setShowImageBloc(false)
                  }}
                />
              )}

              {scanMultiTotal > 1 && affiche && !typeMimeScan(affiche.fichier).includes('hei') && (
                <div style={{ display: 'flex', gap: 10, alignItems: 'center', border: '1px solid var(--lb-bord, #EFE3D2)', borderRadius: 'calc(12px * var(--lb-rayon, 1))', padding: 8, marginTop: 8, background: image === affiche.fichier ? 'var(--lb-puce, #FFF9F2)' : 'var(--lb-surface, #FFFFFF)' }}>
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={affiche.url} alt="" style={{ width: 48, height: 62, objectFit: 'cover', borderRadius: 'calc(8px * var(--lb-rayon, 1))', flex: 'none', opacity: image === affiche.fichier ? 1 : 0.55 }} />
                  {image === affiche.fichier ? (
                    <div style={{ display: 'flex', flexDirection: 'column', gap: 4, alignItems: 'flex-start' }}>
                      <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5, fontSize: 'calc(12px * var(--lb-echelle, 1))', fontWeight: 700, color: 'var(--lb-doux, #8C5A40)', background: 'var(--lb-fond, #F7F2E8)', borderRadius: 999, padding: '5px 10px' }}>✓ {t.ajouter.scanSimple.afficheUtilisee}</span>
                      <button type="button" onClick={() => fileInputRef.current?.click()}
                        style={{ background: 'none', border: 'none', padding: 0, color: 'var(--lb-accent, #C8431A)', fontSize: 'calc(12px * var(--lb-echelle, 1))', fontWeight: 700, cursor: 'pointer', textDecoration: 'underline' }}>
                        {t.ajouter.multiScan.changerPourCeluiCi}
                      </button>
                    </div>
                  ) : (
                    <button type="button" onClick={() => { setImage(affiche.fichier); setImageUnsplash(null); setShowImageBloc(false) }}
                      style={{ display: 'inline-flex', alignItems: 'center', gap: 6, fontSize: 'calc(12px * var(--lb-echelle, 1))', fontWeight: 700, color: 'var(--lb-accent, #C8431A)', background: 'color-mix(in srgb, var(--lb-accent, #C8431A) 6%, transparent)', border: '1px solid color-mix(in srgb, var(--lb-accent, #C8431A) 35%, transparent)', borderRadius: 999, padding: '7px 12px', cursor: 'pointer' }}>
                      <Icone nom="carte" taille={15} />{' '}{t.ajouter.scanSimple.utiliserAffiche}
                    </button>
                  )}
                </div>
              )}

              {imageCopie && !image && !imageUnsplash && (
                <div style={{ display: 'flex', gap: 10, alignItems: 'center', border: '1px solid var(--lb-bord, #EFE3D2)', borderRadius: 'calc(12px * var(--lb-rayon, 1))', padding: 8, marginTop: 8, background: 'var(--lb-puce, #FFF9F2)' }}>
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={imageCopie} alt="" style={{ width: 64, height: 64, objectFit: 'cover', borderRadius: 'calc(8px * var(--lb-rayon, 1))', flex: 'none' }} />
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 4, alignItems: 'flex-start' }}>
                    <span style={{ fontSize: 'calc(12px * var(--lb-echelle, 1))', fontWeight: 700, color: 'var(--lb-doux, #8C5A40)' }}>✓ {t.ajouter.copie.bandeauTitre.replace('{titre}', copie?.titre ?? '')}</span>
                    <button type="button" onClick={() => setImageCopie(null)}
                      style={{ background: 'none', border: 'none', padding: 0, color: 'var(--lb-doux, #8C5A40)', fontSize: 'calc(11px * var(--lb-echelle, 1))', cursor: 'pointer', textDecoration: 'underline' }}>{t.ajouter.photoSupprimer}</button>
                  </div>
                </div>
              )}

              {imageUnsplash && !image && (
                <div style={{ position: 'relative', borderRadius: 'calc(10px * var(--lb-rayon, 1))', overflow: 'hidden', border: '2px solid #8C5A40', marginTop: 8 }}>
                  <img src={imageUnsplash.thumb} alt="suggestion" style={{ width: '100%', height: 160, objectFit: 'cover', display: 'block' }} />
                  <div style={{ position: 'absolute', bottom: 0, left: 0, right: 0, background: 'rgba(0,0,0,0.6)', padding: '8px 12px', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <p style={{ color: 'rgba(255,255,255,0.7)', fontSize: 'calc(11px * var(--lb-echelle, 1))' }}>{t.ajouter.photoCredit} {imageUnsplash.author}</p>
                    <button type="button" onClick={() => { setImageUnsplash(null); setShowImageBloc(true) }} style={{ background: 'none', border: 'none', color: 'rgba(255,255,255,0.7)', fontSize: 'calc(11px * var(--lb-echelle, 1))', cursor: 'pointer', textDecoration: 'underline' }}>{t.ajouter.photoChanger}</button>
                  </div>
                </div>
              )}

              <input
                ref={fileInputRef}
                type="file"
                accept="image/*"
                onChange={e => {
                  const file = e.target.files?.[0] || null
                  setImage(file)
                  if (file) { setImageUnsplash(null); setShowImageBloc(false) }
                }}
                style={{
                  ...inputStyle,
                  cursor: 'pointer',
                  marginTop: 8,
                  display: (showImageBloc && !imageConfirmee && !imageBlocIgnore) ? 'none' : 'block',
                }}
              />

              {image && !(scanMultiTotal > 1 && affiche && image === affiche.fichier) && (
                <div style={{ marginTop: 8, display: 'flex', alignItems: 'center', gap: 8 }}>
                  <span style={{ color: 'var(--lb-doux, #8C5A40)', fontSize: 'calc(12px * var(--lb-echelle, 1))', fontWeight: 'bold' }}>✓ {image.name}</span>
                  <button type="button" onClick={() => setImage(null)} style={{ background: 'none', border: 'none', color: 'var(--lb-doux, #8C5A40)', fontSize: 'calc(11px * var(--lb-echelle, 1))', cursor: 'pointer', textDecoration: 'underline' }}>{t.ajouter.photoSupprimer}</button>
                </div>
              )}
              {(apercuImage || imageUnsplash) && (
                <ChoixPointFocal src={apercuImage || imageUnsplash?.url || ''} x={focusX} y={focusY}
                  onChange={(x, y) => setFocus({ cle: cleImage, x, y })} />
              )}
            </div>
          </SectionFormulaire>

          <SectionFormulaire id="visibilite" icone="oeil" titre={t.ajouter.scanSimple.sectionVisibilite} statut={filledByScan ? statutsSections.visibilite : null}
            ouvert={sectionsOuvertes.visibilite} onBasculer={() => basculerSection('visibilite')}
            libelleRempli={t.ajouter.scanSimple.rempli} libelleAConfirmer={t.ajouter.scanSimple.aConfirmer}>
            <div>
              <label style={labelStyle}>{t.ajouter.visibilite}</label>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 8, marginTop: 4 }}>
                {VISIBILITES.map(v => (
                  <button key={v.value} type="button" onClick={() => setVisibilite(v.value as 'public' | 'discret' | 'prive')} style={{ display: 'flex', alignItems: 'flex-start', gap: 12, padding: '12px 14px', borderRadius: 'calc(12px * var(--lb-rayon, 1))', textAlign: 'left', cursor: 'pointer', background: visibilite === v.value ? v.bg : 'var(--lb-surface, #FFFFFF)', border: visibilite === v.value ? `1px solid ${v.border}` : '1px solid #E8E0D0' }}>
                    <div style={{ width: 18, height: 18, borderRadius: '50%', flexShrink: 0, marginTop: 2, border: visibilite === v.value ? `2px solid ${v.color}` : '2px solid #E8E0D0', background: visibilite === v.value ? v.color : 'transparent' }} />
                    <div>
                      <p style={{ color: 'var(--lb-texte, #1A1410)', fontSize: 'calc(14px * var(--lb-echelle, 1))', fontWeight: 'bold', marginBottom: 2 }}>{(t.ajouter.visibilites as Record<string,string>)[v.value + '_label'] || v.label}</p>
                      <p style={{ color: 'var(--lb-doux, #8C5A40)', fontSize: 'calc(12px * var(--lb-echelle, 1))', lineHeight: 1.5 }}>{(t.ajouter.visibilites as Record<string,string>)[v.value + '_desc'] || v.description}</p>
                    </div>
                  </button>
                ))}
              </div>
              {visibilite === 'discret' && (
                <div style={{ marginTop: 12 }}>
                  <label style={{ ...labelStyle, color: '#D4A820' }}>{t.ajouter.codeAcces}</label>
                  <input type="text" inputMode="numeric" maxLength={6} value={codeAcces} onChange={e => setCodeAcces(e.target.value.replace(/\D/g, ''))} placeholder={t.ajouter.placeholderCode} style={{ ...inputStyle, border: '1px solid rgba(212,168,32,0.4)', letterSpacing: 8, fontSize: 'calc(18px * var(--lb-echelle, 1))' }} />
                  <p style={{ color: 'var(--lb-doux, #8C5A40)', fontSize: 'calc(11px * var(--lb-echelle, 1))', marginTop: 6 }}>{t.ajouter.aideCode}</p>
                </div>
              )}
              {visibilite === 'prive' && (
                <div style={{ marginTop: 12, background: 'color-mix(in srgb, var(--lb-accent, #C8431A) 8%, transparent)', border: '1px solid color-mix(in srgb, var(--lb-accent, #C8431A) 20%, transparent)', borderRadius: 'calc(10px * var(--lb-rayon, 1))', padding: '12px 14px' }}>
                  <p style={{ color: 'var(--lb-accent, #C8431A)', fontSize: 'calc(13px * var(--lb-echelle, 1))', lineHeight: 1.6 }}>{t.ajouter.lienSecret}</p>
                </div>
              )}
            </div>

            {mesOrgs.length > 0 && (
              <div style={{ marginBottom: 16 }}>
                <label style={{ display: 'block', fontSize: 'calc(13px * var(--lb-echelle, 1))', fontWeight: 'bold', color: 'var(--lb-texte, #1A1410)', marginBottom: 6 }}>
                  {t.ajouter.organisation}
                </label>
                <select
                  value={orgSelectionnee}
                  onChange={e => setOrgSelectionnee(e.target.value)}
                  style={{ width: '100%', background: 'var(--lb-surface, #FFFFFF)', border: '1px solid var(--lb-bord, #E8E0D0)', borderRadius: 'calc(10px * var(--lb-rayon, 1))', padding: '10px 12px', fontSize: 'calc(14px * var(--lb-echelle, 1))', color: 'var(--lb-texte, #1A1410)', outline: 'none' }}
                >
                  <option value="">{t.ajouter.aucuneOrganisation}</option>
                  {mesOrgs.map(org => (
                    <option key={org.id} value={org.id}>{org.nom}</option>
                  ))}
                </select>
                <p style={{ color: 'var(--lb-doux, #8C5A40)', fontSize: 'calc(11px * var(--lb-echelle, 1))', marginTop: 4 }}>
                  {t.ajouter.aideOrganisation}
                </p>
              </div>
            )}
          </SectionFormulaire>


          {scanMultiTotal > 1 && scanMultiIndex < scanMultiTotal - 1 && (
            <button
              type="button"
              onClick={async () => {
                const nextIndex = scanMultiIndex + 1
                setScanMultiIndex(nextIndex)
                await chargerEvenementScan(scanMultiEvents, nextIndex, scanMultiTotal)
                setScanMessage({ type: 'verifier', texte: `${t.ajouter.scanVerifier}` })
              }}
              style={{ width: '100%', background: 'var(--lb-surface, #FFFFFF)', color: 'var(--lb-doux, #8C5A40)', border: '1px solid var(--lb-bord, #E8E0D0)', borderRadius: 'calc(10px * var(--lb-rayon, 1))', padding: '12px', fontSize: 'calc(14px * var(--lb-echelle, 1))', fontWeight: 'bold', cursor: 'pointer', marginBottom: 8 }}
            >
              {String(t.ajouter.passerEvenement).replace('{a}', String(scanMultiIndex + 2)).replace('{b}', String(scanMultiTotal))}
            </button>
          )}
          <div style={{ position: 'sticky', bottom: 0, zIndex: 5, margin: '4px -16px 0', padding: '14px 16px calc(14px + env(safe-area-inset-bottom))', background: 'linear-gradient(to bottom, rgba(247,242,232,0), var(--lb-fond, #F7F2E8) 35%)' }}>
          <button type="submit" disabled={loading} style={{ width: '100%', background: loading ? '#8C5A40' : 'var(--lb-accent, #C8431A)', color: '#F7F2E8', fontWeight: 'bold', padding: '15px', borderRadius: 'calc(12px * var(--lb-rayon, 1))', border: 'none', fontSize: 'calc(16px * var(--lb-echelle, 1))', cursor: loading ? 'not-allowed' : 'pointer', boxShadow: '0 6px 18px color-mix(in srgb, var(--lb-accent, #C8431A) 28%, transparent)' }}>
            {loading
              ? t.ajouter.publication
              : scanMultiTotal > 1 && scanMultiIndex < scanMultiTotal - 1
                ? String(t.ajouter.soumettreSuivant).replace('{a}', String(scanMultiIndex + 2)).replace('{b}', String(scanMultiTotal))
                : scanMultiTotal > 1 && scanMultiIndex === scanMultiTotal - 1
                  ? t.ajouter.soumettreDernier
                  : t.ajouter.publier
            }
          </button>
          {scanMultiTotal <= 1 && (
            <button type="button" onClick={() => { void enregistrerBrouillon() }} disabled={brouillonEtat === 'enregistrement' || loading}
              style={{ width: '100%', marginTop: 8, background: 'var(--lb-surface, #FFFFFF)', color: 'var(--lb-texte, #1A1410)', fontWeight: 'bold', padding: '12px', borderRadius: 'calc(12px * var(--lb-rayon, 1))', border: '1px solid var(--lb-bord, #E8E0D0)', fontSize: 'calc(14px * var(--lb-echelle, 1))', cursor: brouillonEtat === 'enregistrement' ? 'wait' : 'pointer' }}>
              {brouillonEtat === 'enregistrement' ? t.ajouter.brouillonEnCours : t.ajouter.enregistrerBrouillon}
            </button>
          )}
          {brouillonEtat === 'enregistre' && (
            <p role="status" style={{ margin: '8px 0 0', fontSize: 'calc(13px * var(--lb-echelle, 1))', color: 'var(--lb-texte, #1A1410)', textAlign: 'center' }}>✓ {t.ajouter.brouillonEnregistre}</p>
          )}
          {brouillonErreur && (
            <p role="alert" style={{ margin: '8px 0 0', fontSize: 'calc(13px * var(--lb-echelle, 1))', color: 'var(--lb-accent, #C8431A)', textAlign: 'center' }}>{brouillonErreur}</p>
          )}
          </div>

        </form>
        )}
      </div>
    </main>
  )
}

export default function AjouterEvenementPage() {
  return (
    <Suspense fallback={null}>
      <AjouterEvenement />
    </Suspense>
  )
}