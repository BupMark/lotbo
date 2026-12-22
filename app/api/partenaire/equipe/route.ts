import { NextResponse } from 'next/server'
import {
  chargerEquipe, inviterCollegue, renvoyerInvitationCollegue, retirerCollegue, verifierPartenaire,
} from '../../../../lib/partenairesServeur'
import { emailValide } from '../../../../lib/espacePartenaires'

/**
 * Le responsable d'un espace partenaire gère son équipe.
 * POST { source, action: 'inviter' | 'renvoyer' | 'retirer', email } → { equipe, emailEnvoye? }
 */
const refus = (code: string, status: number) => NextResponse.json({ code }, { status })

export async function POST(request: Request) {
  let corps: { source?: unknown; action?: unknown; email?: unknown }
  try { corps = await request.json() as typeof corps } catch { return refus('erreur', 400) }
  const { source, action } = corps ?? {}
  if (typeof source !== 'string' || (action !== 'inviter' && action !== 'renvoyer' && action !== 'retirer')) return refus('erreur', 400)
  const email = typeof corps.email === 'string' ? corps.email.trim().toLowerCase() : ''
  if (!emailValide(email)) return refus('emailInvalide', 400)

  try {
    const acces = await verifierPartenaire(request, source)
    if (!acces.ok) return refus(acces.code, acces.status)
    // Aperçu admin : lecture seule. Membre : il voit les chiffres, sans gérer l'équipe.
    if (acces.apercu || acces.role !== 'responsable') return refus('reserve', 403)

    const { db, partenaire } = acces
    const resultat = action === 'inviter' ? await inviterCollegue(db, partenaire, email, acces.email)
      : action === 'renvoyer' ? await renvoyerInvitationCollegue(db, partenaire, email, acces.email)
      : await retirerCollegue(db, partenaire, email)
    if (!resultat.ok) return refus(resultat.code, resultat.status)
    return NextResponse.json({ equipe: await chargerEquipe(db, partenaire.id, acces.email), emailEnvoye: resultat.emailEnvoye })
  } catch (e: unknown) {
    console.error('[partenaire] équipe :', e instanceof Error ? e.message : e)
    return refus('erreur', 500)
  }
}
