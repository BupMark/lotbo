import { NextResponse } from 'next/server'
import type { SupabaseClient } from '@supabase/supabase-js'
import { makeAdminClient, verifierAdmin } from '../../../../lib/adminAuth'
import { MOTIFS_MODERATION, notifierDecisionModeration, type MotifModeration, type DecisionModeration, type DureeModeration, type ObjetModeration } from '../../../../lib/moderation'
import { ACTIONS_PAR_CIBLE, CIBLES_SOCIALES, type CibleSociale } from '../../../../lib/social'

// Admin › Modération › Signalements : profils, félicitations et relations de suivi signalés (n° 16).
// Tableau de modération confirmé le 11 déc. 2026. La personne visée est toujours prévenue (motif, durée,
// recours : mécanisme n° 15) ; la personne qui a signalé ne l'est jamais.
// GET → { signalements: SignalementSocialAdmin[] }   ·   POST { signalementId, action, motif?, precision?, jours? }

export interface PersonneAdmin { id: string; nom: string }
export interface SignalementSocialAdmin {
  id: string; cible_type: CibleSociale; cible_id: string; raison: string; created_at: string
  statut: string; decision: string | null; traite_le: string | null
  signale_par: PersonneAdmin | null
  visee: PersonneAdmin | null          // personne visée par la décision (profil, émetteur, suiveur)
  autre: PersonneAdmin | null          // destinataire de la félicitation / personne suivie
  existe: boolean                      // la félicitation ou le suivi existe encore
}

type Ligne = { id: string; cible_type: string; cible_id: string; raison: string | null; created_at: string; statut: string | null; decision: string | null; traite_le: string | null; user_id: string | null }

async function noms(db: SupabaseClient, ids: string[]): Promise<Map<string, string>> {
  const u = [...new Set(ids.filter(Boolean))]
  if (!u.length) return new Map()
  const { data } = await db.from('profiles').select('id, nom').in('id', u)
  return new Map(((data ?? []) as { id: string; nom: string | null }[]).map(p => [p.id, p.nom?.trim() || '—']))
}

export async function GET(request: Request) {
  const acces = await verifierAdmin(request)
  if (!acces.ok) return NextResponse.json({ error: 'Non autorisé' }, { status: 401 })
  const db = makeAdminClient()
  const { data } = await db.from('signalements')
    .select('id, cible_type, cible_id, raison, created_at, statut, decision, traite_le, user_id')
    .in('cible_type', CIBLES_SOCIALES as unknown as string[]).order('created_at', { ascending: false }).limit(300)
  const lignes = (data ?? []) as Ligne[]
  const idsFel = lignes.filter(l => l.cible_type === 'felicitation').map(l => l.cible_id)
  const idsSui = lignes.filter(l => l.cible_type === 'suivi').map(l => l.cible_id)
  const idsPar = lignes.filter(l => l.cible_type === 'partage').map(l => l.cible_id)
  const [{ data: fel }, { data: sui }, { data: par }] = await Promise.all([
    idsFel.length ? db.from('felicitations').select('id, emetteur_id, destinataire_id').in('id', idsFel) : Promise.resolve({ data: [] }),
    idsSui.length ? db.from('suivis_utilisateurs').select('id, suiveur_id, suivi_id').in('id', idsSui) : Promise.resolve({ data: [] }),
    idsPar.length ? db.from('partages_ansanm').select('id, user_id, retire_le').in('id', idsPar) : Promise.resolve({ data: [] }),
  ])
  const felMap = new Map(((fel ?? []) as { id: string; emetteur_id: string; destinataire_id: string }[]).map(f => [f.id, f]))
  const suiMap = new Map(((sui ?? []) as { id: string; suiveur_id: string; suivi_id: string }[]).map(s => [s.id, s]))
  const parMap = new Map(((par ?? []) as { id: string; user_id: string; retire_le: string | null }[]).map(p => [p.id, p]))

  const paires = lignes.map(l => {
    if (l.cible_type === 'profil') return { l, visee: l.cible_id, autre: null as string | null, existe: true }
    if (l.cible_type === 'felicitation') { const f = felMap.get(l.cible_id); return { l, visee: f?.emetteur_id ?? null, autre: f?.destinataire_id ?? null, existe: !!f } }
    if (l.cible_type === 'partage') { const pa = parMap.get(l.cible_id); return { l, visee: pa?.user_id ?? null, autre: null as string | null, existe: !!pa && !pa.retire_le } }
    const s = suiMap.get(l.cible_id); return { l, visee: s?.suiveur_id ?? null, autre: s?.suivi_id ?? null, existe: !!s }
  })
  const n = await noms(db, paires.flatMap(p => [p.visee ?? '', p.autre ?? '', p.l.user_id ?? '']))
  const pers = (id: string | null): PersonneAdmin | null => id ? { id, nom: n.get(id) ?? '—' } : null

  const signalements: SignalementSocialAdmin[] = paires.map(({ l, visee, autre, existe }) => ({
    id: l.id, cible_type: l.cible_type as CibleSociale, cible_id: l.cible_id, raison: l.raison ?? '', created_at: l.created_at,
    statut: l.statut || 'nouveau', decision: l.decision, traite_le: l.traite_le,
    signale_par: pers(l.user_id), visee: pers(visee), autre: pers(autre), existe,
  }))
  return NextResponse.json({ signalements })
}

export async function POST(request: Request) {
  const acces = await verifierAdmin(request)
  if (!acces.ok) return NextResponse.json({ error: 'Non autorisé' }, { status: 401 })
  const db = makeAdminClient()
  const corps = (await request.json().catch(() => null)) as { signalementId?: unknown; action?: unknown; motif?: unknown; precision?: unknown; jours?: unknown } | null
  const { data: sigBrut } = await db.from('signalements').select('id, cible_type, cible_id, traite_le').eq('id', String(corps?.signalementId ?? '')).maybeSingle()
  const sig = sigBrut as { id: string; cible_type: string; cible_id: string; traite_le: string | null } | null
  if (!sig || !(CIBLES_SOCIALES as readonly string[]).includes(sig.cible_type)) return NextResponse.json({ error: 'INTROUVABLE' }, { status: 404 })
  if (sig.traite_le) return NextResponse.json({ error: 'DEJA_TRAITE' }, { status: 409 })
  const cible = sig.cible_type as CibleSociale
  const action = String(corps?.action ?? '')
  if (!(ACTIONS_PAR_CIBLE[cible] as readonly string[]).includes(action)) return NextResponse.json({ error: 'ACTION' }, { status: 400 })
  const motif = (MOTIFS_MODERATION as readonly string[]).includes(String(corps?.motif)) ? corps?.motif as MotifModeration : null
  if (action !== 'classer' && !motif) return NextResponse.json({ error: 'MOTIF' }, { status: 400 })
  const precision = typeof corps?.precision === 'string' ? corps.precision : null
  const jours = Math.min(365, Math.max(1, Math.round(Number(corps?.jours) || 30)))
  const finRestriction = new Date(Date.now() + jours * 86400000).toISOString()

  // Personne visée et autre partie, selon la cible
  let visee: string | null = null
  let autre: string | null = null
  if (cible === 'profil') visee = sig.cible_id
  else if (cible === 'felicitation') {
    const { data } = await db.from('felicitations').select('emetteur_id, destinataire_id').eq('id', sig.cible_id).maybeSingle()
    const f = data as { emetteur_id: string; destinataire_id: string } | null
    visee = f?.emetteur_id ?? null; autre = f?.destinataire_id ?? null
  } else if (cible === 'partage') {
    const { data } = await db.from('partages_ansanm').select('user_id').eq('id', sig.cible_id).maybeSingle()
    visee = (data as { user_id: string } | null)?.user_id ?? null
  } else {
    const { data } = await db.from('suivis_utilisateurs').select('suiveur_id, suivi_id').eq('id', sig.cible_id).maybeSingle()
    const s = data as { suiveur_id: string; suivi_id: string } | null
    visee = s?.suiveur_id ?? null; autre = s?.suivi_id ?? null
  }
  if (action !== 'classer' && !visee) return NextResponse.json({ error: 'CIBLE_DISPARUE' }, { status: 410 })

  const objet: ObjetModeration = cible === 'profil' ? 'profil_social' : cible
  let decision: DecisionModeration | null = null
  let duree: DureeModeration = { type: 'definitive' }

  if (visee) {
    switch (action) {
      case 'avertir':
        decision = 'averti'; duree = { type: 'correction' }
        break
      case 'restreindre':
        await db.from('profiles').update({ social_restreint_jusqu_au: finRestriction }).eq('id', visee)
        decision = 'restreint'; duree = { type: 'jusqua', date: finRestriction }
        break
      case 'supprimer_felicitations':
        await db.from('felicitations').delete().eq('emetteur_id', visee)
        decision = 'supprime'
        break
      case 'suspendre': {
        const { error } = await db.auth.admin.updateUserById(visee, { ban_duration: '876600h' })
        if (error) return NextResponse.json({ error: 'SUSPENSION' }, { status: 500 })
        decision = 'suspendu'
        break
      }
      case 'supprimer':
        if (cible === 'felicitation') await db.from('felicitations').delete().eq('id', sig.cible_id)
        else if (cible === 'partage') await db.from('partages_ansanm').update({ retire_le: new Date().toISOString(), retire_par_admin: true }).eq('id', sig.cible_id)
        else await db.from('suivis_utilisateurs').delete().eq('id', sig.cible_id)
        decision = 'supprime'
        break
      case 'supprimer_deux_sens':
        if (autre) await db.from('suivis_utilisateurs').delete()
          .or(`and(suiveur_id.eq.${visee},suivi_id.eq.${autre}),and(suiveur_id.eq.${autre},suivi_id.eq.${visee})`)
        decision = 'supprime'
        break
      case 'bloquer':
        if (autre) {
          await db.from('blocages_utilisateurs').upsert({ bloqueur_id: autre, bloque_id: visee, par_admin: true }, { onConflict: 'bloqueur_id,bloque_id' })
          await db.from('suivis_utilisateurs').delete()
            .or(`and(suiveur_id.eq.${visee},suivi_id.eq.${autre}),and(suiveur_id.eq.${autre},suivi_id.eq.${visee})`)
        }
        decision = 'bloque'
        break
    }
  }

  await db.from('signalements').update({
    statut: action === 'classer' ? 'maintenu' : 'retire', decision: action, traite_par: acces.userId, traite_le: new Date().toISOString(),
  }).eq('id', sig.id)

  if (decision && visee && motif) {
    const { data: p } = await db.from('profiles').select('nom').eq('id', visee).maybeSingle()
    await notifierDecisionModeration(db, {
      destinataire: visee, objet: decision === 'suspendu' ? 'compte' : objet, objetId: decision === 'suspendu' ? visee : sig.cible_id,
      decision, titreObjet: (p as { nom: string | null } | null)?.nom?.trim() || 'LOTBO',
      motif, precision, duree, acteur: acces.userId,
    })
  }
  return NextResponse.json({ ok: true })
}
