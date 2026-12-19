'use client'

import { useCallback, useState } from 'react'
import { Icone } from './IconesEvenement'
import TiroirMobile from './TiroirMobile'
import { useLangue } from '../lib/useLangue'
import { getTraductions } from '../lib/i18n'
import { animationsReduites } from '../lib/preferencesAppareil'

// Menu de navigation de la page Ansanm (7 déc. 2026) : vraies icônes, 5 langues, même tiroir que le Profil.
// Seules les sections réellement affichées sont proposées (certaines dépendent de la connexion,
// de la position ou des données du jour).

type CleSection = 'stats' | 'autourDeMoi' | 'progression' | 'classement' | 'enqueteurs' | 'fil' | 'paliers'
type NomIconeSection = Parameters<typeof Icone>[0]['nom']

const SECTIONS: { id: string; cle: CleSection; icone: NomIconeSection }[] = [
  { id: 'ansanm-stats', cle: 'stats', icone: 'stats' },
  { id: 'ansanm-autour-de-moi', cle: 'autourDeMoi', icone: 'lieu' },
  { id: 'ansanm-progression', cle: 'progression', icone: 'progression' },
  { id: 'ansanm-classement', cle: 'classement', icone: 'trophee' },
  { id: 'ansanm-enqueteurs', cle: 'enqueteurs', icone: 'equipe' },
  { id: 'ansanm-fil', cle: 'fil', icone: 'commentaire' },
  { id: 'ansanm-paliers', cle: 'paliers', icone: 'palier' },
]

export default function MenuLateralAnsanm() {
  const { langue } = useLangue()
  const tm = getTraductions(langue).ansanm.menu
  const [ouvert, setOuvert] = useState(false)
  const [presentes, setPresentes] = useState<string[]>([])

  const ouvrir = () => {
    setPresentes(SECTIONS.filter(s => document.getElementById(s.id)).map(s => s.id))
    setOuvert(true)
  }
  const fermer = useCallback(() => setOuvert(false), [])

  const allerVers = (id: string) => {
    setOuvert(false)
    // Après fermeture du tiroir (qui bloque le défilement de la page)
    requestAnimationFrame(() => requestAnimationFrame(() => {
      const el = document.getElementById(id)
      if (!el) return
      const calme = animationsReduites()
      const y = el.getBoundingClientRect().top + window.scrollY - 16
      window.scrollTo({ top: Math.max(0, y), behavior: calme ? 'auto' : 'smooth' })
    }))
  }

  return (
    <>
      <button
        type="button"
        onClick={ouvrir}
        aria-label={tm.ouvrir}
        aria-expanded={ouvert}
        style={{
          position: 'fixed', top: 16, left: 16, zIndex: 51,
          width: 40, height: 40, borderRadius: '50%',
          background: 'var(--lb-accent, #C8431A)', border: 'none', color: '#fff',
          display: 'flex', alignItems: 'center', justifyContent: 'center',
          boxShadow: '0 2px 8px color-mix(in srgb, var(--lb-accent, #C8431A) 35%, transparent)', cursor: 'pointer',
        }}
      >
        <Icone nom="menu" taille={20} />
      </button>

      <TiroirMobile
        ouvert={ouvert}
        onFermer={fermer}
        titre={tm.titre}
        entete={
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '4px 6px 12px 14px' }}>
            <span style={{ color: '#F7F2E8', fontFamily: 'Georgia, serif', fontStyle: 'italic', fontWeight: 700, fontSize: 'calc(20px * var(--lb-echelle, 1))' }}>Ansanm</span>
            <button type="button" onClick={fermer} aria-label={getTraductions(langue).nav.choixAjout.fermer}
              style={{ width: 40, height: 40, display: 'flex', alignItems: 'center', justifyContent: 'center', background: 'color-mix(in srgb, var(--lb-surface, #FFFFFF) 6%, transparent)', border: 'none', borderRadius: 999, color: '#F7F2E8', cursor: 'pointer' }}>
              <Icone nom="fermer" taille={18} />
            </button>
          </div>
        }
      >
        {SECTIONS.filter(s => presentes.includes(s.id)).map(s => (
          <a key={s.id} href={`#${s.id}`} onClick={e => { e.preventDefault(); allerVers(s.id) }}>
            <Icone nom={s.icone} taille={20} />{tm[s.cle]}
          </a>
        ))}
      </TiroirMobile>
    </>
  )
}
