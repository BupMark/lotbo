import { NextResponse } from 'next/server'
import { createClient, type SupabaseClient } from '@supabase/supabase-js'
import tzLookup from '@photostructure/tz-lookup'
import { verifierDoublon } from '../../../../lib/deduplication'
import { geocode } from '../../../../lib/geocodage'
import { fonctionnaliteActive } from '../../../../lib/fonctionnalites'
import { chargerSourceIdsExistants } from '../../../../lib/collecte/sourceIdsExistants'
import {
  CENTRES_VILLES, COLONNES_LIGNE_MOKILI, SITE_MOKILIEVENT, SOURCE_MOKILIEVENT,
  changementsDe, extraireSlugs, lienFiche, lireFiche, slugDepuisSourceId, sourceIdMokili,
  type Changements, type FicheMokili, type LigneMokili,
} from '../../../../lib/collecte/mokilievent'

/**
 * CRON — Événements publics de MokiliEvent (partenariat, pilote de 3 mois)
 * Toutes les 6 h (.github/workflows/import-mokilievent.yml) :
 *  1. ajoute les nouveaux événements du plan du site ;
 *  2. relit chaque événement déjà référencé et à venir : corrections, annulation, report ;
 *  3. met hors ligne un événement supprimé chez MokiliEvent (404 ET absent du plan du site).
 * Un événement retiré ou mis hors ligne dans LOTBO n'est ni modifié ni réimporté.
 *
 * Tant que l'interrupteur « import_mokilievent » est fermé (Admin › Paramètres ›
 * Fonctionnalités), ou avec ?essai=1, rien n'est écrit : la réponse dit ce qui serait fait.
 */

export const dynamic = 'force-dynamic'
export const maxDuration = 60

const HEADERS = { 'User-Agent': 'LOTBO/1.0 (+https://lotbo.app)', 'Accept-Language': 'fr' }
const BUDGET_MS = 42_000
const PAUSE_MS = 300
const RAYON_VILLE_KM = 60

type Page = { etat: 'lue'; html: string } | { etat: 'introuvable' } | { etat: 'erreur'; detail: string }
interface Point { latitude: number; longitude: number }
interface Action { slug: string; action: string; detail?: unknown }

async function lirePage(url: string): Promise<Page> {
  try {
    const res = await fetch(url, { headers: HEADERS, cache: 'no-store', signal: AbortSignal.timeout(12_000) })
    if (res.status === 404 || res.status === 410) return { etat: 'introuvable' }
    if (!res.ok) return { etat: 'erreur', detail: `HTTP ${res.status}` }
    return { etat: 'lue', html: await res.text() }
  } catch (e) {
    return { etat: 'erreur', detail: e instanceof Error ? e.name : 'réseau' }
  }
}

function distanceKm(a: Point, b: Point): number {
  const rad = Math.PI / 180
  const x = (b.longitude - a.longitude) * rad * Math.cos(((a.latitude + b.latitude) / 2) * rad)
  return Math.hypot(x, (b.latitude - a.latitude) * rad) * 6371
}

async function situer(db: SupabaseClient, f: FicheMokili): Promise<Point | null> {
  if (!f.pays || !f.codePays) return null
  const centre = CENTRES_VILLES[f.ville] ?? null
  const point = await geocode(db, `${f.lieu}, ${f.ville}`, f.ville, f.codePays, f.pays)
  if (!centre) return point
  return point && distanceKm(point, centre) <= RAYON_VILLE_KM ? point : centre
}

function fuseauDe(p: Point): string | null {
  try { return tzLookup(p.latitude, p.longitude) } catch { return null }
}

export async function GET(request: Request) {
  const debut = Date.now()
  const secret = request.headers.get('x-internal-secret')
  if (!process.env.INTERNAL_API_SECRET || secret !== process.env.INTERNAL_API_SECRET) {
    return NextResponse.json({ error: 'Non autorisé' }, { status: 401 })
  }

  const db = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!)
  const actif = await fonctionnaliteActive(db, 'import_mokilievent')
  const essai = !actif || new URL(request.url).searchParams.get('essai') === '1'

  const plan = await lirePage(`${SITE_MOKILIEVENT}/sitemap.xml`)
  const slugsPlan = plan.etat === 'lue' ? extraireSlugs(plan.html) : []
  if (plan.etat !== 'lue') {
    return NextResponse.json({ error: 'Plan du site MokiliEvent illisible', detail: plan }, { status: 502 })
  }

  const aujourdHui = new Date().toISOString().slice(0, 10)
  const compteurs = { ajoutes: 0, corriges: 0, annules: 0, hors_ligne: 0, inchanges: 0, a_reviser: 0, doublons: 0, passes: 0, ignores: 0, illisibles: 0, erreurs: 0 }
  const actions: Action[] = []
  const noter = (slug: string, action: string, detail?: unknown) => { actions.push({ slug, action, ...(detail === undefined ? {} : { detail }) }) }

  try {
    const [connus, enRevision, { data: bloques, error: erreurBloques }, { data: lignes, error: erreurLignes }] = await Promise.all([
      chargerSourceIdsExistants(db, 'evenements', SOURCE_MOKILIEVENT),
      chargerSourceIdsExistants(db, 'revision_geolocalisation', SOURCE_MOKILIEVENT),
      db.from('suppression_sources_bloquees').select('source_id').eq('source', SOURCE_MOKILIEVENT).limit(1000),
      // À venir ou en cours, plus ceux du plan du site (un événement récurrent change de date)
      db.from('evenements').select(COLONNES_LIGNE_MOKILI).eq('source', SOURCE_MOKILIEVENT).eq('statut', 'approuve')
        .or([`date.gte.${aujourdHui}`, `date_fin.gte.${aujourdHui}`,
          ...(slugsPlan.length > 0 ? [`source_id.in.(${slugsPlan.map(sourceIdMokili).join(',')})`] : [])].join(','))
        .limit(1000),
    ])
    // Sans ces deux listes, on pourrait republier un événement dont le retrait a été demandé
    if (erreurBloques || erreurLignes) throw new Error((erreurBloques ?? erreurLignes)?.message)

    const interdits = new Set(((bloques ?? []) as { source_id: string }[]).map(b => b.source_id))
    const suivis = new Map(((lignes ?? []) as unknown as LigneMokili[]).map(l => [slugDepuisSourceId(l.source_id), l]))
    // Les événements déjà référencés passent d'abord : une annulation compte plus qu'un ajout
    const slugs = [...new Set([...suivis.keys(), ...slugsPlan])]
    let restants = slugs.length

    for (const slug of slugs) {
      if (Date.now() - debut > BUDGET_MS) break
      restants--
      const sourceId = sourceIdMokili(slug)
      const ligne = suivis.get(slug)
      if (!ligne && (connus.has(sourceId) || enRevision.has(sourceId) || interdits.has(sourceId))) {
        compteurs.ignores++
        continue
      }

      const page = await lirePage(lienFiche(slug))
      await new Promise(r => setTimeout(r, PAUSE_MS))

      if (page.etat === 'introuvable' && ligne && !slugsPlan.includes(slug)) {
        noter(slug, 'hors_ligne')
        const { error } = essai ? { error: null } : await db.from('evenements').update({ statut: 'hors_ligne' }).eq('id', ligne.id)
        if (error) { compteurs.erreurs++; noter(slug, 'erreur', error.message) } else compteurs.hors_ligne++
        continue
      }
      const fiche = page.etat === 'lue' ? lireFiche(page.html, slug) : null
      if (!fiche) {
        compteurs.illisibles++
        noter(slug, 'illisible', page.etat === 'erreur' ? page.detail : page.etat)
        continue
      }

      // ── Déjà référencé : corrections ──
      if (ligne) {
        const changements: Changements & Partial<Point> = changementsDe(ligne, fiche, new Date().toISOString())
        if (changements.lieu !== undefined || changements.ville !== undefined) {
          const point = await situer(db, fiche)
          if (point) Object.assign(changements, point)
        }
        if (Object.keys(changements).length === 0) { compteurs.inchanges++; continue }
        noter(slug, changements.annule_at ? 'annule' : 'corrige', changements)
        const { error } = essai ? { error: null } : await db.from('evenements').update(changements).eq('id', ligne.id)
        if (error) { compteurs.erreurs++; noter(slug, 'erreur', error.message) }
        else if (changements.annule_at) compteurs.annules++
        else compteurs.corriges++
        continue
      }

      // ── Nouveau ──
      if (fiche.etat !== 'prevu' || fiche.en_ligne || (fiche.date_fin ?? fiche.date_debut) < aujourdHui) {
        compteurs.passes++
        noter(slug, 'non_retenu', fiche.etat !== 'prevu' ? fiche.etat : fiche.en_ligne ? 'en ligne' : 'passé')
        continue
      }

      const point = await situer(db, fiche)
      if (!point) {
        noter(slug, 'a_reviser', { lieu: fiche.lieu, ville: fiche.ville, pays: fiche.pays })
        const { error } = essai ? { error: null } : await db.from('revision_geolocalisation').insert([{
          source: SOURCE_MOKILIEVENT,
          source_id: sourceId,
          titre: fiche.titre,
          ville_brute: fiche.ville,
          adresse_brute: fiche.lieu,
          lien_source: fiche.lien,
          date_expiration: fiche.date_fin ?? fiche.date_debut,
          donnees_evenement: {
            titre: fiche.titre, description: fiche.description, image_url: fiche.image_url,
            date_debut: fiche.date_debut, date_fin: fiche.date_fin, heure_debut: fiche.heure_debut,
            categorie: fiche.categorie, organisateur: fiche.organisateur, prix: fiche.prix,
            acces: 'public', lien: fiche.lien, venue_name: fiche.lieu,
          },
          pays_brut: fiche.pays,
          code_pays: fiche.codePays,
        }])
        if (error) { compteurs.erreurs++; noter(slug, 'erreur', error.message) } else compteurs.a_reviser++
        continue
      }

      const dedup = await verifierDoublon(db, {
        titre: fiche.titre, date: fiche.date_debut, latitude: point.latitude, longitude: point.longitude, source_id: sourceId,
      })
      // Deux fiches MokiliEvent proches sont deux événements (ou une fiche recréée) : on garde
      if (dedup.estDoublon && dedup.doublon_source !== SOURCE_MOKILIEVENT) {
        compteurs.doublons++
        noter(slug, 'doublon', { id: dedup.doublon_id, source: dedup.doublon_source })
        continue
      }

      const nouvelle = {
        titre: fiche.titre, description: fiche.description, image_url: fiche.image_url,
        lieu: fiche.lieu, ville: fiche.ville, pays: fiche.pays,
        latitude: point.latitude, longitude: point.longitude,
        date: fiche.date_debut, date_debut: fiche.date_debut, date_fin: fiche.date_fin,
        heure_debut: fiche.heure_debut, heure_fin: fiche.heure_fin, fuseau_organisateur: fuseauDe(point),
        categorie: fiche.categorie, organisateur: fiche.organisateur, prix: fiche.prix,
        acces: 'public', statut: 'approuve', visibilite: 'public',
        source: SOURCE_MOKILIEVENT, source_id: sourceId, lien: fiche.lien,
      }
      noter(slug, 'ajoute', nouvelle)
      const { error } = essai ? { error: null } : await db.from('evenements').insert([nouvelle])
      if (error) { compteurs.erreurs++; noter(slug, 'erreur', error.message) } else compteurs.ajoutes++
    }

    return NextResponse.json({
      success: compteurs.erreurs === 0,
      mode: essai ? 'essai (rien écrit)' : 'réel',
      dans_le_plan: slugsPlan.length, deja_suivis: suivis.size, restants,
      ...compteurs, actions, duree_ms: Date.now() - debut,
    }, { status: compteurs.erreurs > 0 ? 500 : 200 })
  } catch (e: unknown) {
    return NextResponse.json({ error: e instanceof Error ? e.message : 'Erreur inconnue', actions }, { status: 500 })
  }
}
