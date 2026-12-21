// N° 16 FEAT-SOCIAL-LEGER-1 (12 déc. 2026) : suivre, féliciter, bloquer et signaler des membres.
// Tout passe par le serveur (tables lisibles seulement par les admins). Derrière l'interrupteur « social_leger ».
// Règles : blocage silencieux dans les deux sens ; félicitation une fois par semaine par personne ;
// un membre restreint par l'admin ne peut plus suivre ni féliciter jusqu'à la date indiquée.
import type { SupabaseClient } from '@supabase/supabase-js'

export const DELAI_FELICITATION_MS = 7 * 24 * 3600 * 1000

export const MOTIFS_SIGNALEMENT_SOCIAL = ['insistance', 'usurpation', 'contenu_inapproprie', 'autre'] as const
export type MotifSignalementSocial = typeof MOTIFS_SIGNALEMENT_SOCIAL[number]

export const CIBLES_SOCIALES = ['profil', 'felicitation', 'suivi', 'partage'] as const
export type CibleSociale = typeof CIBLES_SOCIALES[number]

/** Actions de l'admin selon ce qui est signalé (tableau de modération confirmé le 11 déc. 2026). */
export const ACTIONS_PAR_CIBLE = {
  profil: ['classer', 'avertir', 'restreindre', 'supprimer_felicitations', 'suspendre'],
  felicitation: ['classer', 'supprimer', 'avertir', 'restreindre'],
  suivi: ['classer', 'supprimer', 'supprimer_deux_sens', 'bloquer'],
  // Carte partagée sur Ansanm (19 déc. 2026) : « supprimer » la retire du fil
  partage: ['classer', 'supprimer', 'avertir', 'restreindre'],
} as const satisfies Record<CibleSociale, readonly string[]>
export type ActionSociale = typeof ACTIONS_PAR_CIBLE[CibleSociale][number]

export interface ActeurPublic { id: string; nom: string; photo_url: string | null; verifie?: boolean }

export interface EvenementMembre {
  id: string; titre: string; ville: string | null; pays: string | null; date_debut: string | null; image_url: string | null
  categorie?: string | null
}

export interface BadgeMembre { type: 'contributeur' | 'organisateur'; id: string; nb: number }

export interface PageMembre {
  visible: boolean
  active: boolean
  introuvable?: boolean
  prive?: boolean
  moi?: boolean
  membre?: {
    id: string; pseudo: string | null; nom: string; photo_url: string | null; couverture_url: string | null
    verifie: boolean
    enqueteur: boolean
    /** Palier de Supporteur Fondateur (graine, bouquet, lotbo_fam, batisseur, platine), sinon null */
    supporteur: string | null
    membre_depuis: string | null; ville: string | null; nb_publies: number; nb_felicitations: number
    badges: BadgeMembre[]; nb_abonnes: number | null; autorise_abonnes: boolean
    publies: EvenementMembre[]
    participations: { a_venir: EvenementMembre[]; passees: EvenementMembre[] } | null
  }
  relation?: { connecte: boolean; je_suis: boolean; felicite_jusqu_au: string | null; bloque_par_moi: boolean }
}

export interface ElementFil {
  type: 'publie' | 'badge'
  date: string
  personne: ActeurPublic
  evenement?: { id: string; titre: string; ville: string | null }
  badge?: string | null
  badge_type?: 'contributeur' | 'organisateur' | null
}

export interface MonSocial {
  visible: boolean
  active: boolean
  reglages: { autoriser_abonnes: boolean; profil_prive: boolean; montrer_participations: boolean }
  pseudo: string | null
  pseudo_modifiable_le: string | null   // null : modifiable tout de suite
  couverture_url: string | null
  abonnes: (ActeurPublic & { depuis: string })[]
  abonnements: (ActeurPublic & { depuis: string })[]
  felicitations: (ActeurPublic & { felicitation_id: string; le: string })[]
  bloques: (ActeurPublic & { depuis: string })[]
}

/** Un blocage existe-t-il dans un sens ou dans l'autre ? */
export async function blocageEntre(db: SupabaseClient, a: string, b: string): Promise<boolean> {
  const { count } = await db.from('blocages_utilisateurs').select('id', { count: 'exact', head: true })
    .or(`and(bloqueur_id.eq.${a},bloque_id.eq.${b}),and(bloqueur_id.eq.${b},bloque_id.eq.${a})`)
  return (count ?? 0) > 0
}

/** Restriction posée par l'admin (« retirer suivre et féliciter ») encore en cours ? */
export async function socialRestreint(db: SupabaseClient, userId: string): Promise<boolean> {
  const { data } = await db.from('profiles').select('social_restreint_jusqu_au').eq('id', userId).maybeSingle()
  const jusqua = (data as { social_restreint_jusqu_au: string | null } | null)?.social_restreint_jusqu_au
  return !!jusqua && new Date(jusqua).getTime() > Date.now()
}

/** Noms et photos publics d'une liste de membres. */
export async function acteurs(db: SupabaseClient, ids: string[]): Promise<Map<string, ActeurPublic>> {
  const uniques = [...new Set(ids)].filter(Boolean)
  if (!uniques.length) return new Map()
  const { data } = await db.from('profiles').select('id, nom, photo_url').in('id', uniques)
  return new Map(((data ?? []) as { id: string; nom: string | null; photo_url: string | null }[])
    .map(p => [p.id, { id: p.id, nom: p.nom?.trim() || '', photo_url: p.photo_url }]))
}

/** Ville la plus fréquente parmi les événements publiés du membre (aucune donnée privée). */
export function villePrincipale(evs: { ville: string | null }[]): string | null {
  const n = new Map<string, number>()
  for (const e of evs) if (e.ville) n.set(e.ville, (n.get(e.ville) ?? 0) + 1)
  return [...n.entries()].sort((a, b) => b[1] - a[1])[0]?.[0] ?? null
}

/** Compare deux noms de pays sans accents ni casse (« Haïti » = « haiti »). */
export function memePays(a: string | null | undefined, b: string | null | undefined): boolean {
  const n = (s: string) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().trim()
  return !!a && !!b && n(a) === n(b)
}

/** Noms possibles du pays du visiteur (code ISO fourni par Vercel), en français et en anglais. */
export function nomsPays(code: string | null): string[] {
  if (!code || !/^[A-Z]{2}$/.test(code)) return []
  const noms: string[] = []
  for (const l of ['fr', 'en', 'es', 'pt']) {
    try { const n = new Intl.DisplayNames([l], { type: 'region' }).of(code); if (n) noms.push(n) } catch { /* ignoré */ }
  }
  return noms
}
