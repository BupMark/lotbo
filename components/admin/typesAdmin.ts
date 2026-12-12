// Types partagés par l'admin et ses vues.

export interface Signalement {
  id: string
  evenement_id: string
  cible_type?: string | null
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

export interface EnqueteurCandidature {
  id: string
  nom_complet: string
  ville: string
  email: string
  whatsapp: string | null
  nom_affichage_type: string
  nom_affichage_valeur: string | null
  consent_publication: boolean
  consent_volontariat: boolean
  consent_age: boolean
  consent_photo: boolean
  photo_url: string | null
  langue: string
  signature_at: string
  token_expire_at: string
}

export interface PropositionModification {
  id: string
  evenement_id: string
  champ_modifie: string
  ancienne_valeur: string | null
  nouvelle_valeur: string
  created_at: string
  evenements: { titre: string } | null
  proposant_nom: string | null
}

export interface BadgeEnAttente {
  id: string
  nom_affichage: string
  ville: string
  user_id: string | null
  created_at: string
}

export interface EntreeRevisionGeo {
  id: string
  source: string
  source_id: string
  titre: string
  ville_brute: string | null
  adresse_brute: string | null
  pays_brut: string | null
  code_pays: string | null
  lien_source: string | null
  date_expiration: string | null
  donnees_evenement: Record<string, unknown>
  created_at: string
}

export interface UserAdmin {
  id: string
  email: string
  nom: string | null
  role: string
  photo_url: string | null
  points_total: number
  created_at: string
  last_sign_in_at: string | null
  banned_until: string | null
  nb_soumis: number
  nb_approuves: number
  verifie?: boolean
}

export type FiltreRole    = 'tous' | 'membre' | 'contributeur' | 'contributeur_terrain' | 'organisateur' | 'ambassadeur' | 'admin' | 'admin_enqueteur'

export type FiltreStatutUser = 'tous' | 'actif' | 'suspendu'
