'use client'

import { EVENT_TYPES, type EventTheme } from '../lib/typesEvenement'
import { Icone } from './IconesEvenement'

// Choix de la catégorie (12 types) et des thèmes / sous-thèmes d'un événement.
// Utilisé par la page de modification ; même présentation que le formulaire d'ajout.

interface Props {
  typeChoisi: number | null
  onType: (id: number) => void
  themes: EventTheme[]
  themesChoisis: number[]
  onTheme: (id: number) => void
  libelles: { type: string, themes: string, themesAide: string, preciser: string, typesItems: Record<string, string> }
  labelStyle: React.CSSProperties
}

export default function ChoixCategorieThemes({ typeChoisi, onType, themes, themesChoisis, onTheme, libelles, labelStyle }: Props) {
  const parents = themes.filter(t => t.parent_id === null)
  const enfants = (id: number) => themes.filter(t => t.parent_id === id)
  const pastille = (actif: boolean, petit = false): React.CSSProperties => ({
    display: 'flex', alignItems: 'center', gap: 6, padding: petit ? '5px 10px' : '6px 12px', borderRadius: 999,
    fontSize: petit ? 11 : 12, cursor: 'pointer',
    background: actif ? (petit ? 'rgba(200,67,26,0.14)' : '#C8431A') : 'white',
    color: actif ? (petit ? '#8C3A18' : 'white') : '#8C5A40',
    border: `1px solid ${actif ? (petit ? '#E8B49A' : '#C8431A') : '#E8E0D0'}`,
  })

  return (
    <>
      <label style={labelStyle}>{libelles.type}</label>
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8, marginBottom: 16 }}>
        {EVENT_TYPES.map(type => (
          <button key={type.id} type="button" onClick={() => onType(type.id)} style={{
            display: 'flex', alignItems: 'center', gap: 8, padding: '10px 12px', borderRadius: 10, fontSize: 13, textAlign: 'left', cursor: 'pointer',
            background: typeChoisi === type.id ? 'rgba(200,67,26,0.15)' : 'white',
            border: typeChoisi === type.id ? '1px solid #C8431A' : '1px solid #E8E0D0',
            color: typeChoisi === type.id ? '#1A1410' : '#8C5A40', fontWeight: typeChoisi === type.id ? 700 : 400,
          }}>
            <span style={{ display: 'inline-flex', color: typeChoisi === type.id ? '#C8431A' : '#8C5A40' }}><Icone nom={type.icone} taille={18} /></span><span>{libelles.typesItems[String(type.id)] || type.nom}</span>
          </button>
        ))}
      </div>

      <label style={labelStyle}>{libelles.themes} <span style={{ textTransform: 'none', letterSpacing: 0, fontWeight: 400 }}>{libelles.themesAide}</span></label>
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
        {parents.map(t => (
          <button key={t.id} type="button" onClick={() => onTheme(t.id)} style={pastille(themesChoisis.includes(t.id))}>
            <span>{t.nom}</span>
          </button>
        ))}
      </div>
      {parents.filter(p => themesChoisis.includes(p.id) && enfants(p.id).length > 0).map(p => (
        <div key={p.id} style={{ marginTop: 10, paddingLeft: 12, borderLeft: '2px solid #F2D5C6' }}>
          <p style={{ color: '#8C5A40', fontSize: 11, margin: '0 0 6px' }}>{libelles.preciser.replace('{theme}', p.nom)}</p>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
            {enfants(p.id).map(e => (
              <button key={e.id} type="button" onClick={() => onTheme(e.id)} style={pastille(themesChoisis.includes(e.id), true)}>
                <span>{e.nom}</span>
              </button>
            ))}
          </div>
        </div>
      ))}
    </>
  )
}
