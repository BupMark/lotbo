import { NextResponse } from 'next/server'
import { contexteSocial, cibleValide, nomMembre } from '../../../../../lib/socialServeur'
import { blocageEntre, socialRestreint, DELAI_FELICITATION_MS } from '../../../../../lib/social'

// Féliciter un membre (n° 16) : un simple « 👏 », sans message, une fois par semaine par personne.
// Blocage : réponse « ok » sans rien enregistrer (blocage silencieux).

export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  const ctx = await contexteSocial(request)
  if (!ctx.ok) return ctx.reponse
  const { db, userId } = ctx
  const erreur = await cibleValide(db, userId, id)
  if (erreur) return erreur
  if (await socialRestreint(db, userId)) return NextResponse.json({ error: 'RESTREINT' }, { status: 403 })

  const { data: cible } = await db.from('profiles').select('profil_prive').eq('id', id).maybeSingle()
  if ((cible as { profil_prive: boolean | null } | null)?.profil_prive) return NextResponse.json({ error: 'INTROUVABLE' }, { status: 404 })

  const { data: derniere } = await db.from('felicitations').select('created_at')
    .eq('emetteur_id', userId).eq('destinataire_id', id).order('created_at', { ascending: false }).limit(1).maybeSingle()
  const der = (derniere as { created_at: string } | null)?.created_at
  if (der) {
    const prochaine = new Date(der).getTime() + DELAI_FELICITATION_MS
    if (prochaine > Date.now()) return NextResponse.json({ error: 'DEJA', prochaine: new Date(prochaine).toISOString() }, { status: 429 })
  }
  const prochaine = new Date(Date.now() + DELAI_FELICITATION_MS).toISOString()
  if (await blocageEntre(db, userId, id)) return NextResponse.json({ ok: true, prochaine })

  const { error } = await db.from('felicitations').insert({ emetteur_id: userId, destinataire_id: id })
  if (error) return NextResponse.json({ error: 'ENREGISTREMENT' }, { status: 500 })
  await db.from('notifications').insert({
    user_id: id, type: 'social_felicitation', lu: false,
    titre: `${await nomMembre(db, userId)} t'a félicité 👏`, message: '', lien: '/profil?tab=parametres#social',
  })
  return NextResponse.json({ ok: true, prochaine })
}
