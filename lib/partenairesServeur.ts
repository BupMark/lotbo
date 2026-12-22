// Espace partenaires, côté serveur : droits, statistiques, retrait et remise en ligne.
// Les tables partenaires* ne sont lisibles qu'avec la clé service : chaque route contrôle
// d'abord que la personne connectée a accès à CE partenaire.

import type { SupabaseClient } from '@supabase/supabase-js'
import { makeAdminClient } from './adminAuth'
import { EQUIPE_MAX, type FichePartenaire, type JourPartenaire, type MembreEquipe, type RolePartenaire } from './espacePartenaires'

export interface LignePartenaire {
  id: string
  source: string
  nom: string
  site: string
  ouvert: boolean
  pilote_debut: string | null
  pilote_fin: string | null
  cree_le: string
}

export const COLONNES_PARTENAIRE = 'id, source, nom, site, ouvert, pilote_debut, pilote_fin, cree_le'

export type RefusPartenaire = 'connexion' | 'emailNonConfirme' | 'aucunAcces' | 'pasOuvert'

export type AccesPartenaire =
  | { ok: true; db: SupabaseClient; partenaire: LignePartenaire; espaces: LignePartenaire[]; apercu: boolean; role: RolePartenaire; email: string }
  | { ok: false; status: 401 | 403; code: RefusPartenaire }

/**
 * Qui regarde, et quel partenaire ? L'adresse e-mail du compte doit être confirmée et invitée,
 * et l'espace ouvert. Un admin LOTBO peut regarder n'importe quel espace (lecture seule).
 */
export async function verifierPartenaire(request: Request, source: string | null): Promise<AccesPartenaire> {
  const entete = request.headers.get('authorization') ?? ''
  const jeton = entete.startsWith('Bearer ') ? entete.slice(7) : ''
  if (!jeton) return { ok: false, status: 401, code: 'connexion' }

  const db = makeAdminClient()
  const { data: { user }, error } = await db.auth.getUser(jeton)
  if (error || !user?.email) return { ok: false, status: 401, code: 'connexion' }
  const email = user.email.trim().toLowerCase()

  if (user.email_confirmed_at) {
    const { data: acces, error: erreurAcces } = await db.from('partenaires_acces')
      .select(`premier_acces, role, partenaires(${COLONNES_PARTENAIRE})`).eq('email', email)
    if (erreurAcces) throw new Error(erreurAcces.message)
    const lignes = (acces ?? []) as unknown as { premier_acces: string | null; role: RolePartenaire; partenaires: LignePartenaire }[]
    const ouverts = lignes.filter(l => l.partenaires.ouvert)
    const choisi = source ? ouverts.find(l => l.partenaires.source === source) : ouverts[0]
    if (choisi) {
      if (!choisi.premier_acces) {
        await db.from('partenaires_acces').update({ premier_acces: new Date().toISOString() })
          .eq('partenaire_id', choisi.partenaires.id).eq('email', email)
      }
      return { ok: true, db, partenaire: choisi.partenaires, espaces: ouverts.map(l => l.partenaires), apercu: false, role: choisi.role, email }
    }
    if (lignes.length > 0 && ouverts.length === 0) return { ok: false, status: 403, code: 'pasOuvert' }
  }

  if (source) {
    const { data: profil } = await db.from('profiles').select('role').eq('id', user.id).maybeSingle()
    if ((profil as { role: string | null } | null)?.role === 'admin') {
      const { data } = await db.from('partenaires').select(COLONNES_PARTENAIRE).eq('source', source).maybeSingle()
      const partenaire = data as LignePartenaire | null
      if (partenaire) return { ok: true, db, partenaire, espaces: [partenaire], apercu: true, role: 'responsable', email }
    }
  }
  return { ok: false, status: 403, code: user.email_confirmed_at ? 'aucunAcces' : 'emailNonConfirme' }
}

/** Cette personne a-t-elle au moins un espace ouvert ? Ne compte pas comme une première visite. */
export async function aUnEspaceOuvert(jeton: string): Promise<boolean> {
  const db = makeAdminClient()
  const { data: { user } } = await db.auth.getUser(jeton)
  if (!user?.email || !user.email_confirmed_at) return false
  const { data, error } = await db.from('partenaires_acces').select('partenaire_id, partenaires!inner(ouvert)')
    .eq('email', user.email.trim().toLowerCase()).eq('partenaires.ouvert', true).limit(1)
  if (error) throw new Error(error.message)
  return (data ?? []).length > 0
}

const PAGE = 1000       // limite de lignes d'une réponse Supabase
const PAGES_MAX = 10

/** Fiches d'un partenaire avec leurs vues et clics depuis une date (null : depuis toujours). */
export async function chargerFiches(db: SupabaseClient, source: string, depuis: string | null): Promise<Omit<FichePartenaire, 'retire_le'>[]> {
  const fiches: Omit<FichePartenaire, 'retire_le'>[] = []
  for (let page = 0; page < PAGES_MAX; page++) {
    const { data, error } = await db.rpc('partenaire_evenements', { p_source: source, p_depuis: depuis })
      .order('date_debut', { ascending: false, nullsFirst: false }).order('id')
      .range(page * PAGE, (page + 1) * PAGE - 1)
    if (error) throw new Error(error.message)
    const lot = (data ?? []) as Omit<FichePartenaire, 'retire_le'>[]
    fiches.push(...lot)
    if (lot.length < PAGE) break
  }
  return fiches
}

export async function chargerJours(db: SupabaseClient, source: string, du: string): Promise<JourPartenaire[]> {
  const { data, error } = await db.rpc('partenaire_par_jour', { p_source: source, p_depuis: `${du}T00:00:00Z` })
  if (error) throw new Error(error.message)
  return (data ?? []) as JourPartenaire[]
}

// ── Retrait ─────────────────────────────────────────────────────────────────

/**
 * Empêche l'import de reprendre la fiche. Utile surtout après 90 jours : la fiche retirée est
 * alors effacée de la base, et l'import ne la reconnaîtrait plus.
 */
async function bloquerSource(db: SupabaseClient, source: string, sourceId: string): Promise<boolean> {
  const { data } = await db.from('suppression_sources_bloquees').select('id')
    .eq('source', source).eq('source_id', sourceId).limit(1)
  if (data && data.length > 0) return true
  const { error } = await db.from('suppression_sources_bloquees').insert({ source, source_id: sourceId })
  if (error) console.error('[partenaires] blocage de la source impossible :', error.message)
  return !error
}

async function prevenirAdmins(db: SupabaseClient, titre: string, message: string): Promise<void> {
  const { data } = await db.from('profiles').select('id').eq('role', 'admin')
  const ids = ((data ?? []) as { id: string }[]).map(a => a.id)
  if (ids.length === 0) return
  const { error } = await db.from('notifications').insert(ids.map(user_id => ({
    user_id, type: 'partenaire_retrait', titre, message, lien: '/admin/partenaires/espaces', lu: false,
  })))
  if (error) console.error('[partenaires] notification impossible :', error.message)
}

export type ResultatRetrait = { ok: true; retire_le: string } | { ok: false; status: 404 | 409 | 500; code: 'introuvable' | 'dejaRetire' | 'erreur' }

/** Retrait immédiat, demandé par le partenaire : registre, fiche masquée, blocage, notification. */
export async function retirerFiche(
  db: SupabaseClient, partenaire: LignePartenaire, evenementId: string, motif: string | null, email: string,
): Promise<ResultatRetrait> {
  const { data } = await db.from('evenements').select('id, titre, source_id, suppression_demandee')
    .eq('id', evenementId).eq('source', partenaire.source).maybeSingle()
  const ev = data as { id: string; titre: string; source_id: string | null; suppression_demandee: boolean | null } | null
  if (!ev) return { ok: false, status: 404, code: 'introuvable' }
  if (ev.suppression_demandee) return { ok: false, status: 409, code: 'dejaRetire' }

  const [vues, clics] = await Promise.all([
    db.from('vues_evenements').select('evenement_id', { count: 'exact', head: true }).eq('evenement_id', ev.id),
    db.from('clics_sortants').select('evenement_id', { count: 'exact', head: true }).eq('evenement_id', ev.id),
  ])

  // Le registre d'abord : aucun retrait ne doit exister sans sa trace
  const { data: ligne, error: erreurRegistre } = await db.from('partenaires_retraits').insert({
    partenaire_id: partenaire.id, evenement_id: ev.id, titre: ev.titre, motif, demande_par: email,
    vues: vues.count ?? 0, clics: clics.count ?? 0,
  }).select('id').single()
  if (erreurRegistre || !ligne) return { ok: false, status: 500, code: 'erreur' }
  const idRegistre = (ligne as { id: string }).id

  // Le déclencheur de la base masque la fiche partout (statut « retire »).
  // La condition évite un double retrait si deux personnes cliquent en même temps.
  const { data: retirees, error } = await db.from('evenements').update({ suppression_demandee: true })
    .eq('id', ev.id).eq('source', partenaire.source).not('suppression_demandee', 'is', true).select('id')
  if (error || !retirees || retirees.length === 0) {
    await db.from('partenaires_retraits').delete().eq('id', idRegistre)
    return error ? { ok: false, status: 500, code: 'erreur' } : { ok: false, status: 409, code: 'dejaRetire' }
  }

  const retire_le = new Date().toISOString()
  await db.from('partenaires_retraits').update({ retire_le }).eq('id', idRegistre)
  const bloque = ev.source_id ? await bloquerSource(db, partenaire.source, ev.source_id) : false
  await prevenirAdmins(
    db, `${partenaire.nom} a retiré une fiche`,
    `« ${ev.titre.slice(0, 100)} » n'est plus sur LOTBO.${motif ? ` Raison : ${motif.slice(0, 160)}` : ''}${bloque ? '' : ' Attention : le blocage de la reprise n\'a pas été enregistré.'}`,
  )
  return { ok: true, retire_le }
}

/** Remise en ligne par l'admin, tant que la fiche existe encore (90 jours). */
export async function retablirFiche(db: SupabaseClient, retraitId: string): Promise<{ ok: boolean; status: number }> {
  const { data } = await db.from('partenaires_retraits').select('id, evenement_id, retabli_le').eq('id', retraitId).maybeSingle()
  const retrait = data as { id: string; evenement_id: string | null; retabli_le: string | null } | null
  if (!retrait) return { ok: false, status: 404 }
  if (!retrait.evenement_id || retrait.retabli_le) return { ok: false, status: 409 }

  // Le déclencheur vide la date de retrait, mais laisse le statut à rétablir
  const { data: remises, error } = await db.from('evenements').update({ suppression_demandee: false, statut: 'approuve' })
    .eq('id', retrait.evenement_id).eq('suppression_demandee', true).select('source, source_id')
  if (error) return { ok: false, status: 500 }
  const ev = (remises ?? [])[0] as { source: string; source_id: string | null } | undefined
  if (!ev) return { ok: false, status: 409 }

  await db.from('partenaires_retraits').update({ retabli_le: new Date().toISOString() }).eq('id', retrait.id)
  if (ev.source_id) await db.from('suppression_sources_bloquees').delete().eq('source', ev.source).eq('source_id', ev.source_id)
  return { ok: true, status: 200 }
}

// ── Invitation ──────────────────────────────────────────────────────────────

const echapper = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')

/** « par » : le responsable qui invite un collègue (absent quand c'est LOTBO). */
export async function envoyerInvitation(email: string, partenaire: LignePartenaire, par?: string): Promise<boolean> {
  if (!process.env.BREVO_API_KEY) return false
  const nom = echapper(partenaire.nom)
  const intro = par
    ? `<b>${echapper(par)}</b> vous donne accès à l'espace partenaire de <b>${nom}</b> sur LOTBO. Vous y suivez vos événements : vues, clics vers votre site, statut de chaque fiche, avec un export des chiffres.`
    : `L'espace partenaire de <b>${nom}</b> est ouvert sur LOTBO. Vous y suivez vos événements : vues, clics vers votre site, statut de chaque fiche. Vous pouvez aussi exporter ces chiffres, inviter votre équipe et retirer une fiche vous-même, à tout moment.`
  const lien = `https://app.lotbo.app/partenaire?source=${encodeURIComponent(partenaire.source)}`
  const res = await fetch('https://api.brevo.com/v3/smtp/email', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'api-key': process.env.BREVO_API_KEY },
    body: JSON.stringify({
      sender: { name: 'LOTBO', email: 'hello@lotbo.app' },
      replyTo: { email: 'contact@lotbo.app' },
      to: [{ email }],
      subject: `Votre espace partenaire LOTBO : ${partenaire.nom}`,
      htmlContent: `<div style="background:#F7F2E8;padding:24px;font-family:Arial,sans-serif;color:#1A1410;font-size:15px;line-height:1.5">
        <p style="font-family:Georgia,serif;font-style:italic;font-size:22px;margin:0 0 16px">lot<span style="color:#C8431A">bo</span></p>
        <p>Bonjour,</p>
        <p>${intro}</p>
        <p style="margin:20px 0"><a href="${lien}" style="background:#C8431A;color:#fff;text-decoration:none;padding:12px 20px;border-radius:999px;font-weight:bold">Ouvrir l'espace</a></p>
        <p>Connectez-vous avec cette adresse : <b>${echapper(email)}</b>. Si elle n'a pas encore de compte LOTBO, créez-en un (c'est gratuit), confirmez l'adresse : votre espace s'ouvre ensuite tout seul. Pour y revenir plus tard, gardez ce lien ou passez par votre profil LOTBO, « Espace partenaires ».</p>
        <p style="font-size:12px;color:#8C5A40;margin-top:24px">Une question ? Répondez à cet e-mail ou écrivez à contact@lotbo.app.</p></div>`,
    }),
  }).catch(() => null)
  return res?.ok ?? false
}

// ── Équipe, gérée par un responsable ────────────────────────────────────────

const ATTENTE_RENVOI_MS = 10 * 60_000

export type ResultatEquipe =
  | { ok: true; emailEnvoye?: boolean }
  | { ok: false; status: 404 | 409 | 429 | 500; code: 'dejaMembre' | 'complet' | 'tropTot' | 'introuvable' | 'erreur' }

const ECHEC_EQUIPE: ResultatEquipe = { ok: false, status: 500, code: 'erreur' }

export async function chargerEquipe(db: SupabaseClient, partenaireId: string, moi: string): Promise<MembreEquipe[]> {
  const { data, error } = await db.from('partenaires_acces').select('email, role, premier_acces')
    .eq('partenaire_id', partenaireId).order('invite_le')
  if (error) throw new Error(error.message)
  const lignes = (data ?? []) as { email: string; role: RolePartenaire; premier_acces: string | null }[]
  return lignes
    .map(l => ({ email: l.email, role: l.role, venue: !!l.premier_acces, moi: l.email === moi }))
    .sort((a, b) => Number(b.role === 'responsable') - Number(a.role === 'responsable'))
}

export async function inviterCollegue(db: SupabaseClient, partenaire: LignePartenaire, email: string, par: string): Promise<ResultatEquipe> {
  const { count, error: erreurCompte } = await db.from('partenaires_acces')
    .select('email', { count: 'exact', head: true }).eq('partenaire_id', partenaire.id)
  if (erreurCompte) return ECHEC_EQUIPE
  if ((count ?? 0) >= EQUIPE_MAX) return { ok: false, status: 409, code: 'complet' }
  // Ajout simple : une personne déjà présente garde son rôle (jamais de responsable rétrogradé)
  const { error } = await db.from('partenaires_acces').insert({ partenaire_id: partenaire.id, email, role: 'membre', invite_par: par })
  if (error) return error.code === '23505' ? { ok: false, status: 409, code: 'dejaMembre' } : ECHEC_EQUIPE
  return { ok: true, emailEnvoye: await envoyerInvitation(email, partenaire, par) }
}

/** Seulement pour un membre jamais venu, et pas plus d'un e-mail toutes les dix minutes. */
export async function renvoyerInvitationCollegue(db: SupabaseClient, partenaire: LignePartenaire, email: string, par: string): Promise<ResultatEquipe> {
  const { data, error } = await db.from('partenaires_acces').update({ invite_le: new Date().toISOString() })
    .eq('partenaire_id', partenaire.id).eq('email', email).eq('role', 'membre').is('premier_acces', null)
    .lt('invite_le', new Date(Date.now() - ATTENTE_RENVOI_MS).toISOString()).select('email')
  if (error) return ECHEC_EQUIPE
  if (!data || data.length === 0) return { ok: false, status: 429, code: 'tropTot' }
  return { ok: true, emailEnvoye: await envoyerInvitation(email, partenaire, par) }
}

/** Un responsable ne retire que des membres : LOTBO seul retire un responsable. */
export async function retirerCollegue(db: SupabaseClient, partenaire: LignePartenaire, email: string): Promise<ResultatEquipe> {
  const { data, error } = await db.from('partenaires_acces').delete()
    .eq('partenaire_id', partenaire.id).eq('email', email).eq('role', 'membre').select('email')
  if (error) return ECHEC_EQUIPE
  return data && data.length > 0 ? { ok: true } : { ok: false, status: 404, code: 'introuvable' }
}
