// Événements publics de la carte et de la liste (page d'accueil).
//
// Disk IO Supabase (13 déc. 2026) : la page d'accueil lisait jusqu'à 2 × 2000
// lignes complètes (select *) à chaque visite et à chaque retour sur l'onglet.
// Ces listes sont les mêmes pour tout le monde : la route /api/evenements-publics
// les sert depuis le cache de Vercel (une lecture de la base toutes les quelques
// minutes au lieu d'une par visiteur), avec seulement les colonnes utilisées.
// La page garde une lecture directe de secours si la route ne répond pas.

import type { SupabaseClient } from '@supabase/supabase-js'

export type ModeEvenementsPublics = 'carte' | 'liste'

// Colonnes lues par app/page.tsx (interface Evenement) : rien de plus.
export const COLONNES_EVENEMENTS_PUBLICS = [
  'id', 'parent_id', 'titre', 'lieu', 'nom_lieu', 'ville', 'pays',
  'date', 'date_debut', 'date_fin', 'heure_debut', 'heure_fin',
  'categorie', 'acces', 'prix', 'statut', 'image_url', 'latitude', 'longitude',
  'description', 'lien', 'mis_en_avant', 'mis_en_avant_ville', 'mis_en_avant_jusqu_au',
  'created_at', 'annule_at',
].join(', ')

export const LIMITE_EVENEMENTS_PUBLICS = 2000

function construireRequete(supabase: SupabaseClient, mode: ModeEvenementsPublics, colonnes: string) {
  const aujourdHui = new Date().toISOString().split('T')[0]
  const requete = supabase.from('evenements').select(colonnes).eq('statut', 'approuve')
  if (mode === 'carte') {
    return requete
      .or('date_debut.gte.' + aujourdHui + ',date_debut.is.null,date_fin.gte.' + aujourdHui)
      .order('date_debut', { ascending: true, nullsFirst: false })
      .limit(LIMITE_EVENEMENTS_PUBLICS)
  }
  // Liste : fenêtre de 90 jours + événements mis en avant toujours inclus (BUG-LIMIT1000-1 Phase A)
  const dans90Jours = new Date(Date.now() + 90 * 86400000).toISOString().split('T')[0]
  return requete
    .or(`and(date_debut.gte.${aujourdHui},date_debut.lte.${dans90Jours}),date_debut.is.null,and(mis_en_avant.eq.true,date_debut.gt.${dans90Jours}),date_fin.gte.${aujourdHui}`)
    .order('date_debut', { ascending: true, nullsFirst: false })
    .limit(LIMITE_EVENEMENTS_PUBLICS)
}

// Lit les événements publics. Si la liste de colonnes était refusée par la base
// (colonne renommée ou retirée), on relit en select('*') pour ne jamais vider la carte.
export async function lireEvenementsPublics(
  supabase: SupabaseClient,
  mode: ModeEvenementsPublics,
): Promise<{ donnees: Record<string, unknown>[]; erreur: string | null }> {
  const premier = await construireRequete(supabase, mode, COLONNES_EVENEMENTS_PUBLICS)
  if (!premier.error) return { donnees: (premier.data ?? []) as unknown as Record<string, unknown>[], erreur: null }
  const secours = await construireRequete(supabase, mode, '*')
  if (!secours.error) return { donnees: (secours.data ?? []) as unknown as Record<string, unknown>[], erreur: null }
  return { donnees: [], erreur: secours.error.message }
}
