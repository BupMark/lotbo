'use client'

// Briques communes des tableaux de bord de statistiques (espace organisateur, admin).
// Maquette validée le 13 déc. 2026 : maquettes/Maquette-tableaux-de-bord-varies.html.
// Chaque forme a un rôle : chiffres clés + variation, histogramme + courbe de comparaison
// (une seule échelle), barres horizontales (classement), anneau (répartition),
// pastilles d'état (symbole + mot, jamais la couleur seule), encart « Points clés ».
// Couleurs des séries vérifiées pour le daltonisme et le contraste sur blanc. Aucun vert.

import type { CSSProperties, ReactNode } from 'react'
import {
  ResponsiveContainer, ComposedChart, Bar, Line, XAxis, YAxis, CartesianGrid, Tooltip,
  PieChart, Pie, Cell, Area,
} from 'recharts'

export const COULEURS_SERIES = ['#C8431A', '#3B6EA5', '#B0830F', '#8E3B6E'] as const
export const COULEUR_AUTRE = '#B5A898'
const SOMBRE = '#1A1410'
const TERRE = '#8C5A40'
const BORD = '#E8E0D0'

export type Sens = 'hausse' | 'baisse' | 'stable'
export type EtatPastille = Sens | 'ok' | 'echec'

const ETATS: Record<EtatPastille, { fg: string; bg: string; symbole: string }> = {
  hausse: { fg: '#3B6EA5', bg: '#E7EEF6', symbole: '▲' },
  ok: { fg: '#3B6EA5', bg: '#E7EEF6', symbole: '✓' },
  stable: { fg: '#8C5A40', bg: '#F3ECE0', symbole: '→' },
  baisse: { fg: '#9A6B00', bg: '#F6EDD6', symbole: '▼' },
  echec: { fg: '#A3301A', bg: '#F8E3DC', symbole: '✕' },
}

export interface Variation { texte: string; sens: Sens }

/** Variation entre deux valeurs : « +18 % », ou « +4 » quand la période d'avant est à zéro. */
export function calculerVariation(actuel: number, avant: number, locale: string, seuil = 0.05): Variation | null {
  if (actuel === 0 && avant === 0) return null
  if (avant === 0) return { texte: `+${actuel.toLocaleString(locale)}`, sens: 'hausse' }
  const taux = (actuel - avant) / avant
  const texte = new Intl.NumberFormat(locale, { style: 'percent', maximumFractionDigits: 0, signDisplay: 'exceptZero' }).format(taux)
  return { texte, sens: taux > seuil ? 'hausse' : taux < -seuil ? 'baisse' : 'stable' }
}

/** Tendance d'une ligne (événement…) : hausse / stable / baisse au-delà de ±10 %. */
export function tendance(actuel: number, avant: number): Sens {
  if (avant === 0) return actuel > 0 ? 'hausse' : 'stable'
  const taux = (actuel - avant) / avant
  return taux > 0.1 ? 'hausse' : taux < -0.1 ? 'baisse' : 'stable'
}

// ─── Mise en page ────────────────────────────────────────────────────────────

export function GrilleChiffres({ children }: { children: ReactNode }) {
  return <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 150px), 1fr))', gap: 12, marginBottom: 14 }}>{children}</div>
}

export function GrilleCartes({ children, min = 340 }: { children: ReactNode; min?: number }) {
  return <div style={{ display: 'grid', gridTemplateColumns: `repeat(auto-fit, minmax(min(100%, ${min}px), 1fr))`, gap: 14, marginBottom: 14, alignItems: 'stretch' }}>{children}</div>
}

export function Carte({ titre, sousTitre, children, style }: { titre: string; sousTitre?: string; children: ReactNode; style?: CSSProperties }) {
  return (
    <section style={{ background: 'var(--lb-surface, #FFFFFF)', border: `1px solid ${'var(--lb-bord, #E8E0D0)'}`, borderRadius: 14, padding: 16, minWidth: 0, ...style }}>
      <h4 style={{ fontSize: 14, fontWeight: 800, color: 'var(--lb-texte, #1A1410)', margin: 0 }}>{titre}</h4>
      {sousTitre && <p style={{ fontSize: 12, color: 'var(--lb-doux, #8C5A40)', margin: '2px 0 0' }}>{sousTitre}</p>}
      <div style={{ marginTop: 12 }}>{children}</div>
    </section>
  )
}

// ─── Chiffre clé ─────────────────────────────────────────────────────────────

function Sparkline({ valeurs, couleur }: { valeurs: number[]; couleur: string }) {
  if (valeurs.length < 2) return null
  const l = 160, h = 28
  const max = Math.max(...valeurs), min = Math.min(...valeurs)
  const d = valeurs.map((v, i) => `${i === 0 ? 'M' : 'L'}${(i * l / (valeurs.length - 1)).toFixed(1)},${(h - 3 - (v - min) / (max - min || 1) * (h - 6)).toFixed(1)}`).join('')
  return (
    <svg width="100%" height={h} viewBox={`0 0 ${l} ${h}`} preserveAspectRatio="none" aria-hidden style={{ display: 'block', marginTop: 6 }}>
      <path d={d} fill="none" stroke={couleur} strokeWidth={2} vectorEffect="non-scaling-stroke" strokeLinejoin="round" />
    </svg>
  )
}

export function CarteChiffre({ icone, libelle, valeur, variation, sousTexte, serie, une = false, onClick, couleurValeur }: {
  icone?: ReactNode
  libelle: string
  valeur: string
  variation?: Variation | null
  sousTexte?: string
  serie?: number[]
  une?: boolean
  onClick?: () => void
  couleurValeur?: string
}) {
  const fgVar = (s: Sens) => une ? (s === 'hausse' ? '#9DBEE3' : s === 'baisse' ? '#E3C27A' : '#CDBFAE') : ETATS[s].fg
  const contenu = (
    <>
      <span style={{ fontSize: 12, color: une ? '#CDBFAE' : 'var(--lb-doux, #8C5A40)', display: 'flex', alignItems: 'center', gap: 6, fontWeight: 500 }}>{icone}{libelle}</span>
      <span style={{ fontSize: 26, fontWeight: 800, lineHeight: 1.15, color: une ? '#F7F2E8' : (couleurValeur ?? 'var(--lb-texte, #1A1410)'), display: 'block', marginTop: 4 }}>{valeur}</span>
      {(variation || sousTexte) && (
        <span style={{ fontSize: 12, fontWeight: 700, display: 'flex', alignItems: 'center', gap: 4, flexWrap: 'wrap', marginTop: 2 }}>
          {variation && <span style={{ color: fgVar(variation.sens) }}>{ETATS[variation.sens].symbole} {variation.texte}</span>}
          {sousTexte && <span style={{ fontWeight: 500, color: une ? '#CDBFAE' : 'var(--lb-doux, #8C5A40)' }}>{sousTexte}</span>}
        </span>
      )}
      {serie && <Sparkline valeurs={serie} couleur={une ? '#E8A68F' : COULEURS_SERIES[0]} />}
    </>
  )
  const style: CSSProperties = {
    background: une ? SOMBRE : 'var(--lb-surface, #FFFFFF)', border: `1px solid ${une ? SOMBRE : 'var(--lb-bord, #E8E0D0)'}`, borderRadius: 14,
    padding: '14px 14px 12px', textAlign: 'left', minWidth: 0, width: '100%', font: 'inherit',
    display: 'flex', flexDirection: 'column', justifyContent: 'flex-start', alignItems: 'stretch',
  }
  return onClick
    ? <button type="button" onClick={onClick} style={{ ...style, cursor: 'pointer' }}>{contenu}</button>
    : <div style={style}>{contenu}</div>
}

// ─── Légende et infobulle ────────────────────────────────────────────────────

function Legende({ elements }: { elements: { nom: string; couleur: string; trait?: boolean }[] }) {
  return (
    <div style={{ display: 'flex', gap: 16, flexWrap: 'wrap', fontSize: 12, color: 'var(--lb-doux, #5a4a3e)', marginBottom: 6 }}>
      {elements.map(e => (
        <span key={e.nom} style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
          <i style={{ display: 'inline-block', width: e.trait ? 14 : 10, height: e.trait ? 2 : 10, borderRadius: e.trait ? 1 : 3, background: e.couleur }} />
          {e.nom}
        </span>
      ))}
    </div>
  )
}

const STYLE_INFOBULLE: CSSProperties = { background: SOMBRE, border: 'none', borderRadius: 8, fontSize: 12, color: '#F7F2E8', padding: '6px 10px' }
const AXE = { stroke: TERRE, fontSize: 11, tickLine: false } as const

// ─── Histogramme + courbe (une seule échelle) ────────────────────────────────

export interface PointHisto { etiquette: string; barre: number; ligne?: number | null }

export function HistogrammeCourbe({ donnees, nomBarre, nomLigne, locale, hauteur = 240 }: {
  donnees: PointHisto[]; nomBarre: string; nomLigne?: string; locale: string; hauteur?: number
}) {
  const avecLigne = !!nomLigne && donnees.some(d => d.ligne != null)
  return (
    <div>
      <Legende elements={[{ nom: nomBarre, couleur: COULEURS_SERIES[0] }, ...(avecLigne && nomLigne ? [{ nom: nomLigne, couleur: SOMBRE, trait: true }] : [])]} />
      <ResponsiveContainer width="100%" height={hauteur}>
        <ComposedChart data={donnees} margin={{ top: 8, right: 8, left: -12, bottom: 0 }}>
          <CartesianGrid vertical={false} stroke="#F0E8DA" />
          <XAxis dataKey="etiquette" {...AXE} axisLine={{ stroke: '#D9CDBA' }} interval="preserveStartEnd" minTickGap={8} />
          <YAxis {...AXE} axisLine={false} allowDecimals={false} tickFormatter={(v: number) => v.toLocaleString(locale)} width={48} />
          <Tooltip
            cursor={{ fill: 'color-mix(in srgb, var(--lb-accent, #C8431A) 6%, transparent)' }}
            contentStyle={STYLE_INFOBULLE} labelStyle={{ color: '#F7F2E8', fontWeight: 800 }} itemStyle={{ color: '#F7F2E8', padding: 0 }}
            formatter={(v) => (typeof v === 'number' ? v.toLocaleString(locale) : String(v ?? ''))}
          />
          <Bar dataKey="barre" name={nomBarre} fill={COULEURS_SERIES[0]} radius={[4, 4, 0, 0]} maxBarSize={36} isAnimationActive={false} />
          {avecLigne && <Line dataKey="ligne" name={nomLigne} stroke={SOMBRE} strokeWidth={2} dot={{ r: 3, fill: SOMBRE, stroke: 'white', strokeWidth: 2 }} activeDot={{ r: 5 }} type="monotone" connectNulls isAnimationActive={false} />}
        </ComposedChart>
      </ResponsiveContainer>
    </div>
  )
}

// ─── Aire + courbe (une seule échelle) ───────────────────────────────────────

export interface PointAire { etiquette: string; aire: number; ligne?: number | null }

export function AireCourbe({ donnees, nomAire, nomLigne, locale, hauteur = 220 }: {
  donnees: PointAire[]; nomAire: string; nomLigne?: string; locale: string; hauteur?: number
}) {
  const bleu = COULEURS_SERIES[1]
  const avecLigne = !!nomLigne && donnees.some(d => d.ligne != null)
  return (
    <div>
      <Legende elements={[{ nom: nomAire, couleur: bleu }, ...(avecLigne && nomLigne ? [{ nom: nomLigne, couleur: COULEURS_SERIES[3], trait: true }] : [])]} />
      <ResponsiveContainer width="100%" height={hauteur}>
        <ComposedChart data={donnees} margin={{ top: 8, right: 8, left: -12, bottom: 0 }}>
          <CartesianGrid vertical={false} stroke="#F0E8DA" />
          <XAxis dataKey="etiquette" {...AXE} axisLine={{ stroke: '#D9CDBA' }} interval="preserveStartEnd" minTickGap={12} />
          <YAxis {...AXE} axisLine={false} allowDecimals={false} tickFormatter={(v: number) => v.toLocaleString(locale)} width={48} />
          <Tooltip
            contentStyle={STYLE_INFOBULLE} labelStyle={{ color: '#F7F2E8', fontWeight: 800 }} itemStyle={{ color: '#F7F2E8', padding: 0 }}
            formatter={(v) => (typeof v === 'number' ? v.toLocaleString(locale) : String(v ?? ''))}
          />
          <Area dataKey="aire" name={nomAire} stroke={bleu} strokeWidth={2} fill={bleu} fillOpacity={0.16} type="monotone" isAnimationActive={false} />
          {avecLigne && <Line dataKey="ligne" name={nomLigne} stroke={COULEURS_SERIES[3]} strokeWidth={2} dot={false} type="monotone" isAnimationActive={false} />}
        </ComposedChart>
      </ResponsiveContainer>
    </div>
  )
}

// ─── Barres horizontales (classement) ────────────────────────────────────────

export function BarresHorizontales({ lignes, locale, unite, sur }: {
  lignes: { cle: string; nom: string; valeur: number }[]; locale: string; unite?: string
  /** Nombre de réponses : affiche des pourcentages et des barres à l'échelle de 100 % */
  sur?: number
}) {
  const max = sur ? sur : Math.max(1, ...lignes.map(l => l.valeur))
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 9 }}>
      {lignes.map(l => (
        <div key={l.cle} title={`${l.nom} : ${l.valeur.toLocaleString(locale)}${unite ? ` ${unite}` : ''}`}
          style={{ display: 'grid', gridTemplateColumns: 'minmax(80px, 38%) 1fr auto', alignItems: 'center', gap: 10, fontSize: 13, color: 'var(--lb-texte, #1A1410)' }}>
          <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{l.nom}</span>
          <span style={{ height: 12, display: 'block' }}>
            <span style={{ display: 'block', height: 12, width: `${Math.max(1.5, l.valeur / max * 100)}%`, background: COULEURS_SERIES[0], borderRadius: '0 4px 4px 0' }} />
          </span>
          <span style={{ fontSize: 12, fontWeight: 700, minWidth: 34, textAlign: 'right', fontVariantNumeric: 'tabular-nums' }}>{sur ? (l.valeur / sur).toLocaleString(locale, { style: 'percent' }) : l.valeur.toLocaleString(locale)}</span>
        </div>
      ))}
    </div>
  )
}

// ─── Anneau (répartition) ────────────────────────────────────────────────────

/** Garde les 4 premières parts et regroupe le reste (et les parts « autre » déjà présentes) dans « Autre », en dernier. */
export function regrouperParts(parts: { cle: string; nom: string; valeur: number }[], nomAutre: string, estAutre: (cle: string) => boolean = () => false, max = 4) {
  const tri = parts.filter(p => p.valeur > 0 && !estAutre(p.cle)).sort((a, b) => b.valeur - a.valeur)
  const dejaAutre = parts.filter(p => p.valeur > 0 && estAutre(p.cle)).reduce((t, p) => t + p.valeur, 0)
  const garde = tri.length + (dejaAutre > 0 ? 1 : 0) <= max + 1 ? tri : tri.slice(0, max)
  const reste = tri.slice(garde.length).reduce((t, p) => t + p.valeur, 0) + dejaAutre
  return [
    ...garde.map(p => ({ ...p, autre: false })),
    ...(reste > 0 ? [{ cle: '__autre', nom: nomAutre, valeur: reste, autre: true }] : []),
  ]
}

export function Anneau({ parts, centre, sousCentre, locale }: {
  parts: { cle: string; nom: string; valeur: number; autre?: boolean }[]; centre: string; sousCentre: string; locale: string
}) {
  const total = parts.reduce((t, p) => t + p.valeur, 0)
  let rang = 0
  const colorees = parts.map(p => ({ ...p, couleur: p.autre ? COULEUR_AUTRE : COULEURS_SERIES[rang++ % COULEURS_SERIES.length] }))
  const pc = (v: number) => total > 0 ? `${Math.round(v / total * 100)} %` : '0 %'
  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: 18, flexWrap: 'wrap' }}>
      <div style={{ width: 150, height: 150, position: 'relative', flex: 'none' }}>
        <ResponsiveContainer width="100%" height="100%">
          <PieChart>
            <Pie data={colorees} dataKey="valeur" nameKey="nom" innerRadius={44} outerRadius={70} startAngle={90} endAngle={-270} stroke="white" strokeWidth={2} isAnimationActive={false}>
              {colorees.map(p => <Cell key={p.cle} fill={p.couleur} />)}
            </Pie>
            <Tooltip contentStyle={STYLE_INFOBULLE} itemStyle={{ color: '#F7F2E8', padding: 0 }}
              formatter={(v) => (typeof v === 'number' ? `${v.toLocaleString(locale)} · ${pc(v)}` : String(v ?? ''))} />
          </PieChart>
        </ResponsiveContainer>
        <div style={{ position: 'absolute', inset: 0, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', pointerEvents: 'none' }}>
          <span style={{ fontSize: 19, fontWeight: 800, color: 'var(--lb-texte, #1A1410)', lineHeight: 1.1 }}>{centre}</span>
          <span style={{ fontSize: 10.5, color: 'var(--lb-doux, #8C5A40)' }}>{sousCentre}</span>
        </div>
      </div>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 8, fontSize: 13, flex: 1, minWidth: 150 }}>
        {colorees.map(p => (
          <div key={p.cle} style={{ display: 'flex', alignItems: 'center', gap: 8, color: 'var(--lb-texte, #1A1410)' }}>
            <i style={{ width: 10, height: 10, borderRadius: 3, background: p.couleur, flex: 'none' }} />
            <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', minWidth: 0 }}>{p.nom}</span>
            <b style={{ marginLeft: 'auto', fontVariantNumeric: 'tabular-nums' }}>{p.valeur.toLocaleString(locale)}</b>
            <span style={{ color: 'var(--lb-doux, #8C5A40)', fontSize: 12, width: 40, textAlign: 'right' }}>{pc(p.valeur)}</span>
          </div>
        ))}
      </div>
    </div>
  )
}

// ─── Pastille d'état ─────────────────────────────────────────────────────────

export function Pastille({ etat, texte }: { etat: EtatPastille; texte: string }) {
  const e = ETATS[etat]
  return (
    <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5, fontSize: 11.5, fontWeight: 700, padding: '3px 9px', borderRadius: 999, whiteSpace: 'nowrap', background: e.bg, color: e.fg }}>
      <span aria-hidden>{e.symbole}</span>{texte}
    </span>
  )
}

export const STYLE_TH: CSSProperties = { textAlign: 'left', fontSize: 11, color: 'var(--lb-doux, #8C5A40)', textTransform: 'uppercase', letterSpacing: '0.05em', fontWeight: 700, padding: '0 8px 8px', borderBottom: `1px solid ${'var(--lb-bord, #E8E0D0)'}`, whiteSpace: 'nowrap' }
export const STYLE_TD: CSSProperties = { padding: '10px 8px', borderBottom: '1px solid var(--lb-bord, #F0E8DA)', fontSize: 13, color: 'var(--lb-texte, #1A1410)', fontVariantNumeric: 'tabular-nums' }

// ─── Points clés ─────────────────────────────────────────────────────────────

export function PointsCles({ titre, points }: { titre: string; points: string[] }) {
  if (points.length === 0) return null
  return (
    <section style={{ background: 'var(--lb-surface, #FFFFFF)', border: `1px solid ${'var(--lb-bord, #E8E0D0)'}`, borderLeft: '4px solid var(--lb-accent, #C8431A)', borderRadius: 14, padding: '16px 18px', display: 'flex', gap: 16, alignItems: 'flex-start', marginBottom: 14 }}>
      <span aria-hidden style={{ width: 38, height: 38, borderRadius: 10, background: 'var(--lb-puce, #F8E3DC)', color: 'var(--lb-accent, #C8431A)', display: 'flex', alignItems: 'center', justifyContent: 'center', flex: 'none' }}>
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><path d="M9 18h6M10 21h4" /><path d="M12 3a6 6 0 00-3.5 10.9c.6.5 1 1.2 1 2.1h5c0-.9.4-1.6 1-2.1A6 6 0 0012 3z" /></svg>
      </span>
      <div style={{ minWidth: 0 }}>
        <h4 style={{ fontSize: 14, fontWeight: 800, color: 'var(--lb-texte, #1A1410)', margin: '0 0 8px' }}>{titre}</h4>
        <ul style={{ listStyle: 'none', margin: 0, padding: 0, display: 'flex', flexDirection: 'column', gap: 7 }}>
          {points.map(p => (
            <li key={p} style={{ fontSize: 13.5, lineHeight: 1.45, paddingLeft: 16, position: 'relative', color: 'var(--lb-texte, #1A1410)' }}>
              <span aria-hidden style={{ position: 'absolute', left: 0, top: 7, width: 7, height: 7, borderRadius: 2, background: 'var(--lb-accent, #C8431A)' }} />
              {p}
            </li>
          ))}
        </ul>
      </div>
    </section>
  )
}
