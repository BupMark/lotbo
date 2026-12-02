// Brouillons d'événements (côté serveur, clé service).
// Table evenements_brouillons : aucune écriture depuis le navigateur.
import type { SupabaseClient } from '@supabase/supabase-js'
import { roleGestion } from './organisation/droits'

export const COLONNES_BROUILLON = 'id, user_id, organisation_id, titre, date_debut, ville, image_url, donnees, created_at, updated_at, expire_le'

export interface Brouillon {
  id: string
  user_id: string
  organisation_id: string | null
  titre: string | null
  date_debut: string | null
  ville: string | null
  image_url: string | null
  donnees: Record<string, unknown>
  created_at: string
  updated_at: string
  expire_le: string
}

/** L'auteur, ou un gestionnaire (owner, admin, éditeur) de l'organisation du brouillon. */
export async function peutModifierBrouillon(admin: SupabaseClient, b: Pick<Brouillon, 'user_id' | 'organisation_id'>, userId: string): Promise<boolean> {
  if (b.user_id === userId) return true
  if (!b.organisation_id) return false
  return (await roleGestion(admin, b.organisation_id, userId)) !== null
}

const PREFIXE_BUCKET = '/storage/v1/object/public/evenements/'

/** Supprime l'image d'un brouillon du bucket « evenements » si aucun événement ni autre brouillon ne l'utilise. */
export async function supprimerImageSiOrpheline(admin: SupabaseClient, url: string | null, brouillonId: string): Promise<void> {
  if (!url) return
  const i = url.indexOf(PREFIXE_BUCKET)
  if (i < 0) return
  const chemin = decodeURIComponent(url.slice(i + PREFIXE_BUCKET.length).split('?')[0])
  if (!chemin || chemin.includes('..')) return
  const [ev, autres] = await Promise.all([
    admin.from('evenements').select('id', { count: 'exact', head: true }).eq('image_url', url),
    admin.from('evenements_brouillons').select('id', { count: 'exact', head: true }).eq('image_url', url).neq('id', brouillonId),
  ])
  if ((ev.count ?? 0) > 0 || (autres.count ?? 0) > 0) return
  await admin.storage.from('evenements').remove([chemin])
}

type Langue = 'fr' | 'en' | 'es' | 'pt' | 'ht'

// Notifications dans l'app avant suppression (J-7 et J-1). « {titre} » est le titre du brouillon.
export const TEXTES_AVERTISSEMENT: Record<Langue, { titre7: string; titre1: string; message: string; sansTitre: string }> = {
  fr: { titre7: 'Brouillon supprimé dans 7 jours', titre1: 'Brouillon supprimé demain', message: 'Le brouillon « {titre} » sera supprimé s\'il n\'est ni modifié ni publié. Ouvre-le pour le garder.', sansTitre: 'Sans titre' },
  en: { titre7: 'Draft deleted in 7 days', titre1: 'Draft deleted tomorrow', message: 'The draft "{titre}" will be deleted unless it is edited or published. Open it to keep it.', sansTitre: 'Untitled' },
  es: { titre7: 'Borrador eliminado en 7 días', titre1: 'Borrador eliminado mañana', message: 'El borrador «{titre}» se eliminará si no se modifica ni se publica. Ábrelo para conservarlo.', sansTitre: 'Sin título' },
  pt: { titre7: 'Rascunho excluído em 7 dias', titre1: 'Rascunho excluído amanhã', message: 'O rascunho "{titre}" será excluído se não for editado nem publicado. Abra-o para mantê-lo.', sansTitre: 'Sem título' },
  ht: { titre7: 'Bouyon an ap efase nan 7 jou', titre1: 'Bouyon an ap efase demen', message: 'Bouyon « {titre} » a ap efase si yo pa modifye l ni pibliye l. Louvri l pou kenbe l.', sansTitre: 'San tit' },
}

export function langueNotif(l: string | null | undefined): Langue {
  return l === 'en' || l === 'es' || l === 'pt' || l === 'ht' ? l : 'fr'
}
