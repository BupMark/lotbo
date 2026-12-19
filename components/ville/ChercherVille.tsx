'use client'

// Page ville (12 déc. 2026) : chercher une autre ville et aller sur sa page.
// Villes trouvées d'après les événements approuvés (les plus actives d'abord).
import { useEffect, useRef, useState } from 'react'
import { supabase } from '../../lib/supabase'

interface Trouvee { ville: string; pays: string | null; n: number }

export default function ChercherVille({ villeActuelle, textes }: {
  villeActuelle: string
  textes: { placeholder: string; aucune: string; nb: string }
}) {
  const [saisie, setSaisie] = useState('')
  const [liste, setListe] = useState<Trouvee[] | null>(null)
  const [ouvert, setOuvert] = useState(false)
  const zone = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const q = saisie.trim().replace(/[%_\\,()]/g, '')
    if (q.length < 2) { const m = setTimeout(() => setListe(null), 0); return () => clearTimeout(m) }
    let actif = true
    const minuterie = setTimeout(async () => {
      const { data } = await supabase.from('evenements').select('ville, pays')
        .eq('statut', 'approuve').ilike('ville', `%${q}%`).limit(1000)
      const n = new Map<string, Trouvee>()
      for (const e of (data ?? []) as { ville: string | null; pays: string | null }[]) {
        const v = e.ville?.trim()
        if (!v || v.toLowerCase() === villeActuelle.toLowerCase()) continue
        const x = n.get(v) ?? { ville: v, pays: e.pays, n: 0 }
        x.n++; n.set(v, x)
      }
      const debut = q.toLowerCase()
      if (actif) setListe([...n.values()].sort((a, b) =>
        Number(b.ville.toLowerCase().startsWith(debut)) - Number(a.ville.toLowerCase().startsWith(debut)) || b.n - a.n).slice(0, 8))
    }, 250)
    return () => { actif = false; clearTimeout(minuterie) }
  }, [saisie, villeActuelle])

  useEffect(() => {
    const fermer = (e: MouseEvent) => { if (zone.current && !zone.current.contains(e.target as Node)) setOuvert(false) }
    document.addEventListener('mousedown', fermer)
    return () => document.removeEventListener('mousedown', fermer)
  }, [])

  const aller = (v: string) => { window.location.href = `/ville/${encodeURIComponent(v)}` }

  return (
    <div ref={zone} className="cv">
      <style>{`
        .cv{position:relative}
        .cv-champ{display:flex;align-items:center;gap:8px;background:var(--lb-surface, #fff);border:1px solid var(--lb-bord, #E8E0D0);border-radius:calc(12px * var(--lb-rayon, 1));padding:0 12px}
        .cv-champ input{flex:1;min-width:0;border:none;outline:none;background:none;font:inherit;font-size:calc(14px * var(--lb-echelle, 1));padding:11px 0;color:var(--lb-texte, #1A1410)}
        .cv-liste{position:absolute;left:0;right:0;top:calc(100% + 6px);z-index:40;background:var(--lb-surface, #fff);border:1px solid var(--lb-bord, #E8E0D0);border-radius:calc(12px * var(--lb-rayon, 1));box-shadow:0 12px 30px rgba(26,20,16,.18);padding:4px;margin:0;list-style:none;max-height:320px;overflow-y:auto}
        .cv-liste button{width:100%;display:flex;align-items:center;gap:8px;background:none;border:none;border-radius:calc(8px * var(--lb-rayon, 1));padding:9px 10px;font:inherit;font-size:calc(14px * var(--lb-echelle, 1));color:var(--lb-texte, #1A1410);cursor:pointer;text-align:left}
        .cv-liste button:hover,.cv-liste button:focus{background:var(--lb-fond, #F7F2E8);outline:none}
        .cv-liste small{margin-left:auto;font-size:calc(11.5px * var(--lb-echelle, 1));color:var(--lb-doux, #8C5A40);white-space:nowrap}
        .cv-vide{padding:10px;font-size:calc(13px * var(--lb-echelle, 1));color:var(--lb-doux, #8C5A40)}
      `}</style>
      <label className="cv-champ">
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#8C5A40" strokeWidth="2" strokeLinecap="round" aria-hidden="true"><circle cx="11" cy="11" r="7" /><path d="m20 20-3.5-3.5" /></svg>
        <input type="search" value={saisie} placeholder={textes.placeholder} aria-label={textes.placeholder}
          onChange={e => { setSaisie(e.target.value); setOuvert(true) }} onFocus={() => setOuvert(true)}
          onKeyDown={e => { if (e.key === 'Enter' && liste?.[0]) aller(liste[0].ville); if (e.key === 'Escape') setOuvert(false) }} />
      </label>
      {ouvert && liste && (
        <ul className="cv-liste" role="listbox">
          {liste.length === 0 ? <li className="cv-vide">{textes.aucune}</li> : liste.map(v => (
            <li key={v.ville}>
              <button type="button" onClick={() => aller(v.ville)}>
                <span>{v.ville}{v.pays ? <span style={{ color: 'var(--lb-doux, #8C5A40)' }}> · {v.pays}</span> : null}</span>
                <small>{textes.nb.replace('{n}', String(v.n))}</small>
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
