'use client'

// N° 17 : bandeau cookies unique (maquette validée le 12 déc. 2026).
// « Tout refuser » et « Tout accepter » identiques et côte à côte, « Personnaliser » en dessous ;
// pas de croix ; rien ne se charge avant le choix. « Gérer mes cookies » rouvre la page de choix
// depuis le profil ou le bas des pages publiques (événement EVT_GERER_COOKIES).

import { useCallback, useEffect, useState, type CSSProperties } from 'react'
import { useLangue } from '../lib/useLangue'
import { getTraductions } from '../lib/i18n'
import {
  EVT_GERER_COOKIES, enregistrerChoixCookies, lireChoixCookies,
} from '../lib/consentementCookies'

type TextesCookies = {
  titre: string; texte: string; enSavoirPlus: string
  toutRefuser: string; toutAccepter: string; personnaliser: string
  gerer: string; retour: string; enregistrer: string
  necessaires: string; necessairesTexte: string; toujoursActifs: string
  audience: string; audienceTexte: string; publicite: string; publiciteTexte: string
}

const NUIT = '#1A1410'
const CREME = '#F7F2E8'
const BRIQUE = '#C8431A'
const BORD = '#E4DACB'

const bouton = (plein: boolean): CSSProperties => ({
  minHeight: 46, borderRadius: 'calc(12px * var(--lb-rayon, 1))', fontSize: 'calc(15px * var(--lb-echelle, 1))', fontWeight: 650, cursor: 'pointer', padding: '0 18px',
  border: `1.5px solid ${NUIT}`, background: plein ? NUIT : 'var(--lb-surface, #fff)', color: plein ? CREME : 'var(--lb-texte, #1A1410)',
  fontFamily: 'inherit', whiteSpace: 'nowrap',
})

function IconeCookie() {
  return (
    <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke={BRIQUE} strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" style={{ flexShrink: 0 }}>
      <path d="M12 3a9 9 0 1 0 9 9 3 3 0 0 1-3-3 3 3 0 0 1-3-3 3 3 0 0 1-3-3z" />
      <circle cx="8.5" cy="11.5" r="1" /><circle cx="12" cy="16" r="1" /><circle cx="15.5" cy="13" r="1" />
    </svg>
  )
}

function Interrupteur({ actif, fixe, onChange, label }: { actif: boolean; fixe?: boolean; onChange?: (v: boolean) => void; label: string }) {
  return (
    <button type="button" role="switch" aria-checked={actif} aria-label={label} disabled={fixe}
      onClick={() => onChange?.(!actif)}
      style={{
        width: 46, height: 28, borderRadius: 'calc(14px * var(--lb-rayon, 1))', border: 'none', position: 'relative', flexShrink: 0, marginTop: 2,
        background: fixe ? '#B9AC9B' : actif ? 'var(--lb-accent, #C8431A)' : '#D8CDBD', opacity: fixe ? 0.7 : 1,
        cursor: fixe ? 'default' : 'pointer', transition: 'background var(--mvt-rapide, 150ms) var(--mvt-courbe, ease)',
      }}>
      <span style={{
        position: 'absolute', top: 3, left: actif ? 21 : 3, width: 22, height: 22, borderRadius: '50%', background: 'var(--lb-surface, #fff)',
        boxShadow: '0 1px 3px rgba(0,0,0,.2)', transition: 'left var(--mvt-rapide, 150ms) var(--mvt-courbe, ease)',
      }} />
    </button>
  )
}

export default function BandeauCookies() {
  const { langue } = useLangue()
  const t = (getTraductions(langue) as { cookies: TextesCookies }).cookies
  const [bandeau, setBandeau] = useState(false)
  const [panneau, setPanneau] = useState(false)
  const [depuisBandeau, setDepuisBandeau] = useState(false)
  const [audience, setAudience] = useState(false)
  const [publicite, setPublicite] = useState(false)

  useEffect(() => {
    const minuterie = setTimeout(() => { if (!lireChoixCookies()) setBandeau(true) }, 800)
    const ouvrir = () => {
      const c = lireChoixCookies()
      setAudience(!!c?.audience)
      setPublicite(!!c?.publicite)
      setDepuisBandeau(false)
      setPanneau(true)
    }
    window.addEventListener(EVT_GERER_COOKIES, ouvrir)
    return () => { clearTimeout(minuterie); window.removeEventListener(EVT_GERER_COOKIES, ouvrir) }
  }, [])

  const choisir = useCallback((a: boolean, p: boolean) => {
    enregistrerChoixCookies(a, p)
    setBandeau(false)
    setPanneau(false)
  }, [])

  const personnaliser = () => {
    setAudience(false)
    setPublicite(false)
    setDepuisBandeau(true)
    setPanneau(true)
  }

  if (!bandeau && !panneau) return null

  if (panneau) {
    const categories = [
      { cle: 'necessaires', titre: t.necessaires, texte: t.necessairesTexte, actif: true, fixe: true },
      { cle: 'audience', titre: t.audience, texte: t.audienceTexte, actif: audience, onChange: setAudience },
      { cle: 'publicite', titre: t.publicite, texte: t.publiciteTexte, actif: publicite, onChange: setPublicite },
    ]
    return (
      <div className="bc-voile" role="dialog" aria-modal="true" aria-labelledby="bc-titre-panneau">
        <style>{CSS}</style>
        <div className="bc-panneau">
          <div style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '18px 20px 6px' }}>
            <button type="button" aria-label={t.retour}
              onClick={() => { setPanneau(false); if (!depuisBandeau) setBandeau(false) }}
              style={{ width: 36, height: 36, borderRadius: 'calc(10px * var(--lb-rayon, 1))', border: 'none', background: 'transparent', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', marginLeft: -8 }}>
              <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke={NUIT} strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M15 18l-6-6 6-6" /></svg>
            </button>
            <h2 id="bc-titre-panneau" style={{ fontSize: 'calc(18px * var(--lb-echelle, 1))', fontWeight: 700, color: 'var(--lb-texte, #1A1410)', margin: 0 }}>{t.gerer}</h2>
          </div>
          <div style={{ padding: '6px 20px', overflowY: 'auto', flex: 1 }}>
            {categories.map((c, i) => (
              <div key={c.cle} style={{ display: 'flex', gap: 12, alignItems: 'flex-start', padding: '14px 0', borderTop: i ? `1px solid ${'var(--lb-bord, #E4DACB)'}` : 'none' }}>
                <div style={{ flex: 1 }}>
                  <b style={{ fontSize: 'calc(15px * var(--lb-echelle, 1))', display: 'block', marginBottom: 3, color: 'var(--lb-texte, #1A1410)' }}>{c.titre}</b>
                  <span style={{ fontSize: 'calc(13px * var(--lb-echelle, 1))', color: 'var(--lb-doux, #5a4a3e)', lineHeight: 1.45, display: 'block' }}>{c.texte}</span>
                  {c.fixe && <span style={{ fontSize: 'calc(12px * var(--lb-echelle, 1))', color: 'var(--lb-doux, #8C7B6E)', display: 'block', marginTop: 4 }}>{t.toujoursActifs}</span>}
                </div>
                <Interrupteur actif={c.actif} fixe={c.fixe} onChange={c.onChange} label={c.titre} />
              </div>
            ))}
          </div>
          <div style={{ padding: '14px 20px 20px', borderTop: `1px solid ${'var(--lb-bord, #E4DACB)'}`, background: 'var(--lb-surface, #fff)' }}>
            <div className="bc-grille">
              <button type="button" style={bouton(false)} onClick={() => choisir(false, false)}>{t.toutRefuser}</button>
              <button type="button" style={bouton(false)} onClick={() => choisir(true, true)}>{t.toutAccepter}</button>
              <button type="button" style={{ ...bouton(true), gridColumn: '1 / -1' }} onClick={() => choisir(audience, publicite)}>{t.enregistrer}</button>
            </div>
          </div>
        </div>
      </div>
    )
  }

  return (
    <div className="bc-bandeau" role="dialog" aria-labelledby="bc-titre" aria-live="polite">
      <style>{CSS}</style>
      <div className="bc-texte">
        <h2 id="bc-titre" className="bc-titre">
          <IconeCookie />{t.titre}
        </h2>
        <p className="bc-phrase">
          {t.texte}{' '}
          <a href="/politique-confidentialite" style={{ color: 'var(--lb-accent, #C8431A)', textDecoration: 'underline' }}>{t.enSavoirPlus}</a>
        </p>
      </div>
      <div className="bc-grille bc-boutons">
        <button type="button" style={bouton(true)} onClick={() => choisir(false, false)}>{t.toutRefuser}</button>
        <button type="button" style={bouton(true)} onClick={() => choisir(true, true)}>{t.toutAccepter}</button>
        <button type="button" className="bc-perso" style={bouton(false)} onClick={personnaliser}>{t.personnaliser}</button>
      </div>
    </div>
  )
}

const CSS = `
.bc-bandeau { position: fixed; left: 0; right: 0; bottom: 0; z-index: 10050; background: var(--lb-surface, #fff);
  border-radius: 22px 22px 0 0; padding: 22px 20px calc(24px + env(safe-area-inset-bottom)); box-shadow: 0 -10px 30px rgba(26,20,16,.15);
  animation: bc-monte var(--mvt-moyenne, 250ms) var(--mvt-courbe, ease) both; }
.bc-texte { margin-bottom: 16px; }
.bc-titre { font-size: calc(18px * var(--lb-echelle, 1)); font-weight: 700; color: var(--lb-texte, #1A1410); margin: 0 0 8px; display: flex; align-items: center; gap: 8px; }
.bc-phrase { font-size: calc(14px * var(--lb-echelle, 1)); line-height: 1.5; color: var(--lb-doux, #4a3c32); margin: 0; }
.bc-grille { display: grid; grid-template-columns: 1fr 1fr; gap: 10px; }
.bc-perso { grid-column: 1 / -1; }
.bc-voile { position: fixed; inset: 0; z-index: 10060; background: rgba(26,20,16,.35); display: flex; align-items: flex-end; justify-content: center; }
.bc-panneau { background: ${'var(--lb-fond, #F7F2E8)'}; width: 100%; height: 100%; display: flex; flex-direction: column; }
/* Téléphone : panneau plus bas pour laisser voir la page ; « Refuser » et « Accepter » restent identiques */
@media (max-width: 767px) {
  .bc-bandeau { border-radius: 18px 18px 0 0; padding: 14px 16px calc(6px + env(safe-area-inset-bottom)); }
  .bc-bandeau .bc-texte { margin-bottom: 10px; }
  .bc-titre { font-size: calc(15px * var(--lb-echelle, 1)); margin-bottom: 4px; }
  .bc-titre svg { width: 18px; height: 18px; }
  .bc-phrase { font-size: calc(12.5px * var(--lb-echelle, 1)); line-height: 1.4; }
  .bc-bandeau .bc-boutons { row-gap: 0; }
  .bc-bandeau .bc-perso { min-height: 40px !important; border: none !important; background: none !important; text-decoration: underline; font-size: calc(13px * var(--lb-echelle, 1)) !important; }
}
@media (min-width: 900px) {
  .bc-bandeau { left: 24px; right: 24px; bottom: 20px; border-radius: calc(18px * var(--lb-rayon, 1)); padding: 18px 22px; display: flex; gap: 24px; align-items: center; }
  .bc-texte { margin: 0; flex: 1; }
  .bc-boutons { display: flex; gap: 10px; }
  .bc-boutons .bc-perso { order: -1; }
  .bc-voile { align-items: center; }
  .bc-panneau { width: 480px; height: auto; max-height: 86vh; border-radius: calc(20px * var(--lb-rayon, 1)); overflow: hidden; box-shadow: 0 20px 50px rgba(26,20,16,.25); }
}
@keyframes bc-monte { from { transform: translateY(24px); opacity: 0; } to { transform: none; opacity: 1; } }
`
