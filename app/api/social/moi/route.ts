import { NextResponse } from 'next/server'
import { makeAdminClient, verifierUtilisateurConnecte } from '../../../../lib/adminAuth'
import { fonctionnaliteVisible } from '../../../../lib/fonctionnalites'
import { contexteSocial } from '../../../../lib/socialServeur'
import { acteurs, type ActeurPublic, type MonSocial } from '../../../../lib/social'
import { assurerPseudo, prochainChangement } from '../../../../lib/pseudo'

// Profil › Abonnés et félicitations, et réglages de confidentialité sociaux (n° 16).
// GET → MonSocial   ·   PATCH { autoriser_abonnes?, profil_prive?, montrer_participations? }
// Désactiver « Autoriser les abonnés » retire définitivement tous les abonnés actuels.

const LIMITE = 200

export async function GET(request: Request) {
  const acces = await verifierUtilisateurConnecte(request)
  if (!acces.ok || !acces.userId) return NextResponse.json({ error: 'CONNEXION' }, { status: 401 })
  const userId = acces.userId
  const db = makeAdminClient()
  const { visible, active } = await fonctionnaliteVisible(db, 'social_leger', userId)
  const vide: MonSocial = {
    visible, active, reglages: { autoriser_abonnes: true, profil_prive: false, montrer_participations: false },
    pseudo: null, pseudo_modifiable_le: null, couverture_url: null,
    abonnes: [], abonnements: [], felicitations: [], bloques: [],
  }
  if (!visible) {
    // La couverture reste disponible pour tous, même interrupteur fermé
    const { data: c } = await db.from('profiles').select('couverture_url').eq('id', userId).maybeSingle()
    vide.couverture_url = (c as { couverture_url: string | null } | null)?.couverture_url ?? null
    return NextResponse.json(vide, { headers: { 'Cache-Control': 'private, no-store' } })
  }

  const [{ data: prof }, { data: abonnes }, { data: abonnements }, { data: felic }, { data: bloques }] = await Promise.all([
    db.from('profiles').select('nom, autoriser_abonnes, profil_prive, montrer_participations, pseudo, pseudo_modifie_le, couverture_url').eq('id', userId).maybeSingle(),
    db.from('suivis_utilisateurs').select('suiveur_id, created_at').eq('suivi_id', userId).order('created_at', { ascending: false }).limit(LIMITE),
    db.from('suivis_utilisateurs').select('suivi_id, created_at').eq('suiveur_id', userId).order('created_at', { ascending: false }).limit(LIMITE),
    db.from('felicitations').select('id, emetteur_id, created_at').eq('destinataire_id', userId).order('created_at', { ascending: false }).limit(LIMITE),
    db.from('blocages_utilisateurs').select('bloque_id, created_at').eq('bloqueur_id', userId).eq('par_admin', false).order('created_at', { ascending: false }).limit(LIMITE),
  ])
  const ab = (abonnes ?? []) as { suiveur_id: string; created_at: string }[]
  const an = (abonnements ?? []) as { suivi_id: string; created_at: string }[]
  const fe = (felic ?? []) as { id: string; emetteur_id: string; created_at: string }[]
  const bl = (bloques ?? []) as { bloque_id: string; created_at: string }[]
  const noms = await acteurs(db, [...ab.map(x => x.suiveur_id), ...an.map(x => x.suivi_id), ...fe.map(x => x.emetteur_id), ...bl.map(x => x.bloque_id)])
  const acteur = (id: string): ActeurPublic => noms.get(id) ?? { id, nom: '', photo_url: null }
  const p = prof as {
    nom: string | null; autoriser_abonnes: boolean | null; profil_prive: boolean | null; montrer_participations: boolean | null
    pseudo: string | null; pseudo_modifie_le: string | null; couverture_url: string | null
  } | null
  const pseudo = p ? await assurerPseudo(db, userId, p.nom, p.pseudo) : null

  const reponse: MonSocial = {
    visible, active,
    reglages: {
      autoriser_abonnes: p?.autoriser_abonnes !== false,
      profil_prive: !!p?.profil_prive,
      montrer_participations: !!p?.montrer_participations,
    },
    pseudo, pseudo_modifiable_le: prochainChangement(p?.pseudo_modifie_le ?? null), couverture_url: p?.couverture_url ?? null,
    abonnes: ab.map(x => ({ ...acteur(x.suiveur_id), depuis: x.created_at })),
    abonnements: an.map(x => ({ ...acteur(x.suivi_id), depuis: x.created_at })),
    felicitations: fe.map(x => ({ ...acteur(x.emetteur_id), felicitation_id: x.id, le: x.created_at })),
    bloques: bl.map(x => ({ ...acteur(x.bloque_id), depuis: x.created_at })),
  }
  return NextResponse.json(reponse, { headers: { 'Cache-Control': 'private, no-store' } })
}

export async function PATCH(request: Request) {
  const ctx = await contexteSocial(request)
  if (!ctx.ok) return ctx.reponse
  const { db, userId } = ctx
  const corps = (await request.json().catch(() => null)) as Record<string, unknown> | null
  const maj: Record<string, boolean> = {}
  for (const cle of ['autoriser_abonnes', 'profil_prive', 'montrer_participations'] as const) {
    if (typeof corps?.[cle] === 'boolean') maj[cle] = corps[cle] as boolean
  }
  if (!Object.keys(maj).length) return NextResponse.json({ error: 'REQUETE' }, { status: 400 })
  const { error } = await db.from('profiles').update({ ...maj, updated_at: new Date().toISOString() }).eq('id', userId)
  if (error) return NextResponse.json({ error: 'ENREGISTREMENT' }, { status: 500 })
  if (maj.autoriser_abonnes === false) {
    await db.from('suivis_utilisateurs').delete().eq('suivi_id', userId)
  }
  return NextResponse.json({ ok: true })
}
