interface AttributerPointsParams {
  user_id: string
  action: string
  evenement_id?: string
  type_role?: 'utilisateur' | 'organisateur'
}

export function calculerNiveau(points: number): string {
  if (points >= 500) return 'legende'
  if (points >= 251) return 'elite'
  if (points >= 101) return 'top_contributeur'
  if (points >= 51)  return 'contributeur'
  if (points >= 21)  return 'actif'
  return 'decouvreur'
}

/** Réponse utile de /api/points : la ville ouverte si l'événement est le premier de sa ville. */
export interface ReponsePoints {
  premier_en_ville?: { ville: string; nb: number } | null
}

export async function attributerPoints(params: AttributerPointsParams): Promise<ReponsePoints | null> {
  try {
    const { supabase } = await import('./supabase')
    const { data: { session } } = await supabase.auth.getSession()
    if (!session) return null

    const reponse = await fetch('/api/points', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${session.access_token}`,
      },
      body: JSON.stringify(params),
    })
    if (!reponse.ok) return null
    const corps: unknown = await reponse.json()
    if (!corps || typeof corps !== 'object') return null
    const p = (corps as Record<string, unknown>).premier_en_ville
    if (p && typeof p === 'object' && typeof (p as Record<string, unknown>).ville === 'string' && typeof (p as Record<string, unknown>).nb === 'number') {
      return { premier_en_ville: { ville: (p as { ville: string }).ville, nb: (p as { nb: number }).nb } }
    }
    return { premier_en_ville: null }
  } catch {
    // Points non critiques
    return null
  }
}
