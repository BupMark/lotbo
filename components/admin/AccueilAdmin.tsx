'use client'

// Accueil de l'admin : date, salutation, bloc « À traiter » (Aujourd'hui / En retard / Fait)
// et dernière activité. Les chiffres et le graphique sont passés en enfants.

import { useState } from 'react'
import { Icone } from '../IconesEvenement'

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

function ilYa(iso: string): string {
  const s = Math.max(0, (Date.now() - new Date(iso).getTime()) / 1000)
  if (s < 60) return "à l'instant"
  if (s < 3600) return `il y a ${Math.round(s / 60)} min`
  if (s < 86400) return `il y a ${Math.round(s / 3600)} h`
  return `il y a ${Math.round(s / 86400)} j`
}

export default function AccueilAdmin({ prenom, aTraiter, fait, activites, retardHeures = 48, onNaviguer, children }: {
  prenom: string
  retardHeures?: number
  aTraiter: LigneATraiter[]
  fait: LigneFait[]
  activites: Activite[]
  onNaviguer: (chemin: string) => void
  children?: React.ReactNode
}) {
  const [onglet, setOnglet] = useState<'jour' | 'retard' | 'fait'>('jour')
  const nbRetard = aTraiter.reduce((t, l) => t + l.enRetard, 0)
  const date = new Intl.DateTimeFormat('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' }).format(new Date())

  const lignes = onglet === 'fait'
    ? fait.filter(l => l.n > 0).map(l => ({ cle: l.cle, icone: l.icone, texte: l.libelle(l.n), chemin: l.chemin }))
    : aTraiter
        .filter(l => (onglet === 'jour' ? l.n : l.enRetard) > 0)
        .map(l => ({ cle: l.cle, icone: l.icone, texte: l.libelle(onglet === 'jour' ? l.n : l.enRetard), chemin: l.chemin }))

  const vide = onglet === 'jour' ? 'Rien à traiter pour le moment.' : onglet === 'retard' ? `Rien en retard : tout a été traité en moins de ${retardHeures < 168 ? `${retardHeures} h` : 'une semaine'}.` : "Rien de traité aujourd'hui pour l'instant."

  const tab = (id: typeof onglet, texte: string) => (
    <button type="button" onClick={() => setOnglet(id)} aria-pressed={onglet === id}
      style={{ fontSize: 12, fontWeight: 700, padding: '6px 11px', borderRadius: 8, border: 'none', cursor: 'pointer', background: onglet === id ? '#C8431A' : 'transparent', color: onglet === id ? 'white' : '#8C5A40' }}>
      {texte}
    </button>
  )

  return (
    <div>
      <p style={{ fontSize: 13, color: '#8C5A40', margin: 0, textTransform: 'capitalize' }}>{date}</p>
      <h1 style={{ fontSize: 28, fontWeight: 800, color: '#1A1410', margin: '2px 0 18px' }}>Bonjour{prenom ? `, ${prenom}` : ''}</h1>

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 320px), 1fr))', gap: 16, alignItems: 'start', marginBottom: 20 }}>
        <section style={{ background: 'white', border: '1px solid #E8E0D0', borderRadius: 14, padding: '14px 16px' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap', marginBottom: 6 }}>
            <h2 style={{ fontSize: 16, fontWeight: 800, margin: 0, flex: 1 }}>À traiter</h2>
            <div style={{ display: 'flex', gap: 2 }}>
              {tab('jour', "Aujourd'hui")}
              {tab('retard', `En retard${nbRetard > 0 ? ` (${nbRetard})` : ''}`)}
              {tab('fait', 'Fait')}
            </div>
          </div>
          {lignes.length === 0
            ? <p style={{ fontSize: 13, color: '#8C5A40', padding: '14px 0 6px', margin: 0 }}>{vide}</p>
            : lignes.map(l => (
              <a key={l.cle} href={l.chemin} onClick={e => { e.preventDefault(); onNaviguer(l.chemin) }}
                style={{ display: 'flex', alignItems: 'center', gap: 12, padding: '11px 2px', borderTop: '1px solid #F0E8DA', fontSize: 14, color: '#1A1410', textDecoration: 'none' }}>
                <span style={{ color: '#8C5A40', display: 'inline-flex' }}><Icone nom={l.icone} taille={18} /></span>
                <span style={{ flex: 1 }}>{l.texte}</span>
                <span style={{ fontSize: 12, fontWeight: 700, color: '#C8431A' }}>Voir ›</span>
              </a>
            ))}
        </section>

        <section style={{ background: 'white', border: '1px solid #E8E0D0', borderRadius: 14, padding: '14px 16px' }}>
          <h2 style={{ fontSize: 16, fontWeight: 800, margin: '0 0 6px' }}>Dernière activité</h2>
          {activites.length === 0
            ? <p style={{ fontSize: 13, color: '#8C5A40', margin: 0 }}>Aucune activité récente.</p>
            : activites.map(a => (
              <div key={a.id} style={{ display: 'flex', gap: 10, alignItems: 'baseline', padding: '8px 0', borderTop: '1px solid #F0E8DA', fontSize: 13 }}>
                {a.lien
                  ? <a href={a.lien} style={{ flex: 1, minWidth: 0, color: '#1A1410', textDecoration: 'none', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{a.texte}</a>
                  : <span style={{ flex: 1, minWidth: 0, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{a.texte}</span>}
                <span style={{ fontSize: 11, color: '#8C5A40', whiteSpace: 'nowrap' }}>{ilYa(a.quand)}</span>
              </div>
            ))}
        </section>
      </div>

      {children}
    </div>
  )
}
