import { NextResponse } from 'next/server'
import { makeAdminClient, verifierAdmin } from '../../../../../lib/adminAuth'
import { COLONNES_FICHE } from '../../../../../lib/collecte/fiches'

// Agent de collecte : fiches d'une vue (Prêts, À compléter, Doublons, Publiés) ou dépôts en échec, et compteurs.

const VUES_FICHES = ['pret', 'a_completer', 'doublon', 'publie'] as const
type VueFiches = typeof VUES_FICHES[number]

export async function GET(request: Request) {
  const acces = await verifierAdmin(request)
  if (!acces.ok) return NextResponse.json({ error: 'Non autorisé' }, { status: 401 })
  const admin = makeAdminClient()
  const vue = new URL(request.url).searchParams.get('vue') ?? 'pret'

  const compter = async (statut: string, table: 'collecte_evenements' | 'collecte_depots') =>
    (await admin.from(table).select('id', { count: 'exact', head: true }).eq('statut', statut)).count ?? 0
  const [pret, a_completer, doublon, publie, echec] = await Promise.all([
    compter('pret', 'collecte_evenements'), compter('a_completer', 'collecte_evenements'),
    compter('doublon', 'collecte_evenements'), compter('publie', 'collecte_evenements'),
    compter('echec', 'collecte_depots'),
  ])
  const compteurs = { pret, a_completer, doublon, publie, echec }

  if (vue === 'echec') {
    const { data } = await admin.from('collecte_depots')
      .select('id, type, fichier_nom, domaine, raison, essais, fichier_chemin, fichier_supprime_le, cree_le')
      .eq('statut', 'echec').order('cree_le', { ascending: false }).limit(200)
    const echecs = (data ?? []).map(d => ({
      id: d.id, type: d.type, nom: d.fichier_nom ?? d.domaine, raison: d.raison, cree_le: d.cree_le,
      reessayable: (d.type === 'image' || d.type === 'pdf') && !!d.fichier_chemin && !d.fichier_supprime_le,
    }))
    return NextResponse.json({ compteurs, echecs })
  }

  if (!VUES_FICHES.includes(vue as VueFiches)) return NextResponse.json({ error: 'Vue inconnue' }, { status: 400 })
  const { data, error } = await admin.from('collecte_evenements')
    .select(`${COLONNES_FICHE}, depot:collecte_depots(type, fichier_nom, fichier_chemin, fichier_supprime_le)`)
    .eq('statut', vue)
    .order(vue === 'publie' ? 'publie_le' : 'cree_le', { ascending: false })
    .limit(200)
  if (error) return NextResponse.json({ error: 'Lecture impossible' }, { status: 500 })

  // Événements existants des doublons
  const idsDoublons = (data ?? []).map(f => f.doublon_id).filter((v): v is string => !!v)
  const existants: Record<string, { id: string; titre: string; date: string | null; ville: string | null; lieu: string | null }> = {}
  if (idsDoublons.length) {
    const { data: evs } = await admin.from('evenements').select('id, titre, date, ville, lieu').in('id', idsDoublons).limit(200)
    for (const e of evs ?? []) existants[e.id as string] = e as typeof existants[string]
  }

  const fiches = (data ?? []).map(f => {
    const depotBrut: unknown = (f as { depot?: unknown }).depot
    const depot = (Array.isArray(depotBrut) ? depotBrut[0] : depotBrut) as { type: string; fichier_nom: string | null; fichier_chemin: string | null; fichier_supprime_le: string | null } | null
    const { depot: _ignore, ...reste } = f as Record<string, unknown>
    void _ignore
    return {
      ...reste,
      depot_type: depot?.type ?? null,
      depot_nom: depot?.fichier_nom ?? null,
      affiche_disponible: !!depot?.fichier_chemin && !depot?.fichier_supprime_le,
      existant: f.doublon_id ? existants[f.doublon_id as string] ?? null : null,
    }
  })
  return NextResponse.json({ compteurs, fiches })
}
