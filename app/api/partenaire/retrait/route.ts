import { NextResponse } from 'next/server'
import { estUuid } from '../../../../lib/lienEvenement'
import { retirerFiche, verifierPartenaire } from '../../../../lib/partenairesServeur'

/**
 * Le partenaire retire lui-même une de ses fiches de LOTBO : effet immédiat.
 * POST { source, evenementId, motif? }
 */
export async function POST(request: Request) {
  let corps: { source?: unknown; evenementId?: unknown; motif?: unknown }
  try { corps = await request.json() as typeof corps } catch { return NextResponse.json({ code: 'erreur' }, { status: 400 }) }
  const { source, evenementId, motif } = corps ?? {}
  if (typeof source !== 'string' || typeof evenementId !== 'string' || !estUuid(evenementId)) {
    return NextResponse.json({ code: 'erreur' }, { status: 400 })
  }

  try {
    const acces = await verifierPartenaire(request, source)
    if (!acces.ok) return NextResponse.json({ code: acces.code }, { status: acces.status })
    // Aperçu admin : lecture seule (l'admin retire une fiche depuis la fiche elle-même)
    if (acces.apercu) return NextResponse.json({ code: 'apercu' }, { status: 403 })

    if (acces.role !== 'responsable') return NextResponse.json({ code: 'reserve' }, { status: 403 })

    const raison = typeof motif === 'string' && motif.trim() ? motif.trim().slice(0, 500) : null
    const resultat = await retirerFiche(acces.db, acces.partenaire, evenementId, raison, acces.email)
    if (!resultat.ok) return NextResponse.json({ code: resultat.code }, { status: resultat.status })
    return NextResponse.json({ ok: true, retire_le: resultat.retire_le })
  } catch (e: unknown) {
    console.error('[partenaire] retrait impossible :', e instanceof Error ? e.message : e)
    return NextResponse.json({ code: 'erreur' }, { status: 500 })
  }
}
