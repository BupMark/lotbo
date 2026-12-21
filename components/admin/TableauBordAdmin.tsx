'use client'

// Admin › Accueil : chiffres de la plateforme (maquette validée le 13 déc. 2026).
// Remplace l'ancien graphique unique à deux échelles (GraphiqueStatsAdmin) :
// chaque graphique n'a plus qu'une échelle (événements d'un côté, membres de l'autre).
// Données : /api/admin/stats-temporelles (séries), /api/admin/scrapers (gratteurs et
// ajouts des 24 h), /api/classement/villes (classement à venir, commun à tous les
// écrans), total des villes depuis le début déjà chargé par AdminApp.

import { useEffect, useState } from 'react'
import { type TextesAdmin, remplir } from '../../lib/textesAdmin'
import {
  AireCourbe, Anneau, BarresHorizontales, Carte, CarteChiffre, GrilleCartes, GrilleChiffres, HistogrammeCourbe,
  Pastille, PointsCles, STYLE_TD, STYLE_TH, calculerVariation, regrouperParts, type EtatPastille,
} from '../stats/BriquesStats'

type Granularite = 'jour' | 'semaine' | 'mois'

type LigneUsage = {
  mois: string
  evenements_crees: number
  evenements_membres: number
  nouveaux_membres: number
  vues: number
  visiteurs: number
  partages: number
  clics_billetterie: number
}

const COLONNES_USAGE = [
  ['evenements_crees', 'colCrees'],
  ['evenements_membres', 'colMembres'],
  ['nouveaux_membres', 'colNouveaux'],
  ['vues', 'colVues'],
  ['visiteurs', 'colVisiteurs'],
  ['partages', 'colPartages'],
  ['clics_billetterie', 'colClics'],
] as const

export interface TuileAdmin {
  cle: string
  label: string
  valeur: number
  couleur: string
  onClick?: () => void
}

interface DonneesTemps {
  evenements_soumis: Record<string, number>
  evenements_approuves: Record<string, number>
  nouveaux_membres: Record<string, number>
  membres_actifs: Record<string, number>
}

interface Workflow {
  fichier: string
  nom: string
  actif: boolean
  categorie: 'scraper' | 'correction' | 'tache'
  dernier: { etat: string; le: string } | null
}

// ─── Cases de temps (UTC, comme l'API) ───────────────────────────────────────

function debutCase(d: Date, g: Granularite): Date {
  const r = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), g === 'mois' ? 1 : d.getUTCDate()))
  if (g === 'semaine') r.setUTCDate(r.getUTCDate() - ((r.getUTCDay() || 7) - 1))
  return r
}

function cle(d: Date, g: Granularite): string {
  return g === 'mois' ? d.toISOString().slice(0, 7) : d.toISOString().slice(0, 10)
}

/** Les cases attendues (30 jours, 12 semaines ou 12 mois), de la plus ancienne à la case en cours. */
function cases(g: Granularite): Date[] {
  const n = g === 'jour' ? 31 : 12
  const fin = debutCase(new Date(), g)
  return Array.from({ length: n }, (_, i) => {
    const d = new Date(fin)
    if (g === 'jour') d.setUTCDate(d.getUTCDate() - (n - 1 - i))
    else if (g === 'semaine') d.setUTCDate(d.getUTCDate() - 7 * (n - 1 - i))
    else d.setUTCMonth(d.getUTCMonth() - (n - 1 - i))
    return d
  })
}

/** Remet les clés de l'API (date, date-heure ou mois) au format des cases. */
function normaliser(record: Record<string, number> | undefined, g: Granularite): Record<string, number> {
  const r: Record<string, number> = {}
  for (const [k, v] of Object.entries(record ?? {})) {
    const k2 = g === 'mois' ? k.slice(0, 7) : k.slice(0, 10)
    r[k2] = (r[k2] ?? 0) + Number(v)
  }
  return r
}

function etiquette(d: Date, g: Granularite, locale: string): string {
  if (g === 'mois') return new Intl.DateTimeFormat(locale, { month: 'short', timeZone: 'UTC' }).format(d)
  return new Intl.DateTimeFormat(locale, { day: 'numeric', month: 'short', timeZone: 'UTC' }).format(d)
}

function ilYa(iso: string, ta: TextesAdmin): string {
  const s = Math.max(0, (Date.now() - new Date(iso).getTime()) / 1000)
  if (s < 3600) return remplir(ta.accueil.ilYaMin, { n: Math.max(1, Math.round(s / 60)) })
  if (s < 86400) return remplir(ta.accueil.ilYaH, { n: Math.round(s / 3600) })
  return remplir(ta.accueil.ilYaJ, { n: Math.round(s / 86400) })
}

function etatWorkflow(etat: string | undefined): { etat: EtatPastille; cle: 'ok' | 'enCours' | 'echec' | 'jamais' | 'annule' } {
  if (!etat) return { etat: 'stable', cle: 'jamais' }
  if (etat === 'success') return { etat: 'ok', cle: 'ok' }
  if (['in_progress', 'queued', 'waiting', 'pending', 'requested'].includes(etat)) return { etat: 'stable', cle: 'enCours' }
  if (etat === 'cancelled' || etat === 'skipped') return { etat: 'stable', cle: 'annule' }
  return { etat: 'echec', cle: 'echec' }
}

export default function TableauBordAdmin({ accessToken, tuiles, villes, ta, locale, onNaviguer, onEchecsScrapers }: {
  accessToken: string
  tuiles: TuileAdmin[]
  villes: { ville: string; nb: number }[]
  ta: TextesAdmin
  locale: string
  onNaviguer: (chemin: string) => void
  onEchecsScrapers?: (n: number) => void
}) {
  const tt = ta.accueil.tableau
  const [granularite, setGranularite] = useState<Granularite>('semaine')
  const [tempsBrut, setTemps] = useState<DonneesTemps | null>(null)
  const [chargeePour, setChargeePour] = useState<Granularite | null>(null)
  const [workflows, setWorkflows] = useState<Workflow[] | null>(null)
  const [ajouts, setAjouts] = useState<{ source: string; nb: number }[]>([])
  // Classement à venir : le même que le site vitrine, l'app et le trophée (19 déc. 2026).
  const [villesAVenir, setVillesAVenir] = useState<{ ville: string; evenements: number }[]>([])
  // Usage mois par mois (audit action 9, 20 déc. 2026) : null = pas encore chargé, false = indisponible
  const [usage, setUsage] = useState<LigneUsage[] | null | false>(null)

  useEffect(() => {
    let actif = true
    fetch('/api/admin/usage-mensuel?mois=12', { headers: { Authorization: `Bearer ${accessToken}` } })
      .then(r => r.ok ? r.json() as Promise<{ lignes?: LigneUsage[] }> : null)
      .then(d => { if (actif) setUsage(d?.lignes ?? false) })
      .catch(() => { if (actif) setUsage(false) })
    return () => { actif = false }
  }, [accessToken])

  useEffect(() => {
    let actif = true
    fetch('/api/classement/villes')
      .then(r => r.ok ? r.json() as Promise<{ villes?: { ville: string; evenements: number }[] }> : null)
      .then(d => { if (actif && d?.villes) setVillesAVenir(d.villes) })
      .catch(() => { /* carte masquée si le classement est indisponible */ })
    return () => { actif = false }
  }, [])

  useEffect(() => {
    let actif = true
    fetch(`/api/admin/stats-temporelles?granularite=${granularite}`, { headers: { Authorization: `Bearer ${accessToken}` } })
      .then(r => r.ok ? r.json() as Promise<DonneesTemps> : null)
      .then(d => { if (actif) setTemps(d) })
      .catch(() => { if (actif) setTemps(null) })
      .finally(() => { if (actif) setChargeePour(granularite) })
    return () => { actif = false }
  }, [granularite, accessToken])

  useEffect(() => {
    let actif = true
    fetch('/api/admin/scrapers', { headers: { Authorization: `Bearer ${accessToken}` } })
      .then(r => r.ok ? r.json() as Promise<{ workflows?: Workflow[]; ajouts24h?: { source: string; nb: number }[] }> : null)
      .then(d => {
        if (!actif || !d?.workflows) return
        setWorkflows(d.workflows)
        setAjouts(d.ajouts24h ?? [])
        onEchecsScrapers?.(d.workflows.filter(w => w.actif && w.dernier?.etat === 'failure').length)
      })
      .catch(() => { /* section masquée si l'état des gratteurs est indisponible */ })
    return () => { actif = false }
  }, [accessToken, onEchecsScrapers])

  const chargement = chargeePour !== granularite
  // Pas de données d'une autre granularité pendant le chargement (cases différentes)
  const temps = chargement ? null : tempsBrut
  const nf = (n: number) => n.toLocaleString(locale)
  const lesCases = cases(granularite)
  const serie = (record: Record<string, number> | undefined) => {
    const r = normaliser(record, granularite)
    return lesCases.map(d => r[cle(d, granularite)] ?? 0)
  }
  const soumis = serie(temps?.evenements_soumis)
  const approuves = serie(temps?.evenements_approuves)
  const nouveaux = serie(temps?.nouveaux_membres)
  const actifs = serie(temps?.membres_actifs)
  const dernier = (s: number[]) => s[s.length - 1] ?? 0
  const aDesDonnees = !!temps && [...soumis, ...approuves, ...nouveaux].some(v => v > 0)
  const cettePeriode = tt.cettePeriode[granularite]

  // Ajouts « cette période » sur les tuiles qui ont une série
  const seriesTuiles: Record<string, number[]> = { total: soumis, approuves, membres: nouveaux }

  // Gratteurs : actifs, échecs d'abord
  const gratteurs = (workflows ?? [])
    .filter(w => w.categorie === 'scraper' && w.actif)
    .map(w => ({ ...w, e: etatWorkflow(w.dernier?.etat) }))
    .sort((a, b) => (a.e.cle === 'echec' ? 0 : 1) - (b.e.cle === 'echec' ? 0 : 1) || a.nom.localeCompare(b.nom, locale))
  const enEchec = gratteurs.filter(g => g.e.cle === 'echec')

  // Points clés
  const points: string[] = []
  if (aDesDonnees && soumis.length >= 3) {
    const precedent = soumis[soumis.length - 2], avant = soumis[soumis.length - 3]
    const v = calculerVariation(precedent, avant, locale)
    if (precedent > 0) points.push(remplir(tt.pointSoumis[granularite], { n: nf(precedent), pc: v?.texte ?? '0 %' }))
  }
  if (dernier(nouveaux) > 0) points.push(remplir(tt.pointMembres, { n: nf(dernier(nouveaux)), periode: cettePeriode }))
  if (workflows) points.push(enEchec.length > 0 ? remplir(tt.pointEchec, { noms: enEchec.map(g => g.nom).join(', ') }) : tt.pointGrattOk)
  if (villes[0]) points.push(remplir(tt.pointVille, { ville: villes[0].ville, n: nf(villes[0].nb) }))

  const totalAjouts = ajouts.reduce((t, a) => t + a.nb, 0)

  return (
    <div style={{ marginTop: 8 }}>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 10, flexWrap: 'wrap', marginBottom: 14 }}>
        <h2 style={{ fontSize: 'calc(18px * var(--lb-echelle, 1))', fontWeight: 800, color: 'var(--lb-texte, #1A1410)', margin: 0 }}>{tt.titre}</h2>
        <div style={{ display: 'flex', gap: 6 }}>
          {(['jour', 'semaine', 'mois'] as Granularite[]).map(g => (
            <button key={g} type="button" onClick={() => setGranularite(g)} aria-pressed={granularite === g}
              style={{ background: granularite === g ? 'var(--lb-accent, #C8431A)' : 'var(--lb-surface, #FFFFFF)', color: granularite === g ? 'white' : 'var(--lb-doux, #8C5A40)', border: `1px solid ${granularite === g ? 'var(--lb-accent, #C8431A)' : 'var(--lb-bord, #E8E0D0)'}`, borderRadius: 999, padding: '6px 12px', fontSize: 'calc(12px * var(--lb-echelle, 1))', fontWeight: 'bold', cursor: 'pointer' }}>
              {tt.granularites[g]}
            </button>
          ))}
        </div>
      </div>

      {/* Chiffres clés : les tuiles existantes, avec l'ajout de la période et une mini-courbe quand une série existe */}
      <GrilleChiffres>
        {tuiles.map((c, i) => {
          const s = temps ? seriesTuiles[c.cle] : undefined
          const ajout = s ? dernier(s) : 0
          return (
            <CarteChiffre
              key={c.cle}
              une={i === 0}
              libelle={c.label}
              valeur={nf(c.valeur)}
              couleurValeur={c.couleur}
              variation={s && ajout > 0 ? { texte: `+${nf(ajout)}`, sens: 'hausse' } : null}
              sousTexte={s && ajout > 0 ? cettePeriode : undefined}
              serie={s ? s.slice(0, -1) : undefined}
              onClick={c.onClick}
            />
          )
        })}
      </GrilleChiffres>

      {chargement ? (
        <p style={{ color: 'var(--lb-doux, #8C5A40)', fontSize: 'calc(13px * var(--lb-echelle, 1))', textAlign: 'center', padding: '30px 0' }}>{tt.chargement}</p>
      ) : !aDesDonnees ? (
        <p style={{ color: 'var(--lb-doux, #8C5A40)', fontSize: 'calc(13px * var(--lb-echelle, 1))', textAlign: 'center', padding: '30px 0' }}>{tt.aucuneDonnee}</p>
      ) : (
        <div>
          <GrilleCartes min={360}>
            <Carte titre={tt.evenementsTitre} sousTitre={tt.evenementsSous[granularite]}>
              <HistogrammeCourbe locale={locale} nomBarre={tt.soumis} nomLigne={tt.approuves}
                donnees={lesCases.map((d, i) => ({ etiquette: etiquette(d, granularite, locale), barre: soumis[i], ligne: approuves[i] }))} />
            </Carte>
            <Carte titre={tt.membresTitre} sousTitre={tt.membresSous}>
              <AireCourbe locale={locale} nomAire={tt.nouveaux} nomLigne={tt.connectes}
                donnees={lesCases.map((d, i) => ({ etiquette: etiquette(d, granularite, locale), aire: nouveaux[i], ligne: actifs[i] }))} hauteur={240} />
            </Carte>
          </GrilleCartes>
        </div>
      )}

      <GrilleCartes min={360}>
        {villesAVenir.length > 0 && (
          <Carte titre={tt.villesAVenirTitre} sousTitre={tt.villesAVenirSous}>
            <BarresHorizontales locale={locale} unite={tt.unite} lignes={villesAVenir.slice(0, 8).map(v => ({ cle: v.ville, nom: v.ville, valeur: v.evenements }))} />
          </Carte>
        )}
        {villes.length > 0 && (
          <Carte titre={tt.villesTitre} sousTitre={tt.villesSous}>
            <BarresHorizontales locale={locale} unite={tt.unite} lignes={villes.slice(0, 8).map(v => ({ cle: v.ville, nom: v.ville, valeur: v.nb }))} />
          </Carte>
        )}
        {workflows && (
          <Carte titre={tt.sourcesTitre} sousTitre={tt.sourcesSous}>
            {totalAjouts === 0
              ? <p style={{ fontSize: 'calc(13px * var(--lb-echelle, 1))', color: 'var(--lb-doux, #8C5A40)', margin: 0 }}>{tt.aucunAjout}</p>
              : <Anneau locale={locale} centre={nf(totalAjouts)} sousCentre={tt.centreAjouts}
                  parts={regrouperParts(ajouts.map(a => ({ cle: a.source, nom: a.source === 'formulaire' ? tt.formulaire : a.source, valeur: a.nb })), tt.autre)} />}
          </Carte>
        )}
      </GrilleCartes>

      {gratteurs.length > 0 && (
        <div style={{ marginBottom: 14 }}>
          <Carte titre={tt.grattTitre} sousTitre={tt.grattSous}>
            <div style={{ overflowX: 'auto', maxHeight: 360, overflowY: 'auto' }}>
              <table style={{ width: '100%', borderCollapse: 'collapse' }}>
                <thead>
                  <tr>
                    <th style={STYLE_TH}>{tt.colGratteur}</th>
                    <th style={{ ...STYLE_TH, textAlign: 'right' }}>{tt.colDernier}</th>
                    <th style={STYLE_TH}>{tt.colEtat}</th>
                  </tr>
                </thead>
                <tbody>
                  {gratteurs.map(g => (
                    <tr key={g.fichier}>
                      <td style={STYLE_TD}>{g.nom}</td>
                      <td style={{ ...STYLE_TD, textAlign: 'right', color: 'var(--lb-doux, #8C5A40)', whiteSpace: 'nowrap' }}>{g.dernier ? ilYa(g.dernier.le, ta) : '–'}</td>
                      <td style={STYLE_TD}><Pastille etat={g.e.etat} texte={tt[g.e.cle]} /></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <button type="button" onClick={() => onNaviguer('/admin/import/etat')}
              style={{ marginTop: 10, background: 'none', border: 'none', padding: 0, color: 'var(--lb-accent, #C8431A)', fontSize: 'calc(12px * var(--lb-echelle, 1))', fontWeight: 700, cursor: 'pointer' }}>
              {tt.toutVoir}
            </button>
          </Carte>
        </div>
      )}

      {usage !== null && (
        <div style={{ marginBottom: 14 }}>
          <Carte titre={tt.usageTitre} sousTitre={tt.usageSous}>
            {usage === false ? (
              <p style={{ fontSize: 'calc(13px * var(--lb-echelle, 1))', color: 'var(--lb-doux, #8C5A40)', margin: 0 }}>{tt.usageIndispo}</p>
            ) : (
              <div style={{ overflowX: 'auto' }}>
                <table style={{ width: '100%', borderCollapse: 'collapse' }}>
                  <thead>
                    <tr>
                      <th style={STYLE_TH}>{tt.colMois}</th>
                      {COLONNES_USAGE.map(([cle, libelle]) => (
                        <th key={cle} style={{ ...STYLE_TH, textAlign: 'right' }}>{tt[libelle]}</th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {[...usage].reverse().map(l => (
                      <tr key={l.mois}>
                        <td style={{ ...STYLE_TD, whiteSpace: 'nowrap' }}>{new Date(`${l.mois}-15T12:00:00Z`).toLocaleDateString(locale, { month: 'short', year: 'numeric', timeZone: 'UTC' })}</td>
                        {COLONNES_USAGE.map(([cle]) => (
                          <td key={cle} style={{ ...STYLE_TD, textAlign: 'right' }}>{nf(l[cle])}</td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </Carte>
        </div>
      )}

      <PointsCles titre={tt.pointsTitre} points={points} />
    </div>
  )
}
