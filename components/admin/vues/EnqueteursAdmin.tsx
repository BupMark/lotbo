'use client'

// Admin › Enquêteurs : Progression et Fiches sans nom (maquette validée le 22 déc. 2026).
// La vue Candidatures reste dans QualiteAdmin.tsx.

import { useState } from 'react'
import { type TextesAdmin, pluriel, remplir } from '../../../lib/textesAdmin'
import { type EnqueteurSuivi, type FicheSansNom, MAX_ATTRIBUTION } from '../../../lib/fichesTerrain'

const SEUIL_CERTIFICAT = 20

export interface SuiviEnqueteurs { enqueteurs: EnqueteurSuivi[]; fichesSansNom: FicheSansNom[] }

const CSS = `
.enq h2 { font-size: calc(24px * var(--lb-echelle, 1)); font-weight: 800; line-height: 1.15; margin: 0 0 4px; color: var(--lb-texte, #1A1410); }
.enq { color: var(--lb-texte, #1A1410); font-size: calc(14px * var(--lb-echelle, 1)); margin-bottom: 48px; max-width: 1000px; }
.enq-doux { color: var(--lb-doux, #8C5A40); font-size: calc(13px * var(--lb-echelle, 1)); margin: 0; }
.enq-chiffres { display: flex; flex-wrap: wrap; gap: 12px 40px; padding: 20px 0; border-bottom: 1px solid var(--lb-bord, #E8E0D0); }
.enq-chiffres strong { display: block; font-size: calc(28px * var(--lb-echelle, 1)); line-height: 1.1; font-weight: 800; color: var(--lb-texte, #1A1410); }
.enq-ligne { display: grid; grid-template-columns: minmax(150px, 1.1fr) minmax(150px, 2fr) minmax(110px, .8fr) auto; gap: 8px 22px; align-items: center; padding: 14px 0; border-bottom: 1px solid var(--lb-bord, #E8E0D0); }
.enq-qui { display: flex; align-items: center; gap: 10px; min-width: 0; }
.enq-qui img { width: 40px; height: 40px; border-radius: 50%; object-fit: cover; flex: none; }
.enq-barre { position: relative; height: 12px; border-radius: 6px; background: var(--lb-bord, #E8E0D0); }
.enq-barre span { position: absolute; inset: 0 auto 0 0; border-radius: 6px; background: var(--lb-accent, #C8431A); }
.enq-barre i { position: absolute; top: -4px; bottom: -4px; width: 2px; background: var(--lb-texte, #1A1410); }
.enq-btn { display: inline-flex; align-items: center; justify-content: center; min-height: 44px; padding: 8px 16px; border-radius: calc(9px * var(--lb-rayon, 1)); border: 1px solid var(--lb-doux, #8C5A40); background: none; color: var(--lb-texte, #1A1410); font: inherit; font-weight: 700; text-decoration: none; cursor: pointer; }
.enq-btn.plein { background: #C8431A; border-color: #C8431A; color: #FFFFFF; }
.enq-btn:disabled { opacity: .5; cursor: default; }
.enq-bandeau { display: flex; flex-wrap: wrap; gap: 12px 20px; align-items: center; background: #1A1410; color: #F7F2E8; border-radius: calc(14px * var(--lb-rayon, 1)); padding: 16px 18px; margin: 18px 0 8px; }
.enq-bandeau p { flex: 1 1 220px; margin: 0; }
.enq-bandeau select { min-height: 44px; max-width: 100%; border: 0; border-radius: calc(9px * var(--lb-rayon, 1)); padding: 6px 10px; background: #F7F2E8; color: #1A1410; font-size: 16px; }
.enq-fiche { display: grid; grid-template-columns: 24px 150px 1fr 1fr; gap: 4px 16px; align-items: center; min-height: 44px; padding: 8px 0; border-bottom: 1px solid var(--lb-bord, #E8E0D0); cursor: pointer; }
.enq-fiche input { width: 20px; height: 20px; accent-color: #C8431A; }
.enq-msg:empty { display: none; }
.enq-msg { font-weight: 700; margin: 14px 0 0; }
@media (max-width: 767px) {
  .enq-ligne { grid-template-columns: minmax(0, 1fr) auto; }
  .enq-ligne .enq-barre { grid-column: 1 / -1; order: 3; }
  .enq-ligne .enq-btn { grid-column: 1 / -1; order: 4; }
  .enq-chiffres { gap: 12px 26px; }
  .enq-fiche { grid-template-columns: 24px 1fr 1fr; }
  .enq-fiche span:last-child { grid-column: 2 / -1; }
}
`

interface Props {
  suivi: SuiviEnqueteurs | null
  erreur: boolean
  onReessayer: () => void
  ta: TextesAdmin
  locale: string
}

function Attente({ erreur, onReessayer, ta }: Pick<Props, 'erreur' | 'onReessayer' | 'ta'>) {
  if (!erreur) return <p className="enq-doux">{ta.qualiteVue.chargement}</p>
  return (
    <div role="alert">
      <p style={{ margin: '0 0 12px' }}>{ta.enqueteursVue.erreurLecture}</p>
      <button type="button" className="enq-btn" onClick={onReessayer}>{ta.enqueteursVue.reessayer}</button>
    </div>
  )
}

export function ProgressionEnqueteurs({ suivi, erreur, onReessayer, ta, locale }: Props) {
  const te = ta.enqueteursVue
  const liste = suivi?.enqueteurs ?? []
  const max = Math.max(SEUIL_CERTIFICAT * 2, ...liste.map(e => e.fiches_total))
  const total = liste.reduce((s, e) => s + e.fiches_total, 0)
  const auSeuil = liste.filter(e => e.fiches_total >= SEUIL_CERTIFICAT).length
  return (
    <section className="enq">
      <style>{CSS}</style>
      <h2>{te.progression}</h2>
      <p className="enq-doux">{remplir(te.progressionAide, { n: SEUIL_CERTIFICAT })}</p>
      {!suivi ? <Attente erreur={erreur} onReessayer={onReessayer} ta={ta} /> : (
        <>
          <div className="enq-chiffres">
            {[[liste.length, te.actifs], [total, te.fichesComptees], [auSeuil, te.auSeuil]].map(([n, lib]) => (
              <div key={lib} className="enq-doux"><strong>{n.toLocaleString(locale)}</strong>{lib}</div>
            ))}
          </div>
          {liste.length === 0 && <p className="enq-doux" style={{ padding: '20px 0' }}>{te.aucunEnqueteur}</p>}
          {liste.map(e => (
            <div key={e.id} className="enq-ligne">
              <div className="enq-qui">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                {e.photo_url && <img src={e.photo_url} alt="" loading="lazy" />}
                <div style={{ minWidth: 0 }}>
                  <strong style={{ fontSize: 'calc(15px * var(--lb-echelle, 1))' }}>{e.nom_affichage}</strong>
                  <p className="enq-doux">{e.ville}</p>
                </div>
              </div>
              <div className="enq-barre" aria-hidden="true">
                <span style={{ width: `${(e.fiches_total / max) * 100}%` }} />
                <i style={{ left: `${(SEUIL_CERTIFICAT / max) * 100}%` }} />
              </div>
              <div>
                <strong>{pluriel(e.fiches_total, te.fiches, locale)}</strong>
                <p className="enq-doux">{e.fiches_total >= SEUIL_CERTIFICAT ? te.seuilAtteint : remplir(te.encore, { n: SEUIL_CERTIFICAT - e.fiches_total })}</p>
              </div>
              <a className="enq-btn" href={`/enquete/tableau-de-bord?enqueteur=${e.id}`} aria-label={`${te.voirFiches} : ${e.nom_affichage}`}>{te.voirFiches}</a>
            </div>
          ))}
        </>
      )}
    </section>
  )
}

export function FichesSansNom({ suivi, erreur, onReessayer, ta, locale, onAttribuer }: Props & {
  /** Renvoie le nombre de fiches attribuées, ou null si la demande a échoué */
  onAttribuer: (enqueteurId: string, ficheIds: string[]) => Promise<number | null>
}) {
  const te = ta.enqueteursVue
  const [choisies, setChoisies] = useState<Set<string>>(new Set())
  const [enqueteurId, setEnqueteurId] = useState('')
  const [enCours, setEnCours] = useState(false)
  const [message, setMessage] = useState('')
  const fiches = suivi?.fichesSansNom ?? []
  const ids = fiches.filter(f => choisies.has(f.id)).map(f => f.id)
  const premieres = fiches.slice(0, MAX_ATTRIBUTION).map(f => f.id)
  const toutChoisi = premieres.length > 0 && premieres.every(id => choisies.has(id))

  const basculer = (id: string) => setChoisies(prev => {
    const suite = new Set(prev)
    if (!suite.delete(id)) suite.add(id)
    return suite
  })

  const attribuer = async () => {
    const enqueteur = suivi?.enqueteurs.find(e => e.id === enqueteurId)
    if (!enqueteur || !ids.length) return
    const valeurs = { fiches: pluriel(ids.length, te.fiches, locale), nom: enqueteur.nom_affichage }
    if (!confirm(remplir(te.confirmer, valeurs))) return
    setEnCours(true)
    setMessage('')
    const n = await onAttribuer(enqueteurId, ids)
    setEnCours(false)
    if (n !== null) setChoisies(new Set())
    setMessage(n === null ? te.erreurAttribution
      : n < ids.length ? remplir(te.attributionPartielle, { n, total: ids.length })
      : remplir(te.attribuees, valeurs))
  }

  return (
    <section className="enq">
      <style>{CSS}</style>
      <h2>{te.fichesSansNom}</h2>
      <p className="enq-doux">{te.fichesSansNomAide}</p>
      <p className="enq-msg" role="status">{message}</p>
      {!suivi ? <Attente erreur={erreur} onReessayer={onReessayer} ta={ta} /> : fiches.length === 0 ? (
        <p style={{ padding: '20px 0' }}>{te.aucuneFiche}</p>
      ) : (
        <>
          <div className="enq-bandeau">
            <p>{ids.length > MAX_ATTRIBUTION ? remplir(te.tropDeFiches, { n: MAX_ATTRIBUTION }) : ids.length ? remplir(te.aQui, { fiches: pluriel(ids.length, te.fiches, locale) }) : te.choisirFiches}</p>
            <select aria-label={te.enqueteur} value={enqueteurId} onChange={e => setEnqueteurId(e.target.value)}>
              <option value="">{te.choisirEnqueteur}</option>
              {suivi.enqueteurs.map(e => <option key={e.id} value={e.id}>{e.nom_affichage}</option>)}
            </select>
            <button type="button" className="enq-btn plein" disabled={enCours || !enqueteurId || !ids.length || ids.length > MAX_ATTRIBUTION} onClick={attribuer}>{enCours ? '…' : te.attribuer}</button>
          </div>
          <label className="enq-fiche" style={{ fontWeight: 700, gridTemplateColumns: '24px 1fr' }}>
            <input type="checkbox" checked={toutChoisi} onChange={() => setChoisies(new Set(toutChoisi ? [] : premieres))} />
            {fiches.length > MAX_ATTRIBUTION ? remplir(te.choisirPremieres, { n: MAX_ATTRIBUTION }) : te.toutChoisir}
          </label>
          {fiches.map(f => (
            <label key={f.id} className="enq-fiche">
              <input type="checkbox" checked={choisies.has(f.id)} onChange={() => basculer(f.id)} />
              <span>{new Date(f.created_at).toLocaleString(locale, { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })}</span>
              <span>{f.zone ?? '—'}</span>
              <span className="enq-doux">{f.profil === 'gp' ? te.grandPublic : f.profil === 'org' ? te.organisateur : f.profil ?? '—'}</span>
            </label>
          ))}
        </>
      )}
    </section>
  )
}
