'use client'

// « Choisis ta ville » (fil Ansanm, maquette validée le 12 déc. 2026). Affichée seulement si on ne connaît
// pas encore la ville de la personne (ni position, ni ville suivie). Le choix ajoute la ville à « Mes villes ».

import { useEffect, useState } from 'react'
import { supabase } from '../../lib/supabase'
import { IconeSociale } from '../social/IconesSociales'

export interface TextesChoisirVille { titre: string; aide: string; placeholder: string; erreur: string }

export default function ChoisirVille({ userId, textes, onChoisie }: {
  userId: string
  textes: TextesChoisirVille
  onChoisie: (ville: string) => void
}) {
  const [villes, setVilles] = useState<{ nom: string; nb: number }[]>([])
  const [saisie, setSaisie] = useState('')
  const [erreur, setErreur] = useState(false)
  const [envoi, setEnvoi] = useState(false)

  useEffect(() => {
    let actif = true
    void supabase.from('evenements').select('ville').eq('statut', 'approuve').not('ville', 'is', null)
      .order('created_at', { ascending: false }).limit(3000)
      .then(({ data }) => {
        const nb = new Map<string, number>()
        for (const e of (data ?? []) as { ville: string | null }[]) if (e.ville) nb.set(e.ville, (nb.get(e.ville) ?? 0) + 1)
        if (actif) setVilles([...nb.entries()].map(([nom, n]) => ({ nom, nb: n })).sort((a, b) => b.nb - a.nb))
      })
    return () => { actif = false }
  }, [])

  const choisir = async (ville: string) => {
    if (envoi) return
    setEnvoi(true)
    setErreur(false)
    const { error } = await supabase.from('villes_suivies').insert([{ user_id: userId, ville }])
    setEnvoi(false)
    if (error) { setErreur(true); return }
    onChoisie(ville)
  }

  const q = saisie.trim().toLowerCase()
  const resultats = q ? villes.filter(v => v.nom.toLowerCase().includes(q)).slice(0, 6) : []

  return (
    <section className="cv">
      <style>{`
        .cv{background:linear-gradient(160deg,#FFF7EE,#FBEADB);border:1px solid #EBD9C3;border-radius:16px;padding:14px}
        .cv h3{margin:0;font-size:14px;color:#1A1410}
        .cv-aide{font-size:12px;color:#8C5A40;margin:4px 0 10px;line-height:1.45}
        .cv-champ{display:flex;gap:8px;align-items:center;background:#fff;border:1px solid #E1D3BF;border-radius:12px;padding:0 12px;color:#8C5A40}
        .cv-champ input{flex:1;min-width:0;border:none;outline:none;background:none;font:inherit;font-size:16px;padding:9px 0;color:#1A1410}
        .cv-res{list-style:none;margin:6px 0 0;padding:0;background:#fff;border:1px solid #E1D3BF;border-radius:12px;overflow:hidden}
        .cv-res button{display:flex;justify-content:space-between;width:100%;border:none;background:none;padding:9px 12px;font:inherit;font-size:13px;cursor:pointer;color:#1A1410;text-align:left}
        .cv-res li+li button{border-top:1px solid #F0E8DC}
        .cv-res em{font-style:normal;color:#8C5A40;font-size:11px}
        .cv-pills{display:flex;gap:6px;flex-wrap:wrap;margin-top:8px}
        .cv-pills button{font:inherit;font-size:11.5px;border:1px solid #E1D3BF;background:#fff;border-radius:999px;padding:5px 10px;font-weight:600;color:#1A1410;cursor:pointer}
        .cv-pills button:hover{border-color:#C8431A;color:#C8431A}
      `}</style>
      <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
        <IconeSociale nom="lieu" taille={20} style={{ color: '#C8431A' }} /><h3>{textes.titre}</h3>
      </div>
      <p className="cv-aide">{textes.aide}</p>
      <label className="cv-champ">
        <IconeSociale nom="loupe" taille={16} />
        <input value={saisie} onChange={e => setSaisie(e.target.value)} placeholder={textes.placeholder} aria-label={textes.titre} />
      </label>
      {resultats.length > 0 && (
        <ul className="cv-res">
          {resultats.map(v => <li key={v.nom}><button type="button" onClick={() => void choisir(v.nom)} disabled={envoi}>{v.nom}<em>{v.nb}</em></button></li>)}
        </ul>
      )}
      {!q && villes.length > 0 && (
        <div className="cv-pills">
          {villes.slice(0, 4).map(v => <button key={v.nom} type="button" onClick={() => void choisir(v.nom)} disabled={envoi}>{v.nom}</button>)}
        </div>
      )}
      {erreur && <p className="cv-aide" style={{ color: '#b42828', margin: '8px 0 0' }}>{textes.erreur}</p>}
    </section>
  )
}
