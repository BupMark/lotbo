// MokiliEvent (mokilievent.com) : lecture des fiches publiques, sans accès à la base.
// Accord de principe du 16 déc. 2026. Conditions suivies ici :
//  - seules les données publiques de l'événement sont lues (JSON-LD schema.org de la fiche) ;
//    ni acheteurs, ni participants, ni coordonnées ;
//  - le lien enregistré est toujours l'adresse exacte de la fiche sur mokilievent.com ;
//  - le visuel n'est pas recopié : on garde son adresse chez MokiliEvent.
import { normaliserVille, normaliserPays, nomVersCodePays } from '../normalisation'

export const SOURCE_MOKILIEVENT = 'mokilievent'
export const SITE_MOKILIEVENT = 'https://mokilievent.com'

const CONGO = { pays: 'Congo-Brazzaville', codePays: 'cg' }
const CONGO_RDC = { pays: 'Congo (RDC)', codePays: 'cd' }

// Centres-villes : contrôle du géocodage (un lieu inconnu peut être trouvé dans une autre ville)
export const CENTRES_VILLES: Record<string, { latitude: number; longitude: number }> = {
  'Brazzaville':  { latitude: -4.2634, longitude: 15.2429 },
  'Pointe-Noire': { latitude: -4.7761, longitude: 11.8635 },
}

export type EtatFiche = 'prevu' | 'annule' | 'reporte'

export interface FicheMokili {
  slug: string
  lien: string
  titre: string
  description: string | null
  image_url: string | null
  date_debut: string
  date_fin: string | null
  heure_debut: string | null
  heure_fin: string | null
  lieu: string
  ville: string
  pays: string | null
  codePays: string | null
  organisateur: string | null
  prix: 'gratuit' | 'payant'
  categorie: string
  etat: EtatFiche
  en_ligne: boolean
}

interface JsonLdEvenement {
  '@type'?: string | string[]
  name?: string
  description?: string
  image?: string | string[]
  startDate?: string
  endDate?: string
  eventStatus?: string
  eventAttendanceMode?: string
  location?: {
    name?: string
    address?: { streetAddress?: string; addressLocality?: string; addressCountry?: string | { name?: string } }
  }
  organizer?: { name?: string }
  offers?: Offre | Offre[]
}

interface Offre { price?: string | number }

export function lienFiche(slug: string): string {
  return `${SITE_MOKILIEVENT}/direct-events/${slug}`
}

export function sourceIdMokili(slug: string): string {
  return `${SOURCE_MOKILIEVENT}-${slug}`
}

export function slugDepuisSourceId(sourceId: string): string {
  return sourceId.slice(SOURCE_MOKILIEVENT.length + 1)
}

/** Adresses des fiches dans le plan du site (il ne liste que les événements à venir). */
export function extraireSlugs(xml: string): string[] {
  const slugs = [...xml.matchAll(/<loc>\s*https:\/\/mokilievent\.com\/direct-events\/([a-z0-9-]+)\s*<\/loc>/g)].map(m => m[1])
  return [...new Set(slugs)].filter(s => s !== 'past')
}

function sansAccents(s: string): string {
  return s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()
}

function espaces(s: string | undefined): string {
  return (s ?? '').replace(/\s+/g, ' ').replace(/ ,/g, ',').trim()
}

// Première règle qui convient ; le titre passe avant la description.
const REGLES_CATEGORIE: [RegExp, string][] = [
  [/\b(festival|carnaval)\b/, 'Festival'],
  [/\b(concert|showcase|spectacle|theatre|humour|comedie|danse|slam|rumba|gospel|rap)\b/, 'Concert / Spectacle'],
  [/\b(tournoi|match|marathon|course|championnat|competition)\b/, 'Tournoi / Compétition'],
  [/\b(formation|atelier|masterclass|seminaire|bootcamp|workshop)\b/, 'Formation / Séminaire'],
  [/\b(conference|forum|sommet|summit|panel|colloque)\b/, 'Conférence / Sommet'],
  [/\b(salon|foire|expo|exposition|vernissage|marche)\b/, 'Foire / Exposition'],
  [/\b(culte|priere|croisade|messe|louange|adoration)\b/, 'Culte / Cérémonie religieuse'],
  [/\b(soiree|nuit|night|reveillon|party|picnic|pique-nique|brunch|vibe|vibes|piscine|pool)\b/, 'Loisir'],
  [/\b(scene|artiste|artistes|musique|live)\b/, 'Concert / Spectacle'],
]

export function categorieMokili(titre: string, description: string | null): string {
  for (const texte of [titre, description ?? '']) {
    const t = sansAccents(texte).replace(/[’']/g, ' ')
    const regle = REGLES_CATEGORIE.find(([motif]) => motif.test(t))
    if (regle) return regle[1]
  }
  return 'Célébration communautaire'
}

// Le pays est saisi librement sur MokiliEvent (« Congo », « République duCongo »…)
function paysDe(brut: string, ville: string): { pays: string; codePays: string } | null {
  const p = sansAccents(brut)
  if (/democratique|\brdc\b|kinshasa/.test(p)) return CONGO_RDC
  if (/congo|brazza/.test(p) || p.trim() === 'cg') return CONGO
  if (p.trim()) {
    const code = nomVersCodePays(brut.trim())
    if (code) return { pays: normaliserPays(brut), codePays: code.toLowerCase() }
  }
  return CENTRES_VILLES[ville] ? CONGO : null
}

// La description publique commence par « Jeudi 31 décembre à Espace MD, Brazzaville. » :
// déjà affiché ailleurs sur la fiche LOTBO.
function descriptionUtile(brute: string | undefined): string | null {
  const texte = (brute ?? '').trim()
  const sansEntete = texte.replace(/^(lundi|mardi|mercredi|jeudi|vendredi|samedi|dimanche) \d{1,2}(er)? [^.]{3,160}?\. /i, '').trim()
  return (sansEntete || texte).slice(0, 3000) || null
}

function dateHeure(iso: string | undefined): { jour: string; heure: string | null } | null {
  const m = (iso ?? '').match(/^(\d{4}-\d{2}-\d{2})(?:T(\d{2}:\d{2}))?/)
  return m ? { jour: m[1], heure: m[2] ?? null } : null
}

function prixDe(offres: JsonLdEvenement['offers']): 'gratuit' | 'payant' {
  const liste = Array.isArray(offres) ? offres : offres ? [offres] : []
  const montants = liste.map(o => parseFloat(String(o.price ?? ''))).filter(n => !isNaN(n))
  return montants.length > 0 && montants.every(n => n === 0) ? 'gratuit' : 'payant'
}

function etatDe(statut: string | undefined): EtatFiche {
  if (statut?.endsWith('EventCancelled')) return 'annule'
  if (statut?.endsWith('EventPostponed')) return 'reporte'
  return 'prevu'
}

function trouverEvenement(html: string): JsonLdEvenement | null {
  for (const m of html.matchAll(/<script[^>]*application\/ld\+json[^>]*>([\s\S]*?)<\/script>/g)) {
    try {
      const lu = JSON.parse(m[1]) as { '@graph'?: JsonLdEvenement[] } & JsonLdEvenement
      const ev = (lu['@graph'] ?? [lu]).find(e => {
        const type = Array.isArray(e['@type']) ? e['@type'][0] : e['@type']
        return !!type && (type.endsWith('Event') || type === 'Festival')
      })
      if (ev) return ev
    } catch {
      continue
    }
  }
  return null
}

type DatesFiche = Pick<FicheMokili, 'date_debut' | 'date_fin'>

/**
 * Dates confirmées par MokiliEvent alors que leur page montre encore l'ancienne.
 * Ne s'applique que si la page affiche exactement `page` : dès qu'elle change, elle fait foi.
 */
const DATES_CONFIRMEES: Record<string, { page: DatesFiche; confirmee: DatesFiche }> = {
  // E-mail transmis le 26 déc. 2026 : « la bonne date est le samedi 23 janvier 2027 »
  'samedi-vibes': {
    page: { date_debut: '2027-01-22', date_fin: '2027-01-23' },
    confirmee: { date_debut: '2027-01-23', date_fin: '2027-01-24' },
  },
}

function datesRetenues(slug: string, lues: DatesFiche): DatesFiche {
  const c = Object.hasOwn(DATES_CONFIRMEES, slug) ? DATES_CONFIRMEES[slug] : null
  return c && c.page.date_debut === lues.date_debut && c.page.date_fin === lues.date_fin ? c.confirmee : lues
}

/** Fiche lue, ou null si la page n'a pas les informations minimales (titre, date, ville). */
export function lireFiche(html: string, slug: string): FicheMokili | null {
  const ev = trouverEvenement(html)
  if (!ev) return null
  const titre = espaces(ev.name).slice(0, 300)
  const debut = dateHeure(ev.startDate)
  const fin = dateHeure(ev.endDate)
  const villeBrute = espaces(ev.location?.address?.addressLocality)
  if (!titre || !debut || !villeBrute) return null

  const ville = normaliserVille(villeBrute)
  const paysBrut = ev.location?.address?.addressCountry
  const pays = paysDe(typeof paysBrut === 'string' ? paysBrut : paysBrut?.name ?? '', ville)
  const lieu = [espaces(ev.location?.name), espaces(ev.location?.address?.streetAddress)].filter(Boolean).join(', ')
  const description = descriptionUtile(ev.description)
  const image = Array.isArray(ev.image) ? ev.image[0] : ev.image

  return {
    slug,
    lien: lienFiche(slug),
    titre,
    description,
    image_url: image && /^https:\/\//.test(image) ? image : null,
    ...datesRetenues(slug, { date_debut: debut.jour, date_fin: fin && fin.jour > debut.jour ? fin.jour : null }),
    heure_debut: debut.heure,
    heure_fin: fin?.heure ?? null,
    lieu: lieu || ville,
    ville,
    pays: pays?.pays ?? null,
    codePays: pays?.codePays ?? null,
    organisateur: espaces(ev.organizer?.name) || null,
    prix: prixDe(ev.offers),
    categorie: categorieMokili(titre, description),
    etat: etatDe(ev.eventStatus),
    en_ligne: !!ev.eventAttendanceMode?.includes('OnlineEvent'),
  }
}

// ── Mise à jour d'un événement déjà référencé ────────────────────────────────

export interface LigneMokili {
  id: string
  source_id: string
  statut: string
  titre: string | null
  description: string | null
  image_url: string | null
  date: string | null
  date_debut: string | null
  date_fin: string | null
  heure_debut: string | null
  heure_fin: string | null
  lieu: string | null
  ville: string | null
  organisateur: string | null
  prix: string | null
  lien: string | null
  annule_at: string | null
  annule_message: string | null
}

export const COLONNES_LIGNE_MOKILI =
  'id, source_id, statut, titre, description, image_url, date, date_debut, date_fin, heure_debut, heure_fin, lieu, ville, organisateur, prix, lien, annule_at, annule_message'

// Ces messages servent aussi de marque : seule une annulation posée ici est levée ici.
export const MESSAGES_ANNULATION: Record<Exclude<EtatFiche, 'prevu'>, string> = {
  annule: 'Annulation annoncée sur MokiliEvent.',
  reporte: 'Report annoncé sur MokiliEvent. La nouvelle date sera affichée dès qu’elle sera connue.',
}

export type Changements = Partial<Omit<LigneMokili, 'id' | 'source_id' | 'statut'>>

function heureCourte(h: string | null): string | null {
  return h ? h.slice(0, 5) : null
}

/** Champs à corriger pour que la ligne LOTBO dise la même chose que la fiche MokiliEvent. */
export function changementsDe(ligne: LigneMokili, fiche: FicheMokili, maintenant: string): Changements {
  const c: Changements = {}
  if (ligne.titre !== fiche.titre) c.titre = fiche.titre
  if (ligne.description !== fiche.description) c.description = fiche.description
  if (ligne.image_url !== fiche.image_url) c.image_url = fiche.image_url
  if (ligne.date?.slice(0, 10) !== fiche.date_debut) c.date = fiche.date_debut
  if (ligne.date_debut?.slice(0, 10) !== fiche.date_debut) c.date_debut = fiche.date_debut
  if ((ligne.date_fin?.slice(0, 10) ?? null) !== fiche.date_fin) c.date_fin = fiche.date_fin
  if (heureCourte(ligne.heure_debut) !== fiche.heure_debut) c.heure_debut = fiche.heure_debut
  if (heureCourte(ligne.heure_fin) !== fiche.heure_fin) c.heure_fin = fiche.heure_fin
  if (ligne.lieu !== fiche.lieu) c.lieu = fiche.lieu
  if (ligne.ville !== fiche.ville) c.ville = fiche.ville
  if (ligne.organisateur !== fiche.organisateur) c.organisateur = fiche.organisateur
  if (ligne.prix !== fiche.prix) c.prix = fiche.prix
  if (ligne.lien !== fiche.lien) c.lien = fiche.lien

  const poseIci = Object.values(MESSAGES_ANNULATION).includes(ligne.annule_message ?? '')
  if (fiche.etat !== 'prevu') {
    const message = MESSAGES_ANNULATION[fiche.etat]
    if (!ligne.annule_at) { c.annule_at = maintenant; c.annule_message = message }
    else if (poseIci && ligne.annule_message !== message) c.annule_message = message
  } else if (ligne.annule_at && poseIci) {
    c.annule_at = null
    c.annule_message = null
  }
  return c
}
