import { NextResponse } from 'next/server'
import { makeAdminClient, verifierUtilisateurConnecte } from '../../../../lib/adminAuth'
import { fonctionnaliteVisible } from '../../../../lib/fonctionnalites'
import { acteurs } from '../../../../lib/social'
import { FILTRE_EVENEMENT_PUBLIC } from '../../../../lib/visibilite'
import { verifiesParmi } from '../../../../lib/compteVerifie'

// « À suivre près de toi » (fil Ansanm, maquette validée le 12 déc. 2026).
// GET ?ville=Jacmel → { membres, organisations }
// - membres : seulement si le social est ouvert pour la personne ; profils publics qui acceptent les abonnés
//   et apparaissent dans Ansanm, choisis d'après les événements qu'ils ont publiés dans la ville
//   (jamais d'après leur position). Exclus : moi, les personnes déjà suivies, les blocages dans un sens ou l'autre.
// - organisations : celles de la ville que je ne suis pas encore.

const MAX = 4

export interface SuggestionMembre { id: string; nom: string; photo_url: string | null; nb_evenements: number; verifie: boolean }
export interface SuggestionOrganisation { id: string; slug: string; nom: string; logo_url: string | null; verified: boolean }

export async function GET(request: Request) {
  const acces = await verifierUtilisateurConnecte(request)
  if (!acces.ok || !acces.userId) return NextResponse.json({ error: 'CONNEXION' }, { status: 401 })
  const userId = acces.userId
  const ville = (new URL(request.url).searchParams.get('ville') ?? '').trim().slice(0, 80)
  if (!ville) return NextResponse.json({ membres: [], organisations: [] })
  const db = makeAdminClient()
  const motif = ville.replace(/[%_\\]/g, '')

  const [{ visible }, { data: orgs }, { data: mesOrgs }] = await Promise.all([
    fonctionnaliteVisible(db, 'social_leger', userId),
    db.from('organisations').select('id, slug, nom, logo_url, verified').ilike('ville', motif).limit(20),
    db.from('organisation_membres').select('org_id').eq('user_id', userId).limit(2000),
  ])
  const dejaOrgs = new Set(((mesOrgs ?? []) as { org_id: string }[]).map(o => o.org_id))
  const organisations: SuggestionOrganisation[] = ((orgs ?? []) as { id: string; slug: string; nom: string; logo_url: string | null; verified: boolean | null }[])
    .filter(o => !dejaOrgs.has(o.id) && o.slug)
    .slice(0, MAX)
    .map(o => ({ id: o.id, slug: o.slug, nom: o.nom, logo_url: o.logo_url, verified: !!o.verified }))

  let membres: SuggestionMembre[] = []
  if (visible) {
    const [{ data: evs }, { data: suivis }, { data: blocs }] = await Promise.all([
      db.from('evenements').select('user_id').ilike('ville', motif).eq('statut', 'approuve').or(FILTRE_EVENEMENT_PUBLIC).not('user_id', 'is', null)
        .order('created_at', { ascending: false }).limit(1000),
      db.from('suivis_utilisateurs').select('suivi_id').eq('suiveur_id', userId).limit(1000),
      db.from('blocages_utilisateurs').select('bloqueur_id, bloque_id').or(`bloqueur_id.eq.${userId},bloque_id.eq.${userId}`).limit(1000),
    ])
    const exclus = new Set<string>([userId, ...((suivis ?? []) as { suivi_id: string }[]).map(s => s.suivi_id)])
    for (const b of (blocs ?? []) as { bloqueur_id: string; bloque_id: string }[]) { exclus.add(b.bloqueur_id); exclus.add(b.bloque_id) }
    const nb = new Map<string, number>()
    for (const e of (evs ?? []) as { user_id: string }[]) if (!exclus.has(e.user_id)) nb.set(e.user_id, (nb.get(e.user_id) ?? 0) + 1)
    const candidats = [...nb.entries()].sort((a, b) => b[1] - a[1]).slice(0, 30).map(([id]) => id)
    if (candidats.length) {
      const { data: profs } = await db.from('profiles').select('id, visible_ansanm, profil_prive, autoriser_abonnes, social_restreint_jusqu_au').in('id', candidats)
      const maintenant = Date.now()
      const ok = new Set(((profs ?? []) as { id: string; visible_ansanm: boolean | null; profil_prive: boolean | null; autoriser_abonnes: boolean | null; social_restreint_jusqu_au: string | null }[])
        .filter(p => p.visible_ansanm !== false && !p.profil_prive && p.autoriser_abonnes !== false
          && !(p.social_restreint_jusqu_au && new Date(p.social_restreint_jusqu_au).getTime() > maintenant))
        .map(p => p.id))
      const retenus = candidats.filter(id => ok.has(id)).slice(0, MAX)
      const [noms, verifies] = await Promise.all([acteurs(db, retenus), verifiesParmi(db, retenus, userId)])
      membres = retenus.map(id => noms.get(id)).filter((a): a is NonNullable<typeof a> => !!a && !!a.nom)
        .map(a => ({ id: a.id, nom: a.nom, photo_url: a.photo_url, nb_evenements: nb.get(a.id) ?? 0, verifie: verifies.has(a.id) }))
    }
  }

  return NextResponse.json({ membres, organisations }, { headers: { 'Cache-Control': 'private, no-store' } })
}
