import { NextResponse } from 'next/server'
import { createClient } from '@supabase/supabase-js'

// SEC E3 — Le navigateur ne choisit plus ni le destinataire ni le texte.
// Il signale seulement un fait (« j'ai publié ce commentaire », « j'ai modifié
// cet événement ») ; le serveur vérifie ce fait en base, puis décide qui
// notifier et avec quel texte.

const ADMIN_UUID = 'ff21f2e0-135d-4996-9713-4a0e20c38fe1'
const FENETRE_MS = 10 * 60 * 1000 // le fait doit dater de moins de 10 minutes

function makeAdminClient() {
  return createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_ROLE_KEY!,
    { auth: { autoRefreshToken: false, persistSession: false } }
  )
}

type Admin = ReturnType<typeof makeAdminClient>

interface Notification {
  user_id: string
  type: string
  titre: string
  message: string
  lien: string
}

function extrait(texte: string): string {
  const propre = texte.trim()
  return propre.slice(0, 80) + (propre.length > 80 ? '…' : '')
}

function recent(dateIso: string | null | undefined): boolean {
  if (!dateIso) return false
  return Date.now() - new Date(dateIso).getTime() < FENETRE_MS
}

// Insère sans doublon (même destinataire, type et message dans les 10 dernières minutes)
async function inserer(admin: Admin, notifs: Notification[]): Promise<number> {
  let envoyees = 0
  const depuis = new Date(Date.now() - FENETRE_MS).toISOString()
  for (const n of notifs) {
    const { count } = await admin.from('notifications')
      .select('*', { count: 'exact', head: true })
      .eq('user_id', n.user_id).eq('type', n.type).eq('message', n.message)
      .gte('created_at', depuis)
    if ((count ?? 0) > 0) continue
    const { error } = await admin.from('notifications').insert([{ ...n, lu: false }])
    if (!error) envoyees++
  }
  return envoyees
}

async function notifsCommentaire(admin: Admin, appelant: string, commentaireId: string): Promise<Notification[] | null> {
  const { data: c } = await admin.from('commentaires')
    .select('id, user_id, evenement_id, parent_id, contenu, created_at')
    .eq('id', commentaireId).single()
  const com = c as {
    id: string; user_id: string | null; evenement_id: string; parent_id: string | null
    contenu: string; created_at: string
  } | null
  if (!com || com.user_id !== appelant || !recent(com.created_at)) return null

  const { data: p } = await admin.from('profiles').select('nom').eq('id', appelant).single()
  const nom = (p as { nom: string | null } | null)?.nom || 'Un membre'
  const lien = `/evenement/${com.evenement_id}`
  const notifs: Notification[] = []

  if (com.parent_id) {
    const { data: parent } = await admin.from('commentaires').select('user_id').eq('id', com.parent_id).single()
    const auteurParent = (parent as { user_id: string | null } | null)?.user_id
    if (auteurParent && auteurParent !== appelant) {
      notifs.push({
        user_id: auteurParent, type: 'nouveau_commentaire',
        titre: `${nom} a répondu à votre commentaire`, message: extrait(com.contenu), lien,
      })
    }
    return notifs
  }

  const { data: e } = await admin.from('evenements').select('titre, user_id').eq('id', com.evenement_id).single()
  const ev = e as { titre: string | null; user_id: string | null } | null

  if (appelant !== ADMIN_UUID) {
    const titreEv = ev?.titre ? ` sur "${ev.titre}"` : ''
    notifs.push({
      user_id: ADMIN_UUID, type: 'nouveau_commentaire',
      titre: `Nouveau commentaire${titreEv}`, message: `${nom} : ${extrait(com.contenu)}`, lien,
    })
  }
  if (ev?.user_id && ev.user_id !== appelant) {
    const { data: pref } = await admin.from('profiles').select('notif_commentaires').eq('id', ev.user_id).single()
    if ((pref as { notif_commentaires: boolean | null } | null)?.notif_commentaires ?? true) {
      notifs.push({
        user_id: ev.user_id, type: 'nouveau_commentaire',
        titre: 'Nouveau commentaire sur votre événement', message: `${nom} : ${extrait(com.contenu)}`, lien,
      })
    }
  }
  return notifs
}

async function notifsEvenementModifie(admin: Admin, appelant: string, evenementId: string): Promise<Notification[] | null> {
  const { data: e } = await admin.from('evenements')
    .select('id, titre, user_id, organisation_id').eq('id', evenementId).single()
  const ev = e as { id: string; titre: string | null; user_id: string | null; organisation_id: string | null } | null
  if (!ev || !ev.user_id || ev.user_id === appelant || !ev.organisation_id) return null

  // L'appelant doit pouvoir éditer pour l'organisation de l'événement
  const { data: m } = await admin.from('organisation_membres')
    .select('role').eq('org_id', ev.organisation_id).eq('user_id', appelant).limit(1)
  const roles = (m as { role: string }[] | null) ?? []
  if (!roles.some(r => ['owner', 'admin', 'editeur'].includes(r.role))) return null

  const { data: pref } = await admin.from('profiles').select('notif_evenement_modifie').eq('id', ev.user_id).single()
  if (!((pref as { notif_evenement_modifie: boolean | null } | null)?.notif_evenement_modifie ?? true)) return []

  return [{
    user_id: ev.user_id, type: 'evenement_modifie',
    titre: 'Votre événement a été modifié',
    message: `"${ev.titre ?? ''}" a été mis à jour par un membre de votre organisation.`,
    lien: `/evenement/${ev.id}`,
  }]
}

export async function POST(request: Request) {
  const authHeader = request.headers.get('authorization') ?? ''
  const token = authHeader.startsWith('Bearer ') ? authHeader.slice(7) : ''
  if (!token) {
    return NextResponse.json({ error: 'Non autorisé' }, { status: 401 })
  }

  const admin = makeAdminClient()
  const { data: { user }, error: authErr } = await admin.auth.getUser(token)
  if (authErr || !user) {
    return NextResponse.json({ error: 'Non autorisé' }, { status: 401 })
  }

  try {
    const corps: unknown = await request.json()
    const objet = (typeof corps === 'object' && corps !== null ? corps : {}) as Record<string, unknown>
    const fait = objet.fait
    let notifs: Notification[] | null = null

    if (fait === 'commentaire' && typeof objet.commentaire_id === 'string') {
      notifs = await notifsCommentaire(admin, user.id, objet.commentaire_id)
    } else if (fait === 'evenement_modifie' && typeof objet.evenement_id === 'string') {
      notifs = await notifsEvenementModifie(admin, user.id, objet.evenement_id)
    } else {
      return NextResponse.json({ error: 'Requête invalide' }, { status: 400 })
    }

    if (notifs === null) {
      return NextResponse.json({ error: 'Non autorisé' }, { status: 403 })
    }
    const envoyees = await inserer(admin, notifs)
    return NextResponse.json({ success: true, envoyees })
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Erreur inconnue'
    return NextResponse.json({ error: message }, { status: 500 })
  }
}
