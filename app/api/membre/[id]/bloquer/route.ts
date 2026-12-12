import { NextResponse } from 'next/server'
import { contexteSocial, cibleValide } from '../../../../../lib/socialServeur'

// Bloquer (POST) ou débloquer (DELETE) un membre (n° 16).
// Bloquer coupe tout suivi dans les deux sens, sans prévenir la personne.

export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  const ctx = await contexteSocial(request)
  if (!ctx.ok) return ctx.reponse
  const { db, userId } = ctx
  const erreur = await cibleValide(db, userId, id)
  if (erreur) return erreur

  const { error } = await db.from('blocages_utilisateurs')
    .upsert({ bloqueur_id: userId, bloque_id: id, par_admin: false }, { onConflict: 'bloqueur_id,bloque_id', ignoreDuplicates: true })
  if (error) return NextResponse.json({ error: 'ENREGISTREMENT' }, { status: 500 })
  await db.from('suivis_utilisateurs').delete()
    .or(`and(suiveur_id.eq.${userId},suivi_id.eq.${id}),and(suiveur_id.eq.${id},suivi_id.eq.${userId})`)
  return NextResponse.json({ ok: true })
}

export async function DELETE(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  const ctx = await contexteSocial(request)
  if (!ctx.ok) return ctx.reponse
  // Un blocage décidé par l'admin ne se lève pas depuis le profil
  const { error } = await ctx.db.from('blocages_utilisateurs').delete()
    .eq('bloqueur_id', ctx.userId).eq('bloque_id', id).eq('par_admin', false)
  if (error) return NextResponse.json({ error: 'ENREGISTREMENT' }, { status: 500 })
  return NextResponse.json({ ok: true })
}
