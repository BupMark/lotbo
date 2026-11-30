import type { Metadata } from 'next'
import { createClient } from '@supabase/supabase-js'

// Métadonnées de partage de la vitrine d'une organisation (la page elle-même est côté navigateur)
export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params
  const supabase = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!)
  const { data } = await supabase.from('organisations')
    .select('nom, slogan, description, ville, pays, logo_url, cover_url, suspendue').eq('slug', slug).maybeSingle()
  const o = data as { nom: string; slogan: string | null; description: string | null; ville: string | null; pays: string | null; logo_url: string | null; cover_url: string | null; suspendue: boolean | null } | null
  if (!o || o.suspendue) return { title: { absolute: 'Organisation · Lotbo' }, robots: { index: false } }
  const lieu = [o.ville, o.pays].filter(Boolean).join(', ')
  const titre = [o.nom, lieu].filter(Boolean).join(' · ')
  const brut = (o.description || o.slogan || `Événements de ${o.nom} sur Lotbo.`).replace(/\s+/g, ' ').trim()
  const description = brut.length > 160 ? `${brut.slice(0, 157).replace(/\s+\S*$/, '')}…` : brut
  const image = [o.cover_url, o.logo_url].find(u => u && /^https?:\/\//.test(u)) ?? null
  const url = `/organisation/${slug}`
  return {
    title: { absolute: `${titre} | Lotbo` },
    description,
    alternates: { canonical: url },
    openGraph: { title: titre, description, url, siteName: 'Lotbo', type: 'profile', ...(image ? { images: [{ url: image, alt: o.nom }] } : {}) },
    twitter: { card: image ? 'summary_large_image' : 'summary', site: '@Lotboapp', title: titre, description, ...(image ? { images: [image] } : {}) },
  }
}

export default function LayoutOrganisation({ children }: { children: React.ReactNode }) {
  return children
}
