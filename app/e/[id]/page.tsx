import { permanentRedirect } from 'next/navigation'
import { createClient } from '@supabase/supabase-js'
import { cheminEvenement, uuidDansSegment } from '../../../lib/lienEvenement'

// Ancien lien court de partage /e/<id> : redirection serveur (308) vers la page lisible.
// Les robots de partage suivent la redirection et lisent les bonnes métadonnées.
export const dynamic = 'force-dynamic'

export default async function LienCourtEvenement(
  { params }: { params: Promise<{ id: string }> }
) {
  const { id: segment } = await params
  const id = uuidDansSegment(segment)
  if (!id) permanentRedirect('/')

  let titre: string | null = null
  {
    const supabase = createClient(
      process.env.NEXT_PUBLIC_SUPABASE_URL!,
      process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
    )
    const { data } = await supabase.from('evenements').select('titre').eq('id', id).maybeSingle()
    titre = (data as { titre: string | null } | null)?.titre ?? null
  }

  permanentRedirect(`${cheminEvenement(id, titre)}?utm_source=share&utm_medium=deeplink&utm_campaign=event`)
}
