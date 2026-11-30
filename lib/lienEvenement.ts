// Liens d'événement courts et lisibles : /evenement/fete-patronale-de-jacmel-3f2a1b4c
// « 3f2a1b4c » = les 8 premiers caractères de l'uuid. Retrouvé par une requête par
// plage sur la clé primaire (index existant). Les anciens liens /evenement/<uuid>
// (avec ou sans titre devant) restent valables.

import type { SupabaseClient } from '@supabase/supabase-js'

const UUID_FIN  = /([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})$/i
const CODE_FIN  = /(?:^|-)([0-9a-f]{8})$/i
const UUID_SEUL = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

export const URL_APP = 'https://app.lotbo.app'

export function slugTitre(titre: string | null | undefined): string {
  return (titre ?? '')
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 50)
    .replace(/-+$/g, '')
}

/** Segment d'URL : « titre-en-slug-3f2a1b4c » (ou le code seul si le titre est vide). */
export function segmentEvenement(id: string, titre?: string | null): string {
  const code = id.slice(0, 8).toLowerCase()
  const slug = slugTitre(titre)
  return slug ? `${slug}-${code}` : code
}

/** Chemin relatif : /evenement/<slug>-<code> */
export function cheminEvenement(id: string, titre?: string | null): string {
  return `/evenement/${segmentEvenement(id, titre)}`
}

/** URL absolue à partager. */
export function urlEvenement(id: string, titre?: string | null): string {
  return `${URL_APP}${cheminEvenement(id, titre)}`
}

function texteSegment(segment: string | string[] | undefined): string {
  const brut = Array.isArray(segment) ? segment[0] ?? '' : segment ?? ''
  try { return decodeURIComponent(brut) } catch { return brut }
}

/** Uuid complet présent dans le segment (anciens liens), sinon null. */
export function uuidDansSegment(segment: string | string[] | undefined): string | null {
  const m = texteSegment(segment).match(UUID_FIN)
  return m ? m[1].toLowerCase() : null
}

/**
 * Retrouve l'uuid d'un événement depuis le segment d'URL.
 * - uuid complet → renvoyé tel quel (aucune requête)
 * - code court de 8 caractères → requête par plage sur la clé primaire ;
 *   en cas de collision (rarissime), le titre du lien départage.
 * Renvoie null si rien ne correspond.
 */
export async function resoudreIdEvenement(
  client: SupabaseClient,
  segment: string | string[] | undefined
): Promise<string | null> {
  const uuid = uuidDansSegment(segment)
  if (uuid) return uuid

  const texte = texteSegment(segment)
  const m = texte.match(CODE_FIN)
  if (!m) return null
  const code = m[1].toLowerCase()
  const slug = texte.slice(0, texte.length - code.length).replace(/-+$/, '')

  const { data } = await client
    .from('evenements')
    .select('id, titre')
    .gte('id', `${code}-0000-0000-0000-000000000000`)
    .lte('id', `${code}-ffff-ffff-ffff-ffffffffffff`)
    .limit(10)

  const lignes = (data ?? []) as { id: string; titre: string | null }[]
  if (lignes.length === 0) return null
  if (lignes.length === 1) return lignes[0].id
  return (lignes.find(l => slugTitre(l.titre) === slug) ?? lignes[0]).id
}

/** Vrai si la chaîne est un uuid complet. */
export function estUuid(valeur: string | null | undefined): boolean {
  return !!valeur && UUID_SEUL.test(valeur)
}
