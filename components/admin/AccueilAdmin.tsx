'use client'

// Accueil de l'admin : date, salutation, bloc « À traiter » (Aujourd'hui / En retard / Fait)
// et dernière activité. Les chiffres et le graphique sont passés en enfants.

import { useState } from 'react'
import { Icone } from '../IconesEvenement'
import { type TextesAdmin, remplir } from '../../lib/textesAdmin'

type NomIcone = Parameters<typeof Icone>[0]['nom']

export interface LigneATraiter {
  cle: string
  icone: NomIcone
  libelle: (n: number) => string
  n: number          // en attente aujourd'hui
  enRetard: number   // en attente depuis plus de 48 h
  chemin: string
}

export interface LigneFait {
  cle: string
  icone: NomIcone
  libelle: (n: number) => string
  n: number
  chemin: string
}

export interface Activite {
  id: string
  texte: string
  quand: string     // ISO
  lien?: string
}

function ilYa(iso: string, ta: TextesAdmin): string {
  const s = Math.max(0, (Date.now() - new Date(iso).getTime()) / 1000)
  if (s < 60) return ta.accueil.instant
  if (s < 3600) return remplir(ta.accueil.ilYaMin, { n: Math.round(s / 60) })
  if (s < 86400) return remplir(ta.accueil.ilYaH, { n: Math.round(s / 3600) })
  return remplir(ta.accueil.ilYaJ, { n: Math.round(s / 86400) })
}

export default function AccueilAdmin({ prenom, aTraiter, fait, activites, retardHeures = 48, ta, locale, onNaviguer, children }: {
  prenom: string
  ta: TextesAdmin
  locale: string
  retardHeures?: number
  aTraiter: LigneATraiter[]
  fait: LigneFait[]
  activites: Activite[]
  onNaviguer: (chemin: string) => void
  children?: React.ReactNode
}) {
  const [onglet, setOnglet] = useState<'jour' | 'retard' | 'fait'>('jour')
  const nbRetard = aTraiter.reduce((t, l) => t + l.enRetard, 0)
  const auj = new Date()
  const date = ta.accueil.joursLongs.length === 7 && ta.accueil.moisLongs.length === 12
    ? `${ta.accueil.joursLongs[auj.getDay()]} ${auj.getDate()} ${ta.accueil.moisLongs[auj.getMonth()]}`
    : new Intl.DateTimeFormat(locale, { weekday: 'long', day: 'numeric', month: 'long' }).format(auj)

  const lignes = onglet === 'fait'
    ? fait.filter(l => l.n > 0).map(l => ({ cle: l.cle, icone: l.icone, texte: l.libelle(l.n), chemin: l.chemin }))
    : aTraiter
        .filter(l => (onglet === 'jour' ? l.n : l.enRetard) > 0)
        .map(l => ({ cle: l.cle, icone: l.icone, texte: l.libelle(onglet === 'jour' ? l.n : l.enRetard), chemin: l.chemin }))

  const vide = onglet === 'jour' ? ta.accueil.videJour : onglet === 'retard' ? remplir(ta.accueil.videRetard, { delai: retardHeures < 168 ? `${retardHeures} h` : ta.accueil.uneSemaine }) : ta.accueil.videFait

  const tab = (id: typeof onglet, texte: string) => (
    <button type="button" onClick={() => setOnglet(id)} aria-pressed={onglet === id}
      style={{ fontSize: 'calc(12px * var(--lb-echelle, 1))', fontWeight: 700, padding: '6px 11px', borderRadius: 'calc(8px * var(--lb-rayon, 1))', border: 'none', cursor: 'pointer', background: onglet === id ? 'var(--lb-accent, #C8431A)' : 'transparent', color: onglet === id ? 'white' : 'var(--lb-doux, #8C5A40)' }}>
      {texte}
    </button>
  )

  return (
    <div>
      <p style={{ fontSize: 'calc(13px * var(--lb-echelle, 1))', color: 'var(--lb-doux, #8C5A40)', margin: 0, textTransform: 'capitalize' }}>{date}</p>
      <h1 style={{ fontSize: 'calc(28px * var(--lb-echelle, 1))', fontWeight: 800, color: 'var(--lb-texte, #1A1410)', margin: '2px 0 18px' }}>{prenom ? remplir(ta.accueil.bonjourNom, { prenom }) : ta.accueil.bonjour}</h1>

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 320px), 1fr))', gap: 16, alignItems: 'start', marginBottom: 20 }}>
        <section style={{ background: 'var(--lb-surface, #FFFFFF)', border: '1px solid var(--lb-bord, #E8E0D0)', borderRadius: 'calc(14px * var(--lb-rayon, 1))', padding: '14px 16px' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap', marginBottom: 6 }}>
            <h2 style={{ fontSize: 'calc(16px * var(--lb-echelle, 1))', fontWeight: 800, margin: 0, flex: 1 }}>{ta.accueil.aTraiter}</h2>
            <div style={{ display: 'flex', gap: 2 }}>
              {tab('jour', ta.accueil.aujourdhui)}
              {tab('retard', `${ta.accueil.enRetard}${nbRetard > 0 ? ` (${nbRetard})` : ''}`)}
              {tab('fait', ta.accueil.fait)}
            </div>
          </div>
          {lignes.length === 0
            ? <p style={{ fontSize: 'calc(13px * var(--lb-echelle, 1))', color: 'var(--lb-doux, #8C5A40)', padding: '14px 0 6px', margin: 0 }}>{vide}</p>
            : lignes.map(l => (
              <a key={l.cle} href={l.chemin} onClick={e => { e.preventDefault(); onNaviguer(l.chemin) }}
                style={{ display: 'flex', alignItems: 'center', gap: 12, padding: '11px 2px', borderTop: '1px solid var(--lb-bord, #F0E8DA)', fontSize: 'calc(14px * var(--lb-echelle, 1))', color: 'var(--lb-texte, #1A1410)', textDecoration: 'none' }}>
                <span style={{ color: 'var(--lb-doux, #8C5A40)', display: 'inline-flex' }}><Icone nom={l.icone} taille={18} /></span>
                <span style={{ flex: 1 }}>{l.texte}</span>
                <span style={{ fontSize: 'calc(12px * var(--lb-echelle, 1))', fontWeight: 700, color: 'var(--lb-accent, #C8431A)' }}>{ta.accueil.voir}</span>
              </a>
            ))}
        </section>

        <section style={{ background: 'var(--lb-surface, #FFFFFF)', border: '1px solid var(--lb-bord, #E8E0D0)', borderRadius: 'calc(14px * var(--lb-rayon, 1))', padding: '14px 16px' }}>
          <h2 style={{ fontSize: 'calc(16px * var(--lb-echelle, 1))', fontWeight: 800, margin: '0 0 6px' }}>{ta.accueil.derniereActivite}</h2>
          {activites.length === 0
            ? <p style={{ fontSize: 'calc(13px * var(--lb-echelle, 1))', color: 'var(--lb-doux, #8C5A40)', margin: 0 }}>{ta.accueil.aucuneActivite}</p>
            : activites.map(a => (
              <div key={a.id} style={{ display: 'flex', gap: 10, alignItems: 'baseline', padding: '8px 0', borderTop: '1px solid var(--lb-bord, #F0E8DA)', fontSize: 'calc(13px * var(--lb-echelle, 1))' }}>
                {a.lien
                  ? <a href={a.lien} style={{ flex: 1, minWidth: 0, color: 'var(--lb-texte, #1A1410)', textDecoration: 'none', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{a.texte}</a>
                  : <span style={{ flex: 1, minWidth: 0, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{a.texte}</span>}
                <span style={{ fontSize: 'calc(11px * var(--lb-echelle, 1))', color: 'var(--lb-doux, #8C5A40)', whiteSpace: 'nowrap' }}>{ilYa(a.quand, ta)}</span>
              </div>
            ))}
        </section>
      </div>

      {children}
    </div>
  )
}
