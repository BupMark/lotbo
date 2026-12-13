// N° 16 : vérifications communes des actions sociales (serveur uniquement).
import { NextResponse } from 'next/server'
import type { SupabaseClient } from '@supabase/supabase-js'
import { makeAdminClient, verifierUtilisateurConnecte } from './adminAuth'
import { fonctionnaliteVisible } from './fonctionnalites'

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

export type ContexteSocial = { ok: true; db: SupabaseClient; userId: string } | { ok: false; reponse: NextResponse }

/** Membre connecté, sans regarder l'interrupteur (ex. couverture du profil, ouverte à tous). */
export async function contexteMembre(request: Request): Promise<ContexteSocial> {
  const acces = await verifierUtilisateurConnecte(request)
  if (!acces.ok || !acces.userId) return { ok: false, reponse: NextResponse.json({ error: 'CONNEXION' }, { status: 401 }) }
  return { ok: true, db: makeAdminClient(), userId: acces.userId }
}

/** Membre connecté + interrupteur « social_leger » ouvert (ou compte admin LOTBO). */
export async function contexteSocial(request: Request): Promise<ContexteSocial> {
  const acces = await verifierUtilisateurConnecte(request)
  if (!acces.ok || !acces.userId) return { ok: false, reponse: NextResponse.json({ error: 'CONNEXION' }, { status: 401 }) }
  const db = makeAdminClient()
  const { visible } = await fonctionnaliteVisible(db, 'social_leger', acces.userId)
  if (!visible) return { ok: false, reponse: NextResponse.json({ error: 'FERME' }, { status: 403 }) }
  return { ok: true, db, userId: acces.userId }
}

/** Le membre visé existe et n'est pas soi-même. */
export async function cibleValide(db: SupabaseClient, userId: string, cibleId: string): Promise<NextResponse | null> {
  if (!UUID.test(cibleId)) return NextResponse.json({ error: 'INTROUVABLE' }, { status: 404 })
  if (cibleId === userId) return NextResponse.json({ error: 'SOI' }, { status: 400 })
  const { data } = await db.from('profiles').select('id').eq('id', cibleId).maybeSingle()
  return data ? null : NextResponse.json({ error: 'INTROUVABLE' }, { status: 404 })
}

/** Nom affiché d'un membre, pour les notifications. */
export async function nomMembre(db: SupabaseClient, id: string): Promise<string> {
  const { data } = await db.from('profiles').select('nom').eq('id', id).maybeSingle()
  return (data as { nom: string | null } | null)?.nom?.trim() || 'Un membre'
}
