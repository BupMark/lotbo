import { NextResponse } from 'next/server'
import { createClient } from '@supabase/supabase-js'
import { verifierDoublon } from '../../../lib/deduplication'
import { normaliserPays, aliasVille } from '../../../lib/normalisation'
import { verifierAdmin } from '../../../lib/adminAuth'

const CLASSIFICATIONS = [
  { nom: 'Musique',        segment: 'music',  emoji: '🎵', categorie: 'Musique'  },
  { nom: 'Sports',         segment: 'sports', emoji: '🏆', categorie: 'Sport'    },
  { nom: 'Arts & Theatre', segment: 'arts',   emoji: '🎭', categorie: 'Culture'  },
  { nom: 'Family',         segment: 'family', emoji: '👨‍👩‍👧', categorie: 'Autre'    },
]

export async function GET(request: Request) {
  const secret = request.headers.get('x-internal-secret')
  const secretValide = secret === process.env.INTERNAL_API_SECRET
  if (!secretValide) {
    const acces = await verifierAdmin(request)
    if (!acces.ok) {
      return NextResponse.json({ error: 'Non autorisé' }, { status: 401 })
    }
  }

  const supabase = createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_ROLE_KEY!
  )

  const apiKey = process.env.TICKETMASTER_API_KEY
  if (!apiKey) {
    return NextResponse.json({ error: 'TICKETMASTER_API_KEY manquante' }, { status: 500 })
  }

  // Phase 2 (28 nov.) : l'ancienne requête prenait les 20 prochains événements à
  // partir de MAINTENANT (événements du jour même, passés le lendemain : 23 000
  // lignes, 0 à venir). On vise désormais les 60 prochains jours, triés par
  // pertinence, avec une page qui tourne à chaque passage (toutes les 6 h) pour
  // couvrir des événements différents.
  const formatTm = (d: Date) => d.toISOString().split('.')[0] + 'Z'
  const maintenant = Date.now()
  const debutFenetre = formatTm(new Date(maintenant + 24 * 3600 * 1000))      // à partir de demain
  const finFenetre   = formatTm(new Date(maintenant + 60 * 24 * 3600 * 1000)) // jusqu'à J+60
  const PAGES_ROTATION = 10                                                     // 10 × 30 = 300 premiers
  const page = Math.floor(maintenant / (6 * 3600 * 1000)) % PAGES_ROTATION
  let imported = 0
  let skipped  = 0
  let doublons = 0
  const results = []

  for (const classification of CLASSIFICATIONS) {
    try {
      const url = `https://app.ticketmaster.com/discovery/v2/events.json?apikey=${apiKey}&classificationName=${classification.segment}&startDateTime=${debutFenetre}&endDateTime=${finFenetre}&size=30&page=${page}&sort=relevance,desc&expand=venues`

      const res    = await fetch(url)
      const data   = await res.json()
      const events = data._embedded?.events || []

      for (const ev of events) {
        // 1. Doublon même source
        const { data: existing } = await supabase
          .from('evenements').select('id')
          .eq('source', 'ticketmaster').eq('source_id', ev.id).single()
        if (existing) { skipped++; continue }

        const venue     = ev._embedded?.venues?.[0]
        const longitude = parseFloat(venue?.location?.longitude || '0')
        const latitude  = parseFloat(venue?.location?.latitude  || '0')
        if (!longitude || !latitude) { skipped++; continue }

        const date = ev.dates?.start?.localDate || ''
        if (!date) { skipped++; continue }

        // 2. Doublon cross-sources ← SC6
        const dedup = await verifierDoublon(supabase, {
          titre:     ev.name,
          date,
          latitude,
          longitude,
          source_id: ev.id,
        })
        if (dedup.estDoublon) {
          doublons++
          continue
        }

        const ville    = venue?.city?.name    || ''
        // Phase 2 : le code ISO (US, GB…) est plus fiable que le nom (« United States Of America »)
        const pays     = normaliserPays(venue?.country?.countryCode || venue?.country?.name || '')
        const adresse  = venue?.address?.line1 || ''
        const image    = ev.images?.find((img: { ratio: string; width: number; url: string }) =>
          img.ratio === '16_9' && img.width > 500
        )?.url || ev.images?.[0]?.url || null
        const prixMin  = ev.priceRanges?.[0]?.min
        const prix     = prixMin && prixMin > 0 ? 'payant' : 'gratuit'
        const titre    = `${classification.emoji} ${ev.name}`
        const lieu     = [adresse, ville, pays].filter(Boolean).join(', ')
        const heure    = ev.dates?.start?.localTime?.slice(0, 5) || ''
        const genre    = ev.classifications?.[0]?.genre?.name || classification.nom

        // Détection tourisme/loisir mal classé sous "Sports" par Ticketmaster
        // (audit du 13 août : visites guidées, musées, tours de stade —
        // ~101 événements confirmés en base, motifs validés sur échantillon réel)
        const estTourismeLoisir = classification.categorie === 'Sport' && (
          /guided walk/i.test(ev.name) ||
          /fishing/i.test(ev.name) ||
          /visit to/i.test(ev.name) ||
          /^tours:/i.test(ev.name) ||
          /stadium tour/i.test(ev.name) ||
          /museum/i.test(ev.name) ||
          /classic tour at/i.test(ev.name)
        )
        const categorieFinale = estTourismeLoisir ? 'Loisir' : classification.categorie

        const { error } = await supabase.from('evenements').insert([{
          titre,
          lieu,
          // Phase 2 (29 nov.) : ville et pays n'étaient jamais enregistrés →
          // 23 490 événements absents des compteurs, du classement et du suivi de villes
          ville:       ville ? aliasVille(ville) : null,
          pays:        pays || null,
          date,
          date_debut:  date,
          heure_debut: heure,
          description: `${ev.name} · ${genre} · ${ville}${pays ? ', ' + pays : ''}`,
          longitude,
          latitude,
          categorie:   categorieFinale,
          acces:       'public',
          prix,
          image_url:   image,
          statut:      'approuve',
          source:      'ticketmaster',
          source_id:   ev.id,
          lien:        ev.url,
        }])

        if (error) {
          results.push({ titre, error: error.message })
          skipped++
        } else {
          results.push({ titre, lieu, date })
          imported++
        }
      }
    } catch (err) {
      results.push({ classification: classification.nom, error: String(err) })
    }
  }

  return NextResponse.json({
    success: true,
    imported,
    skipped,
    doublons_cross_sources: doublons,
    fenetre: { debut: debutFenetre, fin: finFenetre, page },
    results,
  })
}