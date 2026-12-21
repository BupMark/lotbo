'use client'

// Avis et étoiles sur la page publique d'une organisation (n° 14, maquette validée le 7 déc. 2026).
// Tout passe par /api/organisation/[id]/avis : la table n'est pas lisible depuis le navigateur.
// Derrière l'interrupteur « avis_organisations » : invisible au public tant qu'il est désactivé
// (les admins LOTBO le voient quand même, avec un bandeau).

import { useCallback, useEffect, useState } from 'react'
import Link from 'next/link'
import { supabase } from '../../lib/supabase'
import { Icone } from '../IconesEvenement'
import type { getTraductions } from '../../lib/i18n'
import {
  LONGUEUR_MAX_TEXTE, MOTIFS_SIGNALEMENT_AVIS,
  type AvisPublic, type MotifSignalementAvis, type ResumeAvis, type ReponseAvis,
} from '../../lib/avisOrganisations'

type TextesAvis = ReturnType<typeof getTraductions>['avisOrga']

const OR = '#D4A820'
const GRIS = '#E0D3BE'

export function Etoiles({ note, taille = 14, libelle }: { note: number; taille?: number; libelle?: string }) {
  const pleines = Math.round(note)
  return (
    <span role="img" aria-label={libelle} style={{ fontSize: taille, letterSpacing: 1, lineHeight: 1, whiteSpace: 'nowrap' }}>
      <span style={{ color: OR }}>{'★'.repeat(pleines)}</span><span style={{ color: GRIS }}>{'★'.repeat(5 - pleines)}</span>
    </span>
  )
}

const remplir = (t: string, v: Record<string, string | number>) => t.replace(/\{(\w+)\}/g, (_, k: string) => String(v[k] ?? ''))

async function entetes(): Promise<Record<string, string>> {
  const { data } = await supabase.auth.getSession()
  const jeton = data.session?.access_token
  return jeton ? { 'Content-Type': 'application/json', Authorization: `Bearer ${jeton}` } : { 'Content-Type': 'application/json' }
}

/** Fenêtre de signalement d'un avis ou d'une réponse. */
export function SignalerAvis({ avisId, cible, t, onFermer }: { avisId: string; cible: 'avis' | 'reponse'; t: TextesAvis; onFermer: () => void }) {
  const [motif, setMotif] = useState<MotifSignalementAvis | null>(null)
  const [detail, setDetail] = useState('')
  const [etat, setEtat] = useState<'saisie' | 'envoi' | 'fait' | 'erreur'>('saisie')
  const envoyer = async () => {
    if (!motif) return
    setEtat('envoi')
    const r = await fetch(`/api/avis/${avisId}/signaler`, { method: 'POST', headers: await entetes(), body: JSON.stringify({ cible, motif, detail }) }).catch(() => null)
    setEtat(r?.ok ? 'fait' : 'erreur')
  }
  return (
    <div role="dialog" aria-modal="true" style={{ position: 'fixed', inset: 0, zIndex: 60, background: 'rgba(26,20,16,.45)', display: 'flex', alignItems: 'flex-end', justifyContent: 'center' }} onClick={onFermer}>
      <div onClick={e => e.stopPropagation()} style={{ background: 'var(--lb-surface, #fff)', width: '100%', maxWidth: 460, borderRadius: '18px 18px 0 0', padding: 18 }}>
        <p style={{ margin: '0 0 10px', fontWeight: 700, fontSize: 'calc(16px * var(--lb-echelle, 1))' }}>{t.signalerTitre}</p>
        {etat === 'fait' ? (
          <>
            <p style={{ fontSize: 'calc(14px * var(--lb-echelle, 1))', color: 'var(--lb-doux, #5C4A3E)' }}>{t.signale}</p>
            <button type="button" onClick={onFermer} style={btn(false)}>{t.annuler}</button>
          </>
        ) : (
          <>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
              {MOTIFS_SIGNALEMENT_AVIS.map(m => (
                <label key={m} style={{ display: 'flex', gap: 8, alignItems: 'center', fontSize: 'calc(14px * var(--lb-echelle, 1))' }}>
                  <input type="radio" name="motif-avis" checked={motif === m} onChange={() => setMotif(m)} />{t.motifs[m]}
                </label>
              ))}
            </div>
            <textarea value={detail} onChange={e => setDetail(e.target.value)} maxLength={500} placeholder={t.detail} rows={2}
              style={{ width: '100%', boxSizing: 'border-box', marginTop: 10, border: '1px solid var(--lb-bord, #D9C9B0)', borderRadius: 'calc(10px * var(--lb-rayon, 1))', padding: 9, font: 'inherit', fontSize: 'calc(13px * var(--lb-echelle, 1))' }} />
            {etat === 'erreur' && <p style={{ color: 'var(--lb-erreur, #B3261E)', fontSize: 'calc(13px * var(--lb-echelle, 1))' }}>{t.erreur}</p>}
            <div style={{ display: 'flex', gap: 8, marginTop: 12 }}>
              <button type="button" onClick={envoyer} disabled={!motif || etat === 'envoi'} style={{ ...btn(true), opacity: motif ? 1 : .5 }}>{etat === 'envoi' ? t.envoi : t.envoyerSignalement}</button>
              <button type="button" onClick={onFermer} style={btn(false)}>{t.annuler}</button>
            </div>
          </>
        )}
      </div>
    </div>
  )
}

function btn(plein: boolean): React.CSSProperties {
  return {
    display: 'inline-flex', alignItems: 'center', gap: 6, borderRadius: 999, padding: '9px 16px', fontWeight: 700, fontSize: 'calc(13px * var(--lb-echelle, 1))', cursor: 'pointer',
    border: plein ? 'none' : '1px solid var(--lb-bord, #D9C9B0)', background: plein ? 'var(--lb-accent, #C8431A)' : 'var(--lb-surface, #fff)', color: plein ? '#fff' : 'var(--lb-texte, #1A1410)',
  }
}

const initiales = (nom: string) => nom.split(/\s+/).filter(Boolean).slice(0, 2).map(m => m[0]?.toUpperCase() ?? '').join('') || '·'

export default function AvisOrganisation({ orgId, orgNom, t, locale, onResume }: {
  orgId: string
  orgNom: string
  t: TextesAvis
  locale: string
  onResume?: (resume: ResumeAvis | null) => void
}) {
  const [donnees, setDonnees] = useState<ReponseAvis | null>(null)
  const [plus, setPlus] = useState<AvisPublic[]>([])
  const [feuille, setFeuille] = useState(false)
  const [note, setNote] = useState(0)
  const [texte, setTexte] = useState('')
  const [nomProfil, setNomProfil] = useState('')
  const [envoi, setEnvoi] = useState(false)
  const [message, setMessage] = useState<{ ok: boolean; texte: string } | null>(null)
  const [signaler, setSignaler] = useState<{ id: string; cible: 'avis' | 'reponse' } | null>(null)

  const charger = useCallback(async () => {
    const r = await fetch(`/api/organisation/${orgId}/avis`, { headers: await entetes() }).catch(() => null)
    const d = r?.ok ? await r.json() as ReponseAvis : null
    setDonnees(d)
    setPlus([])
    onResume?.(d?.visible ? d.resume : null)
  }, [orgId, onResume])

  useEffect(() => {
    const minuterie = setTimeout(() => { void charger() }, 0)
    return () => clearTimeout(minuterie)
  }, [charger])

  if (!donnees?.visible) return null
  const { resume, monAvis, droit } = donnees
  const liste = [...donnees.avis, ...plus]
  const date = (iso: string) => new Date(iso).toLocaleDateString(locale === 'fr-HT' ? 'fr-FR' : locale, { day: 'numeric', month: 'short', year: 'numeric' })

  const ouvrirFeuille = async () => {
    setMessage(null)
    setNote(monAvis?.note ?? 0)
    setTexte(monAvis?.texte ?? '')
    const { data } = await supabase.auth.getSession()
    if (data.session) {
      const { data: p } = await supabase.from('profiles').select('nom').eq('id', data.session.user.id).maybeSingle()
      setNomProfil((p as { nom: string | null } | null)?.nom?.trim() || t.anonyme)
    }
    setFeuille(true)
  }

  const publier = async () => {
    if (!note) { setMessage({ ok: false, texte: t.choisirNote }); return }
    setEnvoi(true)
    const r = await fetch(`/api/organisation/${orgId}/avis`, { method: 'POST', headers: await entetes(), body: JSON.stringify({ note, texte }) }).catch(() => null)
    setEnvoi(false)
    if (!r?.ok) {
      const code = r ? ((await r.json().catch(() => ({}))) as { error?: string }).error : ''
      setMessage({ ok: false, texte: code === 'DELAI' ? t.delai : code === 'CONFIRMER' ? t.confirmer : code === 'GESTIONNAIRE' ? t.gestionnaire : code === 'RETIRE' ? t.retire : t.erreur })
      return
    }
    setFeuille(false)
    setMessage({ ok: true, texte: t.merci })
    void charger()
  }

  const retirer = async () => {
    if (!window.confirm(t.confirmerRetrait)) return
    const r = await fetch(`/api/organisation/${orgId}/avis`, { method: 'DELETE', headers: await entetes() }).catch(() => null)
    if (r?.ok) { setMessage(null); void charger() }
  }

  const voirPlus = async () => {
    const r = await fetch(`/api/organisation/${orgId}/avis?offset=${liste.length}`, { headers: await entetes() }).catch(() => null)
    const d = r?.ok ? await r.json() as ReponseAvis : null
    if (d) setPlus(p => [...p, ...d.avis])
  }

  const max = Math.max(1, ...resume.repartition)
  const bloque = droit === 'connexion' ? t.connexion : droit === 'confirmer' ? t.confirmer : droit === 'gestionnaire' ? t.gestionnaire : droit === 'retire' ? t.retire : null

  return (
    <section id="avis" style={{ background: 'var(--lb-surface, #fff)', border: '1px solid var(--lb-bord, #E8E0D0)', borderRadius: 'calc(14px * var(--lb-rayon, 1))', padding: 16, marginTop: 18, scrollMarginTop: 80 }}>
      <h2 style={{ margin: '0 0 10px', fontSize: 'calc(17px * var(--lb-echelle, 1))' }}>{t.titre}</h2>
      {!donnees.active && (
        <p style={{ margin: '0 0 10px', fontSize: 'calc(12px * var(--lb-echelle, 1))', fontWeight: 700, color: 'var(--lb-or-fonce, #8A6A10)', background: 'rgba(212,168,32,.15)', borderRadius: 'calc(8px * var(--lb-rayon, 1))', padding: '6px 9px' }}>{t.apercuAdmin}</p>
      )}

      {resume.total > 0 && resume.moyenne !== null && (
        <div style={{ display: 'flex', gap: 16, alignItems: 'center' }}>
          <div style={{ textAlign: 'center', flex: 'none' }}>
            <p style={{ fontFamily: 'Georgia, serif', fontStyle: 'italic', fontSize: 'calc(40px * var(--lb-echelle, 1))', lineHeight: 1, margin: 0 }}>{resume.moyenne.toLocaleString(locale, { minimumFractionDigits: 1, maximumFractionDigits: 1 })}</p>
            <Etoiles note={resume.moyenne} taille={13} libelle={remplir(t.etoilesSur, { n: resume.moyenne })} />
            <div style={{ fontSize: 'calc(11.5px * var(--lb-echelle, 1))', color: 'var(--lb-doux, #8C5A40)' }}>{remplir(t.nb, { n: resume.total })}</div>
          </div>
          <div style={{ flex: 1 }}>
            {[5, 4, 3, 2, 1].map(n => (
              <div key={n} style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 'calc(11.5px * var(--lb-echelle, 1))', color: 'var(--lb-doux, #8C5A40)' }}>
                <span style={{ width: 8 }}>{n}</span>
                <span style={{ flex: 1, height: 6, borderRadius: 'calc(3px * var(--lb-rayon, 1))', background: 'var(--lb-puce, #EFE6D8)', overflow: 'hidden' }}>
                  <span style={{ display: 'block', height: '100%', width: `${(resume.repartition[n - 1] / max) * 100}%`, background: OR }} />
                </span>
                <span style={{ width: 22, textAlign: 'right' }}>{resume.repartition[n - 1]}</span>
              </div>
            ))}
          </div>
        </div>
      )}

      <p style={{ fontSize: 'calc(11.5px * var(--lb-echelle, 1))', color: 'var(--lb-doux, #8C5A40)', background: 'var(--lb-puce, #FBF6EE)', border: '1px solid var(--lb-bord, #EFE2CC)', borderRadius: 'calc(10px * var(--lb-rayon, 1))', padding: '7px 9px', margin: '10px 0 0', display: 'flex', gap: 6 }}>
        <Icone nom="info" taille={14} /><span>{t.mention}</span>
      </p>

      <div style={{ marginTop: 12, display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center' }}>
        {droit === 'ok' && !monAvis && <button type="button" onClick={ouvrirFeuille} style={btn(true)}>★ {t.donner}</button>}
        {droit === 'ok' && monAvis?.modifiable && <button type="button" onClick={ouvrirFeuille} style={btn(false)}><Icone nom="modifier" taille={14} />{t.modifier}</button>}
        {monAvis && <button type="button" onClick={retirer} style={{ ...btn(false), color: 'var(--lb-doux, #8C5A40)' }}>{t.retirer}</button>}
        {bloque && (
          <span style={{ fontSize: 'calc(13px * var(--lb-echelle, 1))', color: 'var(--lb-doux, #5C4A3E)' }}>
            {bloque}{droit === 'connexion' && <> <Link href={`/login?redirect=${encodeURIComponent(typeof window !== 'undefined' ? window.location.pathname + '#avis' : '/')}`} style={{ color: 'var(--lb-accent, #C8431A)', fontWeight: 700 }}>{t.seConnecter}</Link></>}
          </span>
        )}
      </div>
      {message && <p role="status" style={{ fontSize: 'calc(13px * var(--lb-echelle, 1))', margin: '8px 0 0', color: message.ok ? 'var(--lb-doux, #7A3A18)' : '#B3261E' }}>{message.texte}</p>}

      {liste.length === 0 ? (
        <p style={{ fontSize: 'calc(13.5px * var(--lb-echelle, 1))', color: 'var(--lb-doux, #8C5A40)', margin: '14px 0 0' }}>{t.aucun}</p>
      ) : liste.map(a => (
        <article key={a.id} className="lb-apparait" style={{ borderTop: '1px solid var(--lb-bord, #F0E6D6)', padding: '12px 0', marginTop: 12 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <span aria-hidden="true" style={{ width: 30, height: 30, borderRadius: '50%', background: 'var(--lb-puce, #EFE6D8)', color: 'var(--lb-doux, #8C5A40)', display: 'grid', placeItems: 'center', fontWeight: 700, fontSize: 'calc(12px * var(--lb-echelle, 1))', flex: 'none' }}>{initiales(a.auteur || t.anonyme)}</span>
            <div style={{ minWidth: 0 }}>
              <div style={{ fontWeight: 700, fontSize: 'calc(13px * var(--lb-echelle, 1))' }}>{a.auteur_id ? <Link href={`/membre/${a.auteur_id}`} style={{ color: 'inherit' }}>{a.auteur || t.anonyme}</Link> : (a.auteur || t.anonyme)}</div>
              <div style={{ fontSize: 'calc(11.5px * var(--lb-echelle, 1))', color: 'var(--lb-doux, #8C5A40)' }}>{date(a.created_at)}{a.modifie_le ? ` · ${t.modifie}` : ''}</div>
            </div>
            <span style={{ marginLeft: 'auto' }}><Etoiles note={a.note} libelle={remplir(t.etoilesSur, { n: a.note })} /></span>
          </div>
          {a.texte && <p style={{ margin: '6px 0 4px', fontSize: 'calc(13.5px * var(--lb-echelle, 1))', whiteSpace: 'pre-line' }}>{a.texte}</p>}
          {!a.moi && droit !== 'connexion' && (
            <button type="button" onClick={() => setSignaler({ id: a.id, cible: 'avis' })} style={{ background: 'none', border: 'none', padding: 0, fontSize: 'calc(11.5px * var(--lb-echelle, 1))', color: 'var(--lb-doux, #8C5A40)', textDecoration: 'underline', cursor: 'pointer' }}>{t.signaler}</button>
          )}
          {a.reponse_texte && (
            <div style={{ margin: '8px 0 0 14px', padding: '9px 11px', borderLeft: '3px solid var(--lb-accent, #C8431A)', background: 'var(--lb-puce, #FBF6EE)', borderRadius: '0 10px 10px 0', fontSize: 'calc(13px * var(--lb-echelle, 1))' }}>
              <b style={{ fontSize: 'calc(12px * var(--lb-echelle, 1))' }}>{remplir(t.reponseDe, { org: orgNom })}</b>{a.reponse_le ? ` · ${date(a.reponse_le)}` : ''}
              <p style={{ margin: '4px 0', whiteSpace: 'pre-line' }}>{a.reponse_texte}</p>
              {droit !== 'connexion' && droit !== 'gestionnaire' && (
                <button type="button" onClick={() => setSignaler({ id: a.id, cible: 'reponse' })} style={{ background: 'none', border: 'none', padding: 0, fontSize: 'calc(11.5px * var(--lb-echelle, 1))', color: 'var(--lb-doux, #8C5A40)', textDecoration: 'underline', cursor: 'pointer' }}>{t.signaler}</button>
              )}
            </div>
          )}
        </article>
      ))}
      {liste.length < resume.total && (
        <div style={{ textAlign: 'center', marginTop: 6 }}><button type="button" onClick={voirPlus} style={btn(false)}>{t.voirPlus}</button></div>
      )}

      {feuille && (
        <div role="dialog" aria-modal="true" aria-label={remplir(t.formTitre, { org: orgNom })} onClick={() => setFeuille(false)}
          style={{ position: 'fixed', inset: 0, zIndex: 60, background: 'rgba(26,20,16,.45)', display: 'flex', alignItems: 'flex-end', justifyContent: 'center' }}>
          <div onClick={e => e.stopPropagation()} style={{ background: 'var(--lb-surface, #fff)', width: '100%', maxWidth: 460, borderRadius: '18px 18px 0 0', padding: 18, maxHeight: '92dvh', overflowY: 'auto' }}>
            <p style={{ margin: 0, fontWeight: 700, fontSize: 'calc(16px * var(--lb-echelle, 1))' }}>{remplir(t.formTitre, { org: orgNom })}</p>
            <div style={{ display: 'flex', justifyContent: 'center', gap: 4, margin: '12px 0 2px' }}>
              {[1, 2, 3, 4, 5].map(n => (
                <button key={n} type="button" onClick={() => setNote(n)} aria-label={remplir(t.etoilesSur, { n })} aria-pressed={note === n}
                  style={{ background: 'none', border: 'none', fontSize: 'calc(36px * var(--lb-echelle, 1))', lineHeight: 1, cursor: 'pointer', color: n <= note ? OR : GRIS, padding: 2 }}>★</button>
              ))}
            </div>
            <p style={{ textAlign: 'center', margin: 0, fontSize: 'calc(12.5px * var(--lb-echelle, 1))', color: 'var(--lb-doux, #8C5A40)', minHeight: 18 }}>{note ? t.niveaux[note - 1] : ''}</p>
            <label style={{ display: 'block', fontSize: 'calc(12px * var(--lb-echelle, 1))', fontWeight: 700, color: 'var(--lb-doux, #5C4A3E)', margin: '10px 0 4px' }}>{t.commentaire} <span style={{ fontWeight: 400 }}>{t.facultatif}</span></label>
            <textarea value={texte} onChange={e => setTexte(e.target.value)} maxLength={LONGUEUR_MAX_TEXTE} rows={4}
              style={{ width: '100%', boxSizing: 'border-box', border: '1px solid var(--lb-bord, #D9C9B0)', borderRadius: 'calc(10px * var(--lb-rayon, 1))', padding: 9, font: 'inherit', fontSize: 'calc(13px * var(--lb-echelle, 1))' }} />
            <p style={{ textAlign: 'right', fontSize: 'calc(11.5px * var(--lb-echelle, 1))', color: 'var(--lb-doux, #8C5A40)', margin: '2px 0 0' }}>{texte.length} / {LONGUEUR_MAX_TEXTE}</p>
            <p style={{ fontSize: 'calc(12.5px * var(--lb-echelle, 1))', margin: '8px 0 2px', fontWeight: 700 }}>{remplir(t.publieSous, { nom: nomProfil })}</p>
            <p style={{ fontSize: 'calc(11.5px * var(--lb-echelle, 1))', color: 'var(--lb-doux, #8C5A40)', margin: 0 }}>{t.publieSousAide} <Link href="/cgu" target="_blank" style={{ color: 'var(--lb-doux, #8C5A40)' }}>{t.regles}</Link></p>
            {message && !message.ok && <p style={{ color: 'var(--lb-erreur, #B3261E)', fontSize: 'calc(13px * var(--lb-echelle, 1))' }}>{message.texte}</p>}
            <div style={{ display: 'flex', gap: 8, marginTop: 14 }}>
              <button type="button" onClick={publier} disabled={envoi} style={{ ...btn(true), flex: 1, justifyContent: 'center' }}>{envoi ? t.envoi : t.publier}</button>
              <button type="button" onClick={() => setFeuille(false)} style={btn(false)}>{t.annuler}</button>
            </div>
          </div>
        </div>
      )}
      {signaler && <SignalerAvis avisId={signaler.id} cible={signaler.cible} t={t} onFermer={() => setSignaler(null)} />}
    </section>
  )
}
