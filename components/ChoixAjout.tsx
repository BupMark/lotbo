'use client'

// Bouton « + » pour l'administrateur (maquette validée le 30 nov. 2026, 22 h 22) :
// choix entre le formulaire (Scan & Publie, comme les membres) et l'Agent de collecte.
// Les membres ne voient aucune différence : le + mène directement au formulaire.

import { useEffect, useRef, useState, type CSSProperties } from 'react'
import Link from 'next/link'
import { Icone } from './IconesEvenement'

export interface LibellesChoixAjout {
  ajouter: string
  titre: string
  formulaire: string
  formulaireSous: string
  agent: string
  agentSous: string
  badge: string
  fermer: string
}

const CHEMIN_AGENT = '/admin/agent/deposer'

function Options({ l, onChoix }: { l: LibellesChoixAjout; onChoix: () => void }) {
  const base: CSSProperties = {
    display: 'flex', alignItems: 'center', gap: 12, padding: '12px 14px', borderRadius: 'calc(14px * var(--lb-rayon, 1))',
    textDecoration: 'none', minHeight: 56,
  }
  return (
    <>
      <Link href="/ajouter" onClick={onChoix} style={{ ...base, background: 'var(--lb-surface, #fff)', border: '1px solid var(--lb-bord, #E2D6C4)', color: 'var(--lb-texte, #1A1410)' }}>
        <span style={{ width: 38, height: 38, borderRadius: 'calc(12px * var(--lb-rayon, 1))', background: 'var(--lb-puce, #FBE3D6)', display: 'grid', placeItems: 'center', color: 'var(--lb-accent, #C8431A)', flex: 'none' }}>
          <Icone nom="scan" taille={20} />
        </span>
        <span style={{ display: 'flex', flexDirection: 'column' }}>
          <b style={{ fontSize: 'calc(14px * var(--lb-echelle, 1))' }}>{l.formulaire}</b>
          <span style={{ fontSize: 'calc(12px * var(--lb-echelle, 1))', color: 'var(--lb-doux, #8C5A40)' }}>{l.formulaireSous}</span>
        </span>
      </Link>
      <Link href={CHEMIN_AGENT} onClick={onChoix} style={{ ...base, background: 'linear-gradient(135deg, var(--lb-accent, #C8431A) 0%, #8C2E12 100%)', color: '#F7F2E8' }}>
        <span style={{ width: 38, height: 38, borderRadius: 'calc(12px * var(--lb-rayon, 1))', background: 'rgba(247,242,232,0.16)', display: 'grid', placeItems: 'center', flex: 'none' }}>
          <Icone nom="televerser" taille={20} />
        </span>
        <span style={{ display: 'flex', flexDirection: 'column' }}>
          <b style={{ fontSize: 'calc(14px * var(--lb-echelle, 1))', display: 'inline-flex', gap: 8, alignItems: 'center' }}>
            {l.agent}
            <span style={{ fontSize: 'calc(9px * var(--lb-echelle, 1))', letterSpacing: '0.06em', background: 'var(--lb-fond, #F7F2E8)', color: '#8C2E12', borderRadius: 999, padding: '2px 6px' }}>{l.badge}</span>
          </b>
          <span style={{ fontSize: 'calc(12px * var(--lb-echelle, 1))', color: 'rgba(247,242,232,0.85)' }}>{l.agentSous}</span>
        </span>
      </Link>
    </>
  )
}

/** Mobile : le + de la barre du bas ouvre un petit volet ; le + devient ×. */
export function BoutonAjoutTabbar({ estAdmin, l, libelle, aria, actif }: {
  estAdmin: boolean; l: LibellesChoixAjout; libelle: string; aria: string; actif: string
}) {
  const [ouvert, setOuvert] = useState(false)

  useEffect(() => {
    if (!ouvert) return
    const surTouche = (e: KeyboardEvent) => { if (e.key === 'Escape') setOuvert(false) }
    window.addEventListener('keydown', surTouche)
    return () => window.removeEventListener('keydown', surTouche)
  }, [ouvert])

  const fab = (croix: boolean) => (
    <div className="lotbo-tabbar-fab" style={croix ? { transform: 'rotate(45deg)', transition: 'transform .15s' } : { transition: 'transform .15s' }}>
      <svg width="22" height="22" viewBox="0 0 24 24" fill="none">
        <path d="M12 5v14M5 12h14" stroke="white" strokeWidth="2.4" strokeLinecap="round" />
      </svg>
    </div>
  )

  if (!estAdmin) {
    return (
      <a href="/ajouter" className="lotbo-tabbar-item" aria-label={aria}>
        {fab(false)}
        <span style={{ color: actif }}>{libelle}</span>
      </a>
    )
  }

  return (
    <>
      {ouvert && (
        <div role="dialog" aria-label={l.titre} onClick={() => setOuvert(false)}
          style={{ position: 'fixed', inset: 0, zIndex: 999, background: 'rgba(26,20,16,0.35)' }}>
          <div onClick={e => e.stopPropagation()}
            style={{ position: 'fixed', left: 12, right: 12, bottom: 'calc(84px + env(safe-area-inset-bottom, 0px))', background: 'var(--lb-fond, #F7F2E8)', borderRadius: 'calc(18px * var(--lb-rayon, 1))', padding: 12, display: 'flex', flexDirection: 'column', gap: 8, boxShadow: '0 10px 30px rgba(26,20,16,0.25)', maxWidth: 460, margin: '0 auto' }}>
            <p style={{ margin: '2px 4px 4px', fontSize: 'calc(13px * var(--lb-echelle, 1))', color: 'var(--lb-doux, #8C5A40)', fontWeight: 600 }}>{l.titre}</p>
            <Options l={l} onChoix={() => setOuvert(false)} />
          </div>
        </div>
      )}
      <button type="button" className="lotbo-tabbar-item" aria-label={ouvert ? l.fermer : aria} aria-expanded={ouvert} aria-haspopup="dialog"
        onClick={() => setOuvert(o => !o)}
        style={{ background: 'none', border: 'none', cursor: 'pointer', fontFamily: 'inherit', color: 'inherit', position: 'relative', zIndex: 1000 }}>
        {fab(ouvert)}
        <span style={{ color: actif }}>{libelle}</span>
      </button>
    </>
  )
}

/** Ordinateur : « + Ajouter » de l'en-tête devient un petit menu pour l'admin. */
export function MenuAjoutEntete({ estAdmin, l, libelle, style, className }: {
  estAdmin: boolean; l: LibellesChoixAjout; libelle: string; style: CSSProperties; className?: string
}) {
  // Règle LOTBO : jamais de position absolute dans l'en-tête → menu en position fixe sous le bouton
  const [position, setPosition] = useState<{ haut: number; droite: number } | null>(null)
  const ouvert = position !== null
  const setOuvert = (o: boolean) => {
    if (!o || !zone.current) { setPosition(null); return }
    const r = zone.current.getBoundingClientRect()
    setPosition({ haut: r.bottom + 8, droite: window.innerWidth - r.right })
  }
  const zone = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!ouvert) return
    const surClic = (e: MouseEvent) => { if (zone.current && !zone.current.contains(e.target as Node)) setPosition(null) }
    const surTouche = (e: KeyboardEvent) => { if (e.key === 'Escape') setPosition(null) }
    window.addEventListener('scroll', () => setPosition(null), { once: true })
    document.addEventListener('mousedown', surClic)
    window.addEventListener('keydown', surTouche)
    return () => { document.removeEventListener('mousedown', surClic); window.removeEventListener('keydown', surTouche) }
  }, [ouvert])

  if (!estAdmin) return <a href="/ajouter" className={className} style={style}>{libelle}</a>

  return (
    <div ref={zone} style={{ flexShrink: 0 }}>
      <button type="button" className={className} aria-expanded={ouvert} aria-haspopup="menu" onClick={() => setOuvert(!ouvert)}
        style={{ ...style, border: 'none', cursor: 'pointer', fontFamily: 'inherit' }}>
        {libelle} ▾
      </button>
      {position && (
        <div role="menu" style={{ position: 'fixed', right: position.droite, top: position.haut, width: 300, background: 'var(--lb-fond, #F7F2E8)', borderRadius: 'calc(16px * var(--lb-rayon, 1))', padding: 10, display: 'flex', flexDirection: 'column', gap: 8, boxShadow: '0 10px 30px rgba(26,20,16,0.2)', zIndex: 60 }}>
          <Options l={l} onChoix={() => setOuvert(false)} />
        </div>
      )}
    </div>
  )
}
