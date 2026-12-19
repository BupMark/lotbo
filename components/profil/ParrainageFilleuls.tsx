'use client'

// Rubrique Parrainage (5 déc. 2026) : filleuls inscrits via le lien + statistiques.
// Lecture client seulement : colonnes de profiles accessibles aux membres connectés
// (id, nom, photo_url, created_at, parrain_id) et événements approuvés (publics).
// Les visites du lien ne sont pas mesurées : seules les inscriptions sont comptées.

import { useEffect, useState } from 'react'
import { supabase } from '../../lib/supabase'
import type fr from '../../app/messages/fr.json'

type TextesParrainage = typeof fr.profil.parrainagePage

interface Filleul { id: string; nom: string | null; photo_url: string | null; created_at: string; publies: number }

const remplir = (s: string, v: Record<string, string | number>) => s.replace(/\{(\w+)\}/g, (_, k: string) => String(v[k] ?? ''))

export default function ParrainageFilleuls({ userId, t, locale }: { userId: string; t: TextesParrainage; locale: string }) {
  const [filleuls, setFilleuls] = useState<Filleul[] | null>(null)
  const [erreur, setErreur] = useState(false)

  useEffect(() => {
    let actif = true
    ;(async () => {
      const { data, error } = await supabase
        .from('profiles')
        .select('id, nom, photo_url, created_at')
        .eq('parrain_id', userId)
        .order('created_at', { ascending: false })
        .limit(200)
      if (!actif) return
      if (error) { setErreur(true); setFilleuls([]); return }
      const base = (data ?? []) as Omit<Filleul, 'publies'>[]
      const ids = base.map(f => f.id)
      const parAuteur = new Map<string, number>()
      if (ids.length > 0) {
        const { data: evs } = await supabase
          .from('evenements')
          .select('user_id')
          .in('user_id', ids)
          .eq('statut', 'approuve')
        for (const e of (evs ?? []) as { user_id: string }[]) parAuteur.set(e.user_id, (parAuteur.get(e.user_id) ?? 0) + 1)
      }
      if (actif) setFilleuls(base.map(f => ({ ...f, publies: parAuteur.get(f.id) ?? 0 })))
    })()
    return () => { actif = false }
  }, [userId])

  const fmtMois = new Intl.DateTimeFormat(locale, { month: 'short' })
  const fmtDate = new Intl.DateTimeFormat(locale, { day: 'numeric', month: 'short', year: 'numeric' })

  // Inscriptions sur les 6 derniers mois
  const maintenant = new Date()
  const mois = Array.from({ length: 6 }, (_, i) => {
    const d = new Date(maintenant.getFullYear(), maintenant.getMonth() - 5 + i, 1)
    const n = (filleuls ?? []).filter(f => { const c = new Date(f.created_at); return c.getFullYear() === d.getFullYear() && c.getMonth() === d.getMonth() }).length
    return { label: fmtMois.format(d), n }
  })
  const max = Math.max(1, ...mois.map(m => m.n))
  const actifs = (filleuls ?? []).filter(f => f.publies > 0).length
  const evTotal = (filleuls ?? []).reduce((s, f) => s + f.publies, 0)

  const carte: React.CSSProperties = { background: 'var(--lb-surface, #FFFFFF)', border: '1px solid var(--lb-bord, #E8E0D0)', borderRadius: 'calc(16px * var(--lb-rayon, 1))', padding: 20, marginBottom: 16 }

  return (
    <div>
      <div style={carte}>
        <h3 style={{ color: 'var(--lb-texte, #1A1410)', fontSize: 'calc(13px * var(--lb-echelle, 1))', fontWeight: 'bold', margin: '0 0 12px' }}>{t.statsTitre}</h3>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0,1fr))', gap: 10, marginBottom: 16 }}>
          <div style={{ background: 'var(--lb-fond, #F7F2E8)', borderRadius: 'calc(12px * var(--lb-rayon, 1))', padding: 12, textAlign: 'center' }}>
            <p style={{ fontSize: 'calc(20px * var(--lb-echelle, 1))', fontWeight: 'bold', color: 'var(--lb-accent, #C8431A)', margin: 0 }}>{actifs}</p>
            <p style={{ fontSize: 'calc(11px * var(--lb-echelle, 1))', color: 'var(--lb-doux, #8C5A40)', margin: '2px 0 0' }}>{t.actifs}</p>
          </div>
          <div style={{ background: 'var(--lb-fond, #F7F2E8)', borderRadius: 'calc(12px * var(--lb-rayon, 1))', padding: 12, textAlign: 'center' }}>
            <p style={{ fontSize: 'calc(20px * var(--lb-echelle, 1))', fontWeight: 'bold', color: 'var(--lb-accent, #C8431A)', margin: 0 }}>{evTotal}</p>
            <p style={{ fontSize: 'calc(11px * var(--lb-echelle, 1))', color: 'var(--lb-doux, #8C5A40)', margin: '2px 0 0' }}>{t.evenementsFilleuls}</p>
          </div>
        </div>
        <p style={{ fontSize: 'calc(12px * var(--lb-echelle, 1))', color: 'var(--lb-doux, #5C4A3E)', margin: '0 0 8px' }}>{t.parMois}</p>
        <div role="img" aria-label={mois.map(m => `${m.label} ${m.n}`).join(', ')} style={{ display: 'flex', alignItems: 'flex-end', gap: 8, height: 90 }}>
          {mois.map((m, i) => (
            <div key={i} style={{ flex: 1, display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 4, height: '100%', justifyContent: 'flex-end' }}>
              <span style={{ fontSize: 'calc(11px * var(--lb-echelle, 1))', color: 'var(--lb-texte, #1A1410)', fontWeight: 700 }}>{m.n > 0 ? m.n : ''}</span>
              <div style={{ width: '100%', maxWidth: 32, height: `${Math.max(4, (m.n / max) * 60)}px`, background: m.n > 0 ? 'var(--lb-accent, #C8431A)' : 'var(--lb-puce, #EFE6D6)', borderRadius: 'calc(6px * var(--lb-rayon, 1))' }} />
              <span style={{ fontSize: 'calc(11px * var(--lb-echelle, 1))', color: 'var(--lb-doux, #8C5A40)' }}>{m.label}</span>
            </div>
          ))}
        </div>
        <p style={{ fontSize: 'calc(11px * var(--lb-echelle, 1))', color: 'var(--lb-doux, #8C5A40)', margin: '12px 0 0' }}>{t.noteVisites}</p>
      </div>

      <div style={carte}>
        <h3 style={{ color: 'var(--lb-texte, #1A1410)', fontSize: 'calc(13px * var(--lb-echelle, 1))', fontWeight: 'bold', margin: '0 0 12px' }}>
          {t.filleulsTitre}{filleuls && filleuls.length > 0 ? ` · ${filleuls.length}` : ''}
        </h3>
        {filleuls === null ? (
          <p style={{ fontSize: 'calc(13px * var(--lb-echelle, 1))', color: 'var(--lb-doux, #8C5A40)', margin: 0 }}>…</p>
        ) : erreur ? (
          <p style={{ fontSize: 'calc(13px * var(--lb-echelle, 1))', color: 'var(--lb-doux, #8C5A40)', margin: 0 }}>{t.erreur}</p>
        ) : filleuls.length === 0 ? (
          <p style={{ fontSize: 'calc(13px * var(--lb-echelle, 1))', color: 'var(--lb-doux, #8C5A40)', margin: 0 }}>{t.aucun}</p>
        ) : (
          <ul style={{ listStyle: 'none', margin: 0, padding: 0 }}>
            {filleuls.map((f, i) => (
              <li key={f.id} style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '10px 0', borderTop: i === 0 ? 'none' : '1px solid var(--lb-bord, #F0E8DA)' }}>
                {f.photo_url ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={f.photo_url} alt="" width={36} height={36} style={{ width: 36, height: 36, borderRadius: '50%', objectFit: 'cover', flex: 'none' }} />
                ) : (
                  <span aria-hidden="true" style={{ width: 36, height: 36, borderRadius: '50%', background: 'var(--lb-puce, #EFE6D6)', color: 'var(--lb-accent, #C8431A)', fontWeight: 700, display: 'flex', alignItems: 'center', justifyContent: 'center', flex: 'none' }}>
                    {(f.nom ?? '?').trim().charAt(0).toUpperCase() || '?'}
                  </span>
                )}
                <div style={{ minWidth: 0, flex: 1 }}>
                  <p style={{ margin: 0, fontSize: 'calc(14px * var(--lb-echelle, 1))', fontWeight: 600, color: 'var(--lb-texte, #1A1410)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{f.nom || t.sansNom}</p>
                  <p style={{ margin: 0, fontSize: 'calc(12px * var(--lb-echelle, 1))', color: 'var(--lb-doux, #8C5A40)' }}>{remplir(t.inscritLe, { date: fmtDate.format(new Date(f.created_at)) })}</p>
                </div>
                <span style={{ fontSize: 'calc(12px * var(--lb-echelle, 1))', color: f.publies > 0 ? 'var(--lb-accent, #C8431A)' : 'var(--lb-doux, #8C5A40)', fontWeight: 700, flex: 'none' }}>{remplir(t.publies, { n: f.publies })}</span>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  )
}
