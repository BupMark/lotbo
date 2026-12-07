export interface ContextePayload {
  type: string
  nom: string
  date_debut: string | null
  date_fin: string | null
  heure_debut: string | null
  heure_fin: string | null
  mois_debut: number | null
  mois_fin: number | null
  priorite: number
  illustrations: string[] | null
  messages: Record<string, string>
}

/** Contextes actifs à un instant donné (tous, pas seulement le premier de chaque type). */
export function contextesActifs(contextes: ContextePayload[], maintenant: Date = new Date()): ContextePayload[] {
  const auj = `${maintenant.getFullYear()}-${String(maintenant.getMonth() + 1).padStart(2, '0')}-${String(maintenant.getDate()).padStart(2, '0')}`
  const moisActuel = maintenant.getMonth() + 1
  const heureActuelle = `${String(maintenant.getHours()).padStart(2, '0')}:${String(maintenant.getMinutes()).padStart(2, '0')}:00`
  const dansIntervalle = <T extends string | number>(valeur: T, debut: T, fin: T) =>
    debut <= fin ? (valeur >= debut && valeur <= fin) : (valeur >= debut || valeur <= fin)

  return contextes.filter(c => {
    if (c.type === 'evenement') return !!c.date_debut && !!c.date_fin && auj >= c.date_debut && auj <= c.date_fin
    if (c.type === 'saison') return c.mois_debut != null && c.mois_fin != null && dansIntervalle(moisActuel, c.mois_debut, c.mois_fin)
    if (c.type === 'moment_journee') return !!c.heure_debut && !!c.heure_fin && dansIntervalle(heureActuelle, c.heure_debut, c.heure_fin)
    return false
  })
}

/**
 * Pilier 1 (décision du 2 déc. 2026, règle montrée au Conseiller avant application) :
 * 1. Un événement ponctuel actif passe toujours en premier.
 * 2. Sinon, on garde les contextes actifs de meilleure priorité (ansanm_contextes.priorite : plus petit = plus fort).
 * 3. Tirage équiprobable seulement entre contextes de même priorité.
 * 4. Rien d'actif : contexte « defaut ».
 */
export function candidatsContexte(contextes: ContextePayload[], maintenant: Date = new Date()): ContextePayload[] {
  const actifs = contextesActifs(contextes, maintenant)
  const evenements = actifs.filter(c => c.type === 'evenement')
  const pool = evenements.length > 0 ? evenements : actifs
  if (pool.length === 0) {
    const defaut = contextes.find(c => c.type === 'defaut')
    return defaut ? [defaut] : []
  }
  const meilleure = Math.min(...pool.map(c => c.priorite ?? 99))
  return pool.filter(c => (c.priorite ?? 99) === meilleure)
}

export function selectionnerContexte(
  contextes: ContextePayload[],
  langue: string,
  maintenant: Date = new Date()
): { message: string; illustration: string | null; nom: string; type: string } | null {
  const candidats = candidatsContexte(contextes, maintenant)
  if (candidats.length === 0) return null
  const choisi = candidats[Math.floor(Math.random() * candidats.length)]

  const message = choisi.messages?.[langue] || choisi.messages?.fr
  if (!message) return null

  return { message, illustration: choisi.illustrations?.[0] || null, nom: choisi.nom, type: choisi.type }
}
