'use client'

// « À suivre près de toi » (fil Ansanm, maquette validée le 12 déc. 2026) : membres (social ouvert)
// et organisations de ma ville. Liste dans la colonne de droite, rangée glissée dans le fil sur téléphone.

import { useEffect, useState } from 'react'
import { supabase } from '../../lib/supabase'
import { AvatarMembre, entetesSociaux } from '../social/OutilsSociaux'
import { IconeSociale } from '../social/IconesSociales'
import CocheVerifie from '../social/CocheVerifie'
import type { SuggestionMembre, SuggestionOrganisation } from '../../app/api/ansanm/suggestions/route'

export interface TextesSuggestions {
  titre: string; aide: string; nbUn: string; nbPlusieurs: string; organisation: string; suivre: string; suivi: string
}

type Ligne = { cle: string; id: string; nom: string; photo: string | null; desc: string; lien: string; genre: 'membre' | 'orga'; verifie?: boolean }

export default function SuggestionsProches({ ville, userId, textes, forme, libelleVerifie }: {
  ville: string | null
  userId: string | null
  textes: TextesSuggestions
  forme: 'liste' | 'rangee'
  libelleVerifie?: string
}) {
  const [lignes, setLignes] = useState<Ligne[] | null>(null)
  const [suivis, setSuivis] = useState<Set<string>>(new Set())

  useEffect(() => {
    if (!ville || !userId) return
    let actif = true
    void (async () => {
      const r = await fetch(`/api/ansanm/suggestions?ville=${encodeURIComponent(ville)}`, { headers: await entetesSociaux() }).catch(() => null)
      const d = r?.ok ? await r.json() as { membres: SuggestionMembre[]; organisations: SuggestionOrganisation[] } : { membres: [], organisations: [] }
      const membres: Ligne[] = d.membres.map(m => ({
        cle: `m-${m.id}`, id: m.id, nom: m.nom, photo: m.photo_url, lien: `/membre/${m.id}`, genre: 'membre', verifie: m.verifie,
        desc: (m.nb_evenements > 1 ? textes.nbPlusieurs : textes.nbUn).replace('{n}', String(m.nb_evenements)).replace('{ville}', ville),
      }))
      const orgs: Ligne[] = d.organisations.map(o => ({
        cle: `o-${o.id}`, id: o.id, nom: o.nom, photo: o.logo_url, lien: `/organisation/${o.slug}`, genre: 'orga',
        desc: textes.organisation.replace('{ville}', ville),
      }))
      // Membres et organisations en alternance
      const melange: Ligne[] = []
      for (let i = 0; i < Math.max(membres.length, orgs.length); i++) {
        if (membres[i]) melange.push(membres[i])
        if (orgs[i]) melange.push(orgs[i])
      }
      if (actif) setLignes(melange.slice(0, forme === 'rangee' ? 8 : 5))
    })()
    return () => { actif = false }
  }, [ville, userId, forme, textes])

  if (!ville || !userId || !lignes || lignes.length === 0) return null

  const suivre = async (l: Ligne) => {
    if (suivis.has(l.cle)) return
    setSuivis(s => new Set([...s, l.cle]))
    const ok = l.genre === 'membre'
      ? await fetch(`/api/membre/${l.id}/suivre`, { method: 'POST', headers: await entetesSociaux() }).then(r => r.ok).catch(() => false)
      : !(await supabase.from('organisation_membres').insert({ org_id: l.id, user_id: userId, role: 'lecteur' })).error
    if (!ok) setSuivis(s => { const n = new Set(s); n.delete(l.cle); return n })
  }

  const bouton = (l: Ligne, plein: boolean) => {
    const fait = suivis.has(l.cle)
    return (
      <button type="button" className={`sp-btn${plein && !fait ? ' plein' : ''}${fait ? ' fait' : ''}`} onClick={() => void suivre(l)} aria-pressed={fait}>
        <IconeSociale nom={fait ? 'coche' : 'plus'} taille={13} />{fait ? textes.suivi : textes.suivre}
      </button>
    )
  }

  return (
    <section className={`sp sp-${forme}`}>
      <style>{`
        .sp{background:var(--lb-surface, #fff);border:1px solid var(--lb-bord, #E8E0D0);border-radius:calc(16px * var(--lb-rayon, 1));padding:14px}
        .sp h3{font-size:calc(14px * var(--lb-echelle, 1));margin:0;color:var(--lb-texte, #1A1410);font-weight:700}
        .sp-aide{font-size:calc(12px * var(--lb-echelle, 1));color:var(--lb-doux, #8C5A40);margin:4px 0 10px;line-height:1.45}
        .sp ul{list-style:none;margin:0;padding:0;display:flex;flex-direction:column;gap:10px}
        .sp li{display:flex;gap:10px;align-items:center}
        .sp-nom{margin:0;font-size:calc(13px * var(--lb-echelle, 1));font-weight:700;display:flex;gap:4px;align-items:center;color:var(--lb-texte, #1A1410);text-decoration:none;min-width:0}
        .sp-nom span{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
        .sp-desc{margin:0;font-size:calc(11px * var(--lb-echelle, 1));color:var(--lb-doux, #8C5A40);line-height:1.35}
        .sp-btn{display:inline-flex;gap:4px;align-items:center;flex:none;border:1px solid var(--lb-accent, #C8431A);color:var(--lb-accent, #C8431A);background:var(--lb-surface, #fff);border-radius:999px;padding:5px 10px;font:inherit;font-size:calc(11.5px * var(--lb-echelle, 1));font-weight:700;cursor:pointer}
        .sp-btn.plein{background:var(--lb-accent, #C8431A);color:#fff}
        .sp-btn.fait{border-color:var(--lb-bord, #E1D3BF);color:var(--lb-doux, #8C5A40);background:var(--lb-fond, #F7F2E8)}
        .sp-rang{display:flex;gap:10px;overflow-x:auto;scrollbar-width:none;margin:0 -14px;padding:0 14px 2px;scroll-snap-type:x mandatory}
        .sp-rang::-webkit-scrollbar{display:none}
        .sp-c{flex:0 0 140px;scroll-snap-align:start;border:1px solid var(--lb-bord, #EFE6D8);background:var(--lb-puce, #FBF7F0);border-radius:calc(14px * var(--lb-rayon, 1));padding:12px 8px;display:flex;flex-direction:column;align-items:center;gap:4px;text-align:center}
        .sp-c .sp-btn{margin-top:6px}
      `}</style>
      <h3>{textes.titre}{forme === 'rangee' ? ` · ${ville}` : ''}</h3>
      {forme === 'liste' && <p className="sp-aide">{textes.aide.replace('{ville}', ville)}</p>}
      {forme === 'liste' ? (
        <ul>
          {lignes.map(l => (
            <li key={l.cle}>
              <a href={l.lien} aria-label={l.nom}><AvatarMembre nom={l.nom} photo={l.photo} taille={36} userId={l.genre === 'membre' ? l.id : null} /></a>
              <div style={{ flex: 1, minWidth: 0 }}>
                <a href={l.lien} className="sp-nom"><span>{l.nom}</span>{l.verifie && libelleVerifie && <CocheVerifie libelle={libelleVerifie} taille={14} />}{l.genre === 'orga' && <IconeSociale nom="orga" taille={13} style={{ color: 'var(--lb-doux, #8C5A40)' }} />}</a>
                <p className="sp-desc">{l.desc}</p>
              </div>
              {bouton(l, false)}
            </li>
          ))}
        </ul>
      ) : (
        <div className="sp-rang" style={{ marginTop: 10 }}>
          {lignes.map(l => (
            <div key={l.cle} className="sp-c">
              <a href={l.lien} aria-label={l.nom}><AvatarMembre nom={l.nom} photo={l.photo} taille={54} userId={l.genre === 'membre' ? l.id : null} /></a>
              <a href={l.lien} className="sp-nom" style={{ justifyContent: 'center', maxWidth: '100%' }}><span>{l.nom}</span>{l.verifie && libelleVerifie && <CocheVerifie libelle={libelleVerifie} taille={14} />}</a>
              <p className="sp-desc">{l.desc}</p>
              {bouton(l, true)}
            </div>
          ))}
        </div>
      )}
    </section>
  )
}
