'use client'

// Gérer › Avis (n° 14) : propriétaire et admins de l'organisation lisent les avis,
// publient une réponse unique par avis (modifiable, retirable) et peuvent signaler un avis.

import { useCallback, useEffect, useState } from 'react'
import { supabase } from '../../../../../lib/supabase'
import { useLangue } from '../../../../../lib/useLangue'
import { getTraductions } from '../../../../../lib/i18n'
import { useDonneesGestion } from '../../../../../lib/organisation/contexteGestion'
import { Etoiles, SignalerAvis } from '../../../../../components/organisation/AvisOrganisation'
import { LONGUEUR_MAX_TEXTE, type ReponseGestionAvis } from '../../../../../lib/avisOrganisations'

const LOCALES: Record<string, string> = { fr: 'fr-FR', en: 'en-GB', es: 'es-ES', pt: 'pt-BR', ht: 'fr-FR' }

export default function AvisGestion() {
  const donnees = useDonneesGestion()
  const { langue } = useLangue()
  const tr = getTraductions(langue)
  const tg = tr.organisation.gestion.avis
  const ta = tr.avisOrga
  const [liste, setListe] = useState<ReponseGestionAvis | null>(null)
  const [refuse, setRefuse] = useState(false)
  const [brouillons, setBrouillons] = useState<Record<string, string>>({})
  const [ouvert, setOuvert] = useState<string | null>(null)
  const [enCours, setEnCours] = useState<string | null>(null)
  const [signaler, setSignaler] = useState<string | null>(null)
  const orgId = donnees?.org.id

  const entetes = async () => {
    const { data } = await supabase.auth.getSession()
    return { 'Content-Type': 'application/json', Authorization: `Bearer ${data.session?.access_token ?? ''}` }
  }

  const charger = useCallback(async () => {
    if (!orgId) return
    const r = await fetch(`/api/organisation/${orgId}/avis/gestion`, { headers: await entetes() }).catch(() => null)
    if (!r?.ok) { setRefuse(true); return }
    setListe(await r.json() as ReponseGestionAvis)
  }, [orgId])

  useEffect(() => {
    const minuterie = setTimeout(() => { void charger() }, 0)
    return () => clearTimeout(minuterie)
  }, [charger])

  if (!donnees) return null
  if (refuse) return <p style={{ color: 'var(--lb-doux, #8C5A40)' }}>{tg.nonAutorise}</p>
  if (!liste) return <p style={{ color: 'var(--lb-doux, #8C5A40)' }}>{tr.organisation.gestion.chargement}</p>

  const date = (iso: string) => new Date(iso).toLocaleDateString(LOCALES[langue] ?? 'fr-FR', { day: 'numeric', month: 'short', year: 'numeric' })
  const sansReponse = liste.avis.filter(a => !a.reponse_texte).length

  const enregistrer = async (avisId: string, reponse: string) => {
    if (!orgId) return
    setEnCours(avisId)
    const r = await fetch(`/api/organisation/${orgId}/avis/gestion`, { method: 'PATCH', headers: await entetes(), body: JSON.stringify({ avisId, reponse }) }).catch(() => null)
    setEnCours(null)
    if (r?.ok) { setOuvert(null); void charger() }
  }

  const bouton = (plein: boolean): React.CSSProperties => ({
    display: 'inline-flex', alignItems: 'center', gap: 6, borderRadius: 999, padding: '8px 14px', fontWeight: 700, fontSize: 'calc(13px * var(--lb-echelle, 1))', cursor: 'pointer',
    border: plein ? 'none' : '1px solid var(--lb-bord, #D9C9B0)', background: plein ? 'var(--lb-accent, #C8431A)' : 'var(--lb-surface, #fff)', color: plein ? '#fff' : 'var(--lb-texte, #1A1410)',
  })

  return (
    <div style={{ maxWidth: 720 }}>
      <h1 style={{ fontSize: 'calc(22px * var(--lb-echelle, 1))', margin: '0 0 6px' }}>{tg.titre}</h1>
      {!liste.visible ? <p style={{ color: 'var(--lb-doux, #8C5A40)' }}>{ta.apercuAdmin}</p> : (
        <>
          <p style={{ margin: '0 0 4px', display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap', fontSize: 'calc(14px * var(--lb-echelle, 1))' }}>
            {liste.resume.moyenne !== null && <><Etoiles note={liste.resume.moyenne} /><b>{liste.resume.moyenne.toLocaleString(LOCALES[langue], { minimumFractionDigits: 1, maximumFractionDigits: 1 })}</b></>}
            <span style={{ color: 'var(--lb-doux, #8C5A40)' }}>{ta.nb.replace('{n}', String(liste.resume.total))}</span>
            {sansReponse > 0 && <span style={{ fontSize: 'calc(11px * var(--lb-echelle, 1))', fontWeight: 700, padding: '2px 8px', borderRadius: 999, background: 'var(--lb-puce, #F2EBDD)', color: 'var(--lb-doux, #8C5A40)' }}>{tg.sansReponse.replace('{n}', String(sansReponse))}</span>}
          </p>
          <p style={{ fontSize: 'calc(12px * var(--lb-echelle, 1))', color: 'var(--lb-doux, #8C5A40)', margin: '0 0 12px' }}>{tg.aide}</p>
          {liste.avis.length === 0 && <p style={{ color: 'var(--lb-doux, #8C5A40)' }}>{tg.aucun}</p>}
          {liste.avis.map(a => {
            const edition = ouvert === a.id || !a.reponse_texte
            const valeur = brouillons[a.id] ?? a.reponse_texte ?? ''
            return (
              <article key={a.id} style={{ background: 'var(--lb-surface, #fff)', border: '1px solid var(--lb-bord, #E8E0D0)', borderRadius: 'calc(14px * var(--lb-rayon, 1))', padding: 14, marginBottom: 10 }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                  <div>
                    <div style={{ fontWeight: 700, fontSize: 'calc(13px * var(--lb-echelle, 1))' }}>{a.auteur || ta.anonyme}</div>
                    <div style={{ fontSize: 'calc(11.5px * var(--lb-echelle, 1))', color: 'var(--lb-doux, #8C5A40)' }}>{date(a.created_at)}{a.modifie_le ? ` · ${ta.modifie}` : ''}</div>
                  </div>
                  <span style={{ marginLeft: 'auto' }}><Etoiles note={a.note} /></span>
                </div>
                {a.texte && <p style={{ margin: '6px 0', fontSize: 'calc(13.5px * var(--lb-echelle, 1))', whiteSpace: 'pre-line' }}>{a.texte}</p>}
                {a.reponse_texte && !edition && (
                  <div style={{ margin: '8px 0', padding: '9px 11px', borderLeft: '3px solid var(--lb-accent, #C8431A)', background: 'var(--lb-puce, #FBF6EE)', borderRadius: '0 10px 10px 0', fontSize: 'calc(13px * var(--lb-echelle, 1))', whiteSpace: 'pre-line' }}>{a.reponse_texte}</div>
                )}
                {edition && (
                  <textarea value={valeur} onChange={e => setBrouillons(b => ({ ...b, [a.id]: e.target.value }))} maxLength={LONGUEUR_MAX_TEXTE} rows={3} placeholder={tg.placeholder}
                    style={{ width: '100%', boxSizing: 'border-box', border: '1px solid var(--lb-bord, #D9C9B0)', borderRadius: 'calc(10px * var(--lb-rayon, 1))', padding: 9, font: 'inherit', fontSize: 'calc(13px * var(--lb-echelle, 1))', marginTop: 6 }} />
                )}
                <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginTop: 8 }}>
                  {edition
                    ? <button type="button" disabled={enCours === a.id || !valeur.trim()} onClick={() => enregistrer(a.id, valeur)} style={{ ...bouton(true), opacity: valeur.trim() ? 1 : .5 }}>{a.reponse_texte ? tg.modifierReponse : tg.publierReponse}</button>
                    : <button type="button" onClick={() => setOuvert(a.id)} style={bouton(false)}>{tg.modifierReponse}</button>}
                  {a.reponse_texte && <button type="button" disabled={enCours === a.id} onClick={() => enregistrer(a.id, '')} style={bouton(false)}>{tg.retirerReponse}</button>}
                  <button type="button" onClick={() => setSignaler(a.id)} style={{ ...bouton(false), color: 'var(--lb-doux, #8C5A40)' }}>{tg.signalerAvis}</button>
                </div>
              </article>
            )
          })}
        </>
      )}
      {signaler && <SignalerAvis avisId={signaler} cible="avis" t={ta} onFermer={() => setSignaler(null)} />}
    </div>
  )
}
