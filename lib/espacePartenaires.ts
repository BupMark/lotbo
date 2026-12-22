// Espace partenaires (22 déc. 2026) : types et calculs communs au serveur et à la page.
// Aucun accès à la base ici (voir lib/partenairesServeur.ts).

export type PeriodePartenaire = '7j' | '28j' | 'tout'
export const PERIODES_PARTENAIRE: PeriodePartenaire[] = ['7j', '28j', 'tout']

export type EtatFiche = 'en_ligne' | 'passe' | 'annule' | 'retire' | 'en_attente'

export interface FichePartenaire {
  id: string
  titre: string
  ville: string | null
  date_debut: string | null
  ajoute_le: string
  etat: EtatFiche
  vues: number
  clics: number
  /** Date du retrait demandé par le partenaire (null : pas de demande de sa part) */
  retire_le: string | null
}

export interface JourPartenaire { jour: string; vues: number; clics: number }

export interface BarrePartenaire { du: string; au: string; vues: number; clics: number }

export interface PartenairePublic {
  source: string
  nom: string
  site: string
  pilote_debut: string | null
  pilote_fin: string | null
}

/** Responsable : gère l'équipe et retire des fiches. Membre : voit et exporte les chiffres. */
export type RolePartenaire = 'responsable' | 'membre'

export interface MembreEquipe { email: string; role: RolePartenaire; venue: boolean; moi: boolean }

/** Personnes par espace, responsables compris */
export const EQUIPE_MAX = 20

export function emailValide(email: string): boolean {
  return email.length <= 254 && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)
}

export interface DonneesPartenaire {
  partenaire: PartenairePublic
  /** Tous les espaces de cette personne (un seul, sauf cas rare) */
  espaces: { source: string; nom: string }[]
  /** Admin LOTBO qui regarde la page du partenaire : lecture seule */
  apercu: boolean
  role: RolePartenaire
  /** null pour un simple membre : il ne voit pas la liste */
  equipe: MembreEquipe[] | null
  periode: PeriodePartenaire
  /** Date du jour (UTC) utilisée pour tous les calculs */
  aujourdhui: string
  barres: BarrePartenaire[]
  semaine: { vues: number; clics: number }
  semaineAvant: { vues: number; clics: number }
  fiches: FichePartenaire[]
}

export interface AccesPartenaireAdmin {
  email: string; invite_le: string; premier_acces: string | null; role: RolePartenaire
  /** Responsable qui a invité cette personne (null : LOTBO) */
  invite_par: string | null
}

export interface PartenaireAdmin extends PartenairePublic {
  id: string
  ouvert: boolean
  evenements: number
  clics: number
  acces: AccesPartenaireAdmin[]
}

export interface RetraitAdmin {
  id: string
  partenaire: string
  /** Vrai tant que la fiche existe encore (elle est effacée 90 jours après le retrait) */
  retablissable: boolean
  titre: string
  motif: string | null
  retire_le: string
  retabli_le: string | null
  vues: number
  clics: number
}

const JOUR_MS = 86_400_000

export function jourUtc(d: Date): string {
  return d.toISOString().slice(0, 10)
}

export function ajouterJours(jour: string, n: number): string {
  return jourUtc(new Date(Date.parse(`${jour}T00:00:00Z`) + n * JOUR_MS))
}

/** Nombre de jours entre deux dates (b - a) */
export function ecartJours(a: string, b: string): number {
  return Math.round((Date.parse(`${b}T00:00:00Z`) - Date.parse(`${a}T00:00:00Z`)) / JOUR_MS)
}

/** Même jour, trois mois plus tard (durée habituelle d'un pilote) */
export function plusTroisMois(jour: string): string {
  const [a, m, j] = jour.split('-').map(Number)
  const dernier = new Date(Date.UTC(a, m + 3, 0)).getUTCDate()
  return jourUtc(new Date(Date.UTC(a, m + 2, Math.min(j, dernier))))
}

/** Premier jour compté. « tout » part du début du pilote, sinon de la création de l'espace. */
export function debutPeriode(periode: PeriodePartenaire, piloteDebut: string | null, creeLe: string, aujourdhui: string): string {
  if (periode === '7j') return ajouterJours(aujourdhui, -6)
  if (periode === '28j') return ajouterJours(aujourdhui, -27)
  const depart = piloteDebut && piloteDebut <= aujourdhui ? piloteDebut : creeLe.slice(0, 10)
  return depart <= aujourdhui ? depart : aujourdhui
}

export function totalEntre(jours: JourPartenaire[], du: string, au: string): { vues: number; clics: number } {
  return jours.reduce(
    (t, j) => (j.jour >= du && j.jour <= au ? { vues: t.vues + j.vues, clics: t.clics + j.clics } : t),
    { vues: 0, clics: 0 },
  )
}

/** Barres du graphique : par jour jusqu'à 14 jours, par semaine jusqu'à 20 semaines, puis par 4 semaines. */
export function regrouperBarres(jours: JourPartenaire[], du: string, au: string): BarrePartenaire[] {
  const nb = ecartJours(du, au) + 1
  const pas = nb <= 14 ? 1 : nb <= 140 ? 7 : 28
  const barres: BarrePartenaire[] = []
  for (let d = du; d <= au; d = ajouterJours(d, pas)) {
    const dernier = ajouterJours(d, pas - 1)
    const fin = dernier < au ? dernier : au
    barres.push({ du: d, au: fin, ...totalEntre(jours, d, fin) })
  }
  return barres
}

/** « semaine 6 sur 13 » ; null hors du pilote ou sans dates. */
export function semainePilote(debut: string | null, fin: string | null, aujourdhui: string): { n: number; total: number } | null {
  if (!debut || !fin || aujourdhui < debut || aujourdhui > fin) return null
  const total = Math.max(1, Math.round(ecartJours(debut, fin) / 7))
  return { n: Math.min(total, Math.floor(ecartJours(debut, aujourdhui) / 7) + 1), total }
}

/** « mokilievent.com » */
export function domaineDe(site: string): string {
  try { return new URL(site).hostname.replace(/^www\./, '') } catch { return site }
}
