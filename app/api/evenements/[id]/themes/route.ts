import { NextResponse } from 'next/server'
import { makeAdminClient } from '../../../../../lib/adminAuth'

// 1er déc. 2026 — Remplace les thèmes et sous-thèmes d'un événement.
// La base n'autorise l'écriture des thèmes qu'au créateur (ajout seul) : cette route,
// avec la clé service, vérifie d'abord le droit d'édition (créateur, propriétaire / admin /
// éditeur de l'organisation, admin LOTBO), comme la page de modification.

export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  const authHeader = request.headers.get('authorization') ?? ''
  const token = authHeader.startsWith('Bearer ') ? authHeader.slice(7) : ''
  if (!token) return NextResponse.json({ error: 'Non authentifié' }, { status: 401 })

  const admin = makeAdminClient()
  const { data: { user }, error: errAuth } = await admin.auth.getUser(token)
  if (errAuth || !user) return NextResponse.json({ error: 'Non authentifié' }, { status: 401 })

  const corps = await request.json().catch(() => null) as { themes?: unknown } | null
  const themes = Array.isArray(corps?.themes)
    ? Array.from(new Set(corps.themes.filter((n): n is number => Number.isInteger(n) && n > 0))).slice(0, 20)
    : null
  if (!themes) return NextResponse.json({ error: 'Thèmes invalides' }, { status: 400 })

  const { data: ev } = await admin.from('evenements').select('id, user_id, organisation_id').eq('id', id).maybeSingle()
  const e = ev as { id: string, user_id: string | null, organisation_id: string | null } | null
  if (!e) return NextResponse.json({ error: 'Événement introuvable' }, { status: 404 })

  let autorise = e.user_id === user.id
  if (!autorise && e.organisation_id) {
    const { data: m } = await admin.from('organisation_membres').select('role')
      .eq('org_id', e.organisation_id).eq('user_id', user.id).limit(1)
    autorise = ((m as { role: string }[] | null) ?? []).some(r => ['owner', 'admin', 'editeur'].includes(r.role))
  }
  if (!autorise) {
    const { data: p } = await admin.from('profiles').select('role').eq('id', user.id).maybeSingle()
    autorise = (p as { role: string | null } | null)?.role === 'admin'
  }
  if (!autorise) return NextResponse.json({ error: 'Non autorisé' }, { status: 403 })

  // Seuls des thèmes existants
  const { data: valides } = themes.length
    ? await admin.from('event_themes').select('id').in('id', themes)
    : { data: [] as { id: number }[] }
  const ids = ((valides as { id: number }[] | null) ?? []).map(t => t.id)

  const { error: errSuppr } = await admin.from('evenement_themes').delete().eq('evenement_id', id)
  if (errSuppr) return NextResponse.json({ error: errSuppr.message }, { status: 500 })
  if (ids.length) {
    const { error: errAjout } = await admin.from('evenement_themes').insert(ids.map(theme_id => ({ evenement_id: id, theme_id })))
    if (errAjout) return NextResponse.json({ error: errAjout.message }, { status: 500 })
  }
  return NextResponse.json({ ok: true, themes: ids })
}
