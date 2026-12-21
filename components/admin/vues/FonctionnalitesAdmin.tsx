'use client'

// Admin › Paramètres › Fonctionnalités (7 déc. 2026) : activer une fonctionnalité prête quand on décide.
// Désactivée : invisible au public ; les admins LOTBO la voient quand même pour la tester en production.

import { useCallback, useEffect, useState } from 'react'
import { type TextesAdmin, remplir } from '../../../lib/textesAdmin'
import type { CleFonctionnalite } from '../../../lib/fonctionnalites'

interface Fonctionnalite { cle: CleFonctionnalite; active: boolean; description: string | null; modifie_le: string }

export default function FonctionnalitesAdmin({ jeton, ta, locale }: { jeton: string; ta: TextesAdmin; locale: string }) {
  const t = ta.fonctionnalites
  const [liste, setListe] = useState<Fonctionnalite[] | null>(null)
  const [enCours, setEnCours] = useState<string | null>(null)

  const charger = useCallback(async () => {
    const r = await fetch('/api/admin/fonctionnalites', { headers: { Authorization: `Bearer ${jeton}` } }).catch(() => null)
    setListe(r?.ok ? (await r.json() as { fonctionnalites: Fonctionnalite[] }).fonctionnalites : [])
  }, [jeton])

  useEffect(() => {
    const minuterie = setTimeout(() => { void charger() }, 0)
    return () => clearTimeout(minuterie)
  }, [charger])

  const basculer = async (f: Fonctionnalite) => {
    const nom = (t.noms as Record<string, string>)[f.cle] ?? f.cle
    if (!f.active && !window.confirm(remplir(t.confirmerActiver, { nom }))) return
    setEnCours(f.cle)
    await fetch('/api/admin/fonctionnalites', {
      method: 'PATCH', headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${jeton}` },
      body: JSON.stringify({ cle: f.cle, active: !f.active }),
    }).catch(() => null)
    setEnCours(null)
    void charger()
  }

  return (
    <section style={{ maxWidth: 680 }}>
      <h2 style={{ fontSize: 'calc(20px * var(--lb-echelle, 1))', margin: '0 0 4px' }}>{t.titre}</h2>
      <p style={{ fontSize: 'calc(12.5px * var(--lb-echelle, 1))', color: 'var(--lb-doux, #8C5A40)', margin: '0 0 14px' }}>{t.aide}</p>
      {(liste ?? []).map(f => (
        <article key={f.cle} style={{ background: 'var(--lb-surface, #fff)', border: '1px solid var(--lb-bord, #E8E0D0)', borderRadius: 'calc(14px * var(--lb-rayon, 1))', padding: 14, marginBottom: 10, display: 'flex', gap: 14, alignItems: 'center' }}>
          <div style={{ flex: 1, minWidth: 0 }}>
            <p style={{ margin: 0, fontWeight: 700, fontSize: 'calc(14px * var(--lb-echelle, 1))' }}>{(t.noms as Record<string, string>)[f.cle] ?? f.cle}</p>
            <p style={{ margin: '3px 0 0', fontSize: 'calc(12.5px * var(--lb-echelle, 1))', color: 'var(--lb-doux, #5C4A3E)' }}>{(t.descriptions as Record<string, string>)[f.cle] ?? f.description}</p>
            <p style={{ margin: '4px 0 0', fontSize: 'calc(11.5px * var(--lb-echelle, 1))', color: 'var(--lb-doux, #8C5A40)' }}>
              <span style={{ fontWeight: 700, color: f.active ? 'var(--lb-accent, #C8431A)' : 'var(--lb-doux, #8C5A40)' }}>{f.active ? t.active : t.inactive}</span>
              {' · '}{remplir(t.modifieLe, { date: new Date(f.modifie_le).toLocaleDateString(locale, { day: 'numeric', month: 'short', year: 'numeric' }) })}
            </p>
          </div>
          <button type="button" role="switch" aria-checked={f.active} disabled={enCours === f.cle} onClick={() => basculer(f)}
            style={{ flex: 'none', borderRadius: 999, padding: '8px 16px', fontWeight: 700, fontSize: 'calc(13px * var(--lb-echelle, 1))', cursor: 'pointer', border: f.active ? '1px solid var(--lb-bord, #D9C9B0)' : 'none', background: f.active ? 'var(--lb-surface, #fff)' : 'var(--lb-accent, #C8431A)', color: f.active ? 'var(--lb-texte, #1A1410)' : '#fff' }}>
            {f.active ? t.desactiver : t.activer}
          </button>
        </article>
      ))}
    </section>
  )
}
