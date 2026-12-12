import { NextResponse } from 'next/server'
import { contexteSocial, cibleValide, nomMembre } from '../../../../../lib/socialServeur'
import { blocageEntre, socialRestreint } from '../../../../../lib/social'

// Suivre (POST) ou ne plus suivre (DELETE) un membre (n° 16).
// Blocage dans un sens ou dans l'autre : réponse « ok » sans rien enregistrer (blocage silencieux).

export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  const ctx = await contexteSocial(request)
  if (!ctx.ok) return ctx.reponse
  const { db, userId } = ctx
  const erreur = await cibleValide(db, userId, id)
  if (erreur) return erreur
  if (await socialRestreint(db, userId)) return NextResponse.json({ error: 'RESTREINT' }, { status: 403 })

  const { data: cible } = await db.from('profiles').select('autoriser_abonnes, profil_prive').eq('id', id).maybeSingle()
  const c = cible as { autoriser_abonnes: boolean | null; profil_prive: boolean | null } | null
  if (!c || c.profil_prive || c.autoriser_abonnes === false) return NextResponse.json({ error: 'NON_SUIVABLE' }, { status: 403 })
  if (await blocageEntre(db, userId, id)) return NextResponse.json({ ok: true })

  const { data: insere, error } = await db.from('suivis_utilisateurs')
    .upsert({ suiveur_id: userId, suivi_id: id }, { onConflict: 'suiveur_id,suivi_id', ignoreDuplicates: true })
    .select('id')
  if (error) return NextResponse.json({ error: 'ENREGISTREMENT' }, { status: 500 })

  if ((insere ?? []).length) {
    await db.from('notifications').insert({
      user_id: id, type: 'social_suivi', lu: false,
      titre: `${await nomMembre(db, userId)} te suit`, message: '', lien: `/membre/${userId}`,
    })
  }
  return NextResponse.json({ ok: true })
}

export async function DELETE(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  const ctx = await contexteSocial(request)
  if (!ctx.ok) return ctx.reponse
  const { error } = await ctx.db.from('suivis_utilisateurs').delete().eq('suiveur_id', ctx.userId).eq('suivi_id', id)
  if (error) return NextResponse.json({ error: 'ENREGISTREMENT' }, { status: 500 })
  return NextResponse.json({ ok: true })
}
