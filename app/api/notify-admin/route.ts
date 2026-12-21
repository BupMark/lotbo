import { NextResponse } from 'next/server'
import { makeAdminClient, verifierUtilisateurConnecte } from '../../../lib/adminAuth'

/**
 * Appelée par /ajouter après chaque soumission d'événement.
 *
 * 19 déc. 2026 — plus d'e-mail à l'admin à chaque événement : une notification dans
 * l'app (cloche) pour chaque admin, en plus du push (/api/push-notify-admins).
 * Le navigateur n'envoie que l'id ; l'événement est relu en base et doit appartenir
 * à l'appelant et dater de moins de 10 minutes.
 */

const FENETRE_MS = 10 * 60 * 1000

interface Body {
  id?: unknown
}

interface Evenement {
  id: string
  titre: string | null
  user_id: string | null
  statut: string | null
  ville: string | null
  created_at: string | null
}

export async function POST(request: Request) {
  const acces = await verifierUtilisateurConnecte(request)
  if (!acces.ok || !acces.userId) {
    return NextResponse.json({ error: 'Non autorisé' }, { status: 401 })
  }

  try {
    const { id } = await request.json() as Body
    if (!id || typeof id !== 'string') {
      return NextResponse.json({ error: 'Données manquantes' }, { status: 400 })
    }

    const db = makeAdminClient()

    const { data } = await db.from('evenements')
      .select('id, titre, user_id, statut, ville, created_at')
      .eq('id', id).single()
    const ev = data as Evenement | null
    if (!ev || ev.user_id !== acces.userId) {
      return NextResponse.json({ error: 'Introuvable ou non autorisé' }, { status: 403 })
    }
    if (!ev.created_at || Date.now() - new Date(ev.created_at).getTime() > FENETRE_MS) {
      return NextResponse.json({ success: true, ignore: 'ancien' })
    }

    const { data: admins } = await db.from('profiles').select('id').eq('role', 'admin')
    const ids = ((admins ?? []) as { id: string }[]).map(a => a.id)
    if (ids.length === 0) {
      return NextResponse.json({ success: true, envoyees: 0 })
    }

    const aValider = ev.statut === 'en_attente'
    const titreEv  = ev.titre?.trim() || 'Événement'
    const notif = {
      type: aValider ? 'evenement_a_moderer' : 'evenement_publie',
      titre: aValider ? 'Nouvel événement à valider' : 'Nouvel événement publié',
      message: `« ${titreEv.slice(0, 100)} »${ev.ville ? ` · ${ev.ville}` : ''}`,
      lien: aValider ? '/admin' : `/evenement/${ev.id}`,
      lu: false,
    }

    // Pas de doublon si la page renvoie la même soumission
    const { count } = await db.from('notifications')
      .select('id', { count: 'exact', head: true })
      .in('user_id', ids).eq('type', notif.type).eq('lien', notif.lien).eq('message', notif.message)
    if ((count ?? 0) > 0) {
      return NextResponse.json({ success: true, deja_notifie: true })
    }

    const { error } = await db.from('notifications').insert(ids.map(user_id => ({ user_id, ...notif })))
    if (error) throw error

    return NextResponse.json({ success: true, envoyees: ids.length })
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Erreur inconnue'
    return NextResponse.json({ error: message }, { status: 500 })
  }
}
