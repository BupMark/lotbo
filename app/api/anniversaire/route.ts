import { NextResponse } from 'next/server'
import { makeAdminClient } from '../../../lib/adminAuth'

// Anniversaire LOTBO du membre connecté (Authorization: Bearer <jeton de session>).
// GET  → anniversaire pas encore vu (30 derniers jours), ou { anniversaire: null }
// POST { id, action: 'vu' | 'partage' } → marque comme vu / compte un partage

async function utilisateur(request: Request) {
  const h = request.headers.get('authorization') ?? ''
  const jeton = h.startsWith('Bearer ') ? h.slice(7) : ''
  if (!jeton) return null
  const admin = makeAdminClient()
  const { data } = await admin.auth.getUser(jeton)
  return data.user ? { admin, id: data.user.id } : null
}

export async function GET(request: Request) {
  const u = await utilisateur(request)
  if (!u) return NextResponse.json({ anniversaire: null })
  const depuis = new Date(Date.now() - 30 * 86400000).toISOString()
  const { data } = await u.admin.from('anniversaires_lotbo')
    .select('id, palier, atteint_le, stats')
    .eq('user_id', u.id).is('vu_le', null).gte('created_at', depuis)
    .order('created_at', { ascending: false }).limit(1).maybeSingle()
  const a = data as { id: string; palier: string; atteint_le: string; stats: Record<string, unknown> } | null
  return NextResponse.json({ anniversaire: a && a.stats && 'prenom' in a.stats ? a : null })
}

export async function POST(request: Request) {
  const u = await utilisateur(request)
  if (!u) return NextResponse.json({ error: 'Non autorisé' }, { status: 401 })
  const corps = await request.json().catch(() => ({})) as { id?: string; action?: string }
  if (!corps.id || !/^[0-9a-f-]{36}$/i.test(corps.id)) return NextResponse.json({ error: 'id' }, { status: 400 })
  const { data } = await u.admin.from('anniversaires_lotbo').select('id, partages, vu_le')
    .eq('id', corps.id).eq('user_id', u.id).maybeSingle()
  const a = data as { id: string; partages: number; vu_le: string | null } | null
  if (!a) return NextResponse.json({ error: 'introuvable' }, { status: 404 })
  const maj: Record<string, unknown> = {}
  if (corps.action === 'vu' || corps.action === 'partage') maj.vu_le = a.vu_le ?? new Date().toISOString()
  if (corps.action === 'partage') maj.partages = a.partages + 1
  if (Object.keys(maj).length) await u.admin.from('anniversaires_lotbo').update(maj).eq('id', a.id)
  return NextResponse.json({ ok: true })
}
