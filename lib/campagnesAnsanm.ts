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
