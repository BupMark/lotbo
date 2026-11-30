import type { Metadata } from 'next'
import { redirect } from 'next/navigation'
import { createClient } from '@supabase/supabase-js'
import EvenementClient from './EvenementClient'
import { cache } from 'react'
import { estUuid, resoudreIdEvenement, urlEvenement } from '../../../lib/lienEvenement'

// Client serveur : clé service si disponible (voit aussi les doublons fusionnés), sinon anonyme
function clientServeur() {
  const cle = process.env.SUPABASE_SERVICE_ROLE_KEY
  return cle
    ? createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, cle, { auth: { autoRefreshToken: false, persistSession: false } })
    : createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!)
}

// Une seule résolution par requête (partagée entre generateMetadata et la page)
const idDepuisUrl = cache(async (segment: string) => resoudreIdEvenement(clientServeur(), segment))

// ── OG image : priorité absolue à la photo du contributeur/organisateur.
// Si absente, on ne force AUCUNE image ici — Next.js bascule automatiquement
// sur le fichier de convention opengraph-image.tsx (carte brandée avec
// titre/lieu/date en overlay), plutôt qu'une photo Unsplash générique sans
// rapport avec l'événement réel.

// ── Petits outils de texte pour le partage ───────────────────────────────────
function propre(texte: string | null | undefined): string {
  return (texte ?? '').replace(/\s+/g, ' ').trim()
}

function couper(texte: string, max: number): string {
  if (texte.length <= max) return texte
  const coupe = texte.slice(0, max - 1)
  const espace = coupe.lastIndexOf(' ')
  return (espace > max * 0.6 ? coupe.slice(0, espace) : coupe).replace(/[\s,.;:!?-]+$/, '') + '…'
}

function dateLisible(date: string | null | undefined): string {
  if (!date || !/^\d{4}-\d{2}-\d{2}/.test(date)) return ''
  const d = new Date(`${date.slice(0, 10)}T12:00:00Z`)
  if (Number.isNaN(d.getTime())) return ''
  return new Intl.DateTimeFormat('fr-FR', { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' }).format(d)
}

// ── generateMetadata ──────────────────────────────────────────────────────────
export async function generateMetadata(
  { params }: { params: Promise<{ id: string }> }
): Promise<Metadata> {
  const { id: segment } = await params
  const id = await idDepuisUrl(segment)
  if (!id) return { title: { absolute: 'Événement introuvable · Lotbo' }, robots: { index: false } }

  const supabase = createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
  )

  const { data, error } = await supabase
    .from('evenements')
    .select('titre, lieu, date, description, image_url, categorie, ville, pays')
    .eq('id', id)
    .eq('statut', 'approuve')
    .maybeSingle()

  const ev = data as {
    titre: string | null; lieu: string | null; date: string | null; description: string | null
    image_url: string | null; categorie: string | null; ville: string | null; pays: string | null
  } | null

  if (!ev) {
    // Erreur réseau passagère : titre neutre, sans désindexer la page
    if (error) return { title: { absolute: 'Événement · Lotbo' } }
    return { title: { absolute: 'Événement introuvable · Lotbo' }, robots: { index: false } }
  }

  const titre     = propre(ev.titre) || 'Événement'
  const ville     = propre(ev.ville)
  const lieu      = propre(ev.lieu)
  const categorie = propre(ev.categorie)
  const quand     = dateLisible(ev.date)

  // Titre SEO : « Titre · Ville · sam. 12 déc. 2026 | Lotbo »
  const titreSeo = [titre, ville && !titre.toLowerCase().includes(ville.toLowerCase()) ? ville : '', quand]
    .filter(Boolean).join(' · ')

  // Résumé factuel si la description manque ou est trop courte
  const resume = [
    categorie ? categorie.charAt(0).toUpperCase() + categorie.slice(1) : 'Événement',
    lieu || ville ? `à ${lieu || ville}${lieu && ville && !lieu.includes(ville) ? `, ${ville}` : ''}` : '',
    quand ? `le ${quand}` : '',
  ].filter(Boolean).join(' ') + '. Lieu, horaires et infos sur Lotbo.'

  const texte = propre(ev.description)
  const description = couper(texte.length >= 40 ? texte : resume, 160)

  const url = urlEvenement(id, ev.titre)
  const image = ev.image_url && /^https?:\/\//.test(ev.image_url) ? ev.image_url : null

  return {
    title: { absolute: `${titreSeo} | Lotbo` },
    description,
    alternates: { canonical: url },
    openGraph: {
      title:       titreSeo,
      description,
      url,
      siteName:    'Lotbo',
      type:        'article',
      locale:      'fr_FR',
      // Sans photo réelle, opengraph-image.tsx (carte brandée) prend le relais automatiquement
      ...(image ? { images: [{ url: image, alt: titre }] } : {}),
    },
    twitter: {
      card:        'summary_large_image',
      site:        '@Lotboapp',
      title:       titreSeo,
      description,
      ...(image ? { images: [image] } : {}),
    },
  }
}

// ── Page ──────────────────────────────────────────────────────────────────────
export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id: segment } = await params
  const id = await idDepuisUrl(segment)

  // Doublon fusionné (Admin › Doublons) : l'ancienne adresse mène à l'événement gardé
  if (id && estUuid(id) && process.env.SUPABASE_SERVICE_ROLE_KEY) {
    const { data } = await clientServeur().from('evenements').select('fusionne_dans').eq('id', id).maybeSingle()
    const cible = (data as { fusionne_dans: string | null } | null)?.fusionne_dans
    if (cible && cible !== id) redirect(`/evenement/${cible}`)
  }
  return <EvenementClient idResolu={id ?? ''} />
}
