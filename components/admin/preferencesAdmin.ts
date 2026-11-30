// Préférences propres à chaque admin (table preferences_admin, une ligne par admin).

import { supabase } from '../../lib/supabase'

export interface PreferencesAdmin {
  couleurRail: string
  couleurAccent: string
  densite: 'confortable' | 'compacte'
  railDeplie: boolean
  pageOuverture: string        // chemin, ex. /admin ou /admin/evenements/en-attente
  retardHeures: number         // « En retard » après N heures
  lignesParPage: number
  rubriquesBas: string[]       // 4 rubriques dans la barre du bas (mobile)
}

export const COULEURS_RAIL = [
  { valeur: '#1A1410', nom: 'Brun nuit (charte)' },
  { valeur: '#3B2A20', nom: 'Brun' },
  { valeur: '#7A2E14', nom: 'Brique sombre' },
  { valeur: '#2A2A2A', nom: 'Anthracite' },
]
export const COULEURS_ACCENT = [
  { valeur: '#C8431A', nom: 'Brique (charte)' },
  { valeur: '#D4A820', nom: 'Or' },
  { valeur: '#8C5A40', nom: 'Terre' },
]

export const PREFERENCES_DEFAUT: PreferencesAdmin = {
  couleurRail: '#1A1410',
  couleurAccent: '#C8431A',
  densite: 'confortable',
  railDeplie: false,
  pageOuverture: '/admin',
  retardHeures: 48,
  lignesParPage: 50,
  rubriquesBas: ['', 'evenements', 'moderation', 'membres'],
}

/** Garde uniquement les valeurs connues et valides (le JSON vient de la base). */
export function nettoyerPreferences(brut: unknown): PreferencesAdmin {
  const p = (brut && typeof brut === 'object' ? brut : {}) as Partial<Record<keyof PreferencesAdmin, unknown>>
  const d = PREFERENCES_DEFAUT
  const dans = <T,>(v: unknown, liste: T[], defaut: T): T => (liste.includes(v as T) ? (v as T) : defaut)
  return {
    couleurRail: dans(p.couleurRail, COULEURS_RAIL.map(c => c.valeur), d.couleurRail),
    couleurAccent: dans(p.couleurAccent, COULEURS_ACCENT.map(c => c.valeur), d.couleurAccent),
    densite: dans(p.densite, ['confortable', 'compacte'] as const, d.densite),
    railDeplie: typeof p.railDeplie === 'boolean' ? p.railDeplie : d.railDeplie,
    pageOuverture: typeof p.pageOuverture === 'string' && /^\/admin(\/[a-z-]+){0,2}$/.test(p.pageOuverture) ? p.pageOuverture : d.pageOuverture,
    retardHeures: dans(p.retardHeures, [24, 48, 72, 168], d.retardHeures),
    lignesParPage: dans(p.lignesParPage, [20, 50, 100], d.lignesParPage),
    rubriquesBas: Array.isArray(p.rubriquesBas) && p.rubriquesBas.length === 4 && p.rubriquesBas.every(x => typeof x === 'string')
      ? (p.rubriquesBas as string[]) : d.rubriquesBas,
  }
}

export async function lirePreferences(userId: string): Promise<PreferencesAdmin> {
  const { data } = await supabase.from('preferences_admin').select('preferences').eq('user_id', userId).maybeSingle()
  return nettoyerPreferences((data as { preferences: unknown } | null)?.preferences)
}

export async function enregistrerPreferences(userId: string, prefs: PreferencesAdmin): Promise<boolean> {
  const { error } = await supabase.from('preferences_admin')
    .upsert({ user_id: userId, preferences: prefs, maj: new Date().toISOString() }, { onConflict: 'user_id' })
  return !error
}
