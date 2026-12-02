// Agent de collecte (admin) — traitement d'un dépôt, sans intervention humaine.
// Appelé juste après le dépôt (after()) puis par la reprise horaire (GitHub Actions).
// 3 essais, puis « Échec ». Rien n'est publié ici : les fiches restent dans collecte_evenements.
//
// Règles juridiques (1er déc. 2026) :
//  2.1 liens : jamais lus ; Facebook/Instagram/LinkedIn/WhatsApp → « À transférer », les autres
//      → suspendus jusqu'à l'audit des CGU (T-JURIDIQUE-5).
//  2.3 texte WhatsApp masqué avant stockage et effacé dès l'extraction ; aucune donnée
//      personnelle non publiée dans les fiches (consigne de masquage + masquage par code).

import type { SupabaseClient } from '@supabase/supabase-js'
import { extraireEvenements, IaIndisponibleError } from '../ia'
import { verifierDoublon } from '../deduplication'
import { geocode } from '../geocodage'
import { aliasVille, normaliserPays, normaliserVille, nomVersCodePays, villeDepuisQuartier } from '../normalisation'
import { masquerTexte } from './masquage'
import { categorieLotbo, etatFiche, VERIF_DECES } from './fiches'
import { EVENT_TYPES } from '../typesEvenement'
import { domaineDe, estDomaineInterdit, type CategorieSource } from './sources'
import { analyserTache } from './analyseSite'

export const BUCKET_COLLECTE = 'collecte'
const MAX_ESSAIS = 3
const MAX_EVENEMENTS = 20
const VERROU_MINUTES = 10

type Origine = 'source' | 'ia' | 'geocodage'

interface DepotLigne {
  id: string
  type: 'image' | 'pdf' | 'lien' | 'texte'
  fichier_chemin: string | null
  fichier_mime: string | null
  url: string | null
  texte_masque: string | null
  essais: number
}

interface FicheIA {
  titre: string | null
  organisateur: string | null
  date_debut: string | null
  date_fin: string | null
  heure_debut: string | null
  lieu: string | null
  adresse: string | null
  ville: string | null
  pays: string | null
  description: string | null
  categorie: string | null
  prix: string | null
  lien_officiel: string | null
  source_nom: string | null
  avis_deces: boolean
  champs_deduits: string[]
}

function construirePrompt(aujourdhui: string): string {
  return `Tu es l'agent de collecte interne de LOTBO. Tu extrais les événements d'un document (affiche, capture, PDF de programme, ou texte copié depuis une messagerie).

PROTECTION DES DONNÉES (obligatoire) :
- N'écris JAMAIS de numéro de téléphone, d'adresse e-mail personnelle, de nom de personne privée (hors artistes, intervenants ou organisateurs publics) ni d'adresse postale de particulier dans aucun champ. Remplace-les par [CONTACT MASQUÉ].
- Conserve les sites web officiels, les pages officielles d'organisations et les contacts de lieux publics.
- En cas de doute, masque.

RÈGLES D'EXTRACTION :
- Un événement sur plusieurs jours consécutifs = UNE fiche (date_debut + date_fin). Un événement récurrent = UNE fiche.
- Des titres différents ou un programme d'activités différentes = plusieurs fiches. Maximum ${MAX_EVENEMENTS}.
- Nous sommes le ${aujourdhui}. Dates au format YYYY-MM-DD, heures au format HH:MM.
- Si l'année manque, prends la date la plus proche dans le futur.
- N'invente rien : un champ absent du document vaut null, sauf si tu peux le déduire avec certitude du document lui-même (ex. le pays d'après la ville).
- "champs_deduits" liste les champs que tu as remplis par déduction et qui ne sont pas écrits dans le document.
- "source_nom" : nom de l'organisation ou du média qui publie le document, s'il est visible ; sinon null.
- "categorie" : exactement l'une de ces valeurs, ou null : ${EVENT_TYPES.map(t => t.nom).join(' ; ')}.
- "avis_deces" : true si le document est un avis de décès ou annonce des funérailles, sinon false.

Réponds UNIQUEMENT avec ce JSON :
{"evenements":[{"titre":string|null,"organisateur":string|null,"date_debut":string|null,"date_fin":string|null,"heure_debut":string|null,"lieu":string|null,"adresse":string|null,"ville":string|null,"pays":string|null,"description":string|null,"categorie":string|null,"prix":"gratuit"|"payant"|null,"lien_officiel":string|null,"source_nom":string|null,"avis_deces":boolean,"champs_deduits":string[]}]}`
}

function estObjet(v: unknown): v is Record<string, unknown> {
  return typeof v === 'object' && v !== null && !Array.isArray(v)
}
function chaine(v: unknown): string | null {
  return typeof v === 'string' && v.trim() ? v.trim() : null
}

/** Masque par code ce que l'IA aurait laissé passer (double sécurité). */
function propre(v: string | null): { valeur: string | null; masquages: number } {
  if (!v) return { valeur: null, masquages: 0 }
  const r = masquerTexte(v)
  return { valeur: r.texte, masquages: r.masquages }
}

function lireFiches(brut: string): FicheIA[] {
  const json = brut.replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/, '')
  const donnees: unknown = JSON.parse(json)
  const liste = estObjet(donnees) && Array.isArray(donnees.evenements) ? donnees.evenements : []
  return liste.filter(estObjet).slice(0, MAX_EVENEMENTS).map(e => ({
    titre: chaine(e.titre), organisateur: chaine(e.organisateur),
    date_debut: chaine(e.date_debut), date_fin: chaine(e.date_fin), heure_debut: chaine(e.heure_debut),
    lieu: chaine(e.lieu), adresse: chaine(e.adresse), ville: chaine(e.ville), pays: chaine(e.pays),
    description: chaine(e.description), categorie: chaine(e.categorie), prix: chaine(e.prix),
    lien_officiel: chaine(e.lien_officiel), source_nom: chaine(e.source_nom), avis_deces: e.avis_deces === true,
    champs_deduits: Array.isArray(e.champs_deduits) ? e.champs_deduits.filter((c): c is string => typeof c === 'string') : [],
  }))
}

/** Année manquante : une date passée est décalée à l'année suivante. */
function corrigerDate(valeur: string | null, aujourdhui: string): string | null {
  if (!valeur || !/^\d{4}-\d{2}-\d{2}$/.test(valeur)) return null
  let d = valeur
  for (let i = 0; i < 5 && d < aujourdhui; i++) {
    const [a, m, j] = d.split('-')
    d = `${parseInt(a, 10) + 1}-${m}-${j}`
  }
  return d
}

/** Prend le verrou du dépôt (évite deux traitements simultanés). Null si déjà pris ou terminé. */
async function prendreVerrou(admin: SupabaseClient, id: string): Promise<DepotLigne | null> {
  const maintenant = new Date()
  const { data } = await admin.from('collecte_depots')
    .update({ statut: 'en_cours', verrou_jusqu_a: new Date(maintenant.getTime() + VERROU_MINUTES * 60000).toISOString() })
    .eq('id', id)
    .in('statut', ['en_attente', 'en_cours'])
    .or(`verrou_jusqu_a.is.null,verrou_jusqu_a.lt.${maintenant.toISOString()}`)
    .select('id, type, fichier_chemin, fichier_mime, url, texte_masque, essais')
    .maybeSingle()
  return (data as DepotLigne | null) ?? null
}

async function terminer(admin: SupabaseClient, id: string, champs: Record<string, unknown>): Promise<void> {
  await admin.from('collecte_depots')
    .update({ ...champs, verrou_jusqu_a: null, traite_le: new Date().toISOString() })
    .eq('id', id)
}

/** Ajoute le dépôt à la tâche de son site (« À transférer » ou suspendu). */
async function rattacherTache(admin: SupabaseClient, domaine: string, categorie: CategorieSource, raison: string): Promise<void> {
  const { data: existante } = await admin.from('collecte_taches').select('id, nb_depots').eq('domaine', domaine).maybeSingle()
  if (existante) {
    await admin.from('collecte_taches').update({ nb_depots: (existante.nb_depots as number) + 1 }).eq('id', existante.id)
  } else {
    const { data: nouvelle } = await admin.from('collecte_taches')
      .insert({ domaine, categorie_source: categorie, raison, nb_depots: 1 }).select('id').single()
    // Catégorie B : analyse préliminaire (robots.txt + conditions seulement), une fois par site
    if (nouvelle && categorie === 'B') await analyserTache(admin, nouvelle.id as string, domaine).catch(() => {})
  }
}

async function traiterLien(admin: SupabaseClient, depot: DepotLigne): Promise<void> {
  const domaine = depot.url ? domaineDe(depot.url) : null
  if (!domaine) {
    await terminer(admin, depot.id, { statut: 'echec', raison: 'lien_invalide' })
    return
  }
  if (estDomaineInterdit(domaine)) {
    await terminer(admin, depot.id, { statut: 'a_transferer', raison: 'source_interdite', domaine, categorie_source: 'C' })
    await rattacherTache(admin, domaine, 'C', 'source_interdite')
    return
  }
  const { data: reglages } = await admin.from('sources_reglages').select('audit_statut').ilike('site', `%${domaine}%`).limit(5)
  const categorie: CategorieSource = (reglages ?? []).some(r => r.audit_statut === 'conforme') ? 'A' : 'B'
  const raison = categorie === 'A' ? 'lecture_non_activee' : 'cgu_a_verifier'
  await terminer(admin, depot.id, { statut: 'suspendu', raison, domaine, categorie_source: categorie })
  await rattacherTache(admin, domaine, categorie, raison)
}

async function lireDocument(admin: SupabaseClient, depot: DepotLigne): Promise<{ mimeType: string; base64: string }> {
  if (!depot.fichier_chemin || !depot.fichier_mime) throw new Error('fichier manquant')
  const { data, error } = await admin.storage.from(BUCKET_COLLECTE).download(depot.fichier_chemin)
  if (error || !data) throw new Error(`téléchargement impossible : ${error?.message ?? 'vide'}`)
  const base64 = Buffer.from(await data.arrayBuffer()).toString('base64')
  return { mimeType: depot.fichier_mime, base64 }
}

async function preparerFiche(admin: SupabaseClient, depotId: string, rang: number, f: FicheIA, aujourdhui: string) {
  const sources: Record<string, { origine: Origine }> = {}
  const origine = (champ: string): Origine => (f.champs_deduits.includes(champ) ? 'ia' : 'source')
  let masquages = 0
  const nettoyer = (v: string | null) => { const r = propre(v); masquages += r.masquages; return r.valeur }

  const titre = nettoyer(f.titre)
  const description = nettoyer(f.description)
  const lieu = nettoyer(f.lieu)
  const adresse = nettoyer(f.adresse)
  const organisateur = nettoyer(f.organisateur)
  const pays = f.pays ? normaliserPays(f.pays) : null
  const ville = f.ville ? villeDepuisQuartier(aliasVille(normaliserVille(f.ville)), pays) : null
  const dateDebut = corrigerDate(f.date_debut, aujourdhui)
  const dateFin = corrigerDate(f.date_fin, aujourdhui)

  const categorie = categorieLotbo(f.categorie, titre)
  const champs: Record<string, string | null> = {
    titre, description, lieu, ville, pays, organisateur, date_debut: dateDebut, date_fin: dateFin,
    heure_debut: f.heure_debut, prix: f.prix, lien: f.lien_officiel, categorie,
  }
  for (const [cle, valeur] of Object.entries(champs)) if (valeur) sources[cle] = { origine: origine(cle) }

  // Coordonnées : chaîne de géocodage existante (lieux_connus → Mapbox → Nominatim)
  let latitude: number | null = null
  let longitude: number | null = null
  const codePays = pays ? nomVersCodePays(pays) : null
  if (ville && pays && codePays) {
    const point = await geocode(admin, [lieu, adresse, ville].filter(Boolean).join(', '), ville, codePays.toLowerCase(), pays)
      .catch(() => null)
    if (point) {
      latitude = point.latitude
      longitude = point.longitude
      sources.latitude = { origine: 'geocodage' }
      sources.longitude = { origine: 'geocodage' }
    }
  }

  // Avis de décès : jamais publiable sans vérification humaine (avis juridique, point 8)
  const etat = etatFiche({
    titre, date_debut: dateDebut, ville, pays, lieu, latitude, longitude,
    champs_manquants: f.avis_deces ? [VERIF_DECES] : [], statut: 'a_completer',
  })
  const manquants = etat.manquants

  let statut: 'pret' | 'a_completer' | 'doublon' = etat.statut === 'pret' ? 'pret' : 'a_completer'
  let doublonId: string | null = null
  let similarite: number | null = null
  if (titre && dateDebut && latitude !== null && longitude !== null) {
    const r = await verifierDoublon(admin, { titre, date: dateDebut, latitude, longitude, source_id: `collecte-${depotId}-${rang}` })
    if (r.estDoublon) {
      statut = 'doublon'
      doublonId = r.doublon_id ?? null
      similarite = r.similarite ?? null
    }
  }

  return {
    depot_id: depotId, rang, statut,
    titre, description, date_debut: dateDebut, date_fin: dateFin, heure_debut: f.heure_debut,
    lieu, ville, pays, latitude, longitude, prix: f.prix, lien: f.lien_officiel,
    organisateur, categorie, source_nom: nettoyer(f.source_nom),
    champs_sources: sources, champs_manquants: manquants, nb_masquages: masquages,
    doublon_id: doublonId, similarite,
  }
}

export type IssueTraitement = 'traite' | 'echec' | 'reessai' | 'ignore'

/** Traite un dépôt de bout en bout. Ne lève jamais d'exception. */
export async function traiterDepot(admin: SupabaseClient, id: string): Promise<IssueTraitement> {
  const depot = await prendreVerrou(admin, id)
  if (!depot) return 'ignore'

  try {
    if (depot.type === 'lien') {
      await traiterLien(admin, depot)
      return 'traite'
    }

    const aujourdhui = new Date().toISOString().slice(0, 10)
    const document = depot.type === 'texte' ? undefined : await lireDocument(admin, depot)
    const texte = depot.type === 'texte' ? (depot.texte_masque ?? '') : undefined
    if (depot.type === 'texte' && !texte) throw new Error('texte vide')

    const brut = await extraireEvenements({ prompt: construirePrompt(aujourdhui), document, texte })
    const fiches = lireFiches(brut)

    if (fiches.length === 0) {
      await terminer(admin, depot.id, { statut: 'echec', raison: 'aucun_evenement', texte_masque: null })
      return 'echec'
    }

    const lignes = []
    for (let i = 0; i < fiches.length; i++) lignes.push(await preparerFiche(admin, depot.id, i + 1, fiches[i], aujourdhui))
    const { error } = await admin.from('collecte_evenements').upsert(lignes, { onConflict: 'depot_id,rang' })
    if (error) throw new Error(`enregistrement des fiches : ${error.message}`)

    // Le texte (même masqué) est effacé dès l'extraction (règle 2.3)
    await terminer(admin, depot.id, { statut: 'traite', nb_evenements: lignes.length, texte_masque: null, raison: null })
    return 'traite'
  } catch (e) {
    const essais = depot.essais + 1
    const raison = e instanceof IaIndisponibleError ? 'erreur_ia' : 'erreur_traitement'
    console.error('[collecte] dépôt', depot.id, 'essai', essais, String(e))
    if (essais >= MAX_ESSAIS) {
      await terminer(admin, depot.id, { statut: 'echec', essais, raison, texte_masque: null })
      return 'echec'
    }
    await admin.from('collecte_depots').update({
      statut: 'en_attente', essais, raison, verrou_jusqu_a: null,
      prochain_essai: new Date(Date.now() + 60 * 60000).toISOString(),
    }).eq('id', depot.id)
    return 'reessai'
  }
}
