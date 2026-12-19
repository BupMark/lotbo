'use client'

import { useState, useSyncExternalStore } from 'react'

// Bouton permanent « Soutenir LOTBO » (13 déc. 2026, CGU v3 art. 22 : contribution volontaire, jamais « don »).
// La page détaillée et le paiement restent sur le site (lotbo.app/soutenir).
// Affiché seulement dans un navigateur : masqué dans l'app installée (PWA), dans l'app Play Store (TWA)
// et dans l'app App Store (WKWebView), car Apple et Google refusent un lien de paiement extérieur.

export type TexteSoutien = {
  profilTitre: string
  profilTexte: string
  profilLien: string
  ansanmTitre: string
  ansanmTexte: string
  ansanmLien: string
  fermer: string
}

const CLE_FERMEE = 'lotbo_soutien_ansanm_ferme_le'
const JOURS_MASQUEE = 90

function estDansUnNavigateur(): boolean {
  if (typeof window === 'undefined') return false
  const installee =
    window.matchMedia('(display-mode: standalone)').matches ||
    window.matchMedia('(display-mode: fullscreen)').matches ||
    (window.navigator as Navigator & { standalone?: boolean }).standalone === true
  const vueWebIOS = typeof (window as Window & { webkit?: { messageHandlers?: unknown } }).webkit?.messageHandlers !== 'undefined'
  const twa = document.referrer.startsWith('android-app://')
  return !installee && !vueWebIOS && !twa
}

function abonnementVide(): () => void {
  return () => {}
}

function fermeeRecemment(): boolean {
  const fermeeLe = Number(localStorage.getItem(CLE_FERMEE) || 0)
  return fermeeLe > 0 && Date.now() - fermeeLe < JOURS_MASQUEE * 86400000
}

export function lienSoutenir(langue: string): string {
  return langue === 'fr' || !['en', 'es', 'pt', 'ht'].includes(langue)
    ? 'https://lotbo.app/soutenir'
    : `https://lotbo.app/${langue}/soutenir`
}

function Coeur({ taille = 18 }: { taille?: number }) {
  return (
    <svg width={taille} height={taille} viewBox="0 0 24 24" aria-hidden="true" style={{ flex: 'none' }}>
      <path fill="#C8431A" d="M12 21s-7.5-4.6-9.6-9.2C1 8.6 3 5 6.6 5c2 0 3.6 1.1 4.4 2.6h2C13.8 6.1 15.4 5 17.4 5 21 5 23 8.6 21.6 11.8 19.5 16.4 12 21 12 21z" />
    </svg>
  )
}

export default function CarteSoutenir({ variante, langue, t }: { variante: 'profil' | 'ansanm'; langue: string; t: TexteSoutien }) {
  const [fermee, setFermee] = useState(false)
  // Lu côté client seulement (rien au rendu serveur), sans setState dans un effet
  const visible = useSyncExternalStore(
    abonnementVide,
    () => estDansUnNavigateur() && (variante === 'profil' || !fermeeRecemment()),
    () => false,
  ) && !fermee

  if (!visible) return null
  // Origine du clic, pour savoir d'où viennent les contributions (lue seulement par les statistiques du site)
  const href = `${lienSoutenir(langue)}?depuis=app-${variante}`

  if (variante === 'profil') {
    return (
      <div style={{ background: 'var(--lb-surface, #FFFFFF)', borderRadius: 'calc(16px * var(--lb-rayon, 1))', padding: 20, border: '1px solid var(--lb-bord, #E8E0D0)' }}>
        <h3 style={{ fontSize: 'calc(14px * var(--lb-echelle, 1))', fontWeight: 'bold', color: 'var(--lb-texte, #1A1410)', marginBottom: 4, display: 'flex', alignItems: 'center', gap: 8 }}>
          <Coeur />{t.profilTitre}
        </h3>
        <p style={{ fontSize: 'calc(12px * var(--lb-echelle, 1))', color: 'var(--lb-doux, #8C5A40)', marginBottom: 10, lineHeight: 1.5 }}>{t.profilTexte}</p>
        <a href={href} target="_blank" rel="noopener" style={{ fontSize: 'calc(13.5px * var(--lb-echelle, 1))', fontWeight: 'bold', color: 'var(--lb-accent, #C8431A)', textDecoration: 'none' }}>
          {t.profilLien}
        </a>
      </div>
    )
  }

  const fermer = () => {
    localStorage.setItem(CLE_FERMEE, String(Date.now()))
    setFermee(true)
  }

  return (
    <div style={{ position: 'relative', background: 'var(--lb-accent, #C8431A)', color: 'white', borderRadius: 'calc(16px * var(--lb-rayon, 1))', padding: '18px 18px 16px', marginBottom: 12 }}>
      <button type="button" onClick={fermer} aria-label={t.fermer}
        style={{ position: 'absolute', top: 8, right: 8, width: 32, height: 32, border: 'none', background: 'transparent', color: '#FBD9C8', fontSize: 'calc(18px * var(--lb-echelle, 1))', cursor: 'pointer', borderRadius: 'calc(8px * var(--lb-rayon, 1))' }}>
        ✕
      </button>
      <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 8, paddingRight: 28 }}>
        <span style={{ width: 34, height: 34, borderRadius: 'calc(10px * var(--lb-rayon, 1))', background: 'var(--lb-surface, #FFFFFF)', display: 'flex', alignItems: 'center', justifyContent: 'center', flex: 'none' }}>
          <Coeur />
        </span>
        <p style={{ fontFamily: 'Georgia, serif', fontSize: 'calc(17px * var(--lb-echelle, 1))', fontWeight: 'bold', margin: 0, lineHeight: 1.25 }}>{t.ansanmTitre}</p>
      </div>
      <p style={{ fontSize: 'calc(13px * var(--lb-echelle, 1))', color: '#FDE6DA', lineHeight: 1.5, margin: '0 0 12px' }}>{t.ansanmTexte}</p>
      <a href={href} target="_blank" rel="noopener"
        style={{ display: 'inline-block', background: '#1A1410', color: 'white', fontSize: 'calc(13.5px * var(--lb-echelle, 1))', fontWeight: 'bold', borderRadius: 'calc(10px * var(--lb-rayon, 1))', padding: '9px 14px', textDecoration: 'none' }}>
        {t.ansanmLien}
      </a>
    </div>
  )
}
