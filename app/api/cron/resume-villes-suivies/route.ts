import { NextResponse } from 'next/server'
import type { SupabaseClient } from '@supabase/supabase-js'
import webpush from 'web-push'
import { makeAdminClient } from '../../../../lib/adminAuth'
import { URL_APP } from '../../../../lib/lienEvenement'
import {
  bornesPeriode, estPeriode, htmlEmail, langueDe, sujetEmail, texteNotification,
  EVENEMENTS_PAR_VILLE, type EvenementResume, type Langue, type PhotoVille, type VilleResume,
} from '../../../../lib/resumeVillesSuivies'

/**
 * CRON — Résumé des villes suivies, deux fois par semaine (décision du 16 déc. 2026).
 * Lundi : « Cette semaine » (lundi → jeudi). Jeudi : « Ce week-end » (vendredi → dimanche).
 * Remplace les envois « un événement = un e-mail + une notification + un push ».
 *
 * Destinataires :
 *  - membres qui suivent au moins une ville (villes_suivies) et n'ont pas coupé
 *    « Nouveaux événements » dans leurs réglages : notification dans l'app + e-mail + push ;
 *  - abonnés sans compte (table abonnements, avec une ville) : e-mail.
 * Une personne qui n'a aucun événement dans ses villes sur la période ne reçoit rien.
 *
 * Le Worker Cloudflare gratuit limite chaque appel à 50 requêtes sortantes : la route
 * traite les destinataires par lots (?depart=0, puis la valeur « suivant » renvoyée)
 * et GitHub Actions enchaîne les lots (.github/workflows/cron-resume-villes-suivies.yml).
 * Tous les e-mails d'un lot partent en UNE requête Brevo (messageVersions).
 *
 * Paramètres : periode=semaine|weekend (obligatoire), depart (défaut 0), taille (défaut 15, max 25),
 * forcer=1 pour renvoyer malgré un envoi déjà fait dans les 12 dernières heures,
 * simulation=1 pour tout calculer sans rien envoyer.
 */

export const dynamic = 'force-dynamic'
export const maxDuration = 60

const TAILLE_DEFAUT = 15
const TAILLE_MAX = 25
const PUSH_MAX_PAR_LOT = 25     // garde de la marge sous la limite de 50 requêtes
const TYPE_NOTIF = 'resume_villes_suivies'

type Destinataire =
  | { genre: 'membre'; userId: string; villes: string[] }
  | { genre: 'abonne'; email: string; villes: string[]; categories: string[] | null }

interface LigneEvenement {
  id: string
  parent_id: string | null
  titre: string | null
  lieu: string | null
  ville: string | null
  categorie: string | null
  date_debut: string | null
  image_url: string | null
}

interface Profil {
  id: string
  email: string | null
  nom: string | null
  langue_preference: string | null
  notif_nouveaux_evenements: boolean | null
  suppression_demandee_at: string | null
}

/** Tous les destinataires, dans un ordre stable (membres puis abonnés) pour découper en lots. */
async function listerDestinataires(db: SupabaseClient): Promise<Destinataire[]> {
  const [suivies, abonnes] = await Promise.all([
    db.from('villes_suivies').select('user_id, ville').order('user_id').limit(5000),
    db.from('abonnements').select('email, ville, categories').not('ville', 'is', null).order('email').limit(5000),
  ])
  if (suivies.error) throw new Error(`villes_suivies : ${suivies.error.message}`)

  const parMembre = new Map<string, Set<string>>()
  for (const r of (suivies.data ?? []) as { user_id: string | null; ville: string | null }[]) {
    if (!r.user_id || !r.ville?.trim()) continue
    const s = parMembre.get(r.user_id) ?? new Set<string>()
    s.add(r.ville.trim())
    parMembre.set(r.user_id, s)
  }

  // Abonnés sans compte : table absente ou illisible → on continue avec les membres seuls
  const parEmail = new Map<string, { villes: Set<string>; categories: string[] | null }>()
  if (!abonnes.error) {
    for (const r of (abonnes.data ?? []) as { email: string | null; ville: string | null; categories: string[] | null }[]) {
      const email = r.email?.trim().toLowerCase()
      if (!email || !r.ville?.trim()) continue
      const a = parEmail.get(email) ?? { villes: new Set<string>(), categories: r.categories?.length ? r.categories : null }
      a.villes.add(r.ville.trim())
      parEmail.set(email, a)
    }
  } else {
    console.error('[ResumeVilles] abonnements :', abonnes.error.message)
  }

  const membres: Destinataire[] = [...parMembre.keys()].sort()
    .map(userId => ({ genre: 'membre', userId, villes: [...(parMembre.get(userId) ?? [])] }))
  const anonymes: Destinataire[] = [...parEmail.keys()].sort()
    .map(email => ({ genre: 'abonne', email, villes: [...(parEmail.get(email)?.villes ?? [])], categories: parEmail.get(email)?.categories ?? null }))
  return [...membres, ...anonymes]
}

/** Événements approuvés, non annulés, qui ont lieu (au moins un jour) pendant la période. */
async function lireEvenements(db: SupabaseClient, villes: string[], debut: string, fin: string): Promise<LigneEvenement[]> {
  if (villes.length === 0) return []
  const { data, error } = await db.from('evenements')
    .select('id, parent_id, titre, lieu, ville, categorie, date_debut, image_url')
    .eq('statut', 'approuve').is('annule_at', null)
    .in('ville', villes)
    .lte('date_debut', fin)
    .or(`date_fin.gte.${debut},and(date_fin.is.null,date_debut.gte.${debut})`)
    .order('date_debut', { ascending: true })
    .limit(4000)
  if (error) throw new Error(`evenements : ${error.message}`)
  return (data ?? []) as LigneEvenement[]
}

/** Regroupe par ville ; une série (même parent) ne compte qu'une fois, à sa première date. */
function grouperParVille(evs: LigneEvenement[], categories: string[] | null, photos: Map<string, PhotoVille>): Map<string, VilleResume> {
  const vus = new Set<string>()
  const parVille = new Map<string, VilleResume>()
  for (const e of evs) {
    if (!e.ville || !e.titre) continue
    if (categories && (!e.categorie || !categories.includes(e.categorie))) continue
    const cle = `${e.ville}|${e.parent_id ?? e.id}`
    if (vus.has(cle)) continue
    vus.add(cle)
    const v = parVille.get(e.ville) ?? { ville: e.ville, total: 0, evenements: [] as EvenementResume[], photo: photos.get(e.ville) ?? null }
    v.total++
    if (v.evenements.length < EVENEMENTS_PAR_VILLE) {
      v.evenements.push({ id: e.id, titre: e.titre, lieu: e.lieu, date_debut: e.date_debut, image_url: e.image_url, categorie: e.categorie })
    }
    parVille.set(e.ville, v)
  }
  return parVille
}

/** Photo de la fiche de chaque ville (copie dans notre stockage), avec son crédit. */
async function lirePhotos(db: SupabaseClient, villes: string[]): Promise<Map<string, PhotoVille>> {
  const photos = new Map<string, PhotoVille>()
  if (villes.length === 0) return photos
  const { data } = await db.from('villes_infos')
    .select('ville, image_url, image_auteur, image_licence')
    .in('ville', villes).neq('statut', 'introuvable').not('image_url', 'is', null).limit(500)
  for (const f of (data ?? []) as { ville: string; image_url: string | null; image_auteur: string | null; image_licence: string | null }[]) {
    if (!f.image_url?.startsWith('https://') || photos.has(f.ville)) continue
    photos.set(f.ville, { url: f.image_url, auteur: f.image_auteur, licence: f.image_licence })
  }
  return photos
}

/** Villes de la personne qui ont au moins un événement, les plus fournies d'abord. */
function villesDe(d: Destinataire, parVille: Map<string, VilleResume>): VilleResume[] {
  return d.villes
    .map(v => parVille.get(v))
    .filter((v): v is VilleResume => !!v && v.total > 0)
    .sort((a, b) => b.total - a.total || a.ville.localeCompare(b.ville))
}

function vapidPret(): boolean {
  const pub = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY
  const priv = process.env.VAPID_PRIVATE_KEY
  const contact = process.env.VAPID_EMAIL
  if (!pub || !priv || !contact) return false
  try { webpush.setVapidDetails(contact, pub, priv); return true } catch { return false }
}

export async function GET(request: Request) {
  if (request.headers.get('x-internal-secret') !== process.env.INTERNAL_API_SECRET) {
    return NextResponse.json({ error: 'Non autorisé' }, { status: 401 })
  }
  const url = new URL(request.url)
  const periode = url.searchParams.get('periode')
  if (!estPeriode(periode)) {
    return NextResponse.json({ error: 'periode=semaine ou periode=weekend' }, { status: 400 })
  }
  const depart = Math.max(0, Number.parseInt(url.searchParams.get('depart') ?? '0', 10) || 0)
  const taille = Math.min(TAILLE_MAX, Math.max(1, Number.parseInt(url.searchParams.get('taille') ?? '', 10) || TAILLE_DEFAUT))
  const forcer = url.searchParams.get('forcer') === '1'
  const simulation = url.searchParams.get('simulation') === '1'
  const bornes = bornesPeriode(periode)
  const db = makeAdminClient()

  try {
    // Un seul envoi par période : si le premier lot voit un résumé parti il y a moins de 12 h, on s'arrête
    if (depart === 0 && !forcer && !simulation) {
      const { data: recent } = await db.from('notifications').select('id').eq('type', TYPE_NOTIF)
        .gte('cree_le', new Date(Date.now() - 12 * 3600 * 1000).toISOString()).limit(1)
      if ((recent ?? []).length > 0) {
        return NextResponse.json({ success: true, deja_envoye: true, suivant: null })
      }
    }

    const tous = await listerDestinataires(db)
    const lot = tous.slice(depart, depart + taille)
    const suivant = depart + taille < tous.length ? depart + taille : null
    const rapport = {
      success: true, periode, ...bornes, simulation, total: tous.length, depart, suivant,
      traites: lot.length, sansEvenement: 0, notifications: 0, emails: 0, push: 0, pushErreurs: 0, erreurs: [] as string[],
    }
    if (lot.length === 0) return NextResponse.json(rapport)

    // Profils des membres du lot (langue, e-mail, réglage « Nouveaux événements »)
    const idsMembres = lot.flatMap(d => (d.genre === 'membre' ? [d.userId] : []))
    const emailsAbonnes = lot.flatMap(d => (d.genre === 'abonne' ? [d.email] : []))
    const [profilsMembres, comptesAbonnes] = await Promise.all([
      idsMembres.length
        ? db.from('profiles').select('id, email, nom, langue_preference, notif_nouveaux_evenements, suppression_demandee_at').in('id', idsMembres)
        : Promise.resolve({ data: [] as Profil[], error: null }),
      // Un abonné qui a aussi un compte avec des villes suivies reçoit déjà le résumé des membres
      emailsAbonnes.length
        ? db.from('profiles').select('id, email').in('email', emailsAbonnes)
        : Promise.resolve({ data: [] as { id: string; email: string | null }[], error: null }),
    ])
    const profils = new Map(((profilsMembres.data ?? []) as Profil[]).map(p => [p.id, p]))
    const idsComptesAbonnes = ((comptesAbonnes.data ?? []) as { id: string; email: string | null }[])
    let abonnesAvecCompte = new Set<string>()
    if (idsComptesAbonnes.length) {
      const { data: suit } = await db.from('villes_suivies').select('user_id').in('user_id', idsComptesAbonnes.map(c => c.id)).limit(1000)
      const membresSuiveurs = new Set(((suit ?? []) as { user_id: string }[]).map(s => s.user_id))
      abonnesAvecCompte = new Set(idsComptesAbonnes.filter(c => membresSuiveurs.has(c.id) && c.email).map(c => (c.email as string).toLowerCase()))
    }

    // Événements de toutes les villes du lot, en une requête
    const villesLot = [...new Set(lot.flatMap(d => d.villes))]
    const [evs, photos] = await Promise.all([
      lireEvenements(db, villesLot, bornes.debut, bornes.fin),
      lirePhotos(db, villesLot),
    ])
    const groupesSansFiltre = grouperParVille(evs, null, photos)

    const notifs: { user_id: string; type: string; titre: string; message: string; lien: string; lu: boolean }[] = []
    const versions: { to: { email: string; name?: string }[]; subject: string; htmlContent: string }[] = []
    const pushParMembre = new Map<string, { title: string; body: string; url: string }>()

    for (const d of lot) {
      if (d.genre === 'membre') {
        const p = profils.get(d.userId)
        if (!p || p.notif_nouveaux_evenements === false || p.suppression_demandee_at) continue
        const villes = villesDe(d, groupesSansFiltre)
        if (villes.length === 0) { rapport.sansEvenement++; continue }
        const l: Langue = langueDe(p.langue_preference)
        const n = texteNotification(villes, periode, l)
        notifs.push({ user_id: d.userId, type: TYPE_NOTIF, titre: n.titre, message: n.message, lien: n.lien, lu: false })
        pushParMembre.set(d.userId, { title: n.titre, body: n.message, url: `${URL_APP}${n.lien}` })
        if (p.email) {
          versions.push({
            to: [{ email: p.email, ...(p.nom ? { name: p.nom.slice(0, 70) } : {}) }],
            subject: sujetEmail(villes, periode, l),
            htmlContent: htmlEmail(villes, periode, bornes, l, 'membre'),
          })
        }
      } else {
        if (abonnesAvecCompte.has(d.email)) continue
        const groupes = d.categories ? grouperParVille(evs, d.categories, photos) : groupesSansFiltre
        const villes = villesDe(d, groupes)
        if (villes.length === 0) { rapport.sansEvenement++; continue }
        versions.push({
          to: [{ email: d.email }],
          subject: sujetEmail(villes, periode, 'fr'),
          htmlContent: htmlEmail(villes, periode, bornes, 'fr', 'abonne'),
        })
      }
    }

    if (simulation) {
      return NextResponse.json({
        ...rapport, notifications: notifs.length, emails: versions.length, push: pushParMembre.size,
        apercu: notifs.slice(0, 3).map(n => ({ titre: n.titre, message: n.message, lien: n.lien })),
      })
    }

    // 1. Notifications dans l'app (une seule insertion)
    if (notifs.length) {
      const { error } = await db.from('notifications').insert(notifs)
      if (error) rapport.erreurs.push(`notifications : ${error.message}`)
      else rapport.notifications = notifs.length
    }

    // 2. E-mails : une seule requête Brevo pour tout le lot
    if (versions.length && process.env.BREVO_API_KEY) {
      const res = await fetch('https://api.brevo.com/v3/smtp/email', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'api-key': process.env.BREVO_API_KEY },
        body: JSON.stringify({
          sender: { name: 'LOTBO', email: 'hello@lotbo.app' },
          subject: versions[0].subject,
          htmlContent: versions[0].htmlContent,
          messageVersions: versions,
        }),
      })
      if (res.ok) rapport.emails = versions.length
      else rapport.erreurs.push(`brevo ${res.status} : ${(await res.text()).slice(0, 300)}`)
    }

    // 3. Push sur les appareils des membres concernés
    if (pushParMembre.size && vapidPret()) {
      const { data: abonnementsPush } = await db.from('push_subscriptions')
        .select('endpoint, p256dh, auth, user_id').in('user_id', [...pushParMembre.keys()]).limit(200)
      const subs = ((abonnementsPush ?? []) as { endpoint: string; p256dh: string; auth: string; user_id: string }[]).slice(0, PUSH_MAX_PAR_LOT)
      await Promise.all(subs.map(async s => {
        const contenu = pushParMembre.get(s.user_id)
        if (!contenu) return
        try {
          await webpush.sendNotification({ endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth } }, JSON.stringify(contenu))
          rapport.push++
        } catch (e: unknown) {
          rapport.pushErreurs++
          // On ne retire l'abonnement que si le service push dit qu'il n'existe plus
          const code = (e as { statusCode?: number }).statusCode
          if (code === 404 || code === 410) await db.from('push_subscriptions').delete().eq('endpoint', s.endpoint)
        }
      }))
    }

    return NextResponse.json(rapport)
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Erreur inconnue'
    console.error('[ResumeVilles] Erreur :', err)
    return NextResponse.json({ error: message }, { status: 500 })
  }
}
