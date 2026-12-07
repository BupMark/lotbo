import { NextResponse } from 'next/server'
import { createClient, type SupabaseClient } from '@supabase/supabase-js'
import { urlEvenement } from '../../../../../lib/lienEvenement'

/**
 * Supprimer son propre événement (backlog n° 11, maquette validée le 7 déc. 2026)
 * GET  : ce que l'utilisateur peut faire (droits, suppression définitive possible ou non, nombre de participants)
 * POST : { action: 'annuler' | 'retablir' | 'retirer' | 'supprimer', message?: string }
 * Droits : auteur, propriétaire / admin / éditeur de l'organisation, ou admin LOTBO.
 * Écritures avec la clé service, après contrôle des droits.
 */

type Action = 'annuler' | 'retablir' | 'retirer' | 'supprimer'
type Langue = 'fr' | 'en' | 'es' | 'pt' | 'ht'

interface EvenementRetrait {
  id: string
  titre: string
  user_id: string | null
  organisation_id: string | null
  statut: string
  image_url: string | null
  annule_at: string | null
  suppression_demandee: boolean
}

const MARQUEUR_BUCKET = '/storage/v1/object/public/evenements/'

function makeAdminClient() {
  return createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_ROLE_KEY!,
    { auth: { autoRefreshToken: false, persistSession: false } }
  )
}

async function utilisateur(request: Request): Promise<string | null> {
  const auth = request.headers.get('authorization')
  if (!auth?.startsWith('Bearer ')) return null
  const anon = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!)
  const { data: { user } } = await anon.auth.getUser(auth.slice(7))
  return user?.id ?? null
}

async function peutGerer(admin: SupabaseClient, ev: EvenementRetrait, userId: string): Promise<boolean> {
  if (ev.user_id === userId) return true
  const { data: profil } = await admin.from('profiles').select('role').eq('id', userId).maybeSingle()
  if ((profil as { role: string | null } | null)?.role === 'admin') return true
  if (!ev.organisation_id) return false
  const { data: membre } = await admin.from('organisation_membres').select('role')
    .eq('org_id', ev.organisation_id).eq('user_id', userId).maybeSingle()
  const role = (membre as { role: string | null } | null)?.role ?? ''
  if (['owner', 'admin', 'editeur'].includes(role)) return true
  const { data: org } = await admin.from('organisations').select('owner_id').eq('id', ev.organisation_id).maybeSingle()
  return (org as { owner_id: string | null } | null)?.owner_id === userId
}

/** Nombre d'interactions : participations, favoris, commentaires. */
async function interactions(admin: SupabaseClient, id: string): Promise<{ participants: number; total: number }> {
  const [p, f, c] = await Promise.all([
    admin.from('participations').select('id', { count: 'exact', head: true }).eq('evenement_id', id),
    admin.from('favoris').select('evenement_id', { count: 'exact', head: true }).eq('evenement_id', id),
    admin.from('commentaires').select('id', { count: 'exact', head: true }).eq('evenement_id', id),
  ])
  const participants = p.count ?? 0
  return { participants, total: participants + (f.count ?? 0) + (c.count ?? 0) }
}

async function chargerEvenement(admin: SupabaseClient, id: string): Promise<EvenementRetrait | null> {
  const { data } = await admin.from('evenements')
    .select('id, titre, user_id, organisation_id, statut, image_url, annule_at, suppression_demandee')
    .eq('id', id).maybeSingle()
  return (data as EvenementRetrait | null) ?? null
}

// ── E-mails aux participants ────────────────────────────────────────────────

const TEXTES: Record<Langue, { sujetAnnule: string; sujetRetire: string; annule: string; retire: string; message: string; voir: string; pied: string }> = {
  fr: {
    sujetAnnule: 'Événement annulé : {titre}', sujetRetire: 'Événement retiré : {titre}',
    annule: 'L\'organisateur a annulé « {titre} », auquel tu avais prévu de participer.',
    retire: 'L\'organisateur a retiré « {titre} » de LOTBO. Tu avais prévu d\'y participer.',
    message: 'Message de l\'organisateur', voir: 'Voir l\'événement', pied: 'Tu reçois cet e-mail parce que tu avais indiqué « J\'y serai » sur LOTBO.',
  },
  en: {
    sujetAnnule: 'Event cancelled: {titre}', sujetRetire: 'Event removed: {titre}',
    annule: 'The organiser has cancelled “{titre}”, which you planned to attend.',
    retire: 'The organiser has removed “{titre}” from LOTBO. You had planned to attend.',
    message: 'Message from the organiser', voir: 'See the event', pied: 'You are receiving this email because you said “I\'ll be there” on LOTBO.',
  },
  es: {
    sujetAnnule: 'Evento cancelado: {titre}', sujetRetire: 'Evento retirado: {titre}',
    annule: 'El organizador ha cancelado «{titre}», al que pensabas asistir.',
    retire: 'El organizador ha retirado «{titre}» de LOTBO. Pensabas asistir.',
    message: 'Mensaje del organizador', voir: 'Ver el evento', pied: 'Recibes este correo porque marcaste «Estaré ahí» en LOTBO.',
  },
  pt: {
    sujetAnnule: 'Evento cancelado: {titre}', sujetRetire: 'Evento retirado: {titre}',
    annule: 'O organizador cancelou «{titre}», ao qual você pretendia ir.',
    retire: 'O organizador retirou «{titre}» do LOTBO. Você pretendia ir.',
    message: 'Mensagem do organizador', voir: 'Ver o evento', pied: 'Você recebe este e-mail porque marcou «Vou estar lá» no LOTBO.',
  },
  ht: {
    sujetAnnule: 'Evènman anile : {titre}', sujetRetire: 'Evènman retire : {titre}',
    annule: 'Òganizatè a anile « {titre} », ou te planifye pou w ale.',
    retire: 'Òganizatè a retire « {titre} » sou LOTBO. Ou te planifye pou w ale.',
    message: 'Mesaj òganizatè a', voir: 'Gade evènman an', pied: 'Ou resevwa imèl sa a paske ou te make « M ap la » sou LOTBO.',
  },
}

const echapper = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')
const langueDe = (l: string | null | undefined): Langue => (['fr', 'en', 'es', 'pt', 'ht'].includes(l ?? '') ? l as Langue : 'fr')

async function prevenirParticipants(admin: SupabaseClient, ev: EvenementRetrait, type: 'annule' | 'retire', message: string | null) {
  const { data: parts } = await admin.from('participations').select('user_id').eq('evenement_id', ev.id).not('user_id', 'is', null)
  const ids = [...new Set(((parts ?? []) as { user_id: string }[]).map(p => p.user_id))]
  if (ids.length === 0 || !process.env.BREVO_API_KEY) return 0
  const { data: profils } = await admin.from('profiles').select('id, email, langue_preference').in('id', ids)
  let envoyes = 0
  for (const p of (profils ?? []) as { id: string; email: string | null; langue_preference: string | null }[]) {
    if (!p.email) continue
    const t = TEXTES[langueDe(p.langue_preference)]
    const titre = echapper(ev.titre)
    const corps = (type === 'annule' ? t.annule : t.retire).replace('{titre}', titre)
    const lien = type === 'annule'
      ? `<p style="margin:20px 0"><a href="${urlEvenement(ev.id, ev.titre)}" style="background:#C8431A;color:#fff;text-decoration:none;padding:10px 18px;border-radius:999px;font-weight:bold">${t.voir}</a></p>`
      : ''
    const bloc = message
      ? `<div style="background:#fff;border:1px solid #E8E0D0;border-radius:12px;padding:12px 14px;margin:14px 0"><b style="display:block;font-size:12px;color:#8C5A40;margin-bottom:4px">${t.message}</b>${echapper(message).replace(/\n/g, '<br>')}</div>`
      : ''
    const html = `<div style="background:#F7F2E8;padding:24px;font-family:Arial,sans-serif;color:#1A1410;font-size:15px;line-height:1.5">
      <p style="font-family:Georgia,serif;font-style:italic;font-size:22px;margin:0 0 16px"><span>lot</span><span style="color:#C8431A">bo</span></p>
      <p>${corps}</p>${bloc}${lien}
      <p style="font-size:12px;color:#8C5A40;margin-top:24px">${t.pied}</p></div>`
    const res = await fetch('https://api.brevo.com/v3/smtp/email', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'api-key': process.env.BREVO_API_KEY },
      body: JSON.stringify({
        sender: { name: 'LOTBO', email: 'hello@lotbo.app' },
        to: [{ email: p.email }],
        subject: (type === 'annule' ? t.sujetAnnule : t.sujetRetire).replace('{titre}', ev.titre),
        htmlContent: html,
      }),
    }).catch(() => null)
    if (res?.ok) envoyes++
  }
  return envoyes
}

// ── Routes ──────────────────────────────────────────────────────────────────

export async function GET(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  const userId = await utilisateur(request)
  if (!userId) return NextResponse.json({ error: 'Non autorisé' }, { status: 401 })
  const admin = makeAdminClient()
  const ev = await chargerEvenement(admin, id)
  if (!ev) return NextResponse.json({ error: 'Introuvable' }, { status: 404 })
  if (!(await peutGerer(admin, ev, userId))) return NextResponse.json({ peutGerer: false })
  const { participants, total } = await interactions(admin, id)
  return NextResponse.json({
    peutGerer: true,
    annule: !!ev.annule_at,
    participants,
    peutSupprimer: ev.statut === 'en_attente' || total === 0,
  })
}

export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  const userId = await utilisateur(request)
  if (!userId) return NextResponse.json({ error: 'Non autorisé' }, { status: 401 })

  let corps: unknown
  try { corps = await request.json() } catch { return NextResponse.json({ error: 'Corps invalide' }, { status: 400 }) }
  const { action, message } = (corps ?? {}) as { action?: unknown; message?: unknown }
  const actions: Action[] = ['annuler', 'retablir', 'retirer', 'supprimer']
  if (typeof action !== 'string' || !actions.includes(action as Action)) {
    return NextResponse.json({ error: 'Action invalide' }, { status: 400 })
  }
  const texte = typeof message === 'string' && message.trim() ? message.trim().slice(0, 500) : null

  const admin = makeAdminClient()
  const ev = await chargerEvenement(admin, id)
  if (!ev || ev.suppression_demandee) return NextResponse.json({ error: 'Introuvable' }, { status: 404 })
  if (!(await peutGerer(admin, ev, userId))) return NextResponse.json({ error: 'Non autorisé' }, { status: 403 })

  if (action === 'annuler') {
    if (ev.annule_at) return NextResponse.json({ ok: true })
    const { error } = await admin.from('evenements')
      .update({ annule_at: new Date().toISOString(), annule_message: texte }).eq('id', id)
    if (error) return NextResponse.json({ error: error.message }, { status: 500 })
    const envoyes = await prevenirParticipants(admin, ev, 'annule', texte)
    return NextResponse.json({ ok: true, envoyes })
  }

  if (action === 'retablir') {
    const { error } = await admin.from('evenements').update({ annule_at: null, annule_message: null }).eq('id', id)
    if (error) return NextResponse.json({ error: error.message }, { status: 500 })
    return NextResponse.json({ ok: true })
  }

  if (action === 'retirer') {
    // E-mail avant le retrait (le déclencheur détache ensuite l'auteur)
    const envoyes = await prevenirParticipants(admin, ev, 'retire', null)
    const { error } = await admin.from('evenements').update({ suppression_demandee: true }).eq('id', id)
    if (error) return NextResponse.json({ error: error.message }, { status: 500 })
    return NextResponse.json({ ok: true, envoyes })
  }

  // Suppression définitive : seulement en attente de modération ou sans aucune interaction
  const { total } = await interactions(admin, id)
  if (!(ev.statut === 'en_attente' || total === 0)) {
    return NextResponse.json({ error: 'SUPPRESSION_IMPOSSIBLE' }, { status: 409 })
  }
  const i = ev.image_url?.indexOf(MARQUEUR_BUCKET) ?? -1
  if (ev.image_url && i >= 0) {
    const chemin = decodeURIComponent(ev.image_url.slice(i + MARQUEUR_BUCKET.length).split('?')[0])
    if (chemin) await admin.storage.from('evenements').remove([chemin])
  }
  const { error } = await admin.from('evenements').delete().eq('id', id)
  if (error) return NextResponse.json({ error: error.message }, { status: 500 })
  return NextResponse.json({ ok: true })
}
