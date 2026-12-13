import { NextResponse } from 'next/server'
import { verifierAdmin, makeAdminClient } from '../../../../lib/adminAuth'
import { TYPES_CAMPAGNE, LANGUES_CAMPAGNE, CIBLAGES, creditComplet, adresseImageValide, type TexteLangues } from '../../../../lib/campagnesAnsanm'

// Campagnes Ansanm (n° 13) — administration : liste, création, modification, actions de tâche, suppression.

const ACTIONS = ['activer', 'desactiver', 'ignorer', 'programmer', 'rappeler', 'dupliquer'] as const
type Action = typeof ACTIONS[number]
const DATE = /^\d{4}-\d{2}-\d{2}$/

function textes(v: unknown, max: number): TexteLangues {
  const o = (v && typeof v === 'object' ? v : {}) as Record<string, unknown>
  const r: TexteLangues = {}
  for (const l of LANGUES_CAMPAGNE) {
    const t = typeof o[l] === 'string' ? (o[l] as string).trim().slice(0, max) : ''
    if (t) r[l] = t
  }
  return r
}
const texteOuNul = (v: unknown, max = 300) => (typeof v === 'string' && v.trim() ? v.trim().slice(0, max) : null)
const dateOuNul = (v: unknown) => (typeof v === 'string' && DATE.test(v) ? v : null)

/** Ciblage géographique : pays en codes ISO à 2 lettres, villes en texte. */
function ciblageDepuis(corps: Record<string, unknown>) {
  const ciblage = typeof corps.ciblage === 'string' && (CIBLAGES as readonly string[]).includes(corps.ciblage) ? corps.ciblage : 'monde'
  const liste = (v: unknown) => (Array.isArray(v) ? v : []).filter((x): x is string => typeof x === 'string')
  const pays = [...new Set(liste(corps.ciblage_pays).map(p => p.trim().toUpperCase()).filter(p => /^[A-Z]{2}$/.test(p)))].slice(0, 60)
  const villes = [...new Set(liste(corps.ciblage_villes).map(v => v.trim().slice(0, 80)).filter(Boolean))].slice(0, 60)
  return {
    ciblage,
    ciblage_pays: ciblage === 'monde_sauf' || ciblage === 'pays' ? pays : [],
    ciblage_villes: ciblage === 'villes' ? villes : [],
  }
}

/** Champs modifiables, nettoyés ; renvoie une erreur lisible si la campagne n'est pas valide. */
function champsDepuis(corps: Record<string, unknown>): { champs?: Record<string, unknown>; erreur?: string } {
  const type = typeof corps.type === 'string' && (TYPES_CAMPAGNE as readonly string[]).includes(corps.type) ? corps.type : null
  if (!type) return { erreur: 'TYPE' }
  const titre = textes(corps.titre, 120)
  if (!titre.fr) return { erreur: 'TITRE_FR' }
  const champs: Record<string, unknown> = {
    type, titre,
    description: textes(corps.description, 400),
    bouton: textes(corps.bouton, 40),
    image_url_wikimedia: texteOuNul(corps.image_url_wikimedia, 600),
    lien_source: texteOuNul(corps.lien_source, 600),
    credit_auteur: texteOuNul(corps.credit_auteur, 120),
    licence: texteOuNul(corps.licence, 60),
    lien: texteOuNul(corps.lien, 600),
    filtre_ville: texteOuNul(corps.filtre_ville, 120),
    filtre_categorie: texteOuNul(corps.filtre_categorie, 60),
    filtre_mot_cle: texteOuNul(corps.filtre_mot_cle, 80),
    ...ciblageDepuis(corps),
    sponsorise: corps.sponsorise === true,
    sponsor_nom: corps.sponsorise === true ? texteOuNul(corps.sponsor_nom, 80) : null,
    actif: corps.actif === true,
    date_debut: dateOuNul(corps.date_debut) ?? new Date().toISOString().slice(0, 10),
    date_fin: dateOuNul(corps.date_fin),
    ordre: Number.isFinite(Number(corps.ordre)) ? Math.round(Number(corps.ordre)) : 0,
  }
  if (!adresseImageValide(champs.image_url_wikimedia as string | null)) return { erreur: 'IMAGE' }
  if (!creditComplet(champs as { image_url_wikimedia: string | null; credit_auteur: string | null; licence: string | null; lien_source: string | null })) return { erreur: 'CREDIT' }
  if (champs.date_fin && (champs.date_fin as string) < (champs.date_debut as string)) return { erreur: 'DATES' }
  if ((champs.ciblage === 'monde_sauf' || champs.ciblage === 'pays') && (champs.ciblage_pays as string[]).length === 0) return { erreur: 'CIBLAGE' }
  if (champs.ciblage === 'villes' && (champs.ciblage_villes as string[]).length === 0) return { erreur: 'CIBLAGE' }
  if (champs.sponsorise && !champs.sponsor_nom) return { erreur: 'SPONSOR' }
  const lien = champs.lien as string | null
  if (lien && !/^(\/|https:\/\/)/.test(lien)) return { erreur: 'LIEN' }
  // Une campagne activée n'est plus une tâche
  if (champs.actif) { champs.a_traiter = false; champs.rappel_le = null }
  return { champs }
}

export async function GET(request: Request) {
  const acces = await verifierAdmin(request)
  if (!acces.ok) return NextResponse.json({ error: 'Non autorisé' }, { status: 401 })
  const db = makeAdminClient()
  const { data, error } = await db.from('ansanm_campagnes').select('*').order('created_at', { ascending: false }).limit(500)
  if (error) return NextResponse.json({ error: error.message }, { status: 500 })
  return NextResponse.json({ campagnes: data ?? [] })
}

export async function POST(request: Request) {
  const acces = await verifierAdmin(request)
  if (!acces.ok) return NextResponse.json({ error: 'Non autorisé' }, { status: 401 })
  let corps: Record<string, unknown>
  try { corps = (await request.json()) as Record<string, unknown> } catch { return NextResponse.json({ error: 'Corps invalide' }, { status: 400 }) }
  const { champs, erreur } = champsDepuis(corps)
  if (erreur) return NextResponse.json({ error: erreur }, { status: 400 })
  const db = makeAdminClient()
  const { data, error } = await db.from('ansanm_campagnes').insert({ ...champs, origine: 'manuelle' }).select('*').single()
  if (error) return NextResponse.json({ error: error.message }, { status: 500 })
  return NextResponse.json({ campagne: data })
}

export async function PATCH(request: Request) {
  const acces = await verifierAdmin(request)
  if (!acces.ok) return NextResponse.json({ error: 'Non autorisé' }, { status: 401 })
  let corps: Record<string, unknown>
  try { corps = (await request.json()) as Record<string, unknown> } catch { return NextResponse.json({ error: 'Corps invalide' }, { status: 400 }) }
  const id = typeof corps.id === 'string' ? corps.id : null
  if (!id) return NextResponse.json({ error: 'id requis' }, { status: 400 })
  const db = makeAdminClient()

  const action = typeof corps.action === 'string' && (ACTIONS as readonly string[]).includes(corps.action) ? corps.action as Action : null
  if (!action) {
    // Modification complète (formulaire)
    const { champs, erreur } = champsDepuis(corps)
    if (erreur) return NextResponse.json({ error: erreur }, { status: 400 })
    const { data, error } = await db.from('ansanm_campagnes').update(champs!).eq('id', id).select('*').single()
    if (error) return NextResponse.json({ error: error.message }, { status: 500 })
    return NextResponse.json({ campagne: data })
  }

  if (action === 'dupliquer') {
    const { data: c } = await db.from('ansanm_campagnes').select('*').eq('id', id).maybeSingle()
    if (!c) return NextResponse.json({ error: 'Introuvable' }, { status: 404 })
    const copie = { ...(c as Record<string, unknown>) }
    for (const k of ['id', 'created_at', 'updated_at', 'cle_auto', 'ignoree_le', 'rappel_le']) delete copie[k]
    const { data, error } = await db.from('ansanm_campagnes')
      .insert({ ...copie, actif: false, a_traiter: false, origine: 'manuelle' }).select('*').single()
    if (error) return NextResponse.json({ error: error.message }, { status: 500 })
    return NextResponse.json({ campagne: data })
  }

  let maj: Record<string, unknown>
  if (action === 'activer') maj = { actif: true, a_traiter: false, rappel_le: null, ignoree_le: null }
  else if (action === 'desactiver') maj = { actif: false }
  else if (action === 'ignorer') maj = { ignoree_le: new Date().toISOString(), a_traiter: false, actif: false, rappel_le: null }
  else if (action === 'programmer') {
    const debut = dateOuNul(corps.date_debut)
    if (!debut) return NextResponse.json({ error: 'DATES' }, { status: 400 })
    const fin = dateOuNul(corps.date_fin)
    if (fin && fin < debut) return NextResponse.json({ error: 'DATES' }, { status: 400 })
    maj = { actif: true, date_debut: debut, date_fin: fin, a_traiter: false, rappel_le: null, ignoree_le: null }
  } else {
    const rappel = dateOuNul(corps.rappel_le)
    if (!rappel) return NextResponse.json({ error: 'DATES' }, { status: 400 })
    maj = { rappel_le: rappel, a_traiter: true, actif: false }
  }
  const { data, error } = await db.from('ansanm_campagnes').update(maj).eq('id', id).select('*').single()
  if (error) {
    console.error(`[admin/campagnes] ${action} :`, error.message)
    return NextResponse.json({ error: error.message }, { status: 500 })
  }
  return NextResponse.json({ campagne: data })
}

export async function DELETE(request: Request) {
  const acces = await verifierAdmin(request)
  if (!acces.ok) return NextResponse.json({ error: 'Non autorisé' }, { status: 401 })
  const id = new URL(request.url).searchParams.get('id')
  if (!id) return NextResponse.json({ error: 'id requis' }, { status: 400 })
  const db = makeAdminClient()
  const { error } = await db.from('ansanm_campagnes').delete().eq('id', id)
  if (error) return NextResponse.json({ error: error.message }, { status: 500 })
  return NextResponse.json({ ok: true })
}
