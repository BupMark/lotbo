'use client'

import { useEffect, useState } from 'react'
import { appareilDemandeCalme, type PreferencesAppareil } from '../../lib/preferencesAppareil'

// N° 18 (maquette validée le 13 déc. 2026) : deux cartes de Profil › Paramètres, sous « Préférences ».
// Réglages de cet appareil (localStorage, rien en base), enregistrés par l'écran Réglages.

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
  horloge: string
  horlogeTexte: string
}

const carte: React.CSSProperties = { background: 'var(--lb-surface, #FFFFFF)', borderRadius: 'calc(16px * var(--lb-rayon, 1))', padding: 20, border: '1px solid var(--lb-bord, #E8E0D0)' }
const titre: React.CSSProperties = { fontSize: 'calc(14px * var(--lb-echelle, 1))', fontWeight: 'bold', color: 'var(--lb-texte, #1A1410)', marginBottom: 4, display: 'flex', alignItems: 'center', gap: 8 }
const sous: React.CSSProperties = { fontSize: 'calc(12px * var(--lb-echelle, 1))', color: 'var(--lb-doux, #8C5A40)', marginBottom: 4, lineHeight: 1.5 }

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
    <div style={{ display: 'flex', gap: 12, alignItems: 'flex-start', padding: '12px 0', borderTop: premiere ? 'none' : '1px solid var(--lb-bord, #F0E9DC)' }}>
      <div style={{ flex: 1 }}>
        <label htmlFor={id} style={{ fontSize: 'calc(14px * var(--lb-echelle, 1))', fontWeight: 700, color: 'var(--lb-texte, #1A1410)', display: 'block', marginBottom: 2, cursor: verrouille ? 'default' : 'pointer' }}>{libelle}</label>
        <span id={`${id}-texte`} style={{ fontSize: 'calc(12.5px * var(--lb-echelle, 1))', color: 'var(--lb-doux, #5C4A3E)', lineHeight: 1.45, display: 'block' }}>{texte}</span>
        {pastille && (
          <span style={{ display: 'inline-block', fontSize: 'calc(11px * var(--lb-echelle, 1))', fontWeight: 700, color: 'var(--lb-doux, #8C5A40)', background: 'var(--lb-puce, #F3ECE0)', borderRadius: 999, padding: '3px 9px', marginTop: 6 }}>{pastille}</span>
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
          width: 46, height: 28, borderRadius: 'calc(14px * var(--lb-rayon, 1))', border: 'none', padding: 0, flex: 'none', marginTop: 2, position: 'relative',
          background: actif ? 'var(--lb-accent, #C8431A)' : '#D8CDBD', cursor: verrouille ? 'not-allowed' : 'pointer', opacity: verrouille ? 0.75 : 1,
          transition: 'background-color var(--mvt-rapide) var(--mvt-courbe)',
        }}
      >
        <span aria-hidden="true" style={{
          position: 'absolute', top: 3, left: actif ? 21 : 3, width: 22, height: 22, borderRadius: '50%', background: 'var(--lb-surface, #fff)',
          boxShadow: '0 1px 3px rgba(0,0,0,.2)', transition: 'left var(--mvt-rapide) var(--mvt-courbe)',
        }} />
      </button>
    </div>
  )
}

/** Interrupteur LOTBO, partagé avec l'écran Réglages. */
export { Ligne as LigneInterrupteur }

/**
 * Cartes Assistant IA et Accessibilité. Depuis l'écran Réglages (19 déc. 2026), elles ne s'enregistrent plus
 * seules : l'écran garde les changements en attente et les enregistre avec « Vérifier » puis « Enregistrer ».
 */
export default function ReglagesAppareil({ t, section, valeurs, onChange }: {
  t: TexteReglagesAppareil
  section: 'assistant' | 'accessibilite'
  valeurs: PreferencesAppareil
  onChange: <K extends keyof PreferencesAppareil>(cle: K, v: PreferencesAppareil[K]) => void
}) {
  const [appareilCalme, setAppareilCalme] = useState(false)

  useEffect(() => {
    const mq = window.matchMedia?.('(prefers-reduced-motion: reduce)')
    const lireAppareil = () => setAppareilCalme(appareilDemandeCalme())
    lireAppareil()
    mq?.addEventListener?.('change', lireAppareil)
    return () => mq?.removeEventListener?.('change', lireAppareil)
  }, [])

  if (section === 'assistant') return (
    <div style={carte}>
      <h3 style={titre}><IconeEtincelles />{t.assistantTitre}</h3>
      <p style={sous}>{t.assistantSousTitre}</p>
      <Ligne id="pref-spontanes" premiere libelle={t.messagesSpontanes} texte={t.messagesSpontanesTexte}
        actif={valeurs.messagesSpontanes} onChange={v => onChange('messagesSpontanes', v)} />
      <Ligne id="pref-son" libelle={t.sonMessages} texte={t.sonMessagesTexte}
        actif={valeurs.sonMessages} onChange={v => onChange('sonMessages', v)} />
    </div>
  )

  return (
    <div style={carte}>
      <h3 style={titre}><IconeAccessibilite />{t.accessibiliteTitre}</h3>
      <p style={sous}>{t.accessibiliteSousTitre}</p>
      <Ligne id="pref-animations" premiere libelle={t.reduireAnimations} texte={t.reduireAnimationsTexte}
        actif={appareilCalme || valeurs.reduireAnimations} verrouille={appareilCalme}
        pastille={appareilCalme ? t.dejaActifAppareil : undefined}
        onChange={v => onChange('reduireAnimations', v)} />
    </div>
  )
}
