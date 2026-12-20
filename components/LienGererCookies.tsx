'use client'

// N° 17 : porte « Gérer mes cookies », toujours accessible.
// variante « carte » : Profil › Paramètres (avec le résumé du choix) ; « lien » : bas des pages publiques.

import { useEffect, useState, type CSSProperties } from 'react'
import { useLangue } from '../lib/useLangue'
import { getTraductions } from '../lib/i18n'
import { EVT_COOKIES_CHANGES, lireChoixCookies, ouvrirGestionCookies, type ChoixCookies } from '../lib/consentementCookies'

type Textes = { gerer: string; resume: string; oui: string; non: string; pasEncore: string }

export default function LienGererCookies({ variante = 'lien', style }: { variante?: 'lien' | 'carte'; style?: CSSProperties }) {
  const { langue } = useLangue()
  const t = (getTraductions(langue) as { cookies: Textes }).cookies
  const [choix, setChoix] = useState<ChoixCookies | null>(null)

  useEffect(() => {
    const minuterie = setTimeout(() => setChoix(lireChoixCookies()), 0)
    const maj = (e: Event) => setChoix((e as CustomEvent<ChoixCookies>).detail ?? lireChoixCookies())
    window.addEventListener(EVT_COOKIES_CHANGES, maj)
    return () => { clearTimeout(minuterie); window.removeEventListener(EVT_COOKIES_CHANGES, maj) }
  }, [])

  if (variante === 'lien') {
    return (
      <button type="button" onClick={ouvrirGestionCookies}
        style={{ background: 'none', border: 'none', padding: 0, cursor: 'pointer', color: 'inherit', textDecoration: 'underline', font: 'inherit', ...style }}>
        {t.gerer}
      </button>
    )
  }

  const resume = choix
    ? t.resume.replace('{a}', choix.audience ? t.oui : t.non).replace('{p}', choix.publicite ? t.oui : t.non)
    : t.pasEncore
  return (
    <button type="button" onClick={ouvrirGestionCookies}
      style={{
        display: 'flex', alignItems: 'center', gap: 12, width: '100%', textAlign: 'left', cursor: 'pointer',
        background: 'var(--lb-surface, #fff)', border: '1px solid var(--lb-bord, #E8E0D0)', borderRadius: 'calc(12px * var(--lb-rayon, 1))', padding: '12px 14px', fontFamily: 'inherit', ...style,
      }}>
      <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="#C8431A" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" style={{ flexShrink: 0 }}>
        <path d="M12 3a9 9 0 1 0 9 9 3 3 0 0 1-3-3 3 3 0 0 1-3-3 3 3 0 0 1-3-3z" /><circle cx="8.5" cy="11.5" r="1" /><circle cx="12" cy="16" r="1" />
      </svg>
      <span style={{ flex: 1 }}>
        <span style={{ display: 'block', fontSize: 'calc(14px * var(--lb-echelle, 1))', color: 'var(--lb-texte, #1A1410)', fontWeight: 600 }}>{t.gerer}</span>
        <span style={{ display: 'block', fontSize: 'calc(12px * var(--lb-echelle, 1))', color: 'var(--lb-doux, #8C5A40)', marginTop: 2 }}>{resume}</span>
      </span>
      <span aria-hidden="true" style={{ color: 'var(--lb-doux, #8C7B6E)', fontSize: 'calc(18px * var(--lb-echelle, 1))' }}>›</span>
    </button>
  )
}
