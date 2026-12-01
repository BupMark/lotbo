import type { Metadata } from 'next'
import { cache } from 'react'
import { createClient } from '@supabase/supabase-js'
import { normaliserVille } from '../../../lib/normalisation'
import { nomVilleAffiche } from '../../../lib/nomsVilles'
import { metaPage } from '../../../lib/seo'

// 1er déc. 2026 — Métadonnées de la page d'une ville (la page elle-même est côté navigateur) :
// titre « Événements à <Ville>, <Pays> », description tirée de la fiche Wikidata et du nombre
// d'événements à venir, photo de la ville (hébergée dans le bucket « villes ») en image de partage.

type ParLangue = Partial<Record<string, string>>

const donneesVille = cache(async (ville: string) => {
  const supabase = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!)
  const aujourdhui = new Date().toISOString().slice(0, 10)
  const [fiches, aVenir, total] = await Promise.all([
    supabase.from('villes_infos').select('pays, descriptions, image_url')
      .eq('ville', ville).neq('statut', 'introuvable').limit(1),
    supabase.from('evenements').select('id', { count: 'exact', head: true })
      .eq('statut', 'approuve').eq('ville', ville).gte('date_debut', aujourdhui),
    supabase.from('evenements').select('pays').eq('statut', 'approuve').eq('ville', ville).limit(1),
  ])
  const fiche = (fiches.data?.[0] ?? null) as { pays: string | null, descriptions: ParLangue | null, image_url: string | null } | null
  const pays = fiche?.pays ?? (total.data?.[0] as { pays: string | null } | undefined)?.pays ?? null
  return { fiche, pays, nbAVenir: aVenir.count ?? 0, existe: !!fiche || (total.data?.length ?? 0) > 0 }
})

export async function generateMetadata({ params }: { params: Promise<{ nom: string }> }): Promise<Metadata> {
  const { nom } = await params
  let brut = nom
  try { brut = decodeURIComponent(nom) } catch { brut = nom }
  const ville = normaliserVille(brut)
  const chemin = `/ville/${encodeURIComponent(ville)}`
  const { fiche, pays, nbAVenir, existe } = await donneesVille(ville)
  const nomAffiche = nomVilleAffiche(ville, 'fr')
  const lieu = pays ? `${nomAffiche}, ${pays}` : nomAffiche

  if (!existe) return { title: `Événements à ${nomAffiche}`, robots: { index: false }, alternates: { canonical: null } }

  const resumeFiche = fiche?.descriptions?.fr ?? fiche?.descriptions?.en ?? null
  const agenda = nbAVenir > 0
    ? `${nbAVenir} événement${nbAVenir > 1 ? 's' : ''} à venir à ${nomAffiche} : concerts, festivals, expos, marchés et conférences.`
    : `Agenda des événements à ${nomAffiche} : concerts, festivals, expos, marchés et conférences.`
  const description = resumeFiche ? `${agenda} ${nomAffiche}, ${resumeFiche.replace(/\.$/, '')}.` : `${agenda} Suis la ville sur Lotbo pour ne rien manquer.`
  const image = fiche?.image_url && /^https:\/\//.test(fiche.image_url)
    ? { url: fiche.image_url, alt: `${lieu}` } : null

  return metaPage({ titre: `Événements à ${lieu}`, description, chemin, image })
}

export default function LayoutVille({ children }: { children: React.ReactNode }) {
  return children
}
