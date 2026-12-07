'use client'

// Admin › Modération › Avis (n° 14) : avis et réponses signalés, à traiter sous 72 h.
// « Retirer » : avis masqué tout de suite et effacé à 90 jours (réponse : effacée) ; l'auteur est prévenu.

import { useCallback, useEffect, useState } from 'react'
import { type TextesAdmin, remplir } from '../../../lib/textesAdmin'
import { getTraductions, type Langue } from '../../../lib/i18n'
import { Etoiles } from '../../organisation/AvisOrganisation'
import type { SignalementAvisAdmin } from '../../../app/api/admin/avis/route'

export default function AvisAdmin({ jeton, ta, langue, onCompteur }: {
  jeton: string; ta: TextesAdmin; langue: Langue; onCompteur: (n: number) => void
}) {
  const t = ta.avisModeration
  const motifs = getTraductions(langue).avisOrga.motifs as Record<string, string>
  const [liste, setListe] = useState<SignalementAvisAdmin[] | null>(null)
  const [enCours, setEnCours] = useState<string | null>(null)
  const [maintenant, setMaintenant] = useState(0) // instant du dernier chargement (rendu pur)

  const charger = useCallback(async () => {
    const r = await fetch('/api/admin/avis', { headers: { Authorization: `Bearer ${jeton}` } }).catch(() => null)
    const d = r?.ok ? await r.json() as { signalements: SignalementAvisAdmin[] } : { signalements: [] }
    setMaintenant(Date.now())
    setListe(d.signalements)
    onCompteur(d.signalements.length)
  }, [jeton, onCompteur])

  useEffect(() => {
    const minuterie = setTimeout(() => { void charger() }, 0)
    return () => clearTimeout(minuterie)
  }, [charger])

  const decider = async (s: SignalementAvisAdmin, decision: 'retire' | 'garde') => {
    setEnCours(`${s.avis_id}:${s.cible}`)
    await fetch('/api/admin/avis', {
      method: 'PATCH', headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${jeton}` },
      body: JSON.stringify({ avisId: s.avis_id, cible: s.cible, decision }),
    }).catch(() => null)
    setEnCours(null)
    void charger()
  }

  const btn = (plein: boolean): React.CSSProperties => ({
    borderRadius: 999, padding: '7px 14px', fontWeight: 700, fontSize: 12.5, cursor: 'pointer',
    border: plein ? 'none' : '1px solid #D9C9B0', background: plein ? '#C8431A' : '#fff', color: plein ? '#fff' : '#1A1410',
  })
  const age = (iso: string) => {
    const h = Math.floor((maintenant - new Date(iso).getTime()) / 3600000)
    return h < 48 ? `${h} h` : `${Math.floor(h / 24)} j`
  }

  return (
    <section>
      <h2 style={{ fontSize: 20, margin: '0 0 4px', display: 'flex', gap: 8, alignItems: 'center' }}>
        {t.titre}<span style={{ fontSize: 11, fontWeight: 700, padding: '2px 8px', borderRadius: 999, background: 'rgba(200,67,26,.12)', color: '#C8431A' }}>{t.delai}</span>
      </h2>
      <p style={{ fontSize: 12.5, color: '#8C5A40', margin: '0 0 14px' }}>{t.aide}</p>
      {liste === null ? null : liste.length === 0 ? <p style={{ color: '#8C5A40' }}>{t.aucun}</p> : liste.map(s => {
        const cle = `${s.avis_id}:${s.cible}`
        const enRetard = maintenant - new Date(s.premier_le).getTime() > 72 * 3600000
        return (
          <article key={cle} style={{ background: '#fff', border: `1px solid ${enRetard ? 'rgba(200,67,26,.45)' : '#E8E0D0'}`, borderRadius: 14, padding: 14, marginBottom: 10, maxWidth: 680 }}>
            <div style={{ display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap', fontSize: 12.5, color: '#8C5A40' }}>
              <b style={{ color: '#1A1410' }}>{s.cible === 'avis' ? t.cibleAvis : t.cibleReponse}</b>
              <span>· {s.organisation.nom}</span>
              <span>· {remplir(t.nbSignalements, { n: s.nb })}{s.par_organisation ? ` · ${t.parOrga}` : ''}</span>
              <span style={{ marginLeft: 'auto', color: enRetard ? '#C8431A' : '#8C5A40', fontWeight: enRetard ? 700 : 400 }}>{age(s.premier_le)}</span>
            </div>
            <p style={{ margin: '6px 0 0', fontSize: 12.5 }}>{s.motifs.map(m => motifs[m] ?? m).join(' · ')}</p>
            {s.details.map((d, i) => <p key={i} style={{ margin: '4px 0 0', fontSize: 12.5, color: '#5C4A3E', fontStyle: 'italic' }}>« {d} »</p>)}
            <div style={{ background: '#FBF6EE', borderRadius: 10, padding: '9px 11px', marginTop: 8 }}>
              <div style={{ display: 'flex', gap: 8, alignItems: 'center', fontSize: 12.5 }}>
                <span>{t.auteur} : <b>{s.auteur || '—'}</b></span><span style={{ marginLeft: 'auto' }}><Etoiles note={s.note} /></span>
              </div>
              {s.texte && <p style={{ margin: '6px 0 0', fontSize: 13.5, whiteSpace: 'pre-line' }}>{s.texte}</p>}
              {s.cible === 'reponse' && s.reponse_texte && (
                <p style={{ margin: '8px 0 0', padding: '6px 9px', borderLeft: '3px solid #C8431A', fontSize: 13, whiteSpace: 'pre-line' }}>{s.reponse_texte}</p>
              )}
            </div>
            <div style={{ display: 'flex', gap: 8, marginTop: 10, flexWrap: 'wrap' }}>
              <button type="button" disabled={enCours === cle} onClick={() => decider(s, 'retire')} style={btn(true)}>{t.retirer}</button>
              <button type="button" disabled={enCours === cle} onClick={() => decider(s, 'garde')} style={btn(false)}>{t.garder}</button>
              {s.organisation.slug && <a href={`/organisation/${s.organisation.slug}#avis`} target="_blank" rel="noreferrer" style={{ ...btn(false), textDecoration: 'none' }}>{t.voirPage}</a>}
            </div>
          </article>
        )
      })}
    </section>
  )
}
