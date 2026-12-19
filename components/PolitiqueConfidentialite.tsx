'use client'

import { useState, type CSSProperties, type ReactNode } from 'react'
import Link from 'next/link'
import { useLangue } from '../lib/useLangue'
import LienGererCookies from './LienGererCookies'
import type { Langue } from '../lib/i18n'
import {
  TEXTES_CONFIDENTIALITE, EMAIL_CONFIDENTIALITE,
  type BlocConfidentialite,
} from '../lib/textesConfidentialite'

const LANGUES: { code: Langue; libelle: string }[] = [
  { code: 'fr', libelle: 'FR' }, { code: 'en', libelle: 'EN' }, { code: 'es', libelle: 'ES' },
  { code: 'pt', libelle: 'PT' }, { code: 'ht', libelle: 'HT' },
]

const NUIT = '#1A1410'
const CREME = '#F7F2E8'
const BRIQUE = '#C8431A'
const TERRE = '#8C5A40'
const BORD = '#E2D6C4'

const styles = {
  corps: { color: 'var(--lb-texte, #1A1410)', fontSize: 'calc(15px * var(--lb-echelle, 1))', lineHeight: 1.7, margin: 0 } as CSSProperties,
  carte: { background: 'var(--lb-surface, #fff)', border: `1px solid ${'var(--lb-bord, #E2D6C4)'}`, borderRadius: 'calc(12px * var(--lb-rayon, 1))' } as CSSProperties,
  titreSection: {
    fontFamily: 'Georgia, serif', fontStyle: 'italic', fontWeight: 700,
    fontSize: 'clamp(18px, 3vw, 22px)', color: 'var(--lb-texte, #1A1410)', lineHeight: 1.3, margin: 0,
  } as CSSProperties,
  pastilleNum: {
    width: 30, height: 30, borderRadius: '50%', flexShrink: 0,
    background: 'color-mix(in srgb, var(--lb-accent, #C8431A) 12%, transparent)', color: 'var(--lb-accent, #C8431A)',
    display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 'calc(13px * var(--lb-echelle, 1))', fontWeight: 700,
  } as CSSProperties,
}

/** Rend l'adresse privacy@lotbo.app cliquable dans un texte. */
function avecLienEmail(texte: string): ReactNode {
  const morceaux = texte.split(EMAIL_CONFIDENTIALITE)
  if (morceaux.length === 1) return texte
  return morceaux.flatMap((m, i) => i === 0 ? [m] : [
    <a key={i} href={`mailto:${EMAIL_CONFIDENTIALITE}`} style={{ color: 'var(--lb-accent, #C8431A)' }}>{EMAIL_CONFIDENTIALITE}</a>, m,
  ])
}

const SEUIL_REPLI = 220 // au-delà, le détail d'une définition est replié

function Bloc({ bloc }: { bloc: BlocConfidentialite }) {
  if (bloc.type === 'p') return <p style={styles.corps}>{avecLienEmail(bloc.texte)}</p>
  if (bloc.type === 'liste') {
    return (
      <ul style={{ ...styles.corps, paddingLeft: 20, display: 'flex', flexDirection: 'column', gap: 6 }}>
        {bloc.items.map((it, i) => <li key={i}>{avecLienEmail(it)}</li>)}
      </ul>
    )
  }
  return (
    <div style={{ ...styles.carte, overflow: 'hidden' }}>
      {bloc.items.map((it, i) => (
        <div key={i} style={{ padding: '12px 14px', borderTop: i === 0 ? 'none' : `1px solid var(--lb-bord, #EFE6D8)` }}>
          {it.texte.length > SEUIL_REPLI ? (
            <details>
              <summary style={{ cursor: 'pointer', listStyle: 'none', minHeight: 24 }}>
                <span style={{ fontWeight: 600, fontSize: 'calc(15px * var(--lb-echelle, 1))', color: 'var(--lb-texte, #1A1410)' }}>{it.titre}</span>
                <span style={{ display: 'block', color: 'var(--lb-doux, #8C5A40)', fontSize: 'calc(13px * var(--lb-echelle, 1))', marginTop: 2 }}>
                  {it.texte.slice(0, 90).replace(/\s+\S*$/, '')}…{' '}
                  <span style={{ color: 'var(--lb-accent, #C8431A)' }}>▾</span>
                </span>
              </summary>
              <p style={{ ...styles.corps, fontSize: 'calc(14px * var(--lb-echelle, 1))', marginTop: 8 }}>{avecLienEmail(it.texte)}</p>
            </details>
          ) : (
            <>
              <p style={{ fontWeight: 600, fontSize: 'calc(15px * var(--lb-echelle, 1))', color: 'var(--lb-texte, #1A1410)', margin: 0 }}>{it.titre}</p>
              <p style={{ color: 'var(--lb-doux, #8C5A40)', fontSize: 'calc(14px * var(--lb-echelle, 1))', lineHeight: 1.6, margin: '2px 0 0' }}>{avecLienEmail(it.texte)}</p>
            </>
          )}
        </div>
      ))}
    </div>
  )
}

export default function PolitiqueConfidentialite() {
  const { langue: langueProfil, pret } = useLangue()
  const [choix, setLangue] = useState<Langue | null>(null)
  const langue: Langue = choix ?? (pret ? langueProfil : 'fr')

  const t = TEXTES_CONFIDENTIALITE[langue]

  return (
    <main lang={langue} style={{ minHeight: '100dvh', background: 'var(--lb-fond, #F7F2E8)', color: 'var(--lb-texte, #1A1410)', fontFamily: 'system-ui, -apple-system, sans-serif' }}>
      <header style={{
        background: NUIT, padding: '14px 20px', display: 'flex', alignItems: 'center',
        justifyContent: 'space-between', position: 'sticky', top: 0, zIndex: 10,
      }}>
        <Link href="/" style={{ color: '#E8E0D0', fontSize: 'calc(14px * var(--lb-echelle, 1))', textDecoration: 'none', minHeight: 44, display: 'flex', alignItems: 'center' }}>‹ {t.retour}</Link>
        <span style={{ fontFamily: 'Georgia, serif', fontStyle: 'italic', fontSize: 'calc(20px * var(--lb-echelle, 1))', fontWeight: 700 }}>
          <span style={{ color: CREME }}>lot</span><span style={{ color: 'var(--lb-accent, #C8431A)' }}>bo</span>
        </span>
        <span style={{ width: 60 }} aria-hidden="true" />
      </header>

      <div style={{ maxWidth: 720, margin: '0 auto', padding: '20px 16px 64px' }}>
        <nav aria-label="Langue" style={{ display: 'flex', gap: 8, marginBottom: 20, flexWrap: 'wrap' }}>
          {LANGUES.map(l => {
            const actif = l.code === langue
            return (
              <button key={l.code} type="button" onClick={() => setLangue(l.code)} aria-pressed={actif}
                style={{
                  minWidth: 44, minHeight: 36, padding: '0 14px', borderRadius: 999, fontSize: 'calc(13px * var(--lb-echelle, 1))', fontWeight: 600,
                  cursor: 'pointer', background: actif ? 'var(--lb-accent, #C8431A)' : 'transparent',
                  color: actif ? '#fff' : 'var(--lb-texte, #1A1410)', border: actif ? `1px solid ${'var(--lb-accent, #C8431A)'}` : '1px solid #C8B9A6',
                }}>
                {l.libelle}
              </button>
            )
          })}
        </nav>

        <p style={{ color: 'var(--lb-accent, #C8431A)', fontSize: 'calc(12px * var(--lb-echelle, 1))', letterSpacing: '0.08em', textTransform: 'uppercase', fontWeight: 600, margin: '0 0 8px' }}>{t.surtitre}</p>
        <h1 style={{ fontFamily: 'Georgia, serif', fontStyle: 'italic', fontWeight: 700, fontSize: 'clamp(28px, 6vw, 40px)', lineHeight: 1.15, margin: '0 0 8px' }}>{t.titre}</h1>
        <p style={{ color: 'var(--lb-doux, #8C5A40)', fontSize: 'calc(13px * var(--lb-echelle, 1))', margin: '0 0 16px' }}>{t.miseAJour}</p>
        <p style={{ ...styles.corps, marginBottom: 20 }}>{t.intro}</p>

        <div style={{ ...styles.carte, padding: '14px 16px', marginBottom: 32 }}>
          <p style={{ color: 'var(--lb-doux, #8C5A40)', fontSize: 'calc(13px * var(--lb-echelle, 1))', margin: '0 0 8px' }}>{t.sommaire}</p>
          <ol style={{ margin: 0, paddingLeft: 0, listStyle: 'none', display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '6px 16px' }}>
            {t.sections.map((s, i) => (
              <li key={i}>
                <a href={`#section-${i + 1}`} style={{ color: 'var(--lb-texte, #1A1410)', fontSize: 'calc(14px * var(--lb-echelle, 1))', textDecoration: 'none' }}>
                  <span style={{ color: 'var(--lb-accent, #C8431A)', fontWeight: 700, marginRight: 6 }}>{i + 1}</span>{s.titre}
                </a>
              </li>
            ))}
          </ol>
        </div>

        {t.sections.map((s, i) => (
          <section key={i} id={`section-${i + 1}`} style={{ marginBottom: 36, scrollMarginTop: 80 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginBottom: 14 }}>
              <span style={styles.pastilleNum}>{i + 1}</span>
              <h2 style={styles.titreSection}>{s.titre}</h2>
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
              {s.blocs.map((b, j) => <Bloc key={j} bloc={b} />)}
            </div>
          </section>
        ))}

        <div style={{ background: NUIT, color: CREME, borderRadius: 'calc(16px * var(--lb-rayon, 1))', padding: '24px 20px', textAlign: 'center' }}>
          <p style={{ fontSize: 'calc(16px * var(--lb-echelle, 1))', fontWeight: 600, margin: '0 0 6px' }}>{t.contactTitre}</p>
          <p style={{ color: '#E8E0D0', fontSize: 'calc(13px * var(--lb-echelle, 1))', margin: '0 0 16px' }}>{t.contactAdresse}</p>
          <a href={`mailto:${EMAIL_CONFIDENTIALITE}`} style={{
            background: 'var(--lb-accent, #C8431A)', color: CREME, padding: '12px 24px', borderRadius: 'calc(10px * var(--lb-rayon, 1))', minHeight: 44,
            fontSize: 'calc(14px * var(--lb-echelle, 1))', fontWeight: 700, textDecoration: 'none', display: 'inline-flex', alignItems: 'center',
          }}>{EMAIL_CONFIDENTIALITE}</a>
          <p style={{ fontSize: 'calc(13px * var(--lb-echelle, 1))', margin: '16px 0 0', color: '#E8E0D0' }}><LienGererCookies /></p>
        </div>
      </div>
    </main>
  )
}
