import { NextResponse } from 'next/server'
import { makeAdminClient, verifierUtilisateurConnecte } from '../../../../../lib/adminAuth'
import { fonctionnaliteVisible } from '../../../../../lib/fonctionnalites'
import { roleGestion } from '../../../../../lib/organisation/droits'
import {
  LONGUEUR_MAX_TEXTE, modifiable, resumeDepuisNotes,
  type AvisPublic, type DroitAvis, type ReponseAvis,
} from '../../../../../lib/avisOrganisations'

// Avis d'une organisation (n° 14). Tout passe ici : la table n'est pas lisible depuis le navigateur.
// GET    ?offset= → ReponseAvis (compte facultatif)
// POST   { note, texte } → donner ou modifier son avis (15 jours)
// DELETE → retirer son propre avis (suppression douce, effacement à 90 jours)

type Ligne = {
  id: string; user_id: string; note: number; texte: string | null; created_at: string; modifie_le: string | null
  reponse_texte: string | null; reponse_le: string | null; supprime_le: string | null; supprime_motif: string | null
}
const CHAMPS = 'id, user_id, note, texte, created_at, modifie_le, reponse_texte, reponse_le, supprime_le, supprime_motif'
const PAGE = 20

async function droitDe(db: ReturnType<typeof makeAdminClient>, orgId: string, userId: string | undefined, mien: Ligne | null): Promise<DroitAvis> {
  if (!userId) return 'connexion'
  if (mien?.supprime_le && mien.supprime_motif !== 'auteur') return 'retire'
  if (await roleGestion(db, orgId, userId)) return 'gestionnaire'
  const { data } = await db.auth.admin.getUserById(userId)
  return data.user?.email_confirmed_at ? 'ok' : 'confirmer'
}

export async function GET(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  const db = makeAdminClient()
  const acces = await verifierUtilisateurConnecte(request)
  const userId = acces.ok ? acces.userId : undefined
  const { visible, active } = await fonctionnaliteVisible(db, 'avis_organisations', userId)
  const vide: ReponseAvis = { visible, active, resume: { moyenne: null, total: 0, repartition: [0, 0, 0, 0, 0] }, avis: [], monAvis: null, droit: 'connexion' }
  if (!visible) return NextResponse.json(vide)

  const offset = Math.max(0, Number(new URL(request.url).searchParams.get('offset')) || 0)
  const [{ data: notes }, { data: page }, { data: mienBrut }] = await Promise.all([
    db.from('avis_organisations').select('note').eq('organisation_id', id).is('supprime_le', null).limit(10000),
    db.from('avis_organisations').select(CHAMPS).eq('organisation_id', id).is('supprime_le', null)
      .order('created_at', { ascending: false }).range(offset, offset + PAGE - 1),
    userId ? db.from('avis_organisations').select(CHAMPS).eq('organisation_id', id).eq('user_id', userId).maybeSingle() : Promise.resolve({ data: null }),
  ])
  const lignes = (page ?? []) as Ligne[]
  const mien = (mienBrut ?? null) as Ligne | null
  const ids = [...new Set([...lignes.map(l => l.user_id), ...(mien ? [mien.user_id] : [])])]
  const { data: profils } = ids.length ? await db.from('profiles').select('id, nom').in('id', ids) : { data: [] }
  const noms = new Map(((profils ?? []) as { id: string; nom: string | null }[]).map(p => [p.id, p.nom?.trim() || '']))
  const social = (await fonctionnaliteVisible(db, 'social_leger', userId)).visible
  const versPublic = (l: Ligne): AvisPublic => ({
    id: l.id, note: l.note, texte: l.texte, created_at: l.created_at, modifie_le: l.modifie_le,
    auteur: noms.get(l.user_id) || '', auteur_id: social ? l.user_id : null, reponse_texte: l.reponse_texte, reponse_le: l.reponse_le, moi: l.user_id === userId,
  })

  const reponse: ReponseAvis = {
    visible, active,
    resume: resumeDepuisNotes(((notes ?? []) as { note: number }[]).map(n => n.note)),
    avis: lignes.map(versPublic),
    monAvis: mien && !mien.supprime_le ? { ...versPublic(mien), modifiable: modifiable(mien.created_at) } : null,
    droit: await droitDe(db, id, userId, mien),
  }
  return NextResponse.json(reponse)
}

export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  const acces = await verifierUtilisateurConnecte(request)
  if (!acces.ok || !acces.userId) return NextResponse.json({ error: 'CONNEXION' }, { status: 401 })
  const userId = acces.userId
  const db = makeAdminClient()
  const { visible } = await fonctionnaliteVisible(db, 'avis_organisations', userId)
  if (!visible) return NextResponse.json({ error: 'FERME' }, { status: 403 })

  const corps = (await request.json().catch(() => null)) as { note?: unknown; texte?: unknown } | null
  const note = Number(corps?.note)
  if (!Number.isInteger(note) || note < 1 || note > 5) return NextResponse.json({ error: 'NOTE' }, { status: 400 })
  const texte = typeof corps?.texte === 'string' ? corps.texte.trim().slice(0, LONGUEUR_MAX_TEXTE) || null : null

  const { data: mienBrut } = await db.from('avis_organisations').select(CHAMPS).eq('organisation_id', id).eq('user_id', userId).maybeSingle()
  const mien = (mienBrut ?? null) as Ligne | null
  const droit = await droitDe(db, id, userId, mien)
  if (droit !== 'ok') return NextResponse.json({ error: droit.toUpperCase() }, { status: 403 })

  const maintenant = new Date().toISOString()
  if (mien && !mien.supprime_le) {
    if (!modifiable(mien.created_at)) return NextResponse.json({ error: 'DELAI' }, { status: 403 })
    const { error } = await db.from('avis_organisations').update({ note, texte, modifie_le: maintenant }).eq('id', mien.id)
    if (error) return NextResponse.json({ error: 'ENREGISTREMENT' }, { status: 500 })
    return NextResponse.json({ ok: true })
  }

  // Nouvel avis (ou nouvel avis après avoir retiré le sien)
  const ligne = { note, texte, created_at: maintenant, modifie_le: null, reponse_texte: null, reponse_le: null, reponse_par: null, supprime_le: null, supprime_motif: null }
  const { error } = mien
    ? await db.from('avis_organisations').update(ligne).eq('id', mien.id)
    : await db.from('avis_organisations').insert({ ...ligne, organisation_id: id, user_id: userId })
  if (error) return NextResponse.json({ error: 'ENREGISTREMENT' }, { status: 500 })

  // Notification aux gestionnaires (propriétaire et admins de l'organisation)
  const { data: org } = await db.from('organisations').select('owner_id, nom, slug').eq('id', id).maybeSingle()
  if (org) {
    const { data: membres } = await db.from('organisation_membres').select('user_id').eq('org_id', id).in('role', ['owner', 'admin'])
    const destinataires = [...new Set([org.owner_id as string | null, ...((membres ?? []) as { user_id: string }[]).map(m => m.user_id)])]
      .filter((u): u is string => !!u && u !== userId)
    if (destinataires.length) {
      await db.from('notifications').insert(destinataires.map(u => ({
        user_id: u, type: 'avis_organisation', lu: false,
        titre: `Nouvel avis ${'★'.repeat(note)} sur ${org.nom as string}`,
        message: texte ? texte.slice(0, 140) : '',
        lien: `/organisation/${org.slug as string}/gerer/avis`,
      })))
    }
  }
  return NextResponse.json({ ok: true })
}

export async function DELETE(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  const acces = await verifierUtilisateurConnecte(request)
  if (!acces.ok || !acces.userId) return NextResponse.json({ error: 'CONNEXION' }, { status: 401 })
  const db = makeAdminClient()
  const { error } = await db.from('avis_organisations')
    .update({ supprime_le: new Date().toISOString(), supprime_motif: 'auteur' })
    .eq('organisation_id', id).eq('user_id', acces.userId).is('supprime_le', null)
  if (error) return NextResponse.json({ error: 'ENREGISTREMENT' }, { status: 500 })
  return NextResponse.json({ ok: true })
}
