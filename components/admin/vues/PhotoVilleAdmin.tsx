'use client'

// Admin › Villes › photos (30 nov. 2026) : photos hébergées dans le bucket « villes ».
// BandeauPhotos : progression, rapatriement par lots, vérification des changements Wikidata.
// MenuPhoto     : remplacer par une photo manuelle · recharger depuis Commons · voir sur Commons.
// ModalePhoto   : dépôt d'une photo manuelle avec auteur, licence et lien source.

import { useEffect, useRef, useState } from 'react'
import { type TextesAdmin, remplir } from '../../../lib/textesAdmin'

export type TextesPhotos = TextesAdmin['villes']['photos']

export interface VillePhoto {
  ville: string
  pays: string
  image_url?: string | null
  image_source?: string | null
  image_hebergee?: boolean
  image_auteur?: string | null
  image_licence?: string | null
  image_page?: string | null
}

interface Etat { total: number; hebergees: number; aRapatrier: number; manuelles: number }

const cleVille = (v: { ville: string; pays: string }) => `${v.ville}|${v.pays}`

const btnPlein: React.CSSProperties = { background: 'var(--lb-accent, #C8431A)', color: '#fff', border: 'none', borderRadius: 999, padding: '7px 14px', fontSize: 'calc(12px * var(--lb-echelle, 1))', fontWeight: 700, cursor: 'pointer' }
const btnClair: React.CSSProperties = { background: 'transparent', color: '#F7F2E8', border: '1px solid #6B5A4E', borderRadius: 999, padding: '7px 14px', fontSize: 'calc(12px * var(--lb-echelle, 1))', cursor: 'pointer' }

// ── Bandeau ──────────────────────────────────────────────────────────────────
export function BandeauPhotos({ jeton, tp, changees, onChangees, onFini }: {
  jeton: string
  tp: TextesPhotos
  changees: { ville: string; pays: string }[] | null
  onChangees: (c: { ville: string; pays: string }[]) => void
  onFini: () => void
}) {
  const [etat, setEtat] = useState<Etat | null>(null)
  const [progres, setProgres] = useState<{ faites: number; total: number } | null>(null)
  const [message, setMessage] = useState<string | null>(null)
  const [occupe, setOccupe] = useState(false)
  const [tour, setTour] = useState(0)

  useEffect(() => {
    let annule = false
    fetch('/api/admin/villes-photos', { headers: { Authorization: `Bearer ${jeton}` } })
      .then(r => r.json()).then((d: Etat) => { if (!annule && typeof d.total === 'number') setEtat(d) })
      .catch(() => {})
    return () => { annule = true }
  }, [jeton, tour])

  const appel = async (corps: object) => {
    const r = await fetch('/api/admin/villes-photos', {
      method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${jeton}` }, body: JSON.stringify(corps),
    })
    return r.json()
  }

  const rapatrier = async () => {
    if (!etat) return
    setOccupe(true); setMessage(null)
    const total = etat.aRapatrier
    let faites = 0
    const echecs: string[] = []
    setProgres({ faites, total })
    for (let i = 0; i < 40; i++) {
      const d = await appel({ action: 'rapatrier' }).catch(() => null) as { faites?: number; echecs?: string[]; traitees?: number } | null
      if (!d || !d.traitees) break
      faites += d.faites ?? 0
      echecs.push(...(d.echecs ?? []))
      setProgres({ faites, total })
      if (!d.faites) break            // que des échecs : on s'arrête pour ne pas boucler
    }
    setProgres(null); setOccupe(false)
    if (echecs.length) setMessage(remplir(tp.echecs, { villes: Array.from(new Set(echecs)).join(', ') }))
    setTour(n => n + 1); onFini()
  }

  const verifier = async () => {
    setOccupe(true); setMessage(tp.verification)
    const d = await appel({ action: 'verifier' }).catch(() => null) as { changees?: { ville: string; pays: string }[] } | null
    setOccupe(false)
    const c = d?.changees ?? []
    onChangees(c)
    setMessage(c.length ? remplir(tp.majTrouvees, { n: c.length }) : tp.aucuneMaj)
  }

  const appliquer = async () => {
    if (!changees?.length) return
    setOccupe(true)
    const echecs: string[] = []
    setProgres({ faites: 0, total: changees.length })
    for (let i = 0; i < changees.length; i += 10) {
      const d = await appel({ action: 'commons', villes: changees.slice(i, i + 10) }).catch(() => null) as { resultats?: { ville: string; ok: boolean }[] } | null
      echecs.push(...(d?.resultats ?? []).filter(r => !r.ok).map(r => r.ville))
      setProgres({ faites: Math.min(i + 10, changees.length), total: changees.length })
    }
    setProgres(null); setOccupe(false)
    onChangees([])
    setMessage(echecs.length ? remplir(tp.echecs, { villes: echecs.join(', ') }) : null)
    setTour(n => n + 1); onFini()
  }

  if (!etat) return null
  const pct = etat.total ? Math.round((etat.hebergees / etat.total) * 100) : 0
  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: 12, background: '#1A1410', color: '#F7F2E8', borderRadius: 'calc(14px * var(--lb-rayon, 1))', padding: '12px 14px', marginBottom: 12, flexWrap: 'wrap' }}>
      <div style={{ flex: '1 1 220px', minWidth: 0 }}>
        <p style={{ margin: 0, fontSize: 'calc(14px * var(--lb-echelle, 1))', fontWeight: 700 }}>{remplir(tp.bandeauTitre, { n: etat.hebergees, total: etat.total })}</p>
        <div style={{ height: 6, background: '#3A2E26', borderRadius: 'calc(6px * var(--lb-rayon, 1))', marginTop: 6 }}>
          <div style={{ width: `${progres ? Math.round((progres.faites / Math.max(progres.total, 1)) * 100) : pct}%`, height: 6, background: 'var(--lb-accent, #C8431A)', borderRadius: 'calc(6px * var(--lb-rayon, 1))', transition: 'width .3s' }} />
        </div>
        <p style={{ margin: '6px 0 0', fontSize: 'calc(12px * var(--lb-echelle, 1))', color: '#C9B79F' }}>
          {progres ? remplir(tp.rapatriement, progres) : (message ?? remplir(tp.bandeauDetail, { restantes: etat.aRapatrier, manuelles: etat.manuelles }))}
        </p>
      </div>
      {etat.aRapatrier > 0 && <button type="button" disabled={occupe} onClick={rapatrier} style={{ ...btnPlein, cursor: occupe ? 'wait' : 'pointer' }}>{remplir(tp.rapatrier, { n: etat.aRapatrier })}</button>}
      {changees && changees.length > 0
        ? <button type="button" disabled={occupe} onClick={appliquer} style={{ ...btnClair, cursor: occupe ? 'wait' : 'pointer' }}>{remplir(tp.appliquerMaj, { n: changees.length })}</button>
        : <button type="button" disabled={occupe} onClick={verifier} style={{ ...btnClair, cursor: occupe ? 'wait' : 'pointer' }}>{tp.verifier}</button>}
    </div>
  )
}

// ── Badge d'origine ──────────────────────────────────────────────────────────
export function BadgePhoto({ v, tp, nouvelle }: { v: VillePhoto; tp: TextesPhotos; nouvelle: boolean }) {
  if (nouvelle) return <span style={{ fontSize: 'calc(11px * var(--lb-echelle, 1))', fontWeight: 700, background: 'var(--lb-puce, #FBE3D6)', color: 'var(--lb-doux, #8C3A18)', borderRadius: 999, padding: '2px 8px' }}>{tp.badgeNouvelle}</span>
  if (!v.image_url) return null
  if (v.image_source === 'manuelle') return <span style={{ fontSize: 'calc(11px * var(--lb-echelle, 1))', fontWeight: 700, background: 'var(--lb-accent, #C8431A)', color: '#fff', borderRadius: 999, padding: '2px 8px' }}>{tp.badgeManuelle}</span>
  return <span style={{ fontSize: 'calc(11px * var(--lb-echelle, 1))', background: 'var(--lb-puce, #F2EBDD)', color: 'var(--lb-doux, #8C5A40)', borderRadius: 999, padding: '2px 8px' }}>{v.image_hebergee ? tp.badgeHebergee : tp.badgeCommons}</span>
}

// ── Menu « Photo ▾ » ─────────────────────────────────────────────────────────
export function MenuPhoto({ v, tp, jeton, onRemplacer, onFini, onMessage }: {
  v: VillePhoto; tp: TextesPhotos; jeton: string
  onRemplacer: () => void; onFini: () => void; onMessage: (texte: string, ok: boolean) => void
}) {
  const [ouvert, setOuvert] = useState(false)
  const ref = useRef<HTMLSpanElement>(null)
  useEffect(() => {
    if (!ouvert) return
    const fermer = (e: MouseEvent) => { if (ref.current && !ref.current.contains(e.target as Node)) setOuvert(false) }
    document.addEventListener('mousedown', fermer)
    return () => document.removeEventListener('mousedown', fermer)
  }, [ouvert])

  const recharger = async () => {
    setOuvert(false)
    if (!window.confirm(remplir(tp.confirmerRecharger, { ville: v.ville }))) return
    onMessage(tp.envoi, true)
    const r = await fetch('/api/admin/villes-photos', {
      method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${jeton}` },
      body: JSON.stringify({ action: 'commons', villes: [{ ville: v.ville, pays: v.pays }] }),
    }).then(x => x.json()).catch(() => null) as { resultats?: { ok: boolean; raison?: string }[] } | null
    const res = r?.resultats?.[0]
    if (res?.ok) { onMessage(tp.ok, true); onFini() }
    else onMessage(res?.raison === 'sans_photo' ? tp.sansPhotoWikidata : tp.erreurEnvoi, false)
  }

  const item: React.CSSProperties = { display: 'flex', alignItems: 'center', gap: 8, width: '100%', textAlign: 'left', background: 'none', border: 'none', padding: '8px 14px', fontSize: 'calc(13px * var(--lb-echelle, 1))', color: 'var(--lb-texte, #1A1410)', cursor: 'pointer', textDecoration: 'none', whiteSpace: 'nowrap' }
  return (
    <span ref={ref} style={{ position: 'relative' }}>
      <button type="button" onClick={() => setOuvert(o => !o)} aria-expanded={ouvert}
        style={{ fontSize: 'calc(12px * var(--lb-echelle, 1))', fontWeight: 700, borderRadius: 999, padding: '4px 11px', cursor: 'pointer', whiteSpace: 'nowrap', border: '1px solid var(--lb-accent, #C8431A)', background: 'var(--lb-surface, #FFFFFF)', color: 'var(--lb-accent, #C8431A)' }}>
        {tp.menu} ▾
      </button>
      {ouvert && (
        <span role="menu" style={{ position: 'absolute', right: 0, top: 'calc(100% + 4px)', zIndex: 20, background: 'var(--lb-surface, #fff)', border: '1px solid var(--lb-bord, #E8E0D0)', borderRadius: 'calc(12px * var(--lb-rayon, 1))', padding: '6px 0', boxShadow: '0 8px 24px rgba(26,20,16,.12)', display: 'block', minWidth: 230 }}>
          <button type="button" role="menuitem" style={item} onClick={() => { setOuvert(false); onRemplacer() }}>⬆ {tp.remplacer}</button>
          <button type="button" role="menuitem" style={item} onClick={recharger}>↻ {tp.recharger}</button>
          {v.image_page && <a role="menuitem" style={item} href={v.image_page} target="_blank" rel="noreferrer">↗ {tp.voirCommons}</a>}
        </span>
      )}
    </span>
  )
}

// ── Modale de remplacement ───────────────────────────────────────────────────
const LICENCES = ['CC BY-SA 4.0', 'CC BY 4.0', 'CC0']

export function ModalePhoto({ v, tp, jeton, onFermer, onFini }: {
  v: VillePhoto; tp: TextesPhotos; jeton: string; onFermer: () => void; onFini: () => void
}) {
  const [fichier, setFichier] = useState<File | null>(null)
  const [apercu, setApercu] = useState<string | null>(null)
  const [auteur, setAuteur] = useState('')
  const [licence, setLicence] = useState(LICENCES[0])
  const [page, setPage] = useState('')
  const [lien, setLien] = useState('')
  const [erreur, setErreur] = useState<string | null>(null)
  const [envoi, setEnvoi] = useState(false)
  const [survol, setSurvol] = useState(false)
  const entree = useRef<HTMLInputElement>(null)

  useEffect(() => () => { if (apercu) URL.revokeObjectURL(apercu) }, [apercu])

  const choisir = (f: File | undefined | null) => {
    if (!f) return
    if (!['image/jpeg', 'image/png', 'image/webp'].includes(f.type)) { setErreur(tp.erreurType); return }
    if (f.size > 8 * 1024 * 1024) { setErreur(tp.erreurTaille); return }
    setErreur(null); setFichier(f); setApercu(URL.createObjectURL(f))
  }

  const enregistrer = async () => {
    if (lien.trim()) {
      setEnvoi(true); setErreur(null)
      const r = await fetch('/api/admin/villes-photos', {
        method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${jeton}` },
        body: JSON.stringify({ action: 'lien_commons', ville: v.ville, pays: v.pays, lien: lien.trim() }),
      }).then(x => x.json()).catch(() => null) as { ok?: boolean } | null
      setEnvoi(false)
      if (r?.ok) { onFini(); onFermer(); return }
      setErreur(tp.erreurLienCommons); return
    }
    if (!fichier || !auteur.trim() || !licence) { setErreur(tp.erreurChamps); return }
    if (page.trim() && !/^https:\/\/\S+$/.test(page.trim())) { setErreur(tp.erreurLien); return }
    setEnvoi(true); setErreur(null)
    const form = new FormData()
    form.append('ville', v.ville); form.append('pays', v.pays)
    form.append('auteur', auteur.trim()); form.append('licence', licence)
    form.append('page', page.trim()); form.append('fichier', fichier)
    const r = await fetch('/api/admin/villes-photos', { method: 'POST', headers: { Authorization: `Bearer ${jeton}` }, body: form })
      .then(x => x.json()).catch(() => null) as { ok?: boolean; error?: string } | null
    setEnvoi(false)
    if (r?.ok) { onFini(); onFermer(); return }
    setErreur(r?.error === 'type' ? tp.erreurType : r?.error === 'taille' ? tp.erreurTaille : r?.error === 'lien' ? tp.erreurLien : tp.erreurEnvoi)
  }

  const champ: React.CSSProperties = { width: '100%', boxSizing: 'border-box', border: '1px solid var(--lb-bord, #E8E0D0)', borderRadius: 'calc(10px * var(--lb-rayon, 1))', padding: '9px 12px', fontSize: 'calc(14px * var(--lb-echelle, 1))', background: 'var(--lb-surface, #fff)', color: 'var(--lb-texte, #1A1410)' }
  const etiquette: React.CSSProperties = { display: 'block', fontSize: 'calc(12px * var(--lb-echelle, 1))', color: 'var(--lb-doux, #8C5A40)', margin: '12px 0 4px' }

  return (
    <div role="dialog" aria-modal="true" aria-label={remplir(tp.modaleTitre, { ville: v.ville })}
      onClick={e => { if (e.target === e.currentTarget && !envoi) onFermer() }}
      style={{ position: 'fixed', inset: 0, zIndex: 1000, background: 'rgba(26,20,16,.45)', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 16 }}>
      <div style={{ background: 'var(--lb-fond, #F7F2E8)', borderRadius: 'calc(16px * var(--lb-rayon, 1))', padding: 18, width: '100%', maxWidth: 440, maxHeight: '90vh', overflowY: 'auto' }}>
        <p style={{ margin: '0 0 12px', fontSize: 'calc(16px * var(--lb-echelle, 1))', fontWeight: 700, color: 'var(--lb-texte, #1A1410)' }}>{remplir(tp.modaleTitre, { ville: v.ville })}</p>
        <label style={{ ...etiquette, marginTop: 0 }}>{tp.ouLien}
          <input value={lien} onChange={e => { setLien(e.target.value); setErreur(null) }} placeholder="https://commons.wikimedia.org/wiki/File:…" style={{ ...champ, marginTop: 4 }} />
        </label>
        <p style={{ fontSize: 'calc(12px * var(--lb-echelle, 1))', color: 'var(--lb-doux, #5C4A3E)', margin: '4px 0 0' }}>{tp.aideLien}</p>
        <div style={{ display: 'flex', alignItems: 'center', gap: 10, margin: '14px 0 10px', color: 'var(--lb-doux, #8C5A40)', fontSize: 'calc(12px * var(--lb-echelle, 1))' }}>
          <span style={{ flex: 1, height: 1, background: 'var(--lb-puce, #E8E0D0)' }} />{tp.ouFichier}<span style={{ flex: 1, height: 1, background: 'var(--lb-puce, #E8E0D0)' }} />
        </div>
        <div style={{ opacity: lien.trim() ? 0.45 : 1, pointerEvents: lien.trim() ? 'none' : 'auto' }}>
        <div role="button" tabIndex={0} onClick={() => entree.current?.click()}
          onKeyDown={e => { if (e.key === 'Enter' || e.key === ' ') entree.current?.click() }}
          onDragOver={e => { e.preventDefault(); setSurvol(true) }} onDragLeave={() => setSurvol(false)}
          onDrop={e => { e.preventDefault(); setSurvol(false); choisir(e.dataTransfer.files?.[0]) }}
          style={{ border: `2px dashed ${survol ? 'var(--lb-accent, #C8431A)' : 'var(--lb-bord, #D9C9B0)'}`, borderRadius: 'calc(12px * var(--lb-rayon, 1))', padding: apercu ? 0 : 18, textAlign: 'center', fontSize: 'calc(13px * var(--lb-echelle, 1))', color: 'var(--lb-doux, #8C5A40)', background: 'var(--lb-surface, #fff)', cursor: 'pointer', overflow: 'hidden' }}>
          {apercu
            // eslint-disable-next-line @next/next/no-img-element
            ? <img src={apercu} alt="" style={{ display: 'block', width: '100%', height: 180, objectFit: 'cover' }} />
            : <>{tp.deposer}<br /><span style={{ fontSize: 'calc(11px * var(--lb-echelle, 1))' }}>{tp.formats}</span></>}
        </div>
        <input ref={entree} type="file" accept="image/jpeg,image/png,image/webp" hidden onChange={e => choisir(e.target.files?.[0])} />
        <label style={etiquette}>{tp.auteur}
          <input value={auteur} onChange={e => setAuteur(e.target.value)} maxLength={80} style={{ ...champ, marginTop: 4 }} />
        </label>
        <label style={etiquette}>{tp.licence}
          <select value={licence} onChange={e => setLicence(e.target.value)} style={{ ...champ, marginTop: 4 }}>
            {LICENCES.map(l => <option key={l} value={l}>{l}</option>)}
            <option value={tp.licenceReservee}>{tp.licenceReservee}</option>
          </select>
        </label>
        <label style={etiquette}>{tp.lienSource}
          <input value={page} onChange={e => setPage(e.target.value)} placeholder="https://commons.wikimedia.org/wiki/File:…" style={{ ...champ, marginTop: 4 }} />
        </label>
        </div>
        <p style={{ fontSize: 'calc(12px * var(--lb-echelle, 1))', color: 'var(--lb-doux, #5C4A3E)', margin: '10px 0 0' }}>{tp.aideManuelle}</p>
        {erreur && <p style={{ fontSize: 'calc(13px * var(--lb-echelle, 1))', color: 'var(--lb-accent, #C8431A)', margin: '8px 0 0' }}>{erreur}</p>}
        <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8, marginTop: 14 }}>
          <button type="button" onClick={onFermer} disabled={envoi} style={{ background: 'transparent', border: '1px solid var(--lb-bord, #D9C9B0)', color: 'var(--lb-texte, #1A1410)', borderRadius: 999, padding: '7px 16px', fontSize: 'calc(13px * var(--lb-echelle, 1))', cursor: 'pointer' }}>{tp.annuler}</button>
          <button type="button" onClick={enregistrer} disabled={envoi} style={{ ...btnPlein, fontSize: 'calc(13px * var(--lb-echelle, 1))', padding: '7px 16px', cursor: envoi ? 'wait' : 'pointer' }}>{envoi ? tp.envoi : tp.enregistrer}</button>
        </div>
      </div>
    </div>
  )
}

export { cleVille }
