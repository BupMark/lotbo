import type { SupabaseClient } from '@supabase/supabase-js'

// Fiches terrain sans nom d'enquêteur (Admin › Enquêteurs › Fiches sans nom, 22 déc. 2026).
//
// Avant le 19 juillet 2026, une fiche n'était pas reliée à son enquêteur et les compteurs
// ont été saisis à la main : ces anciennes fiches sont déjà comptées. Les attribuer
// maintenant les compterait deux fois, donc on ne propose que les suivantes.
export const DEBUT_LIEN_ENQUETEUR = '2026-07-19'

// Chaque fiche attribuée demande un appel à la base ; un Worker Cloudflare en permet 50.
export const MAX_ATTRIBUTION = 30

// Fiches d'avant juillet 2026 : enregistrées sous un nom court, sans lien vers l'enquêteur
export const ANCIENS_NOMS: Record<string, string> = {
  'ce10da4c-91dc-4c1c-b0e9-7def3ffae063': 'gaetchens',
  '5f6a39c9-1ddd-4fdd-9ef9-d03b48d31277': 'aicha',
  'c2bc3b9e-422e-411f-b02c-313e46218b6d': 'syndia',
  'b897e0d0-f71c-41c3-9dd2-b7ee5de48e04': 'osny',
}

export interface EnqueteurSuivi {
  id: string
  nom_affichage: string
  ville: string | null
  fiches_total: number
  photo_url: string | null
}

export interface FicheSansNom {
  id: string
  created_at: string
  zone: string | null
  profil: string | null
}

export function requeteFichesSansNom(admin: SupabaseClient) {
  return admin
    .from('enquetes_terrain')
    .select('id, created_at, zone, profil')
    .is('enqueteur_id', null)
    .is('enqueteur', null)
    .or('type.is.null,type.neq.public')
    .gte('created_at', DEBUT_LIEN_ENQUETEUR)
}

/** Une fiche pour les statistiques : aucune donnée de contact, note ou citation. */
export interface FicheStat {
  date: string
  source: 'terrain' | 'public'
  enqueteurId: string | null
  /** Nom enregistré sur la fiche quand elle n'est reliée à aucun enquêteur connu */
  nom: string | null
  lieu: string | null
  profil: string | null
  canaux: string[]
  rate: string[]
  interet: number | null
  freins: string[]
  telephone: string[]
  langues: string[]
}

/** Les réponses à choix multiple ont été enregistrées en liste ou en texte selon le formulaire. */
export function enListe(valeur: unknown): string[] {
  if (Array.isArray(valeur)) return valeur.filter((v): v is string => typeof v === 'string' && v !== '')
  if (typeof valeur !== 'string' || !valeur.trim()) return []
  return valeur.replace(/[[\]{}"]/g, '').split(',').map(v => v.trim()).filter(Boolean)
}
