import { NextResponse } from 'next/server'
import { makeAdminClient, verifierAdmin } from '../../../../lib/adminAuth'
import { FONCTIONNALITES, type CleFonctionnalite } from '../../../../lib/fonctionnalites'

// Admin › Paramètres › Fonctionnalités : activer ou désactiver une fonctionnalité prête.
// GET → { fonctionnalites: [{ cle, active, description, modifie_le }] }   ·   PATCH { cle, active }

export async function GET(request: Request) {
  const acces = await verifierAdmin(request)
  if (!acces.ok) return NextResponse.json({ error: 'Non autorisé' }, { status: 401 })
  const { data } = await makeAdminClient().from('fonctionnalites').select('cle, active, description, modifie_le').order('cle')
  return NextResponse.json({ fonctionnalites: data ?? [] })
}

export async function PATCH(request: Request) {
  const acces = await verifierAdmin(request)
  if (!acces.ok) return NextResponse.json({ error: 'Non autorisé' }, { status: 401 })
  const corps = (await request.json().catch(() => null)) as { cle?: unknown; active?: unknown } | null
  if (!(FONCTIONNALITES as readonly string[]).includes(String(corps?.cle)) || typeof corps?.active !== 'boolean') {
    return NextResponse.json({ error: 'REQUETE' }, { status: 400 })
  }
  const { error } = await makeAdminClient().from('fonctionnalites')
    .update({ active: corps.active, modifie_le: new Date().toISOString(), modifie_par: acces.userId })
    .eq('cle', corps.cle as CleFonctionnalite)
  if (error) return NextResponse.json({ error: 'ENREGISTREMENT' }, { status: 500 })
  return NextResponse.json({ ok: true })
}
