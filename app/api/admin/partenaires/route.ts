import { NextResponse } from 'next/server'
import { makeAdminClient, verifierAdmin } from '../../../../lib/adminAuth'
import { emailValide, type AccesPartenaireAdmin, type PartenaireAdmin, type RetraitAdmin } from '../../../../lib/espacePartenaires'
import {
  COLONNES_PARTENAIRE, chargerFiches, envoyerInvitation, retablirFiche, type LignePartenaire,
} from '../../../../lib/partenairesServeur'

/**
 * Admin › Partenaires (admin complet seulement).
 * GET  : partenaires, accès, totaux et registre des retraits
 * POST : { action: 'creer' | 'regler' | 'inviter' | 'definirRole' | 'retirerAcces' | 'retablir', … }
 */

const DATE = /^\d{4}-\d{2}-\d{2}$/

const refus = (code: string, status: number) => NextResponse.json({ code }, { status })

function dateValide(v: unknown): v is string | null {
  return v === null || (typeof v === 'string' && DATE.test(v) && !Number.isNaN(Date.parse(v)))
}

export async function GET(request: Request) {
  const acces = await verifierAdmin(request)
  if (!acces.ok) return refus('nonAutorise', 401)
  const db = makeAdminClient()

  try {
    const [p, a, r] = await Promise.all([
      db.from('partenaires').select(COLONNES_PARTENAIRE).order('cree_le'),
      db.from('partenaires_acces').select('partenaire_id, email, invite_le, premier_acces, role, invite_par').order('invite_le'),
      db.from('partenaires_retraits')
        .select('id, partenaire_id, evenement_id, titre, motif, demande_le, retire_le, retabli_le, vues, clics')
        .order('demande_le', { ascending: false }).limit(200),
    ])
    const erreur = p.error ?? a.error ?? r.error
    if (erreur) throw new Error(erreur.message)

    const lignes = (p.data ?? []) as LignePartenaire[]
    const tousAcces = (a.data ?? []) as (AccesPartenaireAdmin & { partenaire_id: string })[]
    const fiches = await Promise.all(lignes.map(l => chargerFiches(db, l.source, null)))

    const partenaires: PartenaireAdmin[] = lignes.map((l, i) => ({
      id: l.id, source: l.source, nom: l.nom, site: l.site, ouvert: l.ouvert,
      pilote_debut: l.pilote_debut, pilote_fin: l.pilote_fin,
      evenements: fiches[i].length,
      clics: fiches[i].reduce((s, f) => s + f.clics, 0),
      acces: tousAcces.filter(x => x.partenaire_id === l.id)
        .map(({ email, invite_le, premier_acces, role, invite_par }) => ({ email, invite_le, premier_acces, role, invite_par })),
    }))
    const noms = new Map(lignes.map(l => [l.id, l.nom]))
    const retraits: RetraitAdmin[] = ((r.data ?? []) as {
      id: string; partenaire_id: string; evenement_id: string | null; titre: string; motif: string | null
      demande_le: string; retire_le: string | null; retabli_le: string | null; vues: number; clics: number
    }[]).map(x => ({
      id: x.id, partenaire: noms.get(x.partenaire_id) ?? '', retablissable: !!x.evenement_id && !x.retabli_le,
      titre: x.titre, motif: x.motif, retire_le: x.retire_le ?? x.demande_le, retabli_le: x.retabli_le, vues: x.vues, clics: x.clics,
    }))
    return NextResponse.json({ partenaires, retraits })
  } catch (e: unknown) {
    console.error('[admin/partenaires] lecture impossible :', e instanceof Error ? e.message : e)
    return refus('erreur', 500)
  }
}

export async function POST(request: Request) {
  const acces = await verifierAdmin(request)
  if (!acces.ok) return refus('nonAutorise', 401)
  let corps: Record<string, unknown>
  try { corps = await request.json() as Record<string, unknown> } catch { return refus('invalide', 400) }
  if (!corps || typeof corps !== 'object') return refus('invalide', 400)
  const db = makeAdminClient()

  if (corps.action === 'retablir') {
    if (typeof corps.retraitId !== 'string') return refus('invalide', 400)
    const resultat = await retablirFiche(db, corps.retraitId)
    return resultat.ok ? NextResponse.json({ ok: true }) : refus('erreur', resultat.status)
  }

  if (corps.action === 'creer') {
    const nom = typeof corps.nom === 'string' ? corps.nom.trim().slice(0, 120) : ''
    const source = typeof corps.source === 'string' ? corps.source.trim().toLowerCase() : ''
    let site = ''
    try { site = new URL(String(corps.site ?? '').trim()).origin } catch { /* adresse invalide */ }
    if (!nom || !/^[a-z0-9_-]{2,60}$/.test(source) || !site.startsWith('https://')) return refus('invalide', 400)
    const { error } = await db.from('partenaires').insert({ nom, source, site })
    if (error) return refus(error.code === '23505' ? 'dejaCree' : 'erreur', error.code === '23505' ? 409 : 500)
    return NextResponse.json({ ok: true })
  }

  // Les autres actions portent sur un partenaire existant
  if (typeof corps.partenaireId !== 'string') return refus('invalide', 400)
  const { data } = await db.from('partenaires').select(COLONNES_PARTENAIRE).eq('id', corps.partenaireId).maybeSingle()
  const partenaire = data as LignePartenaire | null
  if (!partenaire) return refus('introuvable', 404)

  if (corps.action === 'regler') {
    const changements: Partial<Pick<LignePartenaire, 'ouvert' | 'pilote_debut' | 'pilote_fin'>> = {}
    if (typeof corps.ouvert === 'boolean') changements.ouvert = corps.ouvert
    if (corps.pilote_debut !== undefined) {
      if (!dateValide(corps.pilote_debut)) return refus('invalide', 400)
      changements.pilote_debut = corps.pilote_debut
    }
    if (corps.pilote_fin !== undefined) {
      if (!dateValide(corps.pilote_fin)) return refus('invalide', 400)
      changements.pilote_fin = corps.pilote_fin
    }
    const debut = changements.pilote_debut !== undefined ? changements.pilote_debut : partenaire.pilote_debut
    const fin = changements.pilote_fin !== undefined ? changements.pilote_fin : partenaire.pilote_fin
    if (debut && fin && fin < debut) return refus('datesInversees', 400)
    if (Object.keys(changements).length === 0) return refus('invalide', 400)
    const { error } = await db.from('partenaires').update(changements).eq('id', partenaire.id)
    return error ? refus('erreur', 500) : NextResponse.json({ ok: true })
  }

  const email = typeof corps.email === 'string' ? corps.email.trim().toLowerCase() : ''
  if (!emailValide(email)) return refus('emailInvalide', 400)

  if (corps.action === 'inviter') {
    if (!partenaire.ouvert) return refus('pasOuvert', 409)
    // Une personne déjà invitée reçoit de nouveau l'e-mail, sans perdre la date de son premier accès
    const { error } = await db.from('partenaires_acces')
      .upsert({ partenaire_id: partenaire.id, email, invite_le: new Date().toISOString() }, { onConflict: 'partenaire_id,email' })
    if (error) return refus('erreur', 500)
    return NextResponse.json({ ok: true, emailEnvoye: await envoyerInvitation(email, partenaire) })
  }

  if (corps.action === 'definirRole') {
    if (corps.role !== 'responsable' && corps.role !== 'membre') return refus('invalide', 400)
    const { error } = await db.from('partenaires_acces').update({ role: corps.role }).eq('partenaire_id', partenaire.id).eq('email', email)
    return error ? refus('erreur', 500) : NextResponse.json({ ok: true })
  }

  if (corps.action === 'retirerAcces') {
    const { error } = await db.from('partenaires_acces').delete().eq('partenaire_id', partenaire.id).eq('email', email)
    return error ? refus('erreur', 500) : NextResponse.json({ ok: true })
  }
  return refus('invalide', 400)
}
