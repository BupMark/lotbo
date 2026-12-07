import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@supabase/supabase-js'

export const dynamic = 'force-dynamic'
export const maxDuration = 60

/**
 * CRON — Suppression définitive des événements retirés depuis plus de 90 jours (T-JURIDIQUE-1, 7 déc. 2026)
 * Les participations partent avec l'événement (ON DELETE CASCADE). L'image de l'événement est
 * effacée du bucket « evenements » quand elle y est stockée.
 * Déclenché par GitHub Actions chaque nuit (.github/workflows/cron-purger-evenements-retires.yml).
 */

const MARQUEUR_BUCKET = '/storage/v1/object/public/evenements/'

/** Chemin du fichier dans le bucket « evenements », ou null si l'image est ailleurs. */
function cheminImage(url: string | null): string | null {
  if (!url) return null
  const i = url.indexOf(MARQUEUR_BUCKET)
  if (i < 0) return null
  const chemin = decodeURIComponent(url.slice(i + MARQUEUR_BUCKET.length).split('?')[0])
  return chemin || null
}

export async function GET(request: NextRequest) {
  const secret = request.headers.get('x-internal-secret')
  if (secret !== process.env.INTERNAL_API_SECRET) {
    return NextResponse.json({ error: 'Non autorisé' }, { status: 401 })
  }

  const admin = createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_ROLE_KEY!,
    { auth: { autoRefreshToken: false, persistSession: false } }
  )

  const limite = new Date(Date.now() - 90 * 24 * 60 * 60 * 1000).toISOString()

  // 1. Images des événements à supprimer (avant la suppression des lignes)
  const { data: aPurger, error: lectureErreur } = await admin
    .from('evenements')
    .select('id, image_url')
    .eq('suppression_demandee', true)
    .lt('suppression_demandee_at', limite)
    .limit(1000)

  if (lectureErreur) {
    return NextResponse.json({ error: lectureErreur.message }, { status: 500 })
  }

  const lignes = (aPurger ?? []) as { id: string; image_url: string | null }[]
  const fichiers = lignes.map(l => cheminImage(l.image_url)).filter((c): c is string => c !== null)
  let imagesEffacees = 0
  if (fichiers.length > 0) {
    const { data: retires, error: stockageErreur } = await admin.storage.from('evenements').remove(fichiers)
    if (stockageErreur) console.error('[CRON purge événements] images :', stockageErreur.message)
    imagesEffacees = retires?.length ?? 0
  }

  // 2. Suppression définitive (fonction SQL, réservée au serveur)
  const { data: nb, error: purgeErreur } = await admin.rpc('purger_evenements_retires')
  if (purgeErreur) {
    return NextResponse.json({ error: purgeErreur.message }, { status: 500 })
  }

  // 3. Avis d'organisations retirés depuis plus de 90 jours (n° 14) : effacement définitif
  const { data: avisEfface, error: avisErreur } = await admin.from('avis_organisations').delete().lt('supprime_le', limite).select('id')
  if (avisErreur) console.error('[CRON purge] avis :', avisErreur.message)

  return NextResponse.json({ success: true, evenementsSupprimes: typeof nb === 'number' ? nb : 0, imagesEffacees, avisEffaces: avisEfface?.length ?? 0 })
}
