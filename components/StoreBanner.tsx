'use client'

// Invitation à installer l'application (maquette validée le 20 déc. 2026).
// Petite carte en bas de l'écran, au-dessus de la barre d'onglets (mobile) ou en
// bas à gauche (ordinateur), sans recouvrir le guide flottant : elle ne couvre plus ni la recherche ni le menu.
// Elle n'apparaît qu'après le choix des cookies, jamais dans l'app installée,
// et « ✕ » la ferme pour toujours sur cet appareil (mêmes clés qu'avant).

import { useEffect, useState } from 'react'
import { usePathname } from 'next/navigation'
import { useLangue } from '../lib/useLangue'
import { getTraductions } from '../lib/i18n'
import { CLE_CHOIX_COOKIES, EVT_COOKIES_CHANGES } from '../lib/consentementCookies'

const URL_APP_STORE = 'https://apps.apple.com/us/app/lotbo-local-events/id6779059022'
const URL_GOOGLE_PLAY = 'https://play.google.com/store/apps/details?id=app.lotbo.app.twa'
const CLE_FERMEE = 'lotbo_stores_banner_dismissed'
const CLE_CLIQUEE = 'lotbo_stores_banner_clicked'
const EXCLUSIONS = ['/admin', '/login', '/partenaire']

type Plateforme = 'ios' | 'android' | 'autre'

type TextesBanniere = { titre: string; ligne: string; ouvrir: string; fermer: string }

function detecterPlateforme(): Plateforme {
  const ua = navigator.userAgent
  if (/iPhone|iPad|iPod/i.test(ua) || (/Macintosh/i.test(ua) && navigator.maxTouchPoints > 1)) return 'ios'
  if (/Android/i.test(ua)) return 'android'
  return 'autre'
}

function lireDrapeau(cle: string): boolean {
  try { return localStorage.getItem(cle) !== null } catch { return false }
}

function ecrireDrapeau(cle: string) {
  try { localStorage.setItem(cle, '1') } catch { /* navigation privée */ }
}

export default function StoreBanner() {
  const pathname = usePathname()
  const { langue } = useLangue()
  const t = (getTraductions(langue) as { storeBanner: TextesBanniere }).storeBanner
  const [visible, setVisible] = useState(false)
  const [plateforme, setPlateforme] = useState<Plateforme>('autre')

  useEffect(() => {
    const appInstallee =
      window.matchMedia('(display-mode: standalone)').matches ||
      (window.navigator as Navigator & { standalone?: boolean }).standalone === true
    if (appInstallee || lireDrapeau(CLE_FERMEE) || lireDrapeau(CLE_CLIQUEE)) return

    const verifier = () => {
      if (lireDrapeau(CLE_CHOIX_COOKIES)) {
        setPlateforme(detecterPlateforme())
        setVisible(true)
      }
    }
    // Choix des cookies déjà fait : on attend un court instant pour ne pas
    // surgir pendant le chargement de la carte.
    const minuterie = window.setTimeout(verifier, 1500)
    window.addEventListener(EVT_COOKIES_CHANGES, verifier)
    return () => {
      window.clearTimeout(minuterie)
      window.removeEventListener(EVT_COOKIES_CHANGES, verifier)
    }
  }, [])

  if (!visible || EXCLUSIONS.some(p => pathname.startsWith(p))) return null

  const fermer = () => {
    ecrireDrapeau(CLE_FERMEE)
    setVisible(false)
  }

  const clic = () => {
    ecrireDrapeau(CLE_CLIQUEE)
    setVisible(false)
  }

  const styleBadge = {
    background: 'var(--lb-texte, #1A1410)',
    color: 'var(--lb-fond, #F7F2E8)',
    borderRadius: 'calc(8px * var(--lb-rayon, 1))',
    padding: '5px 10px',
    fontSize: 'calc(12px * var(--lb-echelle, 1))',
    fontWeight: 700,
    textDecoration: 'none',
    whiteSpace: 'nowrap' as const,
  }

  return (
    <aside className="lotbo-banniere-stores" aria-label={t.titre}>
      <span aria-hidden="true" style={{
        flex: 'none', width: 42, height: 42, borderRadius: 'calc(10px * var(--lb-rayon, 1))',
        background: '#1A1410', display: 'grid', placeItems: 'center',
        fontFamily: 'Georgia, serif', fontStyle: 'italic', fontWeight: 700, fontSize: 16, whiteSpace: 'nowrap',
      }}>
        <span><span style={{ color: '#F7F2E8' }}>l</span><span style={{ color: '#C8431A' }}>b</span></span>
      </span>

      <div style={{ flex: 1, minWidth: 0 }}>
        <strong style={{ display: 'block', fontSize: 'calc(14px * var(--lb-echelle, 1))', color: 'var(--lb-texte, #1A1410)', lineHeight: 1.25 }}>{t.titre}</strong>
        <span style={{ display: 'block', fontSize: 'calc(12px * var(--lb-echelle, 1))', color: 'var(--lb-doux, #8C5A40)', lineHeight: 1.35 }}>{t.ligne}</span>
        {plateforme === 'autre' && (
          <div style={{ display: 'flex', gap: 6, marginTop: 8, flexWrap: 'wrap' }}>
            <a href={URL_APP_STORE} target="_blank" rel="noopener noreferrer" onClick={clic} style={styleBadge}>App Store</a>
            <a href={URL_GOOGLE_PLAY} target="_blank" rel="noopener noreferrer" onClick={clic} style={styleBadge}>Google Play</a>
          </div>
        )}
      </div>

      {plateforme !== 'autre' && (
        <a
          href={plateforme === 'ios' ? URL_APP_STORE : URL_GOOGLE_PLAY}
          target="_blank" rel="noopener noreferrer" onClick={clic}
          style={{
            flex: 'none', background: 'var(--lb-accent, #C8431A)', color: '#FFFFFF',
            borderRadius: 'calc(10px * var(--lb-rayon, 1))', padding: '9px 14px',
            fontSize: 'calc(13px * var(--lb-echelle, 1))', fontWeight: 700, textDecoration: 'none',
          }}
        >
          {t.ouvrir}
        </a>
      )}

      <button
        type="button" onClick={fermer} aria-label={t.fermer}
        style={{
          position: 'absolute', top: 2, right: 2, width: 32, height: 32,
          background: 'none', border: 'none', color: 'var(--lb-doux, #8C5A40)',
          fontSize: 'calc(14px * var(--lb-echelle, 1))', cursor: 'pointer', lineHeight: 1,
        }}
      >
        ✕
      </button>
    </aside>
  )
}
