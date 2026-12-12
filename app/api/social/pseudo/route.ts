import { NextResponse } from 'next/server'
import { contexteSocial } from '../../../../lib/socialServeur'
import { normaliserPseudo, prochainChangement, verifierPseudo } from '../../../../lib/pseudo'

// Changer son nom de profil (adresse /membre/<nom>) : une fois tous les 30 jours (n° 16 suite).
// POST { pseudo } → { ok, pseudo, pseudo_modifiable_le } ou { error: FORMAT | RESERVE | PRIS | DELAI }

export async function POST(request: Request) {
  const ctx = await contexteSocial(request)
  if (!ctx.ok) return ctx.reponse
  const { db, userId } = ctx
  const corps = (await request.json().catch(() => null)) as { pseudo?: unknown } | null
  const pseudo = normaliserPseudo(typeof corps?.pseudo === 'string' ? corps.pseudo : '')
  const erreur = verifierPseudo(pseudo)
  if (erreur) return NextResponse.json({ error: erreur }, { status: 400 })

  const { data: prof } = await db.from('profiles').select('pseudo, pseudo_modifie_le').eq('id', userId).maybeSingle()
  const p = prof as { pseudo: string | null; pseudo_modifie_le: string | null } | null
  if (p?.pseudo === pseudo) return NextResponse.json({ ok: true, pseudo, pseudo_modifiable_le: prochainChangement(p.pseudo_modifie_le) })
  const attente = prochainChangement(p?.pseudo_modifie_le ?? null)
  if (attente) return NextResponse.json({ error: 'DELAI', pseudo_modifiable_le: attente }, { status: 429 })

  const { count } = await db.from('profiles').select('id', { count: 'exact', head: true }).eq('pseudo', pseudo).neq('id', userId)
  if ((count ?? 0) > 0) return NextResponse.json({ error: 'PRIS' }, { status: 409 })
  const maintenant = new Date().toISOString()
  const { error } = await db.from('profiles').update({ pseudo, pseudo_modifie_le: maintenant }).eq('id', userId)
  if (error) return NextResponse.json({ error: error.code === '23505' ? 'PRIS' : 'ENREGISTREMENT' }, { status: error.code === '23505' ? 409 : 500 })
  return NextResponse.json({ ok: true, pseudo, pseudo_modifiable_le: prochainChangement(maintenant) })
}
