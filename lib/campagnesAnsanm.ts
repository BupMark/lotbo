// Campagnes visuelles d'Ansanm (n° 13, 7 déc. 2026) : types et règles partagés (public, admin, tâche de nuit).

export const TYPES_CAMPAGNE = ['conquete_ville', 'grand_evenement', 'fete_nationale', 'partenaire', 'saison_evenementielle'] as const
export type TypeCampagne = typeof TYPES_CAMPAGNE[number]

export const LANGUES_CAMPAGNE = ['fr', 'en', 'es', 'pt', 'ht'] as const
export type LangueCampagne = typeof LANGUES_CAMPAGNE[number]
export type TexteLangues = Partial<Record<LangueCampagne, string>>

export type OrigineCampagne = 'manuelle' | 'auto_calendrier' | 'auto_ville_n1'

// Ciblage géographique (7 déc. 2026) : monde, monde sauf certains pays, certains pays, certaines villes
export const CIBLAGES = ['monde', 'monde_sauf', 'pays', 'villes'] as const
export type Ciblage = typeof CIBLAGES[number]

export interface Campagne {
  id: string
  type: TypeCampagne
  titre: TexteLangues
  description: TexteLangues
  bouton: TexteLangues
  image_url_wikimedia: string | null
  lien_source: string | null
  credit_auteur: string | null
  licence: string | null
  lien: string | null
  filtre_ville: string | null
  filtre_categorie: string | null
  filtre_mot_cle: string | null
  ciblage: Ciblage
  ciblage_pays: string[]
  ciblage_villes: string[]
  sponsorise: boolean
  sponsor_nom: string | null
  actif: boolean
  date_debut: string
  date_fin: string | null
  ordre: number
  origine: OrigineCampagne
  cle_auto: string | null
  a_traiter: boolean
  ignoree_le: string | null
  rappel_le: string | null
  created_at: string
}

export const CHAMPS_PUBLICS = 'id, type, titre, description, bouton, image_url_wikimedia, lien_source, credit_auteur, licence, lien, filtre_ville, filtre_categorie, filtre_mot_cle, ciblage, ciblage_pays, ciblage_villes, sponsorise, sponsor_nom, date_debut, date_fin, ordre'

/** Texte dans la langue demandée, sinon en français. */
export function enLangue(t: TexteLangues | null | undefined, langue: string): string {
  if (!t) return ''
  return (t[langue as LangueCampagne] || t.fr || '').trim()
}

/** Destination du bouton : lien libre, sinon liste de l'accueil filtrée, sinon rien. */
export function destinationBouton(c: Pick<Campagne, 'lien' | 'filtre_ville' | 'filtre_categorie' | 'filtre_mot_cle'>): string | null {
  if (c.lien && c.lien.trim()) return c.lien.trim()
  const p = new URLSearchParams()
  if (c.filtre_ville?.trim()) p.set('ville', c.filtre_ville.trim())
  if (c.filtre_categorie?.trim()) p.set('categorie', c.filtre_categorie.trim())
  if (c.filtre_mot_cle?.trim()) p.set('q', c.filtre_mot_cle.trim())
  const qs = p.toString()
  return qs ? `/?${qs}` : null
}

/** Aujourd'hui, au format AAAA-MM-JJ (heure locale). */
export function aujourdhuiIso(d: Date = new Date()): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}

export type EtatCampagne = 'a_traiter' | 'ignoree' | 'en_cours' | 'programmee' | 'terminee' | 'desactivee'

export function etatCampagne(c: Pick<Campagne, 'actif' | 'date_debut' | 'date_fin' | 'a_traiter' | 'ignoree_le' | 'rappel_le'>, auj = aujourdhuiIso()): EtatCampagne {
  if (c.ignoree_le) return 'ignoree'
  if (c.date_fin && c.date_fin < auj) return 'terminee'
  if (c.actif) return c.date_debut > auj ? 'programmee' : 'en_cours'
  if (c.a_traiter && (!c.rappel_le || c.rappel_le <= auj)) return 'a_traiter'
  return 'desactivee'
}

/** Langues dont le titre manque. */
export function languesManquantes(c: Pick<Campagne, 'titre'>): LangueCampagne[] {
  return LANGUES_CAMPAGNE.filter(l => !(c.titre?.[l] ?? '').trim())
}

/** « Commons » : la photo doit être créditée (auteur, licence, page du fichier). */
export function creditComplet(c: Pick<Campagne, 'image_url_wikimedia' | 'credit_auteur' | 'licence' | 'lien_source'>): boolean {
  if (!c.image_url_wikimedia) return true
  return !!c.credit_auteur?.trim() && !!c.licence?.trim() && !!c.lien_source && /^https:\/\/commons\.wikimedia\.org\//.test(c.lien_source)
}

export function adresseImageValide(url: string | null): boolean {
  return !url || /^https:\/\/upload\.wikimedia\.org\//.test(url) || /^https:\/\/commons\.wikimedia\.org\/wiki\/Special:FilePath\//.test(url)
}

const sansAccents = (t: string) => t.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim()

/**
 * La campagne doit-elle être montrée à ce visiteur ?
 * pays : code ISO du visiteur (adresse IP), villes : villes connues (position partagée, villes suivies).
 * Sans information sur le visiteur, seules les campagnes « monde » sont montrées.
 */
export function visiblePour(
  c: Pick<Campagne, 'ciblage' | 'ciblage_pays' | 'ciblage_villes'>,
  visiteur: { pays: string | null; villes: string[] }
): boolean {
  const ciblage = c.ciblage ?? 'monde'
  const listePays = (c.ciblage_pays ?? []).map(p => p.toUpperCase())
  if (ciblage === 'monde') return true
  if (ciblage === 'monde_sauf') return !visiteur.pays || !listePays.includes(visiteur.pays)
  if (ciblage === 'pays') return !!visiteur.pays && listePays.includes(visiteur.pays)
  const cibles = (c.ciblage_villes ?? []).map(sansAccents)
  return visiteur.villes.some(v => cibles.includes(sansAccents(v)))
}

// ---------------------------------------------------------------------------
// Écrire avec l'IA (7 déc. 2026) : prompt partagé entre la génération dans l'admin et « Copier le prompt »
// ---------------------------------------------------------------------------

export const LIMITES_TEXTE = { titre: 40, description: 140, bouton: 18 } as const
export const TONS_CAMPAGNE = ['chaleureux', 'solennel', 'festif'] as const
export type TonCampagne = typeof TONS_CAMPAGNE[number]

export interface DemandeTexteIA {
  sujet: string
  idee: string
  ton: TonCampagne
  type: TypeCampagne
  ciblage: Ciblage
  ciblage_pays: string[]
  ciblage_villes: string[]
  filtre_ville: string | null
  filtre_categorie: string | null
  filtre_mot_cle: string | null
  lien: string | null
}

export type TextesGeneres = Record<LangueCampagne, { titre: string; description: string; bouton: string }>

const TYPES_POUR_IA: Record<TypeCampagne, string> = {
  conquete_ville: 'conquête de ville (une ville rejoint LOTBO ou passe en tête)',
  grand_evenement: 'grand événement',
  fete_nationale: 'fête nationale',
  partenaire: 'partenaire',
  saison_evenementielle: 'saison d’événements',
}

function ciblagePourIA(d: DemandeTexteIA): string {
  if (d.ciblage === 'pays' && d.ciblage_pays.length) return `visible seulement dans ces pays : ${d.ciblage_pays.join(', ')}`
  if (d.ciblage === 'monde_sauf' && d.ciblage_pays.length) return `visible partout sauf : ${d.ciblage_pays.join(', ')}`
  if (d.ciblage === 'villes' && d.ciblage_villes.length) return `visible seulement à : ${d.ciblage_villes.join(', ')}`
  return 'visible dans le monde entier'
}

function destinationPourIA(d: DemandeTexteIA): string {
  if (d.lien) return `le bouton ouvre ce lien : ${d.lien}`
  const morceaux = [d.filtre_ville && `ville ${d.filtre_ville}`, d.filtre_categorie && `catégorie ${d.filtre_categorie}`, d.filtre_mot_cle && `mot-clé « ${d.filtre_mot_cle} »`].filter(Boolean)
  return morceaux.length ? `le bouton montre les événements LOTBO filtrés par ${morceaux.join(', ')}` : 'le bouton montre les événements LOTBO'
}

/** Prompt complet, identique dans l'admin et dans « Copier le prompt ». */
export function promptCampagne(d: DemandeTexteIA): string {
  const L = LIMITES_TEXTE
  return [
    'Tu écris le texte d’une carte de campagne pour LOTBO, plateforme de découverte d’événements locaux (« Tous les événements, un seul endroit »).',
    `Sujet : ${d.sujet.trim()}`,
    d.idee.trim() ? `Idées à faire passer : ${d.idee.trim()}` : '',
    `Type de campagne : ${TYPES_POUR_IA[d.type]}. Ton : ${d.ton}.`,
    `Public : ${ciblagePourIA(d)}. Destination : ${destinationPourIA(d)}.`,
    `Contraintes : titre ${L.titre} caractères maximum, description ${L.description} caractères maximum, bouton ${L.bouton} caractères maximum (verbe d’action).`,
    'Pas d’emoji, pas de hashtag, pas de point d’exclamation en série, pas de date ou de chiffre inventé.',
    'Écris dans 5 langues, chacune naturelle et non traduite mot à mot : fr (français), en (anglais), es (espagnol), pt (portugais), ht (kreyòl ayisyen, orthographe standard, jamais de français mélangé).',
    'Réponds uniquement avec ce JSON, sans texte autour :',
    '{"fr":{"titre":"","description":"","bouton":""},"en":{…},"es":{…},"pt":{…},"ht":{…}}',
  ].filter(Boolean).join('\n')
}

/** Lit la réponse de l'IA (JSON éventuellement entouré de ```), ou null si elle est inutilisable. */
export function lireTextesGeneres(brut: string): TextesGeneres | null {
  const debut = brut.indexOf('{')
  const fin = brut.lastIndexOf('}')
  if (debut < 0 || fin <= debut) return null
  let donnees: unknown
  try { donnees = JSON.parse(brut.slice(debut, fin + 1)) } catch { return null }
  if (typeof donnees !== 'object' || donnees === null) return null
  const sortie: Partial<TextesGeneres> = {}
  for (const l of LANGUES_CAMPAGNE) {
    const bloc: unknown = (donnees as Record<string, unknown>)[l]
    if (typeof bloc !== 'object' || bloc === null) return null
    const b = bloc as Record<string, unknown>
    const lire = (k: string) => (typeof b[k] === 'string' ? (b[k] as string).trim() : '')
    sortie[l] = { titre: lire('titre'), description: lire('description'), bouton: lire('bouton') }
    if (!sortie[l]!.titre) return null
  }
  return sortie as TextesGeneres
}
