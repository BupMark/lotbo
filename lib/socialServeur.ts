// N° 16 : vérifications communes des actions sociales (serveur uniquement).
import { NextResponse } from 'next/server'
import type { SupabaseClient } from '@supabase/supabase-js'
import { makeAdminClient, verifierUtilisateurConnecte } from './adminAuth'
import { fonctionnaliteVisible } from './fonctionnalites'
import { getTraductions, langues, type Langue } from './i18n'

const DELAI_NOTIF_SUIVI_MS = 7 * 86400000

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

/** Prévient un membre qu'on le suit ou qu'on le félicite, dans sa langue. */
export async function notifierSocial(db: SupabaseClient, type: 'suivi' | 'felicitation', auteurId: string, destinataireId: string): Promise<void> {
  const typeNotif = `social_${type}`
  const lien = type === 'suivi' ? `/membre/${auteurId}` : '/profil?tab=parametres#social'
  // Suivre, ne plus suivre, suivre à nouveau : une seule notification par personne et par semaine
  // (la félicitation a déjà sa propre limite d'une par semaine)
  if (type === 'suivi') {
    const { count } = await db.from('notifications').select('id', { count: 'exact', head: true })
      .eq('user_id', destinataireId).eq('type', typeNotif).eq('lien', lien)
      .gte('created_at', new Date(Date.now() - DELAI_NOTIF_SUIVI_MS).toISOString())
    if ((count ?? 0) > 0) return
  }
  const { data } = await db.from('profiles').select('id, nom, langue_preference').in('id', [auteurId, destinataireId])
  const profils = (data ?? []) as { id: string; nom: string | null; langue_preference: string | null }[]
  const brute = profils.find(p => p.id === destinataireId)?.langue_preference ?? 'fr'
  const langue: Langue = brute in langues ? brute as Langue : 'fr'
  const t = getTraductions(langue).social.notifications as { suivi: string; felicitation: string; unMembre: string }
  const nom = profils.find(p => p.id === auteurId)?.nom?.trim() || t.unMembre
  await db.from('notifications').insert({
    user_id: destinataireId, type: typeNotif, lu: false, titre: t[type].replace('{nom}', () => nom), message: '', lien,
  })
}
