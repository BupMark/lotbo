// Fiche de ville : Wikidata (CC0) + résumés Wikipédia (CC BY-SA 4.0) + photo
// Wikimedia Commons (auteur et licence conservés pour l'affichage).
// Utilisé par /api/admin/villes-infos (serveur uniquement).

const UA = 'LOTBO/1.0 (https://lotbo.app; admin@lotbo.app)'
export const LANGUES_WIKI = ['fr', 'en', 'es', 'pt', 'ht'] as const
type LangueWiki = typeof LANGUES_WIKI[number]
type ParLangue = Partial<Record<LangueWiki, string>>

interface Snak { datavalue?: { value: unknown } }
interface Claim { mainsnak: Snak, rank?: string, qualifiers?: Record<string, Snak[]> }
interface Entite {
  id: string
  claims?: Record<string, Claim[]>
  labels?: Record<string, { value: string }>
  descriptions?: Record<string, { value: string }>
  sitelinks?: Record<string, { title: string }>
}

export interface FicheVille {
  wikidata_id: string
  population: number | null
  population_annee: number | null
  region: ParLangue | null
  descriptions: ParLangue | null
  extraits: ParLangue | null
  liens_wikipedia: ParLangue | null
  latitude: number | null
  longitude: number | null
  image_url: string | null
  image_page: string | null
  image_auteur: string | null
  image_licence: string | null
  langues_officielles: ParLangue
}

async function json<T>(url: string): Promise<T | null> {
  for (let essai = 0; essai < 2; essai++) {
    try {
      const res = await fetch(url, { headers: { 'User-Agent': UA, 'Api-User-Agent': UA }, signal: AbortSignal.timeout(10000) })
      if (res.ok) return await res.json() as T
      if (res.status !== 429 && res.status < 500) return null
    } catch {
      // nouvel essai
    }
    await new Promise(r => setTimeout(r, 1500))
  }
  return null
}

async function entites(ids: string[], props = 'claims|labels|descriptions|sitelinks'): Promise<Record<string, Entite>> {
  if (ids.length === 0) return {}
  const url = `https://www.wikidata.org/w/api.php?action=wbgetentities&format=json&ids=${ids.join('|')}&props=${props}&languages=${LANGUES_WIKI.join('|')}`
  const data = await json<{ entities?: Record<string, Entite> }>(url)
  return data?.entities ?? {}
}

const valeurs = (e: Entite, prop: string): Claim[] =>
  (e.claims?.[prop] ?? []).filter(c => c.rank !== 'deprecated' && c.mainsnak.datavalue)

const idsDe = (e: Entite, prop: string): string[] =>
  valeurs(e, prop).map(c => (c.mainsnak.datavalue!.value as { id: string }).id).filter(Boolean)

const cacheIsoPays = new Map<string, string | null>()

/** Codes ISO (P297) des pays (P17) d'une entité */
async function isoDesPays(e: Entite): Promise<string[]> {
  const qids = idsDe(e, 'P17')
  const manquants = qids.filter(q => !cacheIsoPays.has(q))
  if (manquants.length) {
    const pays = await entites(manquants, 'claims')
    for (const q of manquants) {
      const p = pays[q]
      // Échec réseau : ne rien mettre en cache, pour réessayer à la ville suivante
      if (!p) continue
      const iso = valeurs(p, 'P297')[0]?.mainsnak.datavalue?.value
      cacheIsoPays.set(q, typeof iso === 'string' ? iso.toUpperCase() : null)
    }
  }
  return qids.map(q => cacheIsoPays.get(q)).filter((v): v is string => !!v)
}

// Outre-mer français : Wikidata rattache souvent Fort-de-France à la France (FR)
const OUTRE_MER_FR = ['GP', 'MQ', 'GF', 'RE', 'YT', 'PM', 'BL', 'MF', 'NC', 'PF', 'WF']
const memePays = (a: string, b: string) => a === b
  || (a === 'FR' && OUTRE_MER_FR.includes(b)) || (b === 'FR' && OUTRE_MER_FR.includes(a))

function distanceKm(a: { lat: number, lng: number }, b: { lat: number, lng: number }): number {
  const r = Math.PI / 180
  const x = (b.lng - a.lng) * r * Math.cos(((a.lat + b.lat) / 2) * r)
  const y = (b.lat - a.lat) * r
  return Math.sqrt(x * x + y * y) * 6371
}

/**
 * Trouve l'élément Wikidata d'une ville. Candidats retenus : bon pays
 * (P17 → P297), coordonnées (P625) et, si un point de référence est fourni
 * (médiane des événements), à 60 km au plus. Parmi eux, on garde l'ordre de
 * pertinence de la recherche en préférant ceux qui ont une population (P1082) :
 * « New York » → la ville Q60 (ni l'État à 264 km, ni un quartier sans population).
 */
export async function trouverVille(
  ville: string, iso: string, ref?: { lat: number, lng: number } | null,
  diagnostic?: string[],
): Promise<{ qid: string, km: number | null } | null> {
  const vus = new Set<string>()
  let sansPopulation: { qid: string, km: number | null } | null = null
  for (const langue of ['en', 'fr']) {
    const url = `https://www.wikidata.org/w/api.php?action=wbsearchentities&format=json&type=item&limit=10&language=${langue}&uselang=${langue}&search=${encodeURIComponent(ville)}`
    const res = await json<{ search?: { id: string }[] }>(url)
    const ids = (res?.search ?? []).map(r => r.id).filter(id => !vus.has(id))
    ids.forEach(id => vus.add(id))
    if (!ids.length) continue
    const ents = await entites(ids, 'claims')
    for (const id of ids) {
      const e = ents[id]
      const c = e ? valeurs(e, 'P625')[0]?.mainsnak.datavalue?.value as { latitude: number, longitude: number } | undefined : undefined
      if (!e || !c) continue
      const codes = await isoDesPays(e)
      const km = ref ? Math.round(distanceKm(ref, { lat: c.latitude, lng: c.longitude })) : null
      diagnostic?.push(`${id} pays=${codes.join('/') || '?'} km=${km ?? '-'} pop=${valeurs(e, 'P1082').length > 0 ? 'oui' : 'non'}`)
      if (!codes.some(code => memePays(code, iso))) continue
      if (km !== null && km > 60) continue
      if (valeurs(e, 'P1082').length > 0) return { qid: id, km }
      if (!sansPopulation) sansPopulation = { qid: id, km }
    }
  }
  return sansPopulation
}

function populationRecente(e: Entite): { n: number, annee: number | null } | null {
  let meilleure: { n: number, annee: number | null, prefere: boolean } | null = null
  for (const c of valeurs(e, 'P1082')) {
    const v = c.mainsnak.datavalue!.value as { amount: string }
    const n = Math.round(Number(v.amount))
    if (!Number.isFinite(n) || n <= 0) continue
    const t = (c.qualifiers?.P585?.[0]?.datavalue?.value as { time?: string } | undefined)?.time
    const annee = t ? Number(t.slice(1, 5)) : null
    const prefere = c.rank === 'preferred'
    if (!meilleure
      || (prefere && !meilleure.prefere)
      || (prefere === meilleure.prefere && (annee ?? 0) > (meilleure.annee ?? 0))) {
      meilleure = { n, annee, prefere }
    }
  }
  return meilleure ? { n: meilleure.n, annee: meilleure.annee } : null
}

const sansHtml = (s: string) => s.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim()

export function urlFilePath(fichier: string): string {
  return `https://commons.wikimedia.org/wiki/Special:FilePath/${encodeURIComponent(fichier.replace(/ /g, '_'))}?width=1280`
}

export async function imageCommons(fichier: string) {
  const url = `https://commons.wikimedia.org/w/api.php?action=query&format=json&prop=imageinfo&iiprop=url|extmetadata&iiurlwidth=1280&titles=${encodeURIComponent('File:' + fichier)}`
  type Info = { thumburl?: string, url?: string, descriptionurl?: string, extmetadata?: Record<string, { value: string }> }
  const data = await json<{ query?: { pages?: Record<string, { imageinfo?: Info[] }> } }>(url)
  const info = Object.values(data?.query?.pages ?? {})[0]?.imageinfo?.[0]
  if (!info) return null
  // Auteur court : « This image or media was taken by X. To see… » → « X »
  let auteur = info.extmetadata?.Artist?.value ? sansHtml(info.extmetadata.Artist.value) : null
  if (auteur) {
    auteur = auteur.replace(/^.*?(?:taken|created) (?:or created )?by\s+/i, '').split(/\s\.\s|\.\s+To\s|\s@/)[0].trim()
    if (auteur.length > 60) auteur = auteur.slice(0, 57).replace(/\s+\S*$/, '') + '…'
  }
  const licence = info.extmetadata?.LicenseShortName?.value ?? null
  // Sans licence connue, on n'affiche pas la photo
  if (!licence) return null
  // Adresse stable recommandée par Commons pour l'affichage hors Wikimedia : Special:FilePath,
  // qui redirige vers une miniature de taille standard (1280). Les miniatures renvoyées par l'API
  // (thumb.wikimedia.org) ne s'affichaient pas sur LOTBO.
  const stable = urlFilePath(fichier)
  return { url: stable, page: info.descriptionurl ?? null, auteur, licence }
}

async function resume(langue: LangueWiki, titre: string): Promise<string | null> {
  const url = `https://${langue}.wikipedia.org/api/rest_v1/page/summary/${encodeURIComponent(titre.replace(/ /g, '_'))}`
  const data = await json<{ extract?: string, type?: string }>(url)
  if (!data?.extract || data.type === 'disambiguation') return null
  return data.extract.length > 700 ? data.extract.slice(0, 697).replace(/\s+\S*$/, '') + '…' : data.extract
}

// Langues officielles (P37) : celles de la ville si Wikidata en donne, sinon celles du pays.
// Seules les déclarations actuelles (sans date de fin P582) comptent.
const cacheLanguesPays = new Map<string, string[]>()
const languesActuelles = (e: Entite): string[] =>
  Array.from(new Set(valeurs(e, 'P37').filter(c => !c.qualifiers?.P582)
    .map(c => (c.mainsnak.datavalue!.value as { id?: string }).id).filter((id): id is string => !!id)))

const majuscule = (s: string) => s.charAt(0).toLocaleUpperCase() + s.slice(1)

async function libellesLangues(qids: string[]): Promise<ParLangue> {
  if (!qids.length) return {}
  const ents = await entites(qids.slice(0, 6), 'labels')
  const res: ParLangue = {}
  for (const l of LANGUES_WIKI) {
    const noms = qids.map(q => ents[q]?.labels?.[l]?.value ?? ents[q]?.labels?.en?.value).filter((n): n is string => !!n)
    if (noms.length) res[l] = noms.map(majuscule).join(', ')
  }
  return res
}

async function languesDe(e: Entite): Promise<ParLangue> {
  let qids = languesActuelles(e)
  if (!qids.length) {
    const qPays = idsDe(e, 'P17')[0]
    if (qPays) {
      if (!cacheLanguesPays.has(qPays)) {
        const pays = (await entites([qPays], 'claims'))[qPays]
        cacheLanguesPays.set(qPays, pays ? languesActuelles(pays) : [])
      }
      qids = cacheLanguesPays.get(qPays) ?? []
    }
  }
  return libellesLangues(qids)
}

/** Langues officielles seules (pour compléter les fiches existantes) */
export async function languesOfficielles(qid: string): Promise<ParLangue | null> {
  const e = (await entites([qid], 'claims'))[qid]
  return e ? languesDe(e) : null
}

/** Construit la fiche d'une ville à partir de son élément Wikidata */
export async function construireFiche(qid: string): Promise<FicheVille | null> {
  const e = (await entites([qid]))[qid]
  if (!e) return null

  const coords = valeurs(e, 'P625')[0]?.mainsnak.datavalue?.value as { latitude: number, longitude: number } | undefined
  const pop = populationRecente(e)

  const descriptions: ParLangue = {}
  for (const l of LANGUES_WIKI) if (e.descriptions?.[l]) descriptions[l] = e.descriptions[l].value

  const liens: ParLangue = {}
  const extraits: ParLangue = {}
  for (const l of LANGUES_WIKI) {
    const titre = e.sitelinks?.[`${l}wiki`]?.title
    if (!titre) continue
    liens[l] = `https://${l}.wikipedia.org/wiki/${encodeURIComponent(titre.replace(/ /g, '_'))}`
    const r = await resume(l, titre)
    if (r) extraits[l] = r
  }

  let region: ParLangue | null = null
  // Entité administrative actuelle : sans date de fin (P582), rang préféré d'abord
  const regions = valeurs(e, 'P131').filter(c => !c.qualifiers?.P582)
  regions.sort((a, b) => (b.rank === 'preferred' ? 1 : 0) - (a.rank === 'preferred' ? 1 : 0))
  const qRegion = (regions[0]?.mainsnak.datavalue?.value as { id?: string } | undefined)?.id
  if (qRegion) {
    const reg = (await entites([qRegion], 'labels'))[qRegion]
    if (reg?.labels) {
      region = {}
      for (const l of LANGUES_WIKI) if (reg.labels[l]) region[l] = reg.labels[l].value
    }
  }

  const fichier = valeurs(e, 'P18')[0]?.mainsnak.datavalue?.value
  const image = typeof fichier === 'string' ? await imageCommons(fichier) : null

  const vide = (o: ParLangue) => (Object.keys(o).length ? o : null)
  const langues = await languesDe(e)
  return {
    wikidata_id: qid,
    population: pop?.n ?? null,
    population_annee: pop?.annee ?? null,
    region: region && Object.keys(region).length ? region : null,
    descriptions: vide(descriptions),
    extraits: vide(extraits),
    liens_wikipedia: vide(liens),
    latitude: coords?.latitude ?? null,
    longitude: coords?.longitude ?? null,
    image_url: image?.url ?? null,
    image_page: image?.page ?? null,
    image_auteur: image?.auteur ?? null,
    image_licence: image?.licence ?? null,
    langues_officielles: langues,
  }
}

/** Photo actuelle (P18) de plusieurs éléments Wikidata : qid → adresse Special:FilePath (ou null). */
export async function photosActuelles(qids: string[]): Promise<Record<string, string | null>> {
  const resultat: Record<string, string | null> = {}
  for (let i = 0; i < qids.length; i += 50) {
    const lot = qids.slice(i, i + 50)
    const ents = await entites(lot, 'claims')
    for (const q of lot) {
      const e = ents[q]
      if (!e) continue
      const f = valeurs(e, 'P18')[0]?.mainsnak.datavalue?.value
      resultat[q] = typeof f === 'string' ? urlFilePath(f) : null
    }
  }
  return resultat
}

/** Photo Wikidata d'un élément avec ses crédits (null si pas de photo ou licence inconnue). */
export async function photoWikidata(qid: string) {
  const e = (await entites([qid], 'claims'))[qid]
  if (!e) return null
  const f = valeurs(e, 'P18')[0]?.mainsnak.datavalue?.value
  return typeof f === 'string' ? imageCommons(f) : null
}
