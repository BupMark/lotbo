// Classement des villes — calcul unique (19 déc. 2026).
//
// Avant, cinq écrans comptaient chacun à leur façon (site vitrine et admin : tous
// les événements depuis le début ; accueil de l'app : les 2 000 événements de la
// carte ; page Classement : les événements à venir ; trophée : à venir + en cours).
// Décision du fondateur (19 déc.) : un seul calcul « à venir » partout. L'admin
// garde en plus un total depuis le début, présenté sous un autre nom.
//
// Règle : événements approuvés, non annulés, à venir ou en cours (date de début ou
// de fin aujourd'hui ou plus tard). Les variantes d'écriture d'une même ville sont
// regroupées (normaliserVille) et les noms de pays sont écartés. La ville affichée
// garde l'écriture la plus utilisée en base, pour que le lien /ville/<nom> (qui
// cherche le nom exact) mène toujours à des événements.

import type { SupabaseClient } from '@supabase/supabase-js'
import { normaliserVille } from './normalisation'

export interface VilleClassee {
  ville: string
  pays: string | null
  evenements: number
}

// Valeurs du champ « ville » qui sont en réalité des pays, régions ou codes ISO.
const NON_VILLES = new Set([
  'haiti', 'ht', 'caribbean', 'martinique', 'guadeloupe', 'france', 'usa', 'canada',
  'bresil', 'espagne', 'portugal', 'belgique',
  'us', 'fr', 'ca', 'ng', 'do', 'jm', 'ci', 'sn', 'mq', 'gp', 'ph', 'ch', 'bs',
  'republique dominicaine', 'dominican republic', 'bahamas', 'the bahamas',
])

function sansAccents(s: string): string {
  return s.trim().toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '')
}

export function estUneVille(nom: string): boolean {
  const s = sansAccents(nom)
  return s.length >= 2 && !NON_VILLES.has(s)
}

interface Groupe {
  pays: string | null
  n: number
  ecritures: Map<string, number>
}

// Regroupe des lignes { ville, pays } en villes classées (plus d'événements d'abord).
export function regrouperVilles(lignes: { ville: string | null; pays: string | null }[]): VilleClassee[] {
  const groupes = new Map<string, Groupe>()
  for (const e of lignes) {
    const brut = e.ville?.trim()
    if (!brut || !estUneVille(brut)) continue
    // Clé de regroupement : nom canonique, sans accents, tirets, espaces ni casse
    // (« Port au Prince » et « Port-au-Prince » comptent pour la même ville).
    // Écritures non latines (東京, Москва) : la clé garde alors le nom tel quel.
    const canon = normaliserVille(brut) || brut
    const cle = sansAccents(canon).replace(/[^a-z0-9]/g, '') || sansAccents(canon)
    const g = groupes.get(cle) ?? { pays: e.pays, n: 0, ecritures: new Map<string, number>() }
    g.n++
    if (!g.pays && e.pays) g.pays = e.pays
    g.ecritures.set(brut, (g.ecritures.get(brut) ?? 0) + 1)
    groupes.set(cle, g)
  }
  return [...groupes.values()]
    .map(g => {
      const ville = [...g.ecritures.entries()].sort((a, b) => b[1] - a[1])[0][0]
      return { ville, pays: g.pays, evenements: g.n }
    })
    .sort((a, b) => b.evenements - a.evenements || a.ville.localeCompare(b.ville))
}

// Lit tous les événements à venir ou en cours, par pages de 1 000 lignes
// (la base plafonne chaque lecture), et renvoie le classement complet.
export async function calculerClassementVilles(
  supabase: SupabaseClient,
): Promise<{ villes: VilleClassee[]; erreur: string | null }> {
  const aujourdhui = new Date().toISOString().slice(0, 10)
  const lignes: { ville: string | null; pays: string | null }[] = []
  for (let debut = 0; debut < 50000; debut += 1000) {
    const { data, error } = await supabase.from('evenements').select('ville, pays')
      .eq('statut', 'approuve').is('annule_at', null).not('ville', 'is', null)
      .or(`date_debut.gte.${aujourdhui},date_fin.gte.${aujourdhui}`)
      .order('id', { ascending: true })
      .range(debut, debut + 999)
    if (error) return { villes: [], erreur: error.message }
    const lot = (data ?? []) as { ville: string | null; pays: string | null }[]
    lignes.push(...lot)
    if (lot.length < 1000) break
  }
  return { villes: regrouperVilles(lignes), erreur: null }
}
