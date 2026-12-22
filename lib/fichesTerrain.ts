import type { SupabaseClient } from '@supabase/supabase-js'

// Fiches terrain sans nom d'enquêteur (Admin › Enquêteurs › Fiches sans nom, 22 déc. 2026).
//
// Avant le 19 juillet 2026, une fiche n'était pas reliée à son enquêteur et les compteurs
// ont été saisis à la main : ces anciennes fiches sont déjà comptées. Les attribuer
// maintenant les compterait deux fois, donc on ne propose que les suivantes.
export const DEBUT_LIEN_ENQUETEUR = '2026-07-19'

// Chaque fiche attribuée demande un appel à la base ; un Worker Cloudflare en permet 50.
export const MAX_ATTRIBUTION = 30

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
