// Agent de collecte — analyse préliminaire d'un site de catégorie B (avis juridique, règle 2.4).
// Lit UNIQUEMENT le robots.txt et la page des conditions d'utilisation, jamais une page d'événement.
// L'IA ne peut jamais autoriser un scraping : elle résume, et peut seulement reclasser le site en C
// (clause anti-agrégation ou interdiction d'extraction). La décision finale appartient à l'admin.

import type { SupabaseClient } from '@supabase/supabase-js'
import { analyserTexteIA } from '../ia'

const AGENT = 'LOTBO-Agent/1.0 (+https://lotbo.app)'
const DELAI_MS = 8000
const TAILLE_MAX = 300_000
const CHEMINS_CONDITIONS = [
  '/conditions-generales', '/conditions-generales-d-utilisation', '/cgu', '/conditions-d-utilisation', '/conditions',
  '/mentions-legales', '/terms', '/terms-of-service', '/terms-of-use', '/tos', '/legal', '/terminos', '/termos',
]

async function lire(url: string): Promise<{ statut: number; texte: string } | null> {
  try {
    const res = await fetch(url, { headers: { 'User-Agent': AGENT }, redirect: 'follow', signal: AbortSignal.timeout(DELAI_MS) })
    const brut = (await res.text()).slice(0, TAILLE_MAX)
    return { statut: res.status, texte: brut }
  } catch {
    return null
  }
}

function texteDeHtml(html: string): string {
  return html
    .replace(/<script[\s\S]*?<\/script>/gi, ' ').replace(/<style[\s\S]*?<\/style>/gi, ' ')
    .replace(/<[^>]+>/g, ' ').replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&')
    .replace(/\s+/g, ' ').trim()
}

/** Chemin interdit à tous les robots par le robots.txt (lecture simplifiée du groupe « User-agent: * »). */
function interditParRobots(robots: string, chemin: string): boolean {
  let groupeTous = false
  for (const ligne of robots.split('\n').map(l => l.split('#')[0].trim())) {
    const [cle, ...reste] = ligne.split(':')
    const valeur = reste.join(':').trim()
    if (/^user-agent$/i.test(cle)) groupeTous = valeur === '*'
    else if (groupeTous && /^disallow$/i.test(cle) && valeur && chemin.startsWith(valeur)) return true
  }
  return false
}

const PROMPT = `Tu analyses, pour l'équipe de LOTBO (plateforme de découverte d'événements), le robots.txt et les conditions d'utilisation d'un site.
Tu ne donnes PAS d'avis juridique et tu n'autorises RIEN : tu résumes ce que disent ces textes.
Cherche en particulier :
- une interdiction de collecte automatisée, d'extraction, de « scraping », de robots ou de copie de contenu ;
- une clause interdisant d'agréger ou de combiner les contenus du site avec d'autres sources (« aggregate », « agréger ») ;
- des conditions de reproduction (citation de la source, lien obligatoire).
Réponds UNIQUEMENT avec ce JSON :
{"extraction_interdite": boolean, "clause_anti_agregation": boolean, "resume": string}
"resume" : 2 ou 3 phrases en français, factuelles, sans recommandation.`

export interface ResultatAnalyse { categorie: 'B' | 'C'; analyse: string }

export async function analyserSite(domaine: string): Promise<ResultatAnalyse> {
  const base = `https://${domaine}`
  const robots = await lire(`${base}/robots.txt`)
  const robotsTexte = robots && robots.statut === 200 ? robots.texte.slice(0, 8000) : ''

  let conditionsUrl: string | null = null
  let conditionsTexte = ''
  for (const chemin of CHEMINS_CONDITIONS) {
    if (robotsTexte && interditParRobots(robotsTexte, chemin)) continue
    const page = await lire(`${base}${chemin}`)
    if (page && page.statut === 200 && page.texte.length > 500) {
      conditionsUrl = chemin
      conditionsTexte = texteDeHtml(page.texte).slice(0, 30000)
      break
    }
  }

  const lus = [robotsTexte ? 'robots.txt' : 'robots.txt absent', conditionsUrl ?? 'conditions introuvables'].join(' · ')
  const date = new Date().toISOString().slice(0, 10)
  if (!robotsTexte && !conditionsTexte) {
    return { categorie: 'B', analyse: `Ni robots.txt ni page de conditions trouvés : à lire à la main.\n\nLu le ${date} · ${lus}` }
  }

  const brut = await analyserTexteIA(PROMPT, `ROBOTS.TXT :\n${robotsTexte || '(absent)'}\n\nCONDITIONS (${conditionsUrl ?? 'introuvables'}) :\n${conditionsTexte || '(introuvables)'}`)
  let resume = 'Analyse illisible : à lire à la main.'
  let interdit = false
  try {
    const d: unknown = JSON.parse(brut.replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/, ''))
    if (typeof d === 'object' && d !== null) {
      const o = d as Record<string, unknown>
      if (typeof o.resume === 'string') resume = o.resume.slice(0, 1200)
      interdit = o.extraction_interdite === true || o.clause_anti_agregation === true
    }
  } catch { /* résumé par défaut */ }
  if (robotsTexte && interditParRobots(robotsTexte, '/')) interdit = true

  return { categorie: interdit ? 'C' : 'B', analyse: `${resume}\n\nLu le ${date} · ${lus}` }
}

/** Analyse une tâche de catégorie B pas encore analysée ; reclasse en C si interdit. */
export async function analyserTache(admin: SupabaseClient, tacheId: string, domaine: string): Promise<void> {
  const r = await analyserSite(domaine)
  await admin.from('collecte_taches').update({
    analyse_ia: r.analyse, categorie_source: r.categorie,
    ...(r.categorie === 'C' ? { raison: 'cgu_interdit' } : {}),
  }).eq('id', tacheId)
  if (r.categorie === 'C') {
    await admin.from('collecte_depots').update({ statut: 'a_transferer', raison: 'cgu_interdit', categorie_source: 'C' })
      .eq('domaine', domaine).eq('statut', 'suspendu')
  }
}
