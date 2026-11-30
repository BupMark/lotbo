import { NextResponse } from 'next/server'
import { verifierAdmin, makeAdminClient } from '../../../../lib/adminAuth'
import { imageCommons, photosActuelles, photoWikidata } from '../../../../lib/wikidataVille'
import {
  copierDepuisCommons, deposerImage, estHebergee, supprimerImage, TAILLE_MAX_PHOTO, TYPES_PHOTO,
} from '../../../../lib/photoVille'

// 30 nov. 2026 — Photos des villes hébergées chez LOTBO (bucket « villes »).
// GET            : état (hébergées / à rapatrier / manuelles)
// POST JSON      : { action: 'rapatrier' }                  → copie un lot de 10 photos Commons
//                  { action: 'verifier' }                   → villes dont la photo Wikidata a changé
//                  { action: 'commons', villes: [{ville,pays}] } → (re)charge la photo Wikidata (≤ 10)
//                  { action: 'lien_commons', ville, pays, lien } → photo Commons choisie (gardée comme « manuelle »)
// POST multipart : action=remplacer, ville, pays, fichier, auteur, licence, page? → photo manuelle

export const maxDuration = 60

interface LigneFiche {
  ville: string, pays: string, wikidata_id: string | null, image_url: string | null,
  image_source: string | null, image_commons: string | null
}

const LOT = 10

/** Nom de fichier Commons depuis un lien (page File:, Special:FilePath ou upload.wikimedia.org). */
function fichierDepuisLien(lien: string): string | null {
  let u: URL
  try { u = new URL(lien.trim()) } catch { return null }
  if (!/(^|\.)wikimedia\.org$|(^|\.)wikipedia\.org$/.test(u.hostname)) return null
  const chemin = decodeURIComponent(u.pathname)
  const page = chemin.match(/\/wiki\/(?:Special:FilePath|Spécial:Redirection\/file)\/(.+)$/i) ?? chemin.match(/\/wiki\/[^/:]+:(.+)$/)
  if (page) return page[1].replace(/_/g, ' ')
  const brut = chemin.match(/\/commons\/(?:thumb\/)?[0-9a-f]\/[0-9a-f]{2}\/([^/]+)/)
  return brut ? brut[1].replace(/_/g, ' ') : null
}

export async function GET(request: Request) {
  const acces = await verifierAdmin(request)
  if (!acces.ok) return NextResponse.json({ error: 'Non autorisé' }, { status: 401 })
  const admin = makeAdminClient()
  const { data, error } = await admin.from('villes_infos')
    .select('image_url, image_source').not('image_url', 'is', null).neq('statut', 'introuvable').limit(5000)
  if (error) return NextResponse.json({ error: error.message }, { status: 500 })
  const lignes = (data ?? []) as { image_url: string, image_source: string | null }[]
  return NextResponse.json({
    total: lignes.length,
    hebergees: lignes.filter(l => estHebergee(l.image_url)).length,
    aRapatrier: lignes.filter(l => !estHebergee(l.image_url) && l.image_source !== 'manuelle').length,
    manuelles: lignes.filter(l => l.image_source === 'manuelle').length,
  })
}

export async function POST(request: Request) {
  const acces = await verifierAdmin(request)
  if (!acces.ok) return NextResponse.json({ error: 'Non autorisé' }, { status: 401 })
  const admin = makeAdminClient()

  // ── Photo manuelle (multipart) ────────────────────────────────────────────
  if ((request.headers.get('content-type') ?? '').startsWith('multipart/form-data')) {
    const form = await request.formData()
    const ville = String(form.get('ville') ?? '').trim()
    const pays = String(form.get('pays') ?? '').trim()
    const auteur = String(form.get('auteur') ?? '').trim().slice(0, 80)
    const licence = String(form.get('licence') ?? '').trim().slice(0, 60)
    const page = String(form.get('page') ?? '').trim()
    const fichier = form.get('fichier')
    if (!ville || !pays || !auteur || !licence || !(fichier instanceof File)) {
      return NextResponse.json({ error: 'champs_manquants' }, { status: 400 })
    }
    if (!TYPES_PHOTO[fichier.type]) return NextResponse.json({ error: 'type' }, { status: 400 })
    if (fichier.size > TAILLE_MAX_PHOTO) return NextResponse.json({ error: 'taille' }, { status: 400 })
    if (page && !/^https:\/\/\S+$/.test(page)) return NextResponse.json({ error: 'lien' }, { status: 400 })

    const { data: ancien } = await admin.from('villes_infos').select('image_url')
      .eq('ville', ville).eq('pays', pays).maybeSingle()
    if (!ancien) return NextResponse.json({ error: 'fiche_introuvable' }, { status: 404 })

    const url = await deposerImage(admin, ville, pays, await fichier.arrayBuffer(), fichier.type)
    if (!url) return NextResponse.json({ error: 'depot' }, { status: 500 })
    const { error } = await admin.from('villes_infos').update({
      image_url: url, image_source: 'manuelle', image_commons: null,
      image_auteur: auteur, image_licence: licence, image_page: page || null,
    }).eq('ville', ville).eq('pays', pays)
    if (error) { await supprimerImage(admin, url); return NextResponse.json({ error: error.message }, { status: 500 }) }
    await supprimerImage(admin, (ancien as { image_url: string | null }).image_url)
    return NextResponse.json({ ok: true, image_url: url })
  }

  const corps = await request.json().catch(() => ({})) as {
    action?: string, villes?: { ville: string, pays: string }[], ville?: string, pays?: string, lien?: string
  }

  // ── Photo Commons choisie par lien ────────────────────────────────────────
  if (corps.action === 'lien_commons') {
    const fichier = corps.lien ? fichierDepuisLien(corps.lien) : null
    if (!corps.ville || !corps.pays || !fichier) return NextResponse.json({ error: 'lien_commons' }, { status: 400 })
    const { data: ancien } = await admin.from('villes_infos').select('image_url')
      .eq('ville', corps.ville).eq('pays', corps.pays).maybeSingle()
    if (!ancien) return NextResponse.json({ error: 'fiche_introuvable' }, { status: 404 })
    const photo = await imageCommons(fichier)
    if (!photo?.url) return NextResponse.json({ error: 'lien_commons' }, { status: 400 })
    const url = await copierDepuisCommons(admin, corps.ville, corps.pays, photo.url)
    if (!url) return NextResponse.json({ error: 'lien_commons' }, { status: 400 })
    const { error } = await admin.from('villes_infos').update({
      image_url: url, image_source: 'manuelle', image_commons: photo.url,
      image_page: photo.page, image_auteur: photo.auteur, image_licence: photo.licence,
    }).eq('ville', corps.ville).eq('pays', corps.pays)
    if (error) { await supprimerImage(admin, url); return NextResponse.json({ error: error.message }, { status: 500 }) }
    await supprimerImage(admin, (ancien as { image_url: string | null }).image_url)
    return NextResponse.json({ ok: true, image_url: url })
  }

  // ── Rapatrier un lot de photos Commons ────────────────────────────────────
  if (corps.action === 'rapatrier') {
    const { data, error } = await admin.from('villes_infos')
      .select('ville, pays, wikidata_id, image_url, image_source, image_commons')
      .not('image_url', 'is', null).neq('statut', 'introuvable')
      .or('image_source.is.null,image_source.eq.commons')
      .not('image_url', 'like', '%/storage/v1/object/public/villes/%')
      .order('ville').limit(LOT)
    if (error) return NextResponse.json({ error: error.message }, { status: 500 })
    const echecs: string[] = []
    let faites = 0
    for (const f of (data ?? []) as LigneFiche[]) {
      const source = f.image_commons ?? f.image_url
      const url = source ? await copierDepuisCommons(admin, f.ville, f.pays, source) : null
      if (!url) { echecs.push(f.ville); continue }
      const { error: e } = await admin.from('villes_infos')
        .update({ image_url: url, image_source: 'commons', image_commons: source })
        .eq('ville', f.ville).eq('pays', f.pays)
      if (e) { await supprimerImage(admin, url); echecs.push(f.ville) } else faites++
    }
    return NextResponse.json({ faites, echecs, traitees: (data ?? []).length })
  }

  // ── Repérer les villes dont la photo Wikidata a changé ────────────────────
  if (corps.action === 'verifier') {
    const { data, error } = await admin.from('villes_infos')
      .select('ville, pays, wikidata_id, image_url, image_source, image_commons')
      .not('wikidata_id', 'is', null).neq('statut', 'introuvable')
      .or('image_source.is.null,image_source.eq.commons').limit(5000)
    if (error) return NextResponse.json({ error: error.message }, { status: 500 })
    const fiches = (data ?? []) as LigneFiche[]
    const actuelles = await photosActuelles(Array.from(new Set(fiches.map(f => f.wikidata_id!))))
    const changees = fiches
      .filter(f => f.wikidata_id! in actuelles)
      .filter(f => {
        const maintenant = actuelles[f.wikidata_id!]
        // Nouvelle photo, ou photo ajoutée à une fiche qui n'en avait pas
        return maintenant !== null && maintenant !== (f.image_commons ?? f.image_url)
      })
      .map(f => ({ ville: f.ville, pays: f.pays }))
    return NextResponse.json({ changees, verifiees: fiches.length })
  }

  // ── (Re)charger la photo Wikidata de villes précises ──────────────────────
  if (corps.action === 'commons') {
    const cibles = (corps.villes ?? []).filter(v => v?.ville && v?.pays).slice(0, LOT)
    const resultats: { ville: string, pays: string, ok: boolean, raison?: string }[] = []
    for (const c of cibles) {
      const { data } = await admin.from('villes_infos')
        .select('ville, pays, wikidata_id, image_url, image_source, image_commons')
        .eq('ville', c.ville).eq('pays', c.pays).maybeSingle()
      const f = data as LigneFiche | null
      if (!f?.wikidata_id) { resultats.push({ ...c, ok: false, raison: 'sans_wikidata' }); continue }
      const photo = await photoWikidata(f.wikidata_id)
      if (!photo?.url) { resultats.push({ ...c, ok: false, raison: 'sans_photo' }); continue }
      const url = await copierDepuisCommons(admin, c.ville, c.pays, photo.url)
      if (!url) { resultats.push({ ...c, ok: false, raison: 'telechargement' }); continue }
      const { error } = await admin.from('villes_infos').update({
        image_url: url, image_source: 'commons', image_commons: photo.url,
        image_page: photo.page, image_auteur: photo.auteur, image_licence: photo.licence,
      }).eq('ville', c.ville).eq('pays', c.pays)
      if (error) { await supprimerImage(admin, url); resultats.push({ ...c, ok: false, raison: 'enregistrement' }); continue }
      await supprimerImage(admin, f.image_url)
      resultats.push({ ...c, ok: true })
    }
    return NextResponse.json({ resultats })
  }

  return NextResponse.json({ error: 'action_inconnue' }, { status: 400 })
}
