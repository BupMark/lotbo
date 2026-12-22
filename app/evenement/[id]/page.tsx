import type { Metadata } from 'next'
import { redirect } from 'next/navigation'
import { createClient } from '@supabase/supabase-js'
import EvenementClient from './EvenementClient'
import { cache } from 'react'
import tzLookup from '@photostructure/tz-lookup'
import { estUuid, resoudreIdEvenement, urlEvenement } from '../../../lib/lienEvenement'
import { sourcesIndexationInterdite } from '../../../lib/sourcesIndexation'

// Client serveur : clé service si disponible (voit aussi les doublons fusionnés), sinon anonyme
function clientServeur() {
  const cle = process.env.SUPABASE_SERVICE_ROLE_KEY
  return cle
    ? createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, cle, { auth: { autoRefreshToken: false, persistSession: false } })
    : createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!)
}

// Une seule résolution par requête (partagée entre generateMetadata et la page)
const idDepuisUrl = cache(async (segment: string) => resoudreIdEvenement(clientServeur(), segment))

interface EvenementSeo {
  titre: string | null; lieu: string | null; date: string | null; date_fin: string | null
  heure_debut: string | null; heure_fin: string | null; fuseau_organisateur: string | null
  description: string | null; image_url: string | null; categorie: string | null
  ville: string | null; pays: string | null; latitude: number | null; longitude: number | null
  prix: string | null; organisateur: string | null; lien: string | null; source: string | null; annule_at: string | null
}

// Une seule lecture de l'événement approuvé par requête (métadonnées + données structurées)
const lireEvenement = cache(async (id: string) => {
  const supabase = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!)
  const { data, error } = await supabase
    .from('evenements')
    .select('titre, lieu, date, date_fin, heure_debut, heure_fin, fuseau_organisateur, description, image_url, categorie, ville, pays, latitude, longitude, prix, organisateur, lien, source, annule_at')
    .eq('id', id)
    .eq('statut', 'approuve')
    .maybeSingle()
  return { ev: data as EvenementSeo | null, error }
})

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
  if (!id) return { title: { absolute: 'Événement introuvable · Lotbo' }, robots: { index: false }, alternates: { canonical: null } }

  const { ev, error } = await lireEvenement(id)

  if (!ev) {
    // Erreur réseau passagère : titre neutre, sans désindexer la page
    if (error) return { title: { absolute: 'Événement · Lotbo' }, alternates: { canonical: null } }
    return { title: { absolute: 'Événement introuvable · Lotbo' }, robots: { index: false }, alternates: { canonical: null } }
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

  // Source dont l'indexation est interdite (sources_reglages) : page visible, mais pas dans les moteurs
  const interdite = !!ev.source && (await sourcesIndexationInterdite()).has(ev.source)

  return {
    title: { absolute: `${titreSeo} | Lotbo` },
    ...(interdite ? { robots: { index: false, follow: false } } : {}),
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
  const donnees = id && estUuid(id) ? await donneesStructurees(id) : null
  return (
    <>
      {donnees && (
        <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(donnees).replace(/</g, '\\u003c') }} />
      )}
      <EvenementClient idResolu={id ?? ''} />
    </>
  )
}

// ── Données structurées schema.org Event (résultats enrichis « Événements » de Google) ──
// Fuseau : celui de l'organisateur, sinon déduit des coordonnées ; l'heure est écrite avec son décalage.
function decalageIso(fuseau: string, jour: string): string {
  try {
    const d = new Date(`${jour}T12:00:00Z`)
    const parts = new Intl.DateTimeFormat('en-US', { timeZone: fuseau, hourCycle: 'h23', year: 'numeric', month: 'numeric', day: 'numeric', hour: 'numeric', minute: 'numeric' }).formatToParts(d)
    const v = (t: string) => Number(parts.find(p => p.type === t)?.value)
    const min = Math.round((Date.UTC(v('year'), v('month') - 1, v('day'), v('hour'), v('minute')) - d.getTime()) / 60000)
    const a = Math.abs(min)
    return `${min < 0 ? '-' : '+'}${String(Math.floor(a / 60)).padStart(2, '0')}:${String(a % 60).padStart(2, '0')}`
  } catch {
    return ''
  }
}

function dateHeure(jour: string | null, heure: string | null, fuseau: string | null): string | undefined {
  if (!jour || !/^\d{4}-\d{2}-\d{2}/.test(jour)) return undefined
  const j = jour.slice(0, 10)
  if (!heure || !/^\d{1,2}:\d{2}/.test(heure)) return j
  const [h, m] = heure.split(':')
  return `${j}T${h.padStart(2, '0')}:${m.slice(0, 2)}:00${fuseau ? decalageIso(fuseau, j) : ''}`
}

function prixSchema(prix: string | null): { gratuit: boolean, montant: number | null, devise: string | null } | null {
  const p = propre(prix).toLowerCase()
  if (!p) return null
  if (/gratuit|free|gratis|gratuito|gratis|^0+([.,]0+)?\b/.test(p)) return { gratuit: true, montant: 0, devise: null }
  const n = p.match(/(\d+(?:[.,]\d{1,2})?)/)
  const devise = /€|eur/.test(p) ? 'EUR' : /htg|gourde|\bg\b/.test(p) ? 'HTG' : /\$|usd/.test(p) ? 'USD' : /£|gbp/.test(p) ? 'GBP' : /xof|fcfa|cfa/.test(p) ? 'XOF' : null
  return n ? { gratuit: false, montant: Number(n[1].replace(',', '.')), devise } : null
}

async function donneesStructurees(id: string): Promise<Record<string, unknown> | null> {
  const { ev } = await lireEvenement(id)
  if (!ev || !ev.date) return null
  let fuseau = ev.fuseau_organisateur
  if (!fuseau && typeof ev.latitude === 'number' && typeof ev.longitude === 'number') {
    try { fuseau = tzLookup(ev.latitude, ev.longitude) } catch { fuseau = null }
  }
  const url = urlEvenement(id, ev.titre)
  const lieu = propre(ev.lieu) || propre(ev.ville)
  const prix = prixSchema(ev.prix)
  const image = ev.image_url && /^https?:\/\//.test(ev.image_url) ? [ev.image_url] : [`${url}/opengraph-image`]
  return {
    '@context': 'https://schema.org',
    '@type': 'Event',
    name: propre(ev.titre) || 'Événement',
    description: couper(propre(ev.description) || `${propre(ev.titre)} à ${lieu}.`, 500),
    startDate: dateHeure(ev.date, ev.heure_debut, fuseau),
    ...(ev.date_fin || ev.heure_fin ? { endDate: dateHeure(ev.date_fin || ev.date, ev.heure_fin, fuseau) } : {}),
    eventStatus: ev.annule_at ? 'https://schema.org/EventCancelled' : 'https://schema.org/EventScheduled',
    eventAttendanceMode: 'https://schema.org/OfflineEventAttendanceMode',
    url,
    image,
    location: {
      '@type': 'Place',
      name: lieu || 'Lieu à confirmer',
      address: {
        '@type': 'PostalAddress',
        ...(propre(ev.lieu) ? { streetAddress: propre(ev.lieu) } : {}),
        ...(propre(ev.ville) ? { addressLocality: propre(ev.ville) } : {}),
        ...(propre(ev.pays) ? { addressCountry: propre(ev.pays) } : {}),
      },
      ...(typeof ev.latitude === 'number' && typeof ev.longitude === 'number'
        ? { geo: { '@type': 'GeoCoordinates', latitude: ev.latitude, longitude: ev.longitude } } : {}),
    },
    ...(propre(ev.organisateur) ? { organizer: { '@type': 'Organization', name: propre(ev.organisateur) } } : {}),
    ...(prix ? {
      isAccessibleForFree: prix.gratuit,
      offers: {
        '@type': 'Offer',
        price: prix.montant ?? 0,
        ...(prix.devise ? { priceCurrency: prix.devise } : {}),
        availability: 'https://schema.org/InStock',
        url: ev.lien && /^https?:\/\//.test(ev.lien) ? ev.lien : url,
      },
    } : {}),
  }
}
