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
    background: actif ? (petit ? 'color-mix(in srgb, var(--lb-accent, #C8431A) 14%, transparent)' : '#C8431A') : 'white',
    color: actif ? (petit ? 'var(--lb-doux, #8C3A18)' : 'white') : 'var(--lb-doux, #8C5A40)',
    border: `1px solid ${actif ? (petit ? '#E8B49A' : 'var(--lb-accent, #C8431A)') : 'var(--lb-bord, #E8E0D0)'}`,
  })

  return (
    <>
      <label style={labelStyle}>{libelles.type}</label>
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8, marginBottom: 16 }}>
        {EVENT_TYPES.map(type => (
          <button key={type.id} type="button" onClick={() => onType(type.id)} style={{
            display: 'flex', alignItems: 'center', gap: 8, padding: '10px 12px', borderRadius: 'calc(10px * var(--lb-rayon, 1))', fontSize: 'calc(13px * var(--lb-echelle, 1))', textAlign: 'left', cursor: 'pointer',
            background: typeChoisi === type.id ? 'color-mix(in srgb, var(--lb-accent, #C8431A) 15%, transparent)' : 'var(--lb-surface, #FFFFFF)',
            border: typeChoisi === type.id ? '1px solid var(--lb-accent, #C8431A)' : '1px solid var(--lb-bord, #E8E0D0)',
            color: typeChoisi === type.id ? 'var(--lb-texte, #1A1410)' : 'var(--lb-doux, #8C5A40)', fontWeight: typeChoisi === type.id ? 700 : 400,
          }}>
            <span style={{ display: 'inline-flex', color: typeChoisi === type.id ? 'var(--lb-accent, #C8431A)' : 'var(--lb-doux, #8C5A40)' }}><Icone nom={type.icone} taille={18} /></span><span>{libelles.typesItems[String(type.id)] || type.nom}</span>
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
        <div key={p.id} style={{ marginTop: 10, paddingLeft: 12, borderLeft: '2px solid var(--lb-bord, #F2D5C6)' }}>
          <p style={{ color: 'var(--lb-doux, #8C5A40)', fontSize: 'calc(11px * var(--lb-echelle, 1))', margin: '0 0 6px' }}>{libelles.preciser.replace('{theme}', p.nom)}</p>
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
