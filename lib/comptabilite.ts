// Comptabilité privée du fondateur (Admin › Comptabilité, 22 déc. 2026) : modèle et calculs.
// Les accès sont vérifiés par la base (voir supabase/2026-12-22_comptabilite.sql).

export const DEVISES = ['USD', 'EUR', 'GBP', 'HTG'] as const
export const CATEGORIES = ['infrastructure', 'outils', 'ia', 'stores', 'marketing', 'juridique', 'autre'] as const
export const STATUTS_DEPENSE = ['paye', 'a_confirmer', 'annule'] as const
export const PERIODICITES = ['unique', 'mensuel', 'annuel'] as const
export const DECISIONS = ['garder', 'a_decider', 'abandonner'] as const
export const STATUTS_CREDIT = ['actif', 'a_verifier', 'termine'] as const

export const TYPES_RECETTE = ['vente', 'contribution', 'subvention', 'autre_recette'] as const
export const NATURES = ['paiement', 'fin_plan'] as const

export type Devise = typeof DEVISES[number]
export type Categorie = typeof CATEGORIES[number]
export type StatutDepense = typeof STATUTS_DEPENSE[number]
export type Periodicite = typeof PERIODICITES[number]
export type Decision = typeof DECISIONS[number]
export type StatutCredit = typeof STATUTS_CREDIT[number]
export type TypeRecette = typeof TYPES_RECETTE[number]
export type NatureEcheance = typeof NATURES[number]

export interface Depense {
  id: string
  date_depense: string | null
  date_approx: boolean
  fournisseur: string
  description: string | null
  categorie: Categorie
  montant: number | null
  devise: Devise
  statut: StatutDepense
  recurrence: Periodicite
  moyen_paiement: string | null
  note: string | null
  recu_chemin: string | null
}

export interface Echeance {
  id: string
  service: string
  nature: NatureEcheance
  categorie: Categorie
  montant: number | null
  devise: Devise
  periodicite: Periodicite
  echeance: string | null
  date_approx: boolean
  decision: Decision
  terminee: boolean
  note: string | null
}

export interface Credit {
  id: string
  programme: string
  montant: number | null
  reste: number | null
  devise: Devise
  statut: StatutCredit
  expiration: string | null
  date_approx: boolean
  note: string | null
}

export interface Recette {
  id: string
  date_recette: string | null
  date_approx: boolean
  source: string
  description: string | null
  type: TypeRecette
  montant: number
  frais: number | null
  devise: Devise
  note: string | null
  recu_chemin: string | null
}

export interface Tache {
  id: string
  titre: string
  echeance: string | null
  faite: boolean
  note: string | null
}

export type TauxUsd = Record<Devise, number>
export const TAUX_DEFAUT: TauxUsd = { USD: 1, EUR: 1.08, GBP: 1.27, HTG: 0.0076 }

/** Date du jour chez l'utilisateur (pas en UTC : à 20 h en Haïti, l'UTC est déjà demain). */
export function aujourdhuiLocal(d: Date = new Date()): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}

/** « 1 250,50 », « 1,250.50 » ou « 12.5 » → nombre ; vide ou illisible → null */
export function lireMontant(texte: string): number | null {
  let s = texte.replace(/[\s\u00a0\u202f'’]/g, '')
  if (!s) return null
  const virgule = s.lastIndexOf(',')
  const point = s.lastIndexOf('.')
  if (virgule >= 0 && point >= 0) s = virgule > point ? s.replace(/\./g, '').replace(',', '.') : s.replace(/,/g, '')
  else s = s.replace(',', '.')
  if (!/^\d+(\.\d+)?$/.test(s)) return null
  return Math.round(Number(s) * 100) / 100
}

/** Prochaine échéance ; le 31 devient le dernier jour des mois plus courts. */
export function avancerDate(iso: string, periodicite: Periodicite): string {
  if (periodicite === 'unique') return iso
  const [a, m, j] = iso.split('-').map(Number)
  const total = (m - 1) + (periodicite === 'annuel' ? 12 : 1)
  const annee = a + Math.floor(total / 12)
  const mois = total % 12
  const dernier = new Date(Date.UTC(annee, mois + 1, 0)).getUTCDate()
  return `${annee}-${String(mois + 1).padStart(2, '0')}-${String(Math.min(j, dernier)).padStart(2, '0')}`
}

export function joursAvant(iso: string, aujourdhui: string): number {
  return Math.round((Date.parse(`${iso}T00:00:00Z`) - Date.parse(`${aujourdhui}T00:00:00Z`)) / 86_400_000)
}

export function enUsd(montant: number | null, devise: Devise, taux: TauxUsd): number {
  return (montant ?? 0) * taux[devise]
}

export type Periode = 'tout' | 'annee' | 'mois'

/** Une ligne sans date ne compte que dans « depuis l'ouverture ». */
export function dansPeriode(iso: string | null, periode: Periode, aujourdhui: string): boolean {
  if (periode === 'tout') return true
  return !!iso && iso.startsWith(aujourdhui.slice(0, periode === 'annee' ? 4 : 7))
}

export interface Synthese {
  ventesUsd: number            // chiffre d'affaires : les ventes seulement
  autresRecettesUsd: number    // contributions, subventions, autres
  fraisUsd: number
  depensesUsd: number
  soldeUsd: number             // recettes - frais connus - dépenses payées
  regulierUsd: number          // coût par mois des abonnements gardés
  parDevise: { devise: Devise; total: number }[]
  parCategorie: { categorie: Categorie; usd: number }[]
  parMois: { mois: string; recettes: number; depenses: number }[]   // AAAA-MM, sans trou
  sansDateUsd: number
  aConfirmer: number
  sansRecu: number
}

export function synthetiser(
  { depenses, recettes, echeances, taux }: { depenses: Depense[]; recettes: Recette[]; echeances: Echeance[]; taux: TauxUsd },
  periode: Periode, aujourdhui: string,
): Synthese {
  const payees = depenses.filter(d => d.statut === 'paye')
  const retenues = payees.filter(d => dansPeriode(d.date_depense, periode, aujourdhui))
  const encaissees = recettes.filter(r => dansPeriode(r.date_recette, periode, aujourdhui))
  const somme = (liste: { montant: number | null; devise: Devise }[]) => liste.reduce((t, x) => t + enUsd(x.montant, x.devise, taux), 0)

  // Le graphique montre toujours tous les mois, du premier mouvement à aujourd'hui.
  const mois = new Map<string, { recettes: number; depenses: number }>()
  const ajouter = (iso: string | null, cote: 'recettes' | 'depenses', usd: number) => {
    if (!iso) return
    const cle = iso.slice(0, 7)
    const m = mois.get(cle) ?? { recettes: 0, depenses: 0 }
    m[cote] += usd
    mois.set(cle, m)
  }
  for (const d of payees) ajouter(d.date_depense, 'depenses', enUsd(d.montant, d.devise, taux))
  for (const r of recettes) ajouter(r.date_recette, 'recettes', enUsd(r.montant, r.devise, taux))
  const cles = [...mois.keys()].sort()
  const parMois: Synthese['parMois'] = []
  if (cles.length > 0) {
    const dernier = cles[cles.length - 1]
    const fin = dernier > aujourdhui.slice(0, 7) ? dernier : aujourdhui.slice(0, 7)
    for (let cle = cles[0]; cle <= fin; cle = avancerDate(`${cle}-01`, 'mensuel').slice(0, 7)) {
      parMois.push({ mois: cle, ...(mois.get(cle) ?? { recettes: 0, depenses: 0 }) })
    }
  }

  const ventesUsd = somme(encaissees.filter(r => r.type === 'vente'))
  const autresRecettesUsd = somme(encaissees.filter(r => r.type !== 'vente'))
  const fraisUsd = encaissees.reduce((t, r) => t + enUsd(r.frais, r.devise, taux), 0)
  const depensesUsd = somme(retenues)
  return {
    ventesUsd, autresRecettesUsd, fraisUsd, depensesUsd,
    soldeUsd: ventesUsd + autresRecettesUsd - fraisUsd - depensesUsd,
    regulierUsd: echeances
      .filter(e => e.nature === 'paiement' && !e.terminee && e.decision === 'garder' && e.periodicite !== 'unique')
      .reduce((t, e) => t + enUsd(e.montant, e.devise, taux) / (e.periodicite === 'annuel' ? 12 : 1), 0),
    parDevise: DEVISES
      .map(devise => ({ devise, total: retenues.filter(d => d.devise === devise).reduce((t, d) => t + (d.montant ?? 0), 0) }))
      .filter(x => x.total > 0),
    parCategorie: CATEGORIES
      .map(categorie => ({ categorie, usd: somme(retenues.filter(d => d.categorie === categorie)) }))
      .filter(x => x.usd > 0)
      .sort((a, b) => b.usd - a.usd),
    parMois,
    sansDateUsd: somme(payees.filter(d => !d.date_depense)),
    aConfirmer: depenses.filter(d => d.statut === 'a_confirmer').length,
    sansRecu: payees.filter(d => !d.recu_chemin && (d.montant ?? 0) > 0).length,
  }
}

// ─── Dates critiques ─────────────────────────────────────────────────────────

/** Au-delà, une date n'est plus « critique » : elle reste visible dans sa propre liste. */
export const JOURS_CRITIQUES = 60
export const JOURS_URGENTS = 7

export type DateCritique =
  | { type: 'echeance'; jours: number; date: string; element: Echeance }
  | { type: 'credit'; jours: number; date: string; element: Credit }
  | { type: 'tache'; jours: number; date: string; element: Tache }

/** Paiements, fins de plan, crédits qui expirent et tâches datées : en retard ou proches, dans l'ordre. */
export function datesCritiques(
  { echeances, credits, taches }: { echeances: Echeance[]; credits: Credit[]; taches: Tache[] },
  aujourdhui: string, horizon = JOURS_CRITIQUES,
): DateCritique[] {
  const liste: DateCritique[] = []
  for (const e of echeances) {
    if (e.echeance && !e.terminee && e.decision !== 'abandonner') liste.push({ type: 'echeance', jours: joursAvant(e.echeance, aujourdhui), date: e.echeance, element: e })
  }
  for (const c of credits) {
    // Un crédit déjà expiré ne demande plus rien
    if (c.expiration && c.statut !== 'termine' && c.expiration >= aujourdhui) liste.push({ type: 'credit', jours: joursAvant(c.expiration, aujourdhui), date: c.expiration, element: c })
  }
  for (const t of taches) {
    if (t.echeance && !t.faite) liste.push({ type: 'tache', jours: joursAvant(t.echeance, aujourdhui), date: t.echeance, element: t })
  }
  return liste.filter(d => d.jours <= horizon).sort((a, b) => a.jours - b.jours)
}

/** Rappel par e-mail 7 jours avant, la veille et le jour même, puis chaque semaine de retard. */
export function rappelDuJour(jours: number): boolean {
  return jours === 7 || jours === 1 || jours === 0 || (jours < 0 && jours % 7 === 0)
}

/** Échéances encore à payer, la plus proche d'abord ; sans date à la fin. */
export function echeancesAVenir(echeances: Echeance[]): Echeance[] {
  return echeances
    .filter(e => !e.terminee && e.decision !== 'abandonner')
    .sort((a, b) => (a.echeance ?? '9999').localeCompare(b.echeance ?? '9999'))
}

/** Fichier CSV lisible par Excel en français : séparateur « ; », virgule décimale, BOM UTF-8. */
export function versCsv(lignes: (string | number | null)[][]): string {
  const cellule = (v: string | number | null): string => {
    if (v === null) return ''
    if (typeof v === 'number') return String(v).replace('.', ',')
    // Un texte qui commence par = + - @ serait lu comme une formule par Excel
    const s = /^[=+\-@\t\r]/.test(v) ? `'${v}` : v
    return /[";\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s
  }
  return `\ufeff${lignes.map(l => l.map(cellule).join(';')).join('\r\n')}`
}

// ─── Doublons ────────────────────────────────────────────────────────────────

/** Empreinte du fichier choisi : le nom du reçu rangé commence par elle, donc le même fichier se reconnaît. */
export async function empreinteFichier(fichier: Blob): Promise<string> {
  const hache = await crypto.subtle.digest('SHA-256', await fichier.arrayBuffer())
  return [...new Uint8Array(hache)].slice(0, 16).map(o => o.toString(16).padStart(2, '0')).join('')
}

/** « Supabase, Inc. » et « supabase » désignent la même entreprise. */
function nomSimple(nom: string): string {
  return nom.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]/g, '')
}

export interface Mouvement {
  id: string
  nom: string
  montant: number | null
  devise: Devise
  date: string | null
  date_approx: boolean
  recu_chemin: string | null
}

export interface Doublon { mouvement: Mouvement; raison: 'meme_recu' | 'meme_paiement' }

/**
 * Cherche une ligne déjà enregistrée qui ressemble à celle qu'on ajoute :
 * le même fichier, ou le même nom et le même montant à 3 jours près (20 si une date est approximative).
 * Un abonnement payé chaque mois n'est donc pas un doublon.
 */
export function chercherDoublon(
  existants: Mouvement[],
  nouveau: { id?: string; nom: string; montant: number | null; devise: string; date: string | null; date_approx: boolean; empreinte: string | null },
): Doublon | null {
  const autres = existants.filter(m => m.id !== nouveau.id)
  const memeRecu = nouveau.empreinte ? autres.find(m => m.recu_chemin?.startsWith(`${nouveau.empreinte}-`)) : undefined
  if (memeRecu) return { mouvement: memeRecu, raison: 'meme_recu' }
  const nom = nomSimple(nouveau.nom)
  if (!nom || !nouveau.montant) return null
  const memePaiement = autres.find(m => {
    const autre = nomSimple(m.nom)
    if (!autre || !(autre.includes(nom) || nom.includes(autre)) || m.montant !== nouveau.montant || m.devise !== nouveau.devise) return false
    if (!m.date || !nouveau.date) return true
    return Math.abs(joursAvant(m.date, nouveau.date)) <= (m.date_approx || nouveau.date_approx ? 20 : 3)
  })
  return memePaiement ? { mouvement: memePaiement, raison: 'meme_paiement' } : null
}

// ─── Historique d'un fournisseur ─────────────────────────────────────────────

/** « Supabase », « Supabase Pro » et « Supabase, Inc. » : même fournisseur. « Google Play » et « Google Workspace » : non. */
export function memeFournisseur(a: string, b: string): boolean {
  const mots = (nom: string) => nom.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().split(/[^a-z0-9]+/).filter(Boolean)
  const x = mots(a)
  const y = mots(b)
  const [court, long] = x.length <= y.length ? [x, y] : [y, x]
  return court.length > 0 && court.every((mot, i) => mot === long[i])
}

export interface Historique {
  paiements: Depense[]        // du plus récent au plus ancien, sans date à la fin
  echeances: Echeance[]       // prochains paiements encore prévus
  nombrePayes: number
  totalUsd: number
  parDevise: { devise: Devise; total: number }[]
}

export function historiqueFournisseur(nom: string, { depenses, echeances, taux }: { depenses: Depense[]; echeances: Echeance[]; taux: TauxUsd }): Historique {
  const paiements = depenses
    .filter(d => memeFournisseur(d.fournisseur, nom))
    .sort((a, b) => (b.date_depense ?? '').localeCompare(a.date_depense ?? ''))
  // Seules les lignes payées sont comptées ; « à confirmer » et « annulé » restent visibles
  const payes = paiements.filter(d => d.statut === 'paye')
  return {
    paiements,
    echeances: echeancesAVenir(echeances).filter(e => e.nature === 'paiement' && memeFournisseur(e.service, nom)),
    nombrePayes: payes.length,
    totalUsd: payes.reduce((t, d) => t + enUsd(d.montant, d.devise, taux), 0),
    parDevise: DEVISES
      .map(devise => ({ devise, total: payes.filter(d => d.devise === devise).reduce((t, d) => t + (d.montant ?? 0), 0) }))
      .filter(x => x.total > 0),
  }
}

// ─── Échéance et paiement déjà saisi ─────────────────────────────────────────

type Paiement = Pick<Depense, 'fournisseur' | 'montant' | 'devise' | 'statut' | 'date_depense'>

/** Moins d'une demi-période d'écart : le paiement du mois dernier ne règle jamais l'échéance suivante. */
export function procheEcheance(datePaiement: string, e: Echeance): boolean {
  return !e.echeance || Math.abs(joursAvant(datePaiement, e.echeance)) <= (e.periodicite === 'mensuel' ? 14 : 60)
}

function regleEcheance(d: Paiement, e: Echeance): boolean {
  if (d.statut !== 'paye' || !d.date_depense || !e.echeance || e.nature !== 'paiement' || e.terminee) return false
  return memeFournisseur(d.fournisseur, e.service) && procheEcheance(d.date_depense, e)
}

const memeMontant = (d: Paiement, e: Echeance) => d.montant === e.montant && d.devise === e.devise

/** Dépense déjà enregistrée qui règle cette échéance : le même montant d'abord, puis la date la plus proche. */
export function paiementDejaSaisi(e: Echeance, depenses: Depense[]): Depense | null {
  const ecart = (d: Depense) => Math.abs(joursAvant(d.date_depense ?? '', e.echeance ?? ''))
  return depenses
    .filter(d => regleEcheance(d, e))
    .sort((a, b) => Number(memeMontant(b, e)) - Number(memeMontant(a, e)) || ecart(a) - ecart(b))[0] ?? null
}

/** Échéance réglée sans doute possible par une nouvelle dépense : même fournisseur, même montant, une seule candidate. */
export function echeanceReglee(d: Paiement, echeances: Echeance[]): Echeance | null {
  const trouvees = echeances.filter(e => e.decision !== 'abandonner' && regleEcheance(d, e) && memeMontant(d, e))
  return trouvees.length === 1 ? trouvees[0] : null
}

// ─── Lecture automatique d'une facture ───────────────────────────────────────

export interface LectureRecu {
  fournisseur: string | null
  montant: number | null
  devise: Devise | null
  date_depense: string | null
  categorie: Categorie | null
  description: string | null
}

export const TYPES_RECU_LISIBLES = ['image/jpeg', 'image/png', 'image/webp', 'application/pdf']
export const TAILLE_LECTURE_MAX = 4 * 1024 * 1024

/**
 * Anthropic facture deux comptes suivis à part : Claude Pro (abonnement et crédits d'utilisation achetés dans Claude),
 * et les crédits de l'API, achetés dans la Console (« Anthropic »).
 */
function nomSuivi(fournisseur: string | null, produit: string | null, description: string | null): string | null {
  if (!fournisseur || !/anthropic|claude/i.test(fournisseur)) return fournisseur
  if (/\bapi\b|console/i.test(produit ?? '')) return 'Anthropic'
  const texte = [produit, fournisseur, description].filter(Boolean).join(' ')
  const abonnement = /claude\s+(pro|max|team)\b/i.exec(texte)
  if (abonnement) return `Claude ${abonnement[1][0].toUpperCase()}${abonnement[1].slice(1).toLowerCase()}`
  if (/\bapi\b|console/i.test(texte)) return 'Anthropic'
  return /extra usage|usage credits|individual plan/i.test(texte) ? 'Claude Pro' : 'Anthropic'
}

/** Ne garde de la réponse de l'IA que des valeurs valides ; tout le reste devient null. */
export function nettoyerLecture(brut: string): LectureRecu | null {
  let objet: Record<string, unknown>
  try {
    const lu: unknown = JSON.parse(brut.replace(/```json|```/g, '').trim())
    const premier: unknown = Array.isArray(lu) ? lu[0] : lu
    if (typeof premier !== 'object' || premier === null) return null
    objet = premier as Record<string, unknown>
  } catch {
    return null
  }
  const texte = (v: unknown): string | null => (typeof v === 'string' && v.trim() ? v.trim().slice(0, 200) : null)
  const parmi = <T extends string>(v: unknown, liste: readonly T[]): T | null => liste.find(x => x === v) ?? null
  const date = texte(objet.date)
  const montant = typeof objet.montant === 'number' ? objet.montant : typeof objet.montant === 'string' ? lireMontant(objet.montant) : null
  const lecture: LectureRecu = {
    fournisseur: nomSuivi(texte(objet.fournisseur), texte(objet.produit), texte(objet.description)),
    montant: montant !== null && Number.isFinite(montant) && montant >= 0 ? Math.round(montant * 100) / 100 : null,
    devise: parmi(objet.devise, DEVISES),
    // « 2026-02-31 » a le bon format mais n'existe pas
    date_depense: date && /^\d{4}-\d{2}-\d{2}$/.test(date) && !Number.isNaN(Date.parse(date)) && new Date(date).toISOString().slice(0, 10) === date ? date : null,
    categorie: parmi(objet.categorie, CATEGORIES),
    description: texte(objet.description),
  }
  return lecture.fournisseur || lecture.montant !== null ? lecture : null
}
