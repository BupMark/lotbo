// Filtres de période saisonniers de la page d'accueil (19 déc. 2026).
// Noël = 20 → 27 déc. ; Nouvel An = 28 déc. → 3 janv.
// Les raccourcis s'affichent du 1er déc. au dernier jour de leur période,
// puis reviennent seuls l'année suivante.
// Lien direct pour les posts : /?fete=noel ou /?fete=nouvel-an

export type IdFete = 'noel' | 'nouvel-an'

export interface PeriodeFete {
  id: IdFete
  debut: string // AAAA-MM-JJ
  fin: string   // AAAA-MM-JJ
}

const isoJour = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`

// Année de la saison des fêtes en cours : en janvier, c'est celle de décembre précédent.
function anneeSaison(maintenant: Date): number {
  return maintenant.getMonth() === 0 ? maintenant.getFullYear() - 1 : maintenant.getFullYear()
}

export function periodesFetes(maintenant: Date = new Date()): PeriodeFete[] {
  const a = anneeSaison(maintenant)
  return [
    { id: 'noel', debut: `${a}-12-20`, fin: `${a}-12-27` },
    { id: 'nouvel-an', debut: `${a}-12-28`, fin: `${a + 1}-01-03` },
  ]
}

// Raccourcis à afficher aujourd'hui : à partir du 1er déc., jusqu'au dernier jour de chaque période.
export function periodesFetesVisibles(maintenant: Date = new Date()): PeriodeFete[] {
  const jour = isoJour(maintenant)
  const ouverture = `${anneeSaison(maintenant)}-12-01`
  return periodesFetes(maintenant).filter(p => jour >= ouverture && jour <= p.fin)
}

export function periodeFeteParId(id: string | null, maintenant: Date = new Date()): PeriodeFete | null {
  return periodesFetes(maintenant).find(p => p.id === id) ?? null
}

export function periodeFeteActive(dateDebut: string, dateFin: string, maintenant: Date = new Date()): PeriodeFete | null {
  if (!dateDebut || !dateFin) return null
  return periodesFetes(maintenant).find(p => p.debut === dateDebut && p.fin === dateFin) ?? null
}

// Libellé court de la période, ex. « 20-27 déc. », « 28 déc.-3 janv. »
const MOIS_COURTS: Record<string, string[]> = {
  fr: ['janv.', 'févr.', 'mars', 'avr.', 'mai', 'juin', 'juil.', 'août', 'sept.', 'oct.', 'nov.', 'déc.'],
  en: ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'],
  es: ['ene.', 'feb.', 'mar.', 'abr.', 'may.', 'jun.', 'jul.', 'ago.', 'sept.', 'oct.', 'nov.', 'dic.'],
  pt: ['jan.', 'fev.', 'mar.', 'abr.', 'mai.', 'jun.', 'jul.', 'ago.', 'set.', 'out.', 'nov.', 'dez.'],
  ht: ['janv', 'fevr', 'mas', 'avr', 'me', 'jen', 'jiyè', 'out', 'sept', 'okt', 'nov', 'des'],
}

export function libellePeriodeFete(p: PeriodeFete, langue: string): string {
  const mois = MOIS_COURTS[langue] ?? MOIS_COURTS.fr
  const [, m1, j1] = p.debut.split('-').map(Number)
  const [, m2, j2] = p.fin.split('-').map(Number)
  if (langue === 'en') {
    return m1 === m2 ? `${mois[m1 - 1]} ${j1}-${j2}` : `${mois[m1 - 1]} ${j1}-${mois[m2 - 1]} ${j2}`
  }
  return m1 === m2 ? `${j1}-${j2} ${mois[m1 - 1]}` : `${j1} ${mois[m1 - 1]}-${j2} ${mois[m2 - 1]}`
}
