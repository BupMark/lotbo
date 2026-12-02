import { NextResponse } from 'next/server'
import { makeAdminClient, verifierUtilisateurConnecte } from '../../../../../lib/adminAuth'
import { roleGestion } from '../../../../../lib/organisation/droits'

// Espace de gestion : événements de l'organisation (tous statuts) par période.
const VUES = ['a_venir', 'en_cours', 'passes'] as const
type Vue = typeof VUES[number]
const PAR_PAGE = 50

export async function GET(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const acces = await verifierUtilisateurConnecte(request)
  if (!acces.ok || !acces.userId) return NextResponse.json({ error: 'Non connecté' }, { status: 401 })
  const { id } = await params
  const admin = makeAdminClient()
  if (!(await roleGestion(admin, id, acces.userId))) return NextResponse.json({ error: 'Non autorisé' }, { status: 403 })

  const url = new URL(request.url)
  const vue = (url.searchParams.get('vue') ?? 'a_venir') as Vue
  if (!VUES.includes(vue)) return NextResponse.json({ error: 'Vue inconnue' }, { status: 400 })
  const page = Math.max(0, Number(url.searchParams.get('page') ?? 0) || 0)
  const aujourdhui = new Date().toISOString().slice(0, 10)

  let q = admin.from('evenements')
    .select('id, titre, date_debut, date_fin, heure_debut, ville, lieu, image_url, statut, categorie')
    .eq('organisation_id', id).is('parent_id', null)
  if (vue === 'a_venir') q = q.gt('date_debut', aujourdhui).order('date_debut', { ascending: true })
  else if (vue === 'en_cours') q = q.lte('date_debut', aujourdhui).or(`date_fin.gte.${aujourdhui},and(date_fin.is.null,date_debut.eq.${aujourdhui})`).order('date_debut', { ascending: true })
  else q = q.lt('date_debut', aujourdhui).or(`date_fin.lt.${aujourdhui},date_fin.is.null`).order('date_debut', { ascending: false })

  const { data, error } = await q.range(page * PAR_PAGE, page * PAR_PAGE + PAR_PAGE - 1)
  if (error) return NextResponse.json({ error: 'Lecture impossible' }, { status: 500 })
  return NextResponse.json({ evenements: data ?? [], suite: (data ?? []).length === PAR_PAGE })
}
