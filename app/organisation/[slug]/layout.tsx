import type { Metadata } from 'next'
import { createClient } from '@supabase/supabase-js'
import { metaPage } from '../../../lib/seo'

// Métadonnées de partage de la vitrine d'une organisation (la page elle-même est côté navigateur)
export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params
  const supabase = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!)
  const { data } = await supabase.from('organisations')
    .select('nom, slogan, description, ville, pays, logo_url, cover_url, suspendue').eq('slug', slug).maybeSingle()
  const o = data as { nom: string; slogan: string | null; description: string | null; ville: string | null; pays: string | null; logo_url: string | null; cover_url: string | null; suspendue: boolean | null } | null
  if (!o || o.suspendue) return { title: 'Organisation', robots: { index: false }, alternates: { canonical: null } }
  const lieu = [o.ville, o.pays].filter(Boolean).join(', ')
  const titre = [o.nom, lieu].filter(Boolean).join(' · ')
  const description = o.description || o.slogan || `Tous les événements de ${o.nom}${lieu ? ` (${lieu})` : ''} sur Lotbo : agenda, lieux et dates.`
  const image = [o.cover_url, o.logo_url].find(u => u && /^https?:\/\//.test(u)) ?? null
  return metaPage({ titre, description, chemin: `/organisation/${slug}`, type: 'profile', image: image ? { url: image, alt: o.nom } : null })
}

export default function LayoutOrganisation({ children }: { children: React.ReactNode }) {
  return children
}
