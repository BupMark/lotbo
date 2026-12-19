'use client'

// Statistiques d'une organisation (Espace organisateur › Statistiques, ou fenêtre).
// Formes variées (maquette validée le 13 déc. 2026) : chiffres clés avec variation,
// histogramme + courbe de la période précédente, anneau des partages, classement des
// événements, tableau avec pastilles de tendance, encart « Points clés ».

import { useEffect, useState } from 'react'
import { supabase } from '../lib/supabase'
import { Icone } from './IconesEvenement'
import { useLangue } from '../lib/useLangue'
import { getTraductions } from '../lib/i18n'
import { LOCALE_ADMIN, remplir } from '../lib/textesAdmin'
import type fr from '../app/messages/fr.json'
import {
  Anneau, BarresHorizontales, Carte, CarteChiffre, GrilleCartes, GrilleChiffres, HistogrammeCourbe, Pastille, PointsCles,
  STYLE_TD, STYLE_TH, calculerVariation, regrouperParts, tendance,
} from './stats/BriquesStats'

type Textes = typeof fr.statsTableau

interface EvenementStat {
  id: string
  titre: string
  vues: number
  vues_avant: number | null
  partages: number
  favoris: number
  participations: number
  commentaires: number
}

type Periode = 'jour' | 'semaine' | 'mois' | 'tous'
type Granularite = 'heure' | 'jour' | 'mois'

interface Totaux {
  nb_vues_total: number
  nb_partages_total: number
  nb_favoris_total: number
  nb_participations_total: number
  nb_commentaires_total: number
  nb_vues_organisation: number
}

interface Stats extends Totaux {
  periode: Periode
  nb_followers: number
  partages_par_canal: Record<string, number>
  evenements: EvenementStat[]
  precedent: Totaux | null
  serie: {
    granularite: Granularite
    cases: string[]
    vues: number[]
    vues_avant: number[] | null
    partages: number[]
    favoris: number[]
    participations: number[]
  } | null
}

const PERIODES: Periode[] = ['jour', 'semaine', 'mois', 'tous']

function etiquetteCase(iso: string, g: Granularite, t: Textes): string {
  const d = new Date(iso)
  if (g === 'heure') return `${d.getHours()} h`
  if (g === 'mois') return t.moisCourts[d.getMonth()] ?? ''
  return `${t.joursCourts[d.getDay()] ?? ''} ${d.getDate()}`
}

function pointsCles(stats: Stats, t: Textes, locale: string): string[] {
  const points: string[] = []
  const s = stats.serie
  // Meilleure heure / jour / mois
  if (s && stats.nb_vues_total > 0) {
    const max = Math.max(...s.vues)
    const i = s.vues.indexOf(max)
    if (max > 0 && i >= 0) {
      const d = new Date(s.cases[i])
      const quand = s.granularite === 'heure' ? `${d.getHours()} h` : s.granularite === 'mois' ? `${t.moisCourts[d.getMonth()]} ${d.getFullYear()}` : `${t.joursCourts[d.getDay()]} ${d.getDate()}`
      points.push(remplir(t.pointMeilleur[s.granularite], { quand, n: max.toLocaleString(locale) }))
    }
  }
  // Variation des vues
  if (stats.precedent) {
    const v = calculerVariation(stats.nb_vues_total, stats.precedent.nb_vues_total, locale, 0.1)
    if (v && stats.precedent.nb_vues_total > 0 && v.sens !== 'stable') {
      points.push(remplir(v.sens === 'hausse' ? t.pointVariationHausse : t.pointVariationBaisse, { pc: v.texte }))
    }
  }
  // Canal principal
  const canaux = Object.entries(stats.partages_par_canal).sort((a, b) => b[1] - a[1])
  if (stats.nb_partages_total >= 5 && canaux.length > 0) {
    const [canal, n] = canaux[0]
    const nom = (t.canaux as Record<string, string>)[canal] ?? canal
    points.push(remplir(t.pointCanal, { canal: nom, pc: Math.round(n / stats.nb_partages_total * 100) }))
  }
  // Intérêt : un événement très vu mais peu « Je serai là », sinon le plus engageant
  const vus = stats.evenements.filter(e => e.vues >= 30)
  if (vus.length > 0) {
    const interet = (e: EvenementStat) => e.participations / e.vues * 100
    const faible = [...vus].sort((a, b) => interet(a) - interet(b))[0]
    const fort = [...vus].sort((a, b) => interet(b) - interet(a))[0]
    if (interet(faible) < 5) points.push(remplir(t.pointInteretFaible, { titre: faible.titre, n: Math.round(interet(faible)) }))
    else if (interet(fort) >= 10) points.push(remplir(t.pointInteretFort, { titre: fort.titre, n: Math.round(interet(fort)) }))
  }
  return points.slice(0, 4)
}

export default function ModalStatistiquesOrganisation({ organisationId, onClose, integre = false }: { organisationId: string; onClose?: () => void; integre?: boolean }) {
  const { langue } = useLangue()
  const t = (getTraductions(langue) as typeof fr).statsTableau
  const locale = LOCALE_ADMIN[langue] ?? 'fr-FR'
  const [loading, setLoading] = useState(true)
  const [stats, setStats] = useState<Stats | null>(null)
  const [erreur, setErreur] = useState('')
  const [periode, setPeriode] = useState<Periode>('semaine')

  useEffect(() => {
    let actif = true
    const charger = async () => {
      setLoading(true)
      setErreur('')
      const { data } = await supabase.auth.getSession()
      if (!data.session) { if (actif) { setErreur('nonConnecte'); setLoading(false) } return }
      const res = await fetch(`/api/organisation/${organisationId}/statistiques?periode=${periode}`, {
        headers: { 'Authorization': `Bearer ${data.session.access_token}` },
      })
      const json = await res.json().catch(() => ({})) as Stats & { error?: string }
      if (!actif) return
      if (res.ok) setStats(json)
      else setErreur(json.error ?? 'erreur')
      setLoading(false)
    }
    charger()
    return () => { actif = false }
  }, [organisationId, periode])

  const nf = (n: number) => n.toLocaleString(locale)
  const comparer = periode !== 'tous'
  const vs = periode !== 'tous' ? t.vsPrecedent[periode] : t.auTotal
  const variation = (cle: keyof Totaux) => stats?.precedent ? calculerVariation(stats[cle], stats.precedent[cle], locale) : null

  return (
    <>
      {!integre && <div onClick={onClose} style={{ position: 'fixed', inset: 0, zIndex: 60, background: 'rgba(0,0,0,0.6)' }} />}
      <div style={integre ? { padding: '8px 0 40px', maxWidth: 1080 } : { position: 'fixed', bottom: 0, left: 0, right: 0, zIndex: 61, background: 'var(--lb-fond, #F7F2E8)', borderRadius: '20px 20px 0 0', padding: '24px 20px 32px', maxHeight: '85vh', overflowY: 'auto' }}>
        <style>{'.lotbo-stats-nom { max-width: 220px; } @media (max-width: 600px) { .lotbo-stats-cache-tel { display: none; } .lotbo-stats-nom { max-width: 96px; } }'}</style>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 10, flexWrap: 'wrap', marginBottom: 16 }}>
          <h3 style={{ fontSize: 'calc(18px * var(--lb-echelle, 1))', fontWeight: 800, color: 'var(--lb-texte, #1A1410)', margin: 0, display: 'flex', alignItems: 'center', gap: 8 }}><Icone nom="stats" taille={18} />{t.titre}</h3>
          <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', alignItems: 'center' }}>
            {PERIODES.map(p => (
              <button
                key={p}
                type="button"
                onClick={() => setPeriode(p)}
                aria-pressed={periode === p}
                style={{
                  background: periode === p ? 'var(--lb-accent, #C8431A)' : 'var(--lb-surface, #FFFFFF)',
                  color: periode === p ? 'white' : 'var(--lb-doux, #8C5A40)',
                  border: `1px solid ${periode === p ? 'var(--lb-accent, #C8431A)' : 'var(--lb-bord, #E8E0D0)'}`,
                  borderRadius: 999, padding: '6px 12px', fontSize: 'calc(12px * var(--lb-echelle, 1))', fontWeight: 'bold', cursor: 'pointer',
                }}
              >
                {t.periodes[p]}
              </button>
            ))}
            {!integre && <button type="button" onClick={onClose} aria-label="✕" style={{ background: 'none', border: 'none', fontSize: 'calc(22px * var(--lb-echelle, 1))', color: 'var(--lb-doux, #8C5A40)', cursor: 'pointer' }}>✕</button>}
          </div>
        </div>

        {loading && !stats ? (
          <p style={{ color: 'var(--lb-doux, #8C5A40)', fontSize: 'calc(14px * var(--lb-echelle, 1))' }}>{t.chargement}</p>
        ) : erreur ? (
          <p style={{ color: 'var(--lb-accent, #C8431A)', fontSize: 'calc(14px * var(--lb-echelle, 1))' }}>{erreur === 'nonConnecte' ? t.nonConnecte : erreur === 'erreur' ? t.erreur : erreur}</p>
        ) : stats && (
          <div style={{ opacity: loading ? 0.55 : 1, transition: 'opacity .15s' }}>
            {/* Chiffres clés */}
            <GrilleChiffres>
              <CarteChiffre une icone={<Icone nom="oeil" taille={14} />} libelle={t.vues} valeur={nf(stats.nb_vues_total)} variation={variation('nb_vues_total')} sousTexte={vs} serie={stats.serie?.vues} />
              <CarteChiffre icone={<Icone nom="partager" taille={14} />} libelle={t.partages} valeur={nf(stats.nb_partages_total)} variation={variation('nb_partages_total')} sousTexte={vs} serie={stats.serie?.partages} />
              <CarteChiffre icone={<Icone nom="coche" taille={14} />} libelle={t.jeSeraiLa} valeur={nf(stats.nb_participations_total)} variation={variation('nb_participations_total')} sousTexte={vs} serie={stats.serie?.participations} />
              <CarteChiffre icone={<Icone nom="jaime" taille={14} />} libelle={t.favoris} valeur={nf(stats.nb_favoris_total)} variation={variation('nb_favoris_total')} sousTexte={vs} serie={stats.serie?.favoris} />
            </GrilleChiffres>
            <GrilleChiffres>
              <CarteChiffre icone={<Icone nom="commentaire" taille={14} />} libelle={t.commentaires} valeur={nf(stats.nb_commentaires_total)} variation={variation('nb_commentaires_total')} sousTexte={vs} />
              <CarteChiffre icone={<Icone nom="oeil" taille={14} />} libelle={t.vuesFiche} valeur={nf(stats.nb_vues_organisation)} variation={variation('nb_vues_organisation')} sousTexte={vs} />
              <CarteChiffre icone={<Icone nom="equipe" taille={14} />} libelle={t.followers} valeur={nf(stats.nb_followers)} sousTexte={t.auTotal} />
            </GrilleChiffres>
            {comparer && <p style={{ fontSize: 'calc(11.5px * var(--lb-echelle, 1))', color: 'var(--lb-doux, #8C5A40)', margin: '-4px 0 14px' }}>{t.noteComparaison}</p>}

            {stats.evenements.length === 0 ? (
              <p style={{ color: 'var(--lb-doux, #8C5A40)', fontSize: 'calc(13px * var(--lb-echelle, 1))', textAlign: 'center', padding: '20px 0' }}>{t.aucunEvenement}</p>
            ) : (
              <>
                <GrilleCartes>
                  {stats.serie && (
                    <Carte titre={t.graphTitre[periode]} sousTitre={t.graphSous[periode]} style={{ gridColumn: 'span 1' }}>
                      <HistogrammeCourbe
                        locale={locale}
                        nomBarre={t.serieEnCours[periode]}
                        nomLigne={periode !== 'tous' ? t.serieAvant[periode] : undefined}
                        donnees={stats.serie.cases.map((c, i) => ({
                          etiquette: etiquetteCase(c, stats.serie!.granularite, t),
                          barre: stats.serie!.vues[i] ?? 0,
                          ligne: stats.serie!.vues_avant ? stats.serie!.vues_avant[i] ?? 0 : null,
                        }))}
                      />
                    </Carte>
                  )}
                  <Carte titre={t.partagesTitre} sousTitre={`${nf(stats.nb_partages_total)} ${t.centrePartages}`}>
                    {stats.nb_partages_total === 0
                      ? <p style={{ fontSize: 'calc(13px * var(--lb-echelle, 1))', color: 'var(--lb-doux, #8C5A40)', margin: 0 }}>{t.aucunPartage}</p>
                      : <Anneau
                          locale={locale}
                          centre={nf(stats.nb_partages_total)}
                          sousCentre={t.centrePartages}
                          parts={regrouperParts(Object.entries(stats.partages_par_canal).map(([canal, n]) => ({ cle: canal, nom: (t.canaux as Record<string, string>)[canal] ?? canal, valeur: n })), t.canaux.autre, c => c === 'autre')}
                        />}
                  </Carte>
                </GrilleCartes>

                <GrilleCartes>
                  <Carte titre={t.topTitre} sousTitre={t.topSous}>
                    {stats.nb_vues_total === 0
                      ? <p style={{ fontSize: 'calc(13px * var(--lb-echelle, 1))', color: 'var(--lb-doux, #8C5A40)', margin: 0 }}>{t.aucuneVue}</p>
                      : <BarresHorizontales locale={locale} unite={t.vues.toLowerCase()} lignes={stats.evenements.filter(e => e.vues > 0).slice(0, 6).map(e => ({ cle: e.id, nom: e.titre, valeur: e.vues }))} />}
                  </Carte>
                  <Carte titre={t.tableTitre} sousTitre={t.tableSous}>
                    <div style={{ overflowX: 'auto', maxHeight: 420, overflowY: 'auto' }}>
                      <table style={{ width: '100%', borderCollapse: 'collapse' }}>
                        <thead>
                          <tr>
                            <th style={STYLE_TH}>{t.colEvenement}</th>
                            <th style={{ ...STYLE_TH, textAlign: 'right' }}>{t.colVues}</th>
                            <th className="lotbo-stats-cache-tel" style={{ ...STYLE_TH, textAlign: 'right' }}>{t.colJeSeraiLa}</th>
                            <th className="lotbo-stats-cache-tel" style={{ ...STYLE_TH, textAlign: 'right' }}>{t.colPartages}</th>
                            <th style={{ ...STYLE_TH, textAlign: 'right' }}>{t.colInteret}</th>
                            {comparer && <th style={STYLE_TH}>{t.colTendance}</th>}
                          </tr>
                        </thead>
                        <tbody>
                          {stats.evenements.map(ev => {
                            const sens = ev.vues_avant != null ? tendance(ev.vues, ev.vues_avant) : null
                            return (
                              <tr key={ev.id}>
                                <td className="lotbo-stats-nom" style={STYLE_TD}><span style={{ display: 'block', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }} title={ev.titre}>{ev.titre}</span></td>
                                <td style={{ ...STYLE_TD, textAlign: 'right' }}>{nf(ev.vues)}</td>
                                <td className="lotbo-stats-cache-tel" style={{ ...STYLE_TD, textAlign: 'right' }}>{nf(ev.participations)}</td>
                                <td className="lotbo-stats-cache-tel" style={{ ...STYLE_TD, textAlign: 'right' }}>{nf(ev.partages)}</td>
                                <td style={{ ...STYLE_TD, textAlign: 'right' }}>{ev.vues > 0 ? `${(ev.participations / ev.vues * 100).toLocaleString(locale, { maximumFractionDigits: 1 })} %` : '–'}</td>
                                {comparer && <td style={STYLE_TD}>{sens && <Pastille etat={sens} texte={sens === 'hausse' ? t.enHausse : sens === 'baisse' ? t.enBaisse : t.stable} />}</td>}
                              </tr>
                            )
                          })}
                        </tbody>
                      </table>
                    </div>
                  </Carte>
                </GrilleCartes>

                <PointsCles titre={t.pointsTitre} points={pointsCles(stats, t, locale)} />
              </>
            )}
          </div>
        )}
      </div>
    </>
  )
}
