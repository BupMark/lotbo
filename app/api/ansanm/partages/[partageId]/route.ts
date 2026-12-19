import { NextResponse } from 'next/server'
import { contexteSocial } from '../../../../../lib/socialServeur'
import { estPublicPartage } from '../../../../../lib/partagesAnsanm'

// Ma carte partagée sur Ansanm : changer le public (PATCH { public }) ou la retirer (DELETE).
// Seul l'auteur peut le faire ; une carte retirée par l'admin reste retirée.

export async function PATCH(request: Request, { params }: { params: Promise<{ partageId: string }> }) {
  const { partageId } = await params
  const ctx = await contexteSocial(request)
  if (!ctx.ok) return ctx.reponse
  const corps = (await request.json().catch(() => null)) as { public?: unknown } | null
  if (!estPublicPartage(corps?.public)) return NextResponse.json({ error: 'REQUETE' }, { status: 400 })
  const { data, error } = await ctx.db.from('partages_ansanm').update({ public: corps.public })
    .eq('id', partageId).eq('user_id', ctx.userId).is('retire_le', null).select('id, public, expression').maybeSingle()
  if (error) return NextResponse.json({ error: 'ENREGISTREMENT' }, { status: 500 })
  if (!data) return NextResponse.json({ error: 'INTROUVABLE' }, { status: 404 })
  return NextResponse.json({ partage: data })
}

export async function DELETE(request: Request, { params }: { params: Promise<{ partageId: string }> }) {
  const { partageId } = await params
  const ctx = await contexteSocial(request)
  if (!ctx.ok) return ctx.reponse
  const { error } = await ctx.db.from('partages_ansanm').update({ retire_le: new Date().toISOString() })
    .eq('id', partageId).eq('user_id', ctx.userId).is('retire_le', null)
  if (error) return NextResponse.json({ error: 'ENREGISTREMENT' }, { status: 500 })
  return NextResponse.json({ ok: true })
}
