import { NextResponse } from 'next/server'
import { createClient } from '@supabase/supabase-js'
import tzLookup from '@photostructure/tz-lookup'
import { normaliserVille } from '../../../../lib/normalisation'

function makeAdminClient() {
  return createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_ROLE_KEY!,
    { auth: { autoRefreshToken: false, persistSession: false } }
  )
}

type LigneEnCours = {
  ville: string | null
  pays: string | null
  latitude: number | null
  longitude: number | null
  fuseau_organisateur: string | null
}

/** Ville active du jour pour le bandeau « Tour du monde » (19 déc. 2026). */
export type VilleEnCours = { ville: string; nb: number; fuseau: string | null }

const NB_VILLES_RUBAN = 12

function fuseauValide(f: string | null): string | null {
  if (!f) return null
  try { new Intl.DateTimeFormat('en', { timeZone: f }); return f } catch { return null }
}

export async function GET() {
  const admin = makeAdminClient()

  const aujourdhui = new Date().toLocaleDateString('en-CA', { timeZone: 'America/Port-au-Prince' })
  const dateIl7j = new Date()
  dateIl7j.setDate(dateIl7j.getDate() - 7)
  const il7j = dateIl7j.toLocaleDateString('en-CA', { timeZone: 'America/Port-au-Prince' })

  // date_debut/date_fin sont des colonnes DATE (pas de composante heure) — "en cours" est donc
  // approximé par "événements du jour". Le plancher il7j évite qu'un vieil événement sans
  // date_fin (92% des cas) reste indéfiniment considéré comme actif.
  const { data, error } = await admin
    .from('evenements')
    .select('ville, pays, latitude, longitude, fuseau_organisateur')
    .eq('statut', 'approuve')
    .gte('date_debut', il7j)
    .lte('date_debut', aujourdhui)
    .or(`date_fin.gte.${aujourdhui},date_fin.is.null`)

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 })
  }

  const lignes = (data || []) as LigneEnCours[]
  const villes = new Set(lignes.map(e => e.ville?.trim().toLowerCase()).filter(Boolean))
  const pays = new Set(lignes.map(e => e.pays?.trim().toLowerCase()).filter(Boolean))

  // Ruban « Tour du monde » : villes les plus actives du jour, avec leur fuseau
  // (celui de l'organisateur, sinon déduit des coordonnées hors ligne).
  const parVille = new Map<string, { ville: string; nb: number; fuseau: string | null; lat: number | null; lng: number | null }>()
  for (const e of lignes) {
    const brut = e.ville?.trim()
    if (!brut) continue
    const nom = normaliserVille(brut)
    if (!nom) continue
    const cle = nom.toLowerCase()
    const v = parVille.get(cle) ?? { ville: nom, nb: 0, fuseau: null, lat: null, lng: null }
    v.nb++
    if (!v.fuseau) v.fuseau = fuseauValide(e.fuseau_organisateur)
    if (v.lat === null && typeof e.latitude === 'number' && typeof e.longitude === 'number') { v.lat = e.latitude; v.lng = e.longitude }
    parVille.set(cle, v)
  }
  const top: VilleEnCours[] = [...parVille.values()]
    .sort((a, b) => b.nb - a.nb || a.ville.localeCompare(b.ville))
    .slice(0, NB_VILLES_RUBAN)
    .map(v => {
      let fuseau = v.fuseau
      if (!fuseau && v.lat !== null && v.lng !== null) {
        try { fuseau = tzLookup(v.lat, v.lng) } catch { fuseau = null }
      }
      return { ville: v.ville, nb: v.nb, fuseau }
    })

  return NextResponse.json(
    { evenements_du_jour: lignes.length, villes: villes.size, pays: pays.size, top_villes: top },
    { headers: { 'Cache-Control': 'public, max-age=600' } }
  )
}
