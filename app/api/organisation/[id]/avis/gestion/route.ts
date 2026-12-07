import { NextResponse } from 'next/server'
import { makeAdminClient, verifierUtilisateurConnecte } from '../../../../../../lib/adminAuth'
import { fonctionnaliteVisible } from '../../../../../../lib/fonctionnalites'
import { roleGestion } from '../../../../../../lib/organisation/droits'
import { LONGUEUR_MAX_TEXTE, resumeDepuisNotes, type AvisPublic, type ReponseGestionAvis } from '../../../../../../lib/avisOrganisations'

// Gérer › Avis (propriétaire et admins de l'organisation) : liste complète et réponse unique par avis.
// GET → { visible, resume, avis }   ·   PATCH { avisId, reponse } (vide = retirer la réponse)

async function verifier(request: Request, id: string) {
  const acces = await verifierUtilisateurConnecte(request)
  if (!acces.ok || !acces.userId) return null
  const db = makeAdminClient()
  const role = await roleGestion(db, id, acces.userId)
  if (role !== 'owner' && role !== 'admin') return null
  const { visible } = await fonctionnaliteVisible(db, 'avis_organisations', acces.userId)
  return { db, userId: acces.userId, visible }
}

export async function GET(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  const v = await verifier(request, id)
  if (!v) return NextResponse.json({ error: 'NON_AUTORISE' }, { status: 403 })
  if (!v.visible) return NextResponse.json({ visible: false, resume: resumeDepuisNotes([]), avis: [] } satisfies ReponseGestionAvis)
  const { data } = await v.db.from('avis_organisations')
    .select('id, user_id, note, texte, created_at, modifie_le, reponse_texte, reponse_le')
    .eq('organisation_id', id).is('supprime_le', null).order('created_at', { ascending: false }).limit(500)
  const lignes = (data ?? []) as (Omit<AvisPublic, 'auteur' | 'moi'> & { user_id: string })[]
  const ids = [...new Set(lignes.map(l => l.user_id))]
  const { data: profils } = ids.length ? await v.db.from('profiles').select('id, nom').in('id', ids) : { data: [] }
  const noms = new Map(((profils ?? []) as { id: string; nom: string | null }[]).map(p => [p.id, p.nom?.trim() || '']))
  const reponse: ReponseGestionAvis = {
    visible: true,
    resume: resumeDepuisNotes(lignes.map(l => l.note)),
    avis: lignes.map(({ user_id, ...l }) => ({ ...l, auteur: noms.get(user_id) || '', moi: false })),
  }
  return NextResponse.json(reponse)
}

export async function PATCH(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  const v = await verifier(request, id)
  if (!v || !v.visible) return NextResponse.json({ error: 'NON_AUTORISE' }, { status: 403 })
  const corps = (await request.json().catch(() => null)) as { avisId?: unknown; reponse?: unknown } | null
  if (typeof corps?.avisId !== 'string') return NextResponse.json({ error: 'AVIS' }, { status: 400 })
  const texte = typeof corps.reponse === 'string' ? corps.reponse.trim().slice(0, LONGUEUR_MAX_TEXTE) : ''
  const maj = texte
    ? { reponse_texte: texte, reponse_le: new Date().toISOString(), reponse_par: v.userId }
    : { reponse_texte: null, reponse_le: null, reponse_par: null }
  const { data, error } = await v.db.from('avis_organisations').update(maj)
    .eq('id', corps.avisId).eq('organisation_id', id).is('supprime_le', null).select('id').maybeSingle()
  if (error || !data) return NextResponse.json({ error: 'ENREGISTREMENT' }, { status: 500 })
  return NextResponse.json({ ok: true })
}
