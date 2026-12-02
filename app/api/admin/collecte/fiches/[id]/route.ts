import { NextResponse } from 'next/server'
import { makeAdminClient, verifierAdmin } from '../../../../../../lib/adminAuth'
import {
  CHAMPS_MODIFIABLES, COLONNES_FICHE, VERIF_DECES, etatFiche, geocoderFiche, marquerDecision, normaliserLieu,
  type ChampModifiable, type Fiche,
} from '../../../../../../lib/collecte/fiches'
import { masquerTexte } from '../../../../../../lib/collecte/masquage'

// Agent de collecte : corriger une fiche, ou décider (pas un doublon, écarter, décès vérifié).

type Action = 'pas_doublon' | 'ecarter' | 'deces_verifie'

export async function PATCH(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const acces = await verifierAdmin(request)
  if (!acces.ok) return NextResponse.json({ error: 'Non autorisé' }, { status: 401 })
  const { id } = await params
  const brut: unknown = await request.json().catch(() => null)
  if (typeof brut !== 'object' || brut === null) return NextResponse.json({ error: 'Requête invalide' }, { status: 400 })
  const corps = brut as { champs?: Record<string, unknown>; action?: Action }

  const admin = makeAdminClient()
  const { data } = await admin.from('collecte_evenements').select(COLONNES_FICHE).eq('id', id).maybeSingle()
  const fiche = data as Fiche | null
  if (!fiche) return NextResponse.json({ error: 'Introuvable' }, { status: 404 })
  if (fiche.statut === 'publie') return NextResponse.json({ error: 'Déjà publiée' }, { status: 409 })

  const maj: Record<string, unknown> = {}
  const sources = { ...fiche.champs_sources }
  let manquantsBase = [...fiche.champs_manquants]
  let statut = fiche.statut

  if (corps.action === 'ecarter') {
    await admin.from('collecte_evenements').update({ statut: 'ecarte' }).eq('id', id)
    await marquerDecision(admin, fiche.depot_id)
    return NextResponse.json({ success: true, statut: 'ecarte' })
  }
  if (corps.action === 'pas_doublon') { statut = 'a_completer'; maj.doublon_id = null; maj.similarite = null }
  if (corps.action === 'deces_verifie') manquantsBase = manquantsBase.filter(c => c !== VERIF_DECES)
  if (fiche.statut === 'ecarte') statut = 'a_completer'   // réintégrer une fiche écartée en la corrigeant

  const suivante: Fiche = { ...fiche, champs_manquants: manquantsBase, statut }
  for (const [cle, valeur] of Object.entries(corps.champs ?? {})) {
    if (!CHAMPS_MODIFIABLES.includes(cle as ChampModifiable)) continue
    let v: string | null = typeof valeur === 'string' && valeur.trim() ? valeur.trim().slice(0, 5000) : null
    if (v && (cle === 'date_debut' || cle === 'date_fin') && !/^\d{4}-\d{2}-\d{2}$/.test(v)) v = null
    if (v && cle === 'heure_debut' && !/^\d{2}:\d{2}$/.test(v)) v = null
    if (v && cle === 'prix' && v !== 'gratuit' && v !== 'payant') v = null
    if (v && cle === 'image_url' && !/^https:\/\//.test(v)) v = null
    if (v && (cle === 'description' || cle === 'titre' || cle === 'organisateur')) v = masquerTexte(v).texte
    ;(suivante as unknown as Record<string, unknown>)[cle] = v
    maj[cle] = v
    if (cle !== 'image_url') sources[cle] = { origine: 'admin' }
  }

  if ('ville' in maj || 'pays' in maj) {
    const lieu = normaliserLieu(suivante.ville, suivante.pays)
    suivante.ville = lieu.ville; suivante.pays = lieu.pays
    maj.ville = lieu.ville; maj.pays = lieu.pays
  }
  if ('ville' in maj || 'pays' in maj || 'lieu' in maj || suivante.latitude === null) {
    const point = await geocoderFiche(admin, suivante.lieu, suivante.ville, suivante.pays)
    suivante.latitude = point?.latitude ?? null
    suivante.longitude = point?.longitude ?? null
    maj.latitude = suivante.latitude; maj.longitude = suivante.longitude
    if (point) { sources.latitude = { origine: 'geocodage' }; sources.longitude = { origine: 'geocodage' } }
  }

  const etat = etatFiche(suivante)
  maj.statut = etat.statut
  maj.champs_manquants = etat.manquants
  maj.champs_sources = sources
  const { error } = await admin.from('collecte_evenements').update(maj).eq('id', id)
  if (error) return NextResponse.json({ error: 'Enregistrement impossible' }, { status: 500 })
  return NextResponse.json({ success: true, statut: etat.statut, manquants: etat.manquants })
}
