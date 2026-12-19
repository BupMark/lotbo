'use client'

// Admin › Événements › Doublons : groupes proposés, choix de l'événement à garder,
// fusion (les autres passent hors ligne et redirigent) ou « ce ne sont pas des doublons ».

import { useEffect, useState } from 'react'
import { Icone } from '../../IconesEvenement'
import { type TextesAdmin, remplir, pluriel } from '../../../lib/textesAdmin'

interface EvDoublon {
  id: string
  titre: string
  source: string | null
  statut: string
  ville: string | null
  heure: string | null
  image: boolean
  favoris: number
  participants: number
  cree_le: string
}
interface Groupe { date: string; ville: string | null; garde_propose: string; evenements: EvDoublon[] }

const NOM_SOURCE: Record<string, string> = { scan_publie: 'Scan & Publie', predicthq: 'PredictHQ', ticketmaster: 'Ticketmaster', sports: 'Sports', eventbrite: 'Eventbrite', peatix: 'Peatix' }

function dateLongue(iso: string, locale: string): string {
  return new Intl.DateTimeFormat(locale === 'fr-HT' ? 'fr-FR' : locale, { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' }).format(new Date(`${iso}T12:00:00`))
}

export default function DoublonsAdmin({ jeton, ta, locale, onCompteur }: { jeton: string; ta: TextesAdmin; locale: string; onCompteur: (n: number) => void }) {
  const td = ta.doublons
  const [groupes, setGroupes] = useState<Groupe[] | null>(null)
  const [analyses, setAnalyses] = useState(0)
  const [total, setTotal] = useState(0)
  const [erreur, setErreur] = useState<string | null>(null)
  const [garde, setGarde] = useState<Record<number, string>>({})
  const [exclus, setExclus] = useState<Record<string, boolean>>({})
  const [enCours, setEnCours] = useState<number | null>(null)
  const [faits, setFaits] = useState<Record<number, string>>({})

  useEffect(() => {
    let annule = false
    fetch('/api/admin/doublons', { headers: { Authorization: `Bearer ${jeton}` } })
      .then(r => r.json())
      .then((d: { groupes?: Groupe[]; analyses?: number; total?: number; error?: string }) => {
        if (annule) return
        if (!d.groupes) { setErreur(d.error ?? td.analyseImpossible); return }
        setGroupes(d.groupes)
        setAnalyses(d.analyses ?? 0)
        setTotal(d.total ?? d.groupes.length)
        onCompteur(d.total ?? d.groupes.length)
      })
      .catch(() => { if (!annule) setErreur(td.analyseImpossible) })
    return () => { annule = true }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [jeton, onCompteur])

  const restants = groupes ? groupes.filter((_, i) => !faits[i]).length : 0

  const agir = async (i: number, g: Groupe, action: 'fusionner' | 'ignorer') => {
    const idGarde = garde[i] ?? g.garde_propose
    const retenus = g.evenements.filter(e => !exclus[`${i}|${e.id}`])
    const autres = retenus.filter(e => e.id !== idGarde).map(e => e.id)
    if (action === 'fusionner') {
      if (autres.length === 0) return
      const titreGarde = g.evenements.find(e => e.id === idGarde)?.titre ?? ''
      if (!window.confirm(remplir(td.confirmer, { n: autres.length, titre: titreGarde }))) return
    }
    setEnCours(i)
    const res = await fetch('/api/admin/doublons', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${jeton}` },
      body: JSON.stringify(action === 'fusionner' ? { action, garde: idGarde, autres } : { action, ids: g.evenements.map(e => e.id) }),
    })
    setEnCours(null)
    if (!res.ok) { setErreur(td.erreur); return }
    setFaits(f => ({ ...f, [i]: action === 'fusionner' ? remplir(td.fusionnes, { n: autres.length }) : td.differents }))
    onCompteur(Math.max(0, restants - 1))
  }

  if (erreur && !groupes) return <p style={{ color: 'var(--lb-accent, #C8431A)', fontSize: 'calc(14px * var(--lb-echelle, 1))' }}>{erreur}</p>
  if (!groupes) return <p style={{ color: 'var(--lb-doux, #8C5A40)', fontSize: 'calc(14px * var(--lb-echelle, 1))' }}>{td.analyse}</p>

  return (
    <div>
      <p style={{ fontSize: 'calc(13px * var(--lb-echelle, 1))', color: 'var(--lb-doux, #8C5A40)', margin: '0 0 14px' }}>
        {remplir(td.resume, { analyses: analyses.toLocaleString(locale), groupes: pluriel(total, td.groupes, locale) })}
        {total > groupes.length ? remplir(td.plusProches, { n: groupes.length }) : ''}. {td.criteres}
      </p>
      {erreur && <p style={{ color: 'var(--lb-accent, #C8431A)', fontSize: 'calc(13px * var(--lb-echelle, 1))' }}>{erreur}</p>}
      {groupes.length === 0 && <p style={{ fontSize: 'calc(14px * var(--lb-echelle, 1))', color: 'var(--lb-texte, #1A1410)' }}>{td.aucun}</p>}

      <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
        {groupes.map((g, i) => {
          const idGarde = garde[i] ?? g.garde_propose
          const fait = faits[i]
          return (
            <section key={g.evenements.map(e => e.id).join()} style={{ background: 'var(--lb-surface, #FFFFFF)', border: '1px solid var(--lb-bord, #E8E0D0)', borderRadius: 'calc(14px * var(--lb-rayon, 1))', padding: '12px 14px', opacity: fait ? 0.55 : enCours === i ? 0.7 : 1 }}>
              <p style={{ margin: '0 0 8px', fontWeight: 800, fontSize: 'calc(14px * var(--lb-echelle, 1))' }}>
                {remplir(td.titreGroupe, { n: g.evenements.length, ville: '§', date: dateLongue(g.date, locale) }).split('§').map((morceau, k) => k === 0 ? <span key={k}>{morceau}</span> : (
                  <span key={k}>{g.ville ? <a href={`/ville/${encodeURIComponent(g.ville)}`} target="_blank" rel="noreferrer" style={{ color: 'var(--lb-accent, #C8431A)', textDecoration: 'none' }}>{g.ville}</a> : td.villeInconnue}{morceau}</span>
                ))}
                {fait && <span style={{ marginLeft: 8, fontSize: 'calc(12px * var(--lb-echelle, 1))', color: 'var(--lb-doux, #8C5A40)', fontWeight: 700 }}>✓ {fait}</span>}
              </p>
              {g.evenements.map(e => {
                const cleEx = `${i}|${e.id}`
                const estGarde = e.id === idGarde
                return (
                  <div key={e.id} style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '7px 0', borderTop: '1px solid var(--lb-bord, #F0E8DA)', fontSize: 'calc(13px * var(--lb-echelle, 1))', flexWrap: 'wrap' }}>
                    <label style={{ display: 'flex', alignItems: 'center', gap: 8, cursor: fait ? 'default' : 'pointer', flex: '1 1 260px', minWidth: 0 }}>
                      <input type="radio" name={`garde-${i}`} checked={estGarde} disabled={!!fait} onChange={() => setGarde(x => ({ ...x, [i]: e.id }))} style={{ accentColor: '#C8431A' }} />
                      <span style={{ minWidth: 0 }}>
                        <a href={`/evenement/${e.id}`} target="_blank" rel="noreferrer" style={{ color: 'var(--lb-texte, #1A1410)', fontWeight: estGarde ? 800 : 500, textDecoration: 'none' }}>{e.titre}</a>
                        <span style={{ color: 'var(--lb-doux, #8C5A40)' }}> · {NOM_SOURCE[e.source ?? ''] ?? e.source ?? td.formulaire}{e.heure ? ` · ${e.heure.slice(0, 5)}` : ''}{e.statut !== 'approuve' ? ` · ${e.statut.replace('_', ' ')}` : ''}</span>
                      </span>
                    </label>
                    <span style={{ fontSize: 'calc(12px * var(--lb-echelle, 1))', color: 'var(--lb-doux, #5C4A3E)', display: 'flex', gap: 10, alignItems: 'center' }}>
                      {e.favoris > 0 && <span>♡ {e.favoris}</span>}
                      {e.participants > 0 && <span>{pluriel(e.participants, td.participants, locale)}</span>}
                      {e.image ? <Icone nom="carte" taille={14} /> : null}
                      {estGarde
                        ? <span style={{ fontSize: 'calc(11px * var(--lb-echelle, 1))', fontWeight: 700, background: 'var(--lb-puce, #F2EBDD)', color: 'var(--lb-doux, #8C5A40)', borderRadius: 999, padding: '2px 8px' }}>{td.aGarder}</span>
                        : !fait && (
                          <label style={{ display: 'flex', alignItems: 'center', gap: 4, cursor: 'pointer', fontSize: 'calc(11px * var(--lb-echelle, 1))' }}>
                            <input type="checkbox" checked={!exclus[cleEx]} onChange={() => setExclus(x => ({ ...x, [cleEx]: !x[cleEx] }))} style={{ accentColor: '#C8431A' }} />
                            {td.fusionner}
                          </label>
                        )}
                    </span>
                  </div>
                )
              })}
              {!fait && (
                <div style={{ display: 'flex', gap: 8, justifyContent: 'flex-end', flexWrap: 'wrap', marginTop: 10 }}>
                  <button type="button" disabled={enCours !== null} onClick={() => agir(i, g, 'ignorer')}
                    style={{ fontSize: 'calc(12px * var(--lb-echelle, 1))', fontWeight: 700, borderRadius: 999, padding: '6px 13px', border: '1px solid var(--lb-accent, #C8431A)', background: 'var(--lb-surface, #FFFFFF)', color: 'var(--lb-accent, #C8431A)', cursor: 'pointer' }}>
                    {td.pasDoublons}
                  </button>
                  <button type="button" disabled={enCours !== null} onClick={() => agir(i, g, 'fusionner')}
                    style={{ fontSize: 'calc(12px * var(--lb-echelle, 1))', fontWeight: 700, borderRadius: 999, padding: '6px 13px', border: 'none', background: 'var(--lb-accent, #C8431A)', color: 'white', cursor: 'pointer' }}>
                    {td.fusionnerBouton}
                  </button>
                </div>
              )}
            </section>
          )
        })}
      </div>
    </div>
  )
}
