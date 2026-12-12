// N° 16 suite (12 déc. 2026) : nom de profil lisible dans l'adresse de la page membre (/membre/reve-vu).
// Créé automatiquement à partir du nom, modifiable par le membre une fois tous les 30 jours.
// Seul le serveur l'écrit (déclencheur proteger_pseudo_couverture) ; l'ancien lien /membre/<uuid> reste valable.
import type { SupabaseClient } from '@supabase/supabase-js'

export const DELAI_PSEUDO_JOURS = 30
export const PSEUDO_REGEX = /^[a-z0-9][a-z0-9-]{1,28}[a-z0-9]$/
export const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

const RESERVES = new Set([
  'admin', 'administrateur', 'moderation', 'moderateur', 'lotbo', 'support', 'aide', 'contact', 'api', 'membre', 'membres',
  'profil', 'moi', 'parametres', 'connexion', 'login', 'inscription', 'null', 'undefined', 'anonyme', 'equipe', 'officiel',
])

/** « Rêve Vu ! » → « reve-vu » (lettres, chiffres et tirets, 30 caractères au plus). */
export function normaliserPseudo(texte: string): string {
  return texte.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase()
    .replace(/[^a-z0-9]+/g, '-').replace(/-+/g, '-').replace(/^-+|-+$/g, '').slice(0, 30).replace(/-+$/g, '')
}

export type ErreurPseudo = 'FORMAT' | 'RESERVE'
export function verifierPseudo(pseudo: string): ErreurPseudo | null {
  if (!PSEUDO_REGEX.test(pseudo)) return 'FORMAT'
  if (RESERVES.has(pseudo) || pseudo.startsWith('lotbo-') || pseudo.startsWith('admin-')) return 'RESERVE'
  return null
}

/** Date à partir de laquelle le membre peut à nouveau changer son nom de profil (null : tout de suite). */
export function prochainChangement(modifieLe: string | null): string | null {
  if (!modifieLe) return null
  const date = new Date(new Date(modifieLe).getTime() + DELAI_PSEUDO_JOURS * 86400000)
  return date.getTime() > Date.now() ? date.toISOString() : null
}

async function libre(db: SupabaseClient, pseudo: string): Promise<boolean> {
  const { count } = await db.from('profiles').select('id', { count: 'exact', head: true }).eq('pseudo', pseudo)
  return (count ?? 0) === 0
}

/** Donne un nom de profil au membre s'il n'en a pas encore (à partir de son nom). Renvoie le nom de profil. */
export async function assurerPseudo(db: SupabaseClient, id: string, nom: string | null, actuel: string | null): Promise<string | null> {
  if (actuel) return actuel
  let base = normaliserPseudo(nom ?? '')
  if (base.length < 3 || verifierPseudo(base)) base = normaliserPseudo(`membre-${base}`) || 'membre'
  base = base.slice(0, 26).replace(/-+$/g, '')
  const candidats = [base, ...Array.from({ length: 20 }, (_, i) => `${base}-${i + 2}`), `${base}-${id.slice(0, 4)}`, `membre-${id.slice(0, 8)}`]
  for (const c of candidats) {
    if (verifierPseudo(c) || !(await libre(db, c))) continue
    const { error } = await db.from('profiles').update({ pseudo: c }).eq('id', id).is('pseudo', null)
    if (!error) return c
  }
  return null
}

/** Retrouve l'identifiant d'un membre à partir de l'adresse (/membre/<uuid> ou /membre/<nom-de-profil>). */
export async function idDepuisAdresse(db: SupabaseClient, segment: string): Promise<string | null> {
  const s = decodeURIComponent(segment).toLowerCase()
  if (UUID_REGEX.test(s)) return s
  if (!PSEUDO_REGEX.test(s)) return null
  const { data } = await db.from('profiles').select('id').eq('pseudo', s).maybeSingle()
  return (data as { id: string } | null)?.id ?? null
}
