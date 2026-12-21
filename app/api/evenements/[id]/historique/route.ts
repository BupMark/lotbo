import { NextResponse } from 'next/server'
import { createClient } from '@supabase/supabase-js'
import type { NextRequest } from 'next/server'
import { resoudreIdEvenement } from '../../../../../lib/lienEvenement'

// Historique des modifications d'un événement (onglet « Historique », 21 déc. 2026).
// Réservé aux membres connectés (décision du fondateur, 20 déc. au soir) : jeton exigé.
// Lecture par le serveur (clé service) : la table evenements_historique n'est pas
// lisible depuis le navigateur. On vérifie ici que l'événement est public et approuvé,
// et on ajoute le nom des auteurs (profiles n'est pas lisible par les visiteurs).

const LIMITE = 300

function makeAdminClient() {
  return createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_ROLE_KEY!,
    { auth: { autoRefreshToken: false, persistSession: false } }
  )
}

type OrigineHistorique = 'membre' | 'equipe' | 'proposition' | 'automatique'

export interface ChangementHistorique {
  champ: string
  avant: unknown
  apres: unknown
}

export interface EntreeHistorique {
  id: string
  date: string
  type: 'creation' | 'modification'
  origine: OrigineHistorique
  auteur: string | null
  source: string | null
  changements: ChangementHistorique[]
}

export interface ReponseHistorique {
  evenement: { id: string; titre: string }
  entrees: EntreeHistorique[]
}

interface LigneHistorique {
  id: number
  cree_le: string
  auteur_id: string | null
  origine: string
  avant: Record<string, unknown> | null
  apres: Record<string, unknown> | null
}

interface LigneProfil { id: string; nom: string | null; role: string | null }

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id: segment } = await params
  const admin = makeAdminClient()

  try {
    const authHeader = request.headers.get('authorization')
    const token = authHeader?.startsWith('Bearer ') ? authHeader.slice(7) : null
    if (!token) return NextResponse.json({ error: 'Connexion requise' }, { status: 401 })
    const { data: membre } = await admin.auth.getUser(token)
    if (!membre.user) return NextResponse.json({ error: 'Connexion requise' }, { status: 401 })

    const id = await resoudreIdEvenement(admin, segment)
    if (!id) return NextResponse.json({ error: 'Introuvable' }, { status: 404 })

    const { data: ev, error: evErr } = await admin
      .from('evenements')
      .select('id, titre, created_at, user_id, source, statut, visibilite')
      .eq('id', id)
      .maybeSingle()
    if (evErr) throw evErr
    // Même règle que la page : seulement les événements approuvés et publics
    if (!ev || ev.statut !== 'approuve' || (ev.visibilite && ev.visibilite !== 'public')) {
      return NextResponse.json({ error: 'Introuvable' }, { status: 404 })
    }

    // Table absente (SQL pas encore exécuté) : on affiche seulement la création
    const { data: lignesBrutes, error: histErr } = await admin
      .from('evenements_historique')
      .select('id, cree_le, auteur_id, origine, avant, apres')
      .eq('evenement_id', id)
      .order('cree_le', { ascending: false })
      .limit(LIMITE)
    const lignes: LigneHistorique[] = histErr ? [] : (lignesBrutes ?? []) as LigneHistorique[]

    const ids = Array.from(new Set(
      [ev.user_id as string | null, ...lignes.map(l => l.auteur_id)].filter((x): x is string => !!x)
    ))
    const profils = new Map<string, LigneProfil>()
    if (ids.length > 0) {
      const { data: profs } = await admin.from('profiles').select('id, nom, role').in('id', ids)
      for (const p of (profs ?? []) as LigneProfil[]) profils.set(p.id, p)
    }

    const entrees: EntreeHistorique[] = lignes.map(l => {
      const profil = l.auteur_id ? profils.get(l.auteur_id) : undefined
      const avant = l.avant ?? {}
      const apres = l.apres ?? {}
      const champs = Array.from(new Set([...Object.keys(avant), ...Object.keys(apres)]))
      let origine: OrigineHistorique
      if (l.origine === 'proposition') origine = 'proposition'
      else if (l.auteur_id) origine = profil?.role === 'admin' ? 'equipe' : 'membre'
      else if (l.origine === 'sql_editor') origine = 'equipe'
      else origine = 'automatique'
      return {
        id: String(l.id),
        date: l.cree_le,
        type: 'modification',
        origine,
        auteur: profil?.nom?.trim() || null,
        source: null,
        changements: champs.map(champ => ({ champ, avant: avant[champ] ?? null, apres: apres[champ] ?? null })),
      }
    })

    // La création de la fiche ferme la liste (sauf si on a atteint la limite)
    if (lignes.length < LIMITE) {
      const createur = ev.user_id ? profils.get(ev.user_id as string) : undefined
      entrees.push({
        id: 'creation',
        date: ev.created_at as string,
        type: 'creation',
        origine: ev.user_id ? (createur?.role === 'admin' ? 'equipe' : 'membre') : 'automatique',
        auteur: createur?.nom?.trim() || null,
        source: ev.user_id ? null : ((ev.source as string | null) || null),
        changements: [],
      })
    }

    const corps: ReponseHistorique = { evenement: { id: ev.id as string, titre: (ev.titre as string | null) ?? '' }, entrees }
    return NextResponse.json(corps, { headers: { 'Cache-Control': 'private, no-store' } })
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Erreur inconnue'
    return NextResponse.json({ error: message }, { status: 500 })
  }
}
