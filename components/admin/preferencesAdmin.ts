// Préférences propres à chaque admin : lecture et enregistrement (navigateur).

import { supabase } from '../../lib/supabase'
import { type PreferencesAdmin, nettoyerPreferences } from './preferencesAdminModele'

export * from './preferencesAdminModele'

export async function lirePreferences(userId: string): Promise<PreferencesAdmin> {
  const { data } = await supabase.from('preferences_admin').select('preferences').eq('user_id', userId).maybeSingle()
  return nettoyerPreferences((data as { preferences: unknown } | null)?.preferences)
}

export async function enregistrerPreferences(userId: string, prefs: PreferencesAdmin): Promise<boolean> {
  const { error } = await supabase.from('preferences_admin')
    .upsert({ user_id: userId, preferences: prefs, maj: new Date().toISOString() }, { onConflict: 'user_id' })
  return !error
}
