'use client'

import { useEffect, useState } from 'react'
import {
  appareilDemandeCalme,
  enregistrerPreferenceAppareil,
  EVT_PREFERENCES_APPAREIL,
  lirePreferencesAppareil,
  type PreferencesAppareil,
} from '../../lib/preferencesAppareil'

// N° 18 (maquette validée le 13 déc. 2026) : deux cartes de Profil › Paramètres, sous « Préférences ».
// Chaque interrupteur s'enregistre dès qu'on le touche, pour cet appareil (localStorage, rien en base).

export type TexteReglagesAppareil = {
  assistantTitre: string
  assistantSousTitre: string
  messagesSpontanes: string
  messagesSpontanesTexte: string
  sonMessages: string
  sonMessagesTexte: string
  accessibiliteTitre: string
  accessibiliteSousTitre: string
  reduireAnimations: string
  reduireAnimationsTexte: string
  dejaActifAppareil: string
}

const carte: React.CSSProperties = { background: 'white', borderRadius: 16, padding: 20, border: '1px solid #E8E0D0' }
const titre: React.CSSProperties = { fontSize: 14, fontWeight: 'bold', color: '#1A1410', marginBottom: 4, display: 'flex', alignItems: 'center', gap: 8 }
const sous: React.CSSProperties = { fontSize: 12, color: '#8C5A40', marginBottom: 4, lineHeight: 1.5 }

function IconeEtincelles() {
  return (
    <svg width={18} height={18} viewBox="0 0 24 24" fill="none" stroke="#C8431A" strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" style={{ flex: 'none' }}>
      <path d="M12 3l1.8 4.6L18.5 9l-4.7 1.4L12 15l-1.8-4.6L5.5 9l4.7-1.4z" />
      <path d="M19 15l.8 2 2 .8-2 .8-.8 2-.8-2-2-.8 2-.8z" />
    </svg>
  )
}

function IconeAccessibilite() {
  return (
    <svg width={18} height={18} viewBox="0 0 24 24" fill="none" stroke="#C8431A" strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" style={{ flex: 'none' }}>
      <circle cx="12" cy="4.5" r="1.8" />
      <path d="M5 8.5l7 1.5 7-1.5M12 10v5l-3 6M12 15l3 6" />
    </svg>
  )
}

function Ligne({ id, libelle, texte, actif, verrouille, pastille, premiere, onChange }: {
  id: string; libelle: string; texte: string; actif: boolean; verrouille?: boolean; pastille?: string; premiere?: boolean
  onChange: (v: boolean) => void
}) {
  return (
    <div style={{ display: 'flex', gap: 12, alignItems: 'flex-start', padding: '12px 0', borderTop: premiere ? 'none' : '1px solid #F0E9DC' }}>
      <div style={{ flex: 1 }}>
        <label htmlFor={id} style={{ fontSize: 14, fontWeight: 700, color: '#1A1410', display: 'block', marginBottom: 2, cursor: verrouille ? 'default' : 'pointer' }}>{libelle}</label>
        <span id={`${id}-texte`} style={{ fontSize: 12.5, color: '#5C4A3E', lineHeight: 1.45, display: 'block' }}>{texte}</span>
        {pastille && (
          <span style={{ display: 'inline-block', fontSize: 11, fontWeight: 700, color: '#8C5A40', background: '#F3ECE0', borderRadius: 999, padding: '3px 9px', marginTop: 6 }}>{pastille}</span>
        )}
      </div>
      <button
        id={id}
        type="button"
        role="switch"
        aria-checked={actif}
        aria-describedby={`${id}-texte`}
        aria-disabled={verrouille || undefined}
        onClick={() => { if (!verrouille) onChange(!actif) }}
        style={{
          width: 46, height: 28, borderRadius: 14, border: 'none', padding: 0, flex: 'none', marginTop: 2, position: 'relative',
          background: actif ? '#C8431A' : '#D8CDBD', cursor: verrouille ? 'not-allowed' : 'pointer', opacity: verrouille ? 0.75 : 1,
          transition: 'background-color var(--mvt-rapide) var(--mvt-courbe)',
        }}
      >
        <span aria-hidden="true" style={{
          position: 'absolute', top: 3, left: actif ? 21 : 3, width: 22, height: 22, borderRadius: '50%', background: '#fff',
          boxShadow: '0 1px 3px rgba(0,0,0,.2)', transition: 'left var(--mvt-rapide) var(--mvt-courbe)',
        }} />
      </button>
    </div>
  )
}

export default function ReglagesAppareil({ t }: { t: TexteReglagesAppareil }) {
  const [prefs, setPrefs] = useState<PreferencesAppareil | null>(null)
  const [appareilCalme, setAppareilCalme] = useState(false)

  useEffect(() => {
    const mq = window.matchMedia?.('(prefers-reduced-motion: reduce)')
    const lireAppareil = () => setAppareilCalme(appareilDemandeCalme())
    const lirePrefs = () => setPrefs(lirePreferencesAppareil())
    lirePrefs()
    lireAppareil()
    mq?.addEventListener?.('change', lireAppareil)
    window.addEventListener(EVT_PREFERENCES_APPAREIL, lirePrefs)
    return () => {
      mq?.removeEventListener?.('change', lireAppareil)
      window.removeEventListener(EVT_PREFERENCES_APPAREIL, lirePrefs)
    }
  }, [])

  if (!prefs) return null

  const changer = <K extends keyof PreferencesAppareil>(cle: K, v: PreferencesAppareil[K]) => setPrefs(enregistrerPreferenceAppareil(cle, v))

  return (
    <>
      {/* Assistant IA LOTBO */}
      <div style={carte}>
        <h3 style={titre}><IconeEtincelles />{t.assistantTitre}</h3>
        <p style={sous}>{t.assistantSousTitre}</p>
        <Ligne id="pref-spontanes" premiere libelle={t.messagesSpontanes} texte={t.messagesSpontanesTexte}
          actif={prefs.messagesSpontanes} onChange={v => changer('messagesSpontanes', v)} />
        <Ligne id="pref-son" libelle={t.sonMessages} texte={t.sonMessagesTexte}
          actif={prefs.sonMessages} onChange={v => changer('sonMessages', v)} />
      </div>

      {/* Accessibilité */}
      <div style={carte}>
        <h3 style={titre}><IconeAccessibilite />{t.accessibiliteTitre}</h3>
        <p style={sous}>{t.accessibiliteSousTitre}</p>
        <Ligne id="pref-animations" premiere libelle={t.reduireAnimations} texte={t.reduireAnimationsTexte}
          actif={appareilCalme || prefs.reduireAnimations} verrouille={appareilCalme}
          pastille={appareilCalme ? t.dejaActifAppareil : undefined}
          onChange={v => changer('reduireAnimations', v)} />
      </div>
    </>
  )
}
