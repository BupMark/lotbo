// Types partagés par l'admin et ses vues.

export interface Signalement {
  id: string
  evenement_id: string
  raison: string
  user_id: string | null
  statut: string
  traite_par: string | null
  traite_le: string | null
  decision: string | null
  created_at: string
}

export interface Reclamation {
  id: string
  evenement_id: string
  reclamant_id: string
  message: string | null
  statut: string
  traite_par: string | null
  traite_le: string | null
  created_at: string
  evenements?: { titre: string; user_id: string | null } | null
  profiles?: { nom: string | null } | null
}

export interface ReclamationOrganisation {
  id: string
  organisation_id: string
  reclamant_id: string
  type_preuve: string
  preuve_texte: string
  message: string | null
  statut: string
  traite_par: string | null
  traite_le: string | null
  created_at: string
  organisations?: { nom: string; owner_id: string } | null
  profiles?: { nom: string | null } | null
}
