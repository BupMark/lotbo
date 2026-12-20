import { NextResponse } from 'next/server'
import { createClient } from '@supabase/supabase-js'
import type { NextRequest } from 'next/server'

// Compte un clic vers la billetterie ou le lien en ligne d'un événement.
// Appelé par navigator.sendBeacon : répond toujours 204, sans rien bloquer.

const TYPES = new Set(['billetterie', 'en_ligne'])
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

function makeAdminClient() {
  return createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_ROLE_KEY!,
    { auth: { autoRefreshToken: false, persistSession: false } }
  )
}

function domaineDe(lien: string | null): string | null {
  if (!lien) return null
  try {
    return new URL(lien).hostname.replace(/^www\./, '').slice(0, 100)
  } catch {
    return null
  }
}

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id: evenementId } = await params
  const vide = new NextResponse(null, { status: 204 })
  if (!UUID.test(evenementId)) return vide

  try {
    const brut = await request.text()
    if (brut.length > 1000) return vide
    const corps: unknown = brut ? JSON.parse(brut) : {}
    const d = (typeof corps === 'object' && corps !== null ? corps : {}) as Record<string, unknown>
    const type = typeof d.type === 'string' && TYPES.has(d.type) ? d.type : 'billetterie'
    const sessionId = typeof d.session_id === 'string' ? d.session_id.slice(0, 100) : null

    const admin = makeAdminClient()
    const { data: ev } = await admin
      .from('evenements')
      .select('source, lien')
      .eq('id', evenementId)
      .maybeSingle()
    if (!ev) return vide

    const { error } = await admin.from('clics_sortants').insert([{
      evenement_id: evenementId,
      type,
      session_id: sessionId,
      source: typeof ev.source === 'string' ? ev.source.slice(0, 60) : null,
      domaine: domaineDe(typeof ev.lien === 'string' ? ev.lien : null),
    }])
    if (error) console.error(JSON.stringify({ type: 'clic_sortant_echec', message: error.message }))
  } catch {
    // Corps illisible : ignoré.
  }
  return vide
}
