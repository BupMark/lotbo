// Avis et étoiles sur les organisations (n° 14, 7 déc. 2026) : types et règles partagés.
// Cadre Juridique du 2 déc. : compte confirmé ; nom du profil affiché (choisi par le membre) ;
// un avis par membre et par organisation, modifiable 15 jours ; une réponse de l'organisation ;
// modération après publication ; retrait = suppression douce, effacement à 90 jours.

export const DELAI_MODIFICATION_JOURS = 15
export const LONGUEUR_MAX_TEXTE = 1000
export const MOTIFS_SIGNALEMENT_AVIS = ['faux_avis', 'insulte', 'donnees_personnelles', 'hors_sujet', 'autre'] as const
export type MotifSignalementAvis = typeof MOTIFS_SIGNALEMENT_AVIS[number]

export interface AvisPublic {
  id: string
  note: number
  texte: string | null
  created_at: string
  modifie_le: string | null
  auteur: string
  auteur_id?: string | null  // n° 16 : lien vers la page publique, seulement si le social léger est ouvert
  reponse_texte: string | null
  reponse_le: string | null
  moi: boolean
}

export interface ResumeAvis {
  moyenne: number | null
  total: number
  repartition: [number, number, number, number, number] // nombre d'avis à 1, 2, 3, 4, 5 étoiles
}

/** Pourquoi ce compte peut ou non donner un avis. */
export type DroitAvis = 'ok' | 'connexion' | 'confirmer' | 'gestionnaire' | 'retire'

export interface ReponseAvis {
  visible: boolean
  active: boolean
  resume: ResumeAvis
  avis: AvisPublic[]
  monAvis: (AvisPublic & { modifiable: boolean }) | null
  droit: DroitAvis
}

export interface ReponseGestionAvis { visible: boolean; resume: ResumeAvis; avis: AvisPublic[] }

export function modifiable(createdAt: string, maintenant = Date.now()): boolean {
  return maintenant - new Date(createdAt).getTime() < DELAI_MODIFICATION_JOURS * 86400000
}

export function resumeDepuisNotes(notes: number[]): ResumeAvis {
  const repartition: [number, number, number, number, number] = [0, 0, 0, 0, 0]
  for (const n of notes) if (n >= 1 && n <= 5) repartition[n - 1]++
  const total = notes.length
  const moyenne = total ? Math.round((notes.reduce((a, b) => a + b, 0) / total) * 10) / 10 : null
  return { moyenne, total, repartition }
}
