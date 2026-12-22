import { NextResponse } from 'next/server'
import {
  PERIODES_PARTENAIRE, ajouterJours, debutPeriode, jourUtc, regrouperBarres, totalEntre,
  type DonneesPartenaire, type PeriodePartenaire,
} from '../../../lib/espacePartenaires'
import { chargerEquipe, chargerFiches, chargerJours, verifierPartenaire } from '../../../lib/partenairesServeur'

/**
 * Espace partenaire : chiffres d'un partenaire sur une période.
 * GET /api/partenaire?periode=7j|28j|tout&source=mokilievent
 * Totaux seulement : aucune donnée sur les visiteurs ne sort d'ici.
 */
export async function GET(request: Request) {
  const params = new URL(request.url).searchParams
  const demandee = params.get('periode') as PeriodePartenaire | null
  const periode: PeriodePartenaire = demandee && PERIODES_PARTENAIRE.includes(demandee) ? demandee : '28j'

  try {
    const acces = await verifierPartenaire(request, params.get('source'))
    if (!acces.ok) return NextResponse.json({ code: acces.code }, { status: acces.status })
    const { db, partenaire, espaces, apercu, role } = acces

    const aujourdhui = jourUtc(new Date())
    const du = debutPeriode(periode, partenaire.pilote_debut, partenaire.cree_le, aujourdhui)
    const debutSemaine = ajouterJours(aujourdhui, -6)
    const debutSemaineAvant = ajouterJours(aujourdhui, -13)

    const [fiches, jours, equipe, { data: retraits, error }] = await Promise.all([
      chargerFiches(db, partenaire.source, `${du}T00:00:00Z`),
      chargerJours(db, partenaire.source, du < debutSemaineAvant ? du : debutSemaineAvant),
      role === 'responsable' ? chargerEquipe(db, partenaire.id, acces.email) : null,
      db.from('partenaires_retraits').select('evenement_id, retire_le').eq('partenaire_id', partenaire.id)
        .is('retabli_le', null).not('evenement_id', 'is', null).not('retire_le', 'is', null).limit(1000),
    ])
    if (error) throw new Error(error.message)
    const retireLe = new Map(((retraits ?? []) as { evenement_id: string; retire_le: string }[]).map(r => [r.evenement_id, r.retire_le]))

    const reponse: DonneesPartenaire = {
      partenaire: {
        source: partenaire.source, nom: partenaire.nom, site: partenaire.site,
        pilote_debut: partenaire.pilote_debut, pilote_fin: partenaire.pilote_fin,
      },
      espaces: espaces.map(e => ({ source: e.source, nom: e.nom })),
      apercu, role, equipe, periode, aujourdhui,
      barres: regrouperBarres(jours, du, aujourdhui),
      semaine: totalEntre(jours, debutSemaine, aujourdhui),
      semaineAvant: totalEntre(jours, debutSemaineAvant, ajouterJours(aujourdhui, -7)),
      fiches: fiches.map(f => ({ ...f, retire_le: retireLe.get(f.id) ?? null })),
    }
    return NextResponse.json(reponse, { headers: { 'Cache-Control': 'private, no-store' } })
  } catch (e: unknown) {
    console.error('[partenaire] lecture impossible :', e instanceof Error ? e.message : e)
    return NextResponse.json({ code: 'erreur' }, { status: 500 })
  }
}
