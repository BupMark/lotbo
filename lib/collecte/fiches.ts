// Agent de collecte — règles communes aux fiches (état, catégorie, publication).
// Côté serveur uniquement (clé service).

import type { SupabaseClient } from '@supabase/supabase-js'
import tzLookup from '@photostructure/tz-lookup'
import { EVENT_TYPES } from '../typesEvenement'
import { geocode } from '../geocodage'
import { aliasVille, normaliserPays, normaliserVille, nomVersCodePays, villeDepuisQuartier } from '../normalisation'

export type StatutFiche = 'pret' | 'a_completer' | 'doublon' | 'publie' | 'ecarte'

/** Marqueur de vérification obligatoire pour un avis de décès (avis juridique, point 8). */
export const VERIF_DECES = 'verification_deces'

export const CHAMPS_OBLIGATOIRES = ['titre', 'date_debut', 'ville', 'pays', 'lieu', 'coordonnees'] as const

export const CHAMPS_MODIFIABLES = [
  'titre', 'description', 'date_debut', 'date_fin', 'heure_debut', 'lieu', 'ville', 'pays',
  'prix', 'lien', 'organisateur', 'categorie', 'source_nom', 'image_url',
] as const
export type ChampModifiable = typeof CHAMPS_MODIFIABLES[number]

export interface Fiche {
  id: string
  depot_id: string
  statut: StatutFiche
  titre: string | null
  description: string | null
  date_debut: string | null
  date_fin: string | null
  heure_debut: string | null
  lieu: string | null
  ville: string | null
  pays: string | null
  latitude: number | null
  longitude: number | null
  prix: string | null
  lien: string | null
  organisateur: string | null
  categorie: string | null
  source_nom: string | null
  image_url: string | null
  champs_sources: Record<string, { origine: string }>
  champs_manquants: string[]
  doublon_id: string | null
  evenement_id: string | null
}

export const COLONNES_FICHE = 'id, depot_id, statut, titre, description, date_debut, date_fin, heure_debut, lieu, ville, pays, latitude, longitude, prix, lien, organisateur, categorie, source_nom, image_url, champs_sources, champs_manquants, doublon_id, evenement_id, similarite, publie_le, cree_le'

const MOTS_CATEGORIE: [string, string][] = [
  ['concert', 'Concert / Spectacle'], ['spectacle', 'Concert / Spectacle'],
  ['festival', 'Festival'], ['fête', 'Festival'], ['fete', 'Festival'],
  ['conférence', 'Conférence / Sommet'], ['conference', 'Conférence / Sommet'], ['sommet', 'Conférence / Sommet'],
  ['exposition', 'Foire / Exposition'], ['expo', 'Foire / Exposition'], ['foire', 'Foire / Exposition'],
  ['formation', 'Formation / Séminaire'], ['séminaire', 'Formation / Séminaire'], ['atelier', 'Formation / Séminaire'],
  ['tournoi', 'Tournoi / Compétition'], ['compétition', 'Tournoi / Compétition'], ['match', 'Tournoi / Compétition'],
  ['culte', 'Culte / Cérémonie religieuse'], ['messe', 'Culte / Cérémonie religieuse'], ['funérailles', 'Culte / Cérémonie religieuse'],
  ['assemblée', 'Assemblée / Réunion'], ['réunion', 'Assemblée / Réunion'],
  ['inauguration', 'Inauguration / Lancement'], ['lancement', 'Inauguration / Lancement'],
  ['célébration', 'Célébration communautaire'], ['communautaire', 'Célébration communautaire'],
]

/** Nom de catégorie LOTBO (EVENT_TYPES) à partir de la catégorie de l'IA et du titre ; null si inconnu. */
export function categorieLotbo(categorie: string | null, titre: string | null): string | null {
  if (categorie && EVENT_TYPES.some(t => t.nom === categorie)) return categorie
  const texte = `${categorie ?? ''} ${titre ?? ''}`.toLowerCase()
  return MOTS_CATEGORIE.find(([mot]) => texte.includes(mot))?.[1] ?? null
}

/** Champs manquants et statut ; une fiche doublon, publiée ou écartée garde son statut. */
export function etatFiche(f: Pick<Fiche, 'titre' | 'date_debut' | 'ville' | 'pays' | 'lieu' | 'latitude' | 'longitude' | 'champs_manquants' | 'statut'>): { manquants: string[]; statut: StatutFiche } {
  const manquants: string[] = []
  if (!f.titre) manquants.push('titre')
  if (!f.date_debut) manquants.push('date_debut')
  if (!f.ville) manquants.push('ville')
  if (!f.pays) manquants.push('pays')
  if (!f.lieu) manquants.push('lieu')
  if (f.latitude === null || f.longitude === null) manquants.push('coordonnees')
  if (f.champs_manquants.includes(VERIF_DECES)) manquants.push(VERIF_DECES)
  if (f.statut === 'doublon' || f.statut === 'publie' || f.statut === 'ecarte') return { manquants, statut: f.statut }
  return { manquants, statut: manquants.length ? 'a_completer' : 'pret' }
}

/** Normalise ville et pays saisis à la main. */
export function normaliserLieu(ville: string | null, pays: string | null): { ville: string | null; pays: string | null } {
  const p = pays ? normaliserPays(pays) : null
  const v = ville ? villeDepuisQuartier(aliasVille(normaliserVille(ville)), p) : null
  return { ville: v, pays: p }
}

/** Coordonnées par la chaîne de géocodage existante (lieux_connus → Mapbox → Nominatim). */
export async function geocoderFiche(admin: SupabaseClient, lieu: string | null, ville: string | null, pays: string | null): Promise<{ latitude: number; longitude: number } | null> {
  const code = pays ? nomVersCodePays(pays) : null
  if (!ville || !pays || !code) return null
  return geocode(admin, [lieu, ville].filter(Boolean).join(', '), ville, code.toLowerCase(), pays).catch(() => null)
}

/** Si plus aucune fiche du dépôt n'attend de décision, démarre le délai de 72 h avant la purge du fichier. */
export async function marquerDecision(admin: SupabaseClient, depotId: string): Promise<void> {
  const { count } = await admin.from('collecte_evenements').select('id', { count: 'exact', head: true })
    .eq('depot_id', depotId).in('statut', ['pret', 'a_completer', 'doublon'])
  if ((count ?? 0) === 0) await admin.from('collecte_depots').update({ decide_le: new Date().toISOString() }).eq('id', depotId)
}

/** « Source : [nom] · importé par l'équipe LOTBO » (avis juridique, règle 2.2). */
export function mentionSource(sourceNom: string | null): string {
  return sourceNom ? `Source : ${sourceNom} · importé par l'équipe LOTBO` : "Importé par l'équipe LOTBO"
}

export type ResultatPublication = { id: string; ok: true; evenementId: string } | { id: string; ok: false; erreur: string }

/** Publie une fiche « Prête » : crée l'événement approuvé, source collecte_admin. */
export async function publierFiche(admin: SupabaseClient, ficheId: string, adminId: string): Promise<ResultatPublication> {
  const { data } = await admin.from('collecte_evenements').select(COLONNES_FICHE).eq('id', ficheId).maybeSingle()
  const f = data as Fiche | null
  if (!f) return { id: ficheId, ok: false, erreur: 'introuvable' }
  if (f.statut !== 'pret') return { id: ficheId, ok: false, erreur: 'pas_prete' }
  const etat = etatFiche(f)
  if (etat.statut !== 'pret' || f.latitude === null || f.longitude === null) return { id: ficheId, ok: false, erreur: 'incomplete' }

  const type = EVENT_TYPES.find(t => t.nom === f.categorie) ?? null
  let fuseau: string | null = null
  try { fuseau = tzLookup(f.latitude, f.longitude) } catch { fuseau = null }
  const mention = mentionSource(f.source_nom)

  const { data: ev, error } = await admin.from('evenements').insert({
    titre: f.titre,
    organisateur: f.organisateur,
    user_id: adminId,
    nom_lieu: f.lieu,
    lieu: [f.lieu, f.ville].filter(Boolean).join(', '),
    ville: f.ville,
    pays: f.pays,
    date: f.date_debut,
    date_debut: f.date_debut,
    date_fin: f.date_fin && f.date_fin !== f.date_debut ? f.date_fin : null,
    heure_debut: f.heure_debut,
    fuseau_organisateur: fuseau,
    categorie: type?.nom ?? null,
    event_type_id: type?.id ?? null,
    description: f.description ? `${f.description}\n\n${mention}` : mention,
    lien: f.lien,
    latitude: f.latitude,
    longitude: f.longitude,
    acces: 'public',
    prix: f.prix === 'payant' ? 'payant' : 'gratuit',
    image_url: f.image_url,
    statut: 'approuve',
    soumis_en_tant_que: 'contributeur',
    source: 'collecte_admin',
    source_id: `collecte-${f.id}`,
  }).select('id').single()
  if (error || !ev) return { id: ficheId, ok: false, erreur: error?.message ?? 'insertion' }

  await admin.from('collecte_evenements').update({
    statut: 'publie', evenement_id: ev.id, publie_par: adminId, publie_le: new Date().toISOString(),
  }).eq('id', f.id)
  await marquerDecision(admin, f.depot_id)
  return { id: ficheId, ok: true, evenementId: ev.id as string }
}
