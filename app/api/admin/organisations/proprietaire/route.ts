import { NextResponse } from 'next/server'
import { makeAdminClient, verifierAdmin } from '../../../../../lib/adminAuth'
import { langueAnniv } from '../../../../../lib/textesAnniversaire'
import type { Langue } from '../../../../../lib/i18n'

// Admin › Organisations › Changer de propriétaire (30 nov. 2026)
// GET  ?org=<id> → propriétaire actuel (nom, e-mail) et membres de l'organisation
// POST { org, nouveau_id? | email?, ancien_devient: 'admin'|'editeur'|'retire', motif?, prevenir? }
//      → fonction SQL transferer_propriete_organisation (atomique, journalisée)

export const dynamic = 'force-dynamic'

const RE_UUID = /^[0-9a-f-]{36}$/i

async function emailDe(admin: ReturnType<typeof makeAdminClient>, id: string): Promise<string | null> {
  const { data } = await admin.auth.admin.getUserById(id)
  return data?.user?.email ?? null
}

async function idDepuisEmail(admin: ReturnType<typeof makeAdminClient>, email: string): Promise<string | null> {
  const cible = email.trim().toLowerCase()
  for (let page = 1; page <= 20; page++) {
    const { data } = await admin.auth.admin.listUsers({ page, perPage: 1000 })
    const u = data?.users?.find(x => x.email?.toLowerCase() === cible)
    if (u) return u.id
    if (!data?.users || data.users.length < 1000) break
  }
  return null
}

export async function GET(request: Request) {
  const acces = await verifierAdmin(request)
  if (!acces.ok) return NextResponse.json({ error: 'Non autorisé' }, { status: 401 })
  const org = new URL(request.url).searchParams.get('org') ?? ''
  if (!RE_UUID.test(org)) return NextResponse.json({ error: 'org' }, { status: 400 })
  const admin = makeAdminClient()
  const { data: o } = await admin.from('organisations').select('id, nom, owner_id').eq('id', org).maybeSingle()
  const orga = o as { id: string; nom: string; owner_id: string | null } | null
  if (!orga) return NextResponse.json({ error: 'introuvable' }, { status: 404 })
  const { data: m } = await admin.from('organisation_membres').select('user_id, role').eq('org_id', org).limit(500)
  const membres = (m ?? []) as { user_id: string; role: string }[]
  const ids = [...new Set([...membres.map(x => x.user_id), ...(orga.owner_id ? [orga.owner_id] : [])])]
  const noms: Record<string, string | null> = {}
  if (ids.length) {
    const { data: p } = await admin.from('profiles').select('id, nom').in('id', ids)
    for (const x of (p ?? []) as { id: string; nom: string | null }[]) noms[x.id] = x.nom
  }
  return NextResponse.json({
    proprietaire: orga.owner_id
      ? { id: orga.owner_id, nom: noms[orga.owner_id] ?? null, email: await emailDe(admin, orga.owner_id) }
      : null,
    membres: membres
      .filter(x => x.user_id !== orga.owner_id && x.role !== 'owner')
      .map(x => ({ user_id: x.user_id, role: x.role, nom: noms[x.user_id] ?? null })),
  })
}

const TEXTES: Record<Langue, { titreNouveau: string; msgNouveau: string; titreAncien: string; msgAncien: string; bouton: string }> = {
  fr: { titreNouveau: 'Tu es propriétaire de {nom}', msgNouveau: "L'équipe LOTBO t'a confié la gestion de l'organisation « {nom} ».", titreAncien: 'Changement de propriétaire : {nom}', msgAncien: "La propriété de l'organisation « {nom} » a été confiée à un autre membre.", bouton: "Voir l'organisation" },
  en: { titreNouveau: 'You now own {nom}', msgNouveau: 'The LOTBO team has made you the owner of “{nom}”.', titreAncien: 'Owner change: {nom}', msgAncien: 'Ownership of “{nom}” has been given to another member.', bouton: 'See the organization' },
  es: { titreNouveau: 'Ahora eres propietario de {nom}', msgNouveau: 'El equipo de LOTBO te ha confiado la organización «{nom}».', titreAncien: 'Cambio de propietario: {nom}', msgAncien: 'La propiedad de «{nom}» se ha confiado a otro miembro.', bouton: 'Ver la organización' },
  pt: { titreNouveau: 'Agora você é proprietário de {nom}', msgNouveau: 'A equipe LOTBO confiou a você a organização «{nom}».', titreAncien: 'Mudança de proprietário: {nom}', msgAncien: 'A propriedade de «{nom}» foi confiada a outro membro.', bouton: 'Ver a organização' },
  ht: { titreNouveau: 'Ou se pwopriyetè {nom}', msgNouveau: 'Ekip LOTBO a konfye w jesyon « {nom} » òganizasyon sou Lotbo.', titreAncien: 'Chanjman pwopriyetè : {nom}', msgAncien: 'Pwopriyete « {nom} » òganizasyon sou Lotbo konfye bay yon lòt manm.', bouton: 'Gade òganizasyon an' },
}
const r = (m: string, nom: string) => m.replace(/\{nom\}/g, nom)
const ech = (s: string) => s.replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]!))

async function prevenir(
  admin: ReturnType<typeof makeAdminClient>, userId: string, role: 'nouveau' | 'ancien', nomOrg: string, lien: string
) {
  const { data: p } = await admin.from('profiles').select('langue_preference').eq('id', userId).maybeSingle()
  const t = TEXTES[langueAnniv((p as { langue_preference: string | null } | null)?.langue_preference)]
  const titre = r(role === 'nouveau' ? t.titreNouveau : t.titreAncien, nomOrg)
  const message = r(role === 'nouveau' ? t.msgNouveau : t.msgAncien, nomOrg)
  await admin.from('notifications').insert([{ user_id: userId, type: 'organisation_proprietaire', titre, message, lien, lu: false }])
  const email = await emailDe(admin, userId)
  if (!email || !process.env.BREVO_API_KEY) return
  await fetch('https://api.brevo.com/v3/smtp/email', {
    method: 'POST', headers: { 'Content-Type': 'application/json', 'api-key': process.env.BREVO_API_KEY },
    body: JSON.stringify({
      sender: { name: 'LOTBO', email: 'hello@lotbo.app' }, to: [{ email }], subject: titre, tags: ['organisation-proprietaire'],
      htmlContent: `<div style="font-family:Arial,sans-serif;max-width:520px;margin:0 auto;padding:24px;background:#F7F2E8;border-radius:16px">
        <p style="margin:0 0 14px;color:#C8431A;font-weight:bold">LOTBO</p>
        <h2 style="color:#1A1410;font-size:20px;margin:0 0 10px">${ech(titre)}</h2>
        <p style="color:#5C4A3E;font-size:14px;margin:0 0 20px">${ech(message)}</p>
        <a href="https://app.lotbo.app${lien}" style="display:inline-block;background:#C8431A;color:#fff;padding:12px 24px;border-radius:999px;text-decoration:none;font-weight:bold;font-size:14px">${ech(t.bouton)}</a>
      </div>`,
    }),
  }).catch(() => {})
}

export async function POST(request: Request) {
  const acces = await verifierAdmin(request)
  if (!acces.ok) return NextResponse.json({ error: 'Non autorisé' }, { status: 401 })
  const corps = await request.json().catch(() => ({})) as {
    org?: string; nouveau_id?: string; email?: string; ancien_devient?: string; motif?: string; prevenir?: boolean
  }
  if (!corps.org || !RE_UUID.test(corps.org)) return NextResponse.json({ error: 'org' }, { status: 400 })
  if (!['admin', 'editeur', 'retire'].includes(corps.ancien_devient ?? '')) return NextResponse.json({ error: 'ancien_devient' }, { status: 400 })
  const admin = makeAdminClient()

  let nouveau = corps.nouveau_id && RE_UUID.test(corps.nouveau_id) ? corps.nouveau_id : null
  if (!nouveau && corps.email) nouveau = await idDepuisEmail(admin, corps.email)
  if (!nouveau) return NextResponse.json({ error: 'compte_introuvable' }, { status: 404 })

  const { data: o } = await admin.from('organisations').select('nom, slug').eq('id', corps.org).maybeSingle()
  const orga = o as { nom: string; slug: string | null } | null
  if (!orga) return NextResponse.json({ error: 'introuvable' }, { status: 404 })

  const { data: ancien, error } = await admin.rpc('transferer_propriete_organisation', {
    p_org: corps.org, p_nouveau: nouveau, p_ancien_devient: corps.ancien_devient,
    p_admin: acces.userId, p_motif: (corps.motif ?? '').trim().slice(0, 300) || null,
  })
  if (error) {
    const deja = error.message.includes('deja_proprietaire')
    return NextResponse.json({ error: deja ? 'deja_proprietaire' : error.message }, { status: deja ? 409 : 500 })
  }

  if (corps.prevenir !== false) {
    const lien = `/organisation/${orga.slug ?? corps.org}`
    await prevenir(admin, nouveau, 'nouveau', orga.nom, lien)
    if (typeof ancien === 'string' && ancien) await prevenir(admin, ancien, 'ancien', orga.nom, lien)
  }
  return NextResponse.json({ ok: true })
}
