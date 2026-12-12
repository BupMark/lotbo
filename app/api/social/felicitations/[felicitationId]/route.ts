import { NextResponse } from 'next/server'
import { contexteSocial } from '../../../../../lib/socialServeur'

// Supprimer une félicitation reçue (n° 16) : elle est vraiment effacée, pas seulement masquée.

export async function DELETE(request: Request, { params }: { params: Promise<{ felicitationId: string }> }) {
  const { felicitationId } = await params
  const ctx = await contexteSocial(request)
  if (!ctx.ok) return ctx.reponse
  const { error } = await ctx.db.from('felicitations').delete().eq('id', felicitationId).eq('destinataire_id', ctx.userId)
  if (error) return NextResponse.json({ error: 'ENREGISTREMENT' }, { status: 500 })
  return NextResponse.json({ ok: true })
}
