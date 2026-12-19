'use client'

// Admin › Villes : fiches de ville (Wikidata, Wikipédia, Commons).
// Fiches · Sans fiche (50 villes avec le plus d'événements) · À vérifier (élément introuvable ou trop loin).
// Les actions appellent /api/admin/villes-infos directement, sans passer par GitHub.

import { useEffect, useMemo, useState } from 'react'
import { Icone } from '../../IconesEvenement'
import { type TextesAdmin, remplir, pluriel } from '../../../lib/textesAdmin'
import { BandeauPhotos, BadgePhoto, MenuPhoto, ModalePhoto, cleVille, type VillePhoto } from './PhotoVilleAdmin'

export type FiltreVilles = 'fiches' | 'sans-fiche' | 'a-verifier'

interface Fiche extends VillePhoto {
  ville: string
  pays: string
  wikidata_id?: string | null
  statut?: string
  population?: number | null
  photo?: boolean
  langues?: string[]
  maj?: string
  evenements?: number
}

interface Resultat { statut: string; qid?: string; km?: number | null; population?: number | null }

export default function VillesAdmin({ filtre, jeton, ta, locale, onCompteurs }: {
  ta: TextesAdmin
  locale: string
  filtre: FiltreVilles
  jeton: string
  onCompteurs: (c: Partial<Record<'fiches' | 'aVerifier' | 'sansFiche', number>>) => void
}) {
  const tv = ta.villes
  const libelleStatut: Record<string, string> = { enregistre: tv.statutEnregistre, a_verifier: tv.statutAVerifier, introuvable: tv.statutIntrouvable, erreur_wikidata: tv.statutErreur }
  const [villes, setVilles] = useState<Fiche[] | null>(null)
  const [erreur, setErreur] = useState<string | null>(null)
  const [q, setQ] = useState('')
  const [enCours, setEnCours] = useState<string | null>(null)
  const [messages, setMessages] = useState<Record<string, { texte: string; ok: boolean }>>({})
  const [rechargement, setRechargement] = useState(0)
  const tp = tv.photos
  const [changees, setChangees] = useState<{ ville: string; pays: string }[] | null>(null)
  const [modale, setModale] = useState<Fiche | null>(null)
  const ensembleChangees = useMemo(() => new Set((changees ?? []).map(cleVille)), [changees])
  const recharger = () => setRechargement(n => n + 1)
  const [sansLangues, setSansLangues] = useState(0)
  const [langues, setLangues] = useState<{ faites: number; total: number } | null>(null)

  // Compléter les langues officielles (Wikidata P37) des fiches existantes, par lots de 20
  const completerLangues = async () => {
    if (langues) return
    const total = sansLangues
    let faites = 0
    setLangues({ faites, total })
    for (let i = 0; i < 40; i++) {
      const d = await fetch('/api/admin/villes-infos', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${jeton}` },
        body: JSON.stringify({ action: 'langues' }),
      }).then(r => r.json()).catch(() => null) as { traitees?: number; faites?: number } | null
      if (!d || !d.traitees || !d.faites) break
      faites += d.faites
      setLangues({ faites, total })
    }
    setLangues(null)
    recharger()
  }

  useEffect(() => {
    let annule = false
    fetch(`/api/admin/villes-infos?vue=${filtre}`, { headers: { Authorization: `Bearer ${jeton}` } })
      .then(r => r.json())
      .then((d: { villes?: Fiche[]; compteurs?: { fiches: number; aVerifier: number }; sansLangues?: number; error?: string }) => {
        if (annule) return
        if (typeof d.sansLangues === 'number') setSansLangues(d.sansLangues)
        if (!d.villes) { setErreur(d.error ?? tv.chargementImpossible); return }
        setVilles(d.villes)
        setErreur(null)
        if (d.compteurs) onCompteurs(d.compteurs)
        if (filtre === 'sans-fiche') onCompteurs({ sansFiche: d.villes.length })
      })
      .catch(() => { if (!annule) setErreur(tv.chargementImpossible) })
    return () => { annule = true }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [filtre, jeton, onCompteurs, rechargement])

  const cle = (v: Fiche) => `${v.ville}|${v.pays}`

  const lancer = async (v: Fiche, qid?: string) => {
    setEnCours(cle(v))
    setMessages(m => ({ ...m, [cle(v)]: { texte: tv.recherche, ok: true } }))
    try {
      const res = await fetch('/api/admin/villes-infos', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${jeton}` },
        body: JSON.stringify({ apercu: false, ville: v.ville, pays: v.pays, ...(qid ? { qid } : {}) }),
      })
      const d = await res.json() as { resultats?: Resultat[]; error?: string }
      const r = d.resultats?.[0]
      if (!r) throw new Error(d.error ?? 'Réponse vide')
      const ok = r.statut === 'enregistre'
      const details = [r.qid, r.km !== null && r.km !== undefined ? `${r.km} km` : null, r.population ? remplir(tv.habitants, { n: r.population.toLocaleString(locale) }) : null].filter(Boolean).join(' · ')
      setMessages(m => ({ ...m, [cle(v)]: { texte: `${libelleStatut[r.statut] ?? r.statut}${details ? ` (${details})` : ''}`, ok } }))
      if (ok) setTimeout(() => setRechargement(n => n + 1), 1200)
    } catch {
      setMessages(m => ({ ...m, [cle(v)]: { texte: tv.echec, ok: false } }))
    }
    setEnCours(null)
  }

  const changerQid = (v: Fiche) => {
    const saisie = window.prompt(remplir(tv.promptQid, { ville: v.ville, pays: v.pays }), v.wikidata_id ?? '')
    if (!saisie) return
    const qid = saisie.trim().toUpperCase()
    if (!/^Q\d+$/.test(qid)) { window.alert(tv.formatQid); return }
    void lancer(v, qid)
  }

  const visibles = useMemo(() => {
    const t = q.trim().toLowerCase()
    return (villes ?? []).filter(v => !t || v.ville.toLowerCase().includes(t) || v.pays.toLowerCase().includes(t))
  }, [villes, q])

  const bouton = (texte: string, onClick: () => void, plein = false) => (
    <button type="button" onClick={onClick} disabled={enCours !== null}
      style={{ fontSize: 'calc(12px * var(--lb-echelle, 1))', fontWeight: 700, borderRadius: 999, padding: '4px 11px', cursor: enCours ? 'wait' : 'pointer', whiteSpace: 'nowrap', border: '1px solid var(--lb-accent, #C8431A)', background: plein ? 'var(--lb-accent, #C8431A)' : 'var(--lb-surface, #FFFFFF)', color: plein ? 'white' : 'var(--lb-accent, #C8431A)' }}>
      {texte}
    </button>
  )

  if (erreur && !villes) return <p style={{ color: 'var(--lb-accent, #C8431A)', fontSize: 'calc(14px * var(--lb-echelle, 1))' }}>{erreur}</p>
  if (!villes) return <p style={{ color: 'var(--lb-doux, #8C5A40)', fontSize: 'calc(14px * var(--lb-echelle, 1))' }}>{tv.chargement}</p>

  return (
    <div>
      {filtre === 'fiches' && (
        <BandeauPhotos jeton={jeton} tp={tp} changees={changees} onChangees={setChangees} onFini={recharger} />
      )}
      {modale && <ModalePhoto v={modale} tp={tp} jeton={jeton} onFermer={() => setModale(null)} onFini={() => { setMessages(m => ({ ...m, [cle(modale)]: { texte: tp.ok, ok: true } })); recharger() }} />}
      <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', alignItems: 'center', marginBottom: 12 }}>
        <label style={{ flex: '1 1 240px', display: 'flex', alignItems: 'center', gap: 8, background: 'var(--lb-surface, #FFFFFF)', border: '1px solid var(--lb-bord, #E8E0D0)', borderRadius: 999, padding: '8px 14px', color: 'var(--lb-doux, #8C5A40)' }}>
          <Icone nom="recherche" taille={16} />
          <input value={q} onChange={e => setQ(e.target.value)} placeholder={tv.rechercher} aria-label={tv.rechercherAria}
            style={{ flex: 1, minWidth: 0, border: 'none', outline: 'none', background: 'transparent', fontSize: 'calc(14px * var(--lb-echelle, 1))', color: 'var(--lb-texte, #1A1410)' }} />
        </label>
        {filtre === 'fiches' && (langues || sansLangues > 0) && (
          bouton(langues ? remplir(tv.languesEnCours, langues) : remplir(tv.languesCompleter, { n: sansLangues }), () => { void completerLangues() })
        )}
        <span style={{ fontSize: 'calc(12px * var(--lb-echelle, 1))', color: 'var(--lb-doux, #8C5A40)' }}>
          {filtre === 'sans-fiche' ? remplir(tv.sansFicheIntro, { n: villes.length }) : pluriel(visibles.length, tv.compte, locale)}
        </span>
      </div>

      <div style={{ background: 'var(--lb-surface, #FFFFFF)', border: '1px solid var(--lb-bord, #E8E0D0)', borderRadius: 'calc(14px * var(--lb-rayon, 1))' }}>
        {visibles.length === 0 && <p style={{ padding: 16, margin: 0, fontSize: 'calc(13px * var(--lb-echelle, 1))', color: 'var(--lb-doux, #8C5A40)' }}>{tv.vide}</p>}
        {visibles.map((v, i) => {
          const m = messages[cle(v)]
          return (
            <div key={cle(v)} style={{ borderTop: i ? '1px solid var(--lb-bord, #F0E8DA)' : 'none', padding: '10px 14px', opacity: enCours === cle(v) ? 0.6 : 1 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
                {filtre === 'fiches' && (
                  v.image_url
                    // eslint-disable-next-line @next/next/no-img-element
                    ? <img src={v.image_url} alt="" loading="lazy" style={{ width: 56, height: 40, borderRadius: 'calc(8px * var(--lb-rayon, 1))', objectFit: 'cover', flex: 'none', background: 'var(--lb-puce, #E9E1D2)' }} />
                    : <span style={{ width: 56, height: 40, borderRadius: 'calc(8px * var(--lb-rayon, 1))', flex: 'none', background: 'var(--lb-puce, #F2EBDD)' }} />
                )}
                <span style={{ flex: '1 1 200px', minWidth: 0 }}>
                  <a href={`/ville/${encodeURIComponent(v.ville)}`} target="_blank" rel="noreferrer" style={{ fontWeight: 700, color: 'var(--lb-texte, #1A1410)', textDecoration: 'none' }}>{v.ville}</a>
                  <span style={{ color: 'var(--lb-doux, #8C5A40)', fontSize: 'calc(13px * var(--lb-echelle, 1))' }}> · {v.pays}</span>
                  {v.statut === 'verifie' && <span style={{ fontSize: 'calc(10.5px * var(--lb-echelle, 1))', fontWeight: 700, background: 'var(--lb-puce, #F2EBDD)', color: 'var(--lb-doux, #8C5A40)', borderRadius: 999, padding: '2px 8px', marginLeft: 6 }}>{tv.verifiee}</span>}
                </span>
                <span style={{ fontSize: 'calc(12px * var(--lb-echelle, 1))', color: 'var(--lb-doux, #5C4A3E)', display: 'flex', gap: 12, flexWrap: 'wrap' }}>
                  {v.wikidata_id && <a href={`https://www.wikidata.org/wiki/${v.wikidata_id}`} target="_blank" rel="noreferrer" style={{ color: 'var(--lb-accent, #C8431A)' }}>{v.wikidata_id}</a>}
                  {v.evenements !== undefined && <span>{remplir(tv.evenements, { n: Number(v.evenements).toLocaleString(locale) })}</span>}
                  {v.population ? <span>{remplir(tv.habitants, { n: v.population.toLocaleString(locale) })}</span> : null}
                  {filtre === 'fiches' && <BadgePhoto v={v} tp={tp} nouvelle={ensembleChangees.has(cle(v))} />}
                  {filtre === 'fiches' && v.image_url && (v.image_auteur || v.image_licence) && <span>{[v.image_auteur, v.image_licence].filter(Boolean).join(' · ')}</span>}
                  {filtre === 'fiches' && <span>{v.photo ? '' : `${tv.sansPhoto} · `}{remplir(tv.langues, { n: v.langues?.length ?? 0 })}</span>}
                </span>
                <span style={{ display: 'flex', gap: 6 }}>
                  {filtre === 'sans-fiche' && bouton(tv.creer, () => lancer(v), true)}
                  {filtre === 'fiches' && ensembleChangees.has(cle(v)) && bouton(tp.mettreAJour, async () => {
                    setEnCours(cle(v))
                    const r = await fetch('/api/admin/villes-photos', { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${jeton}` }, body: JSON.stringify({ action: 'commons', villes: [{ ville: v.ville, pays: v.pays }] }) })
                      .then(x => x.json()).catch(() => null) as { resultats?: { ok: boolean }[] } | null
                    setEnCours(null)
                    const ok = !!r?.resultats?.[0]?.ok
                    setMessages(m => ({ ...m, [cle(v)]: { texte: ok ? tp.ok : tp.erreurEnvoi, ok } }))
                    if (ok) { setChangees(c => (c ?? []).filter(x => cleVille(x) !== cle(v))); recharger() }
                  }, true)}
                  {filtre === 'fiches' && <MenuPhoto v={v} tp={tp} jeton={jeton} onRemplacer={() => setModale(v)} onFini={recharger}
                    onMessage={(texte, ok) => setMessages(m => ({ ...m, [cle(v)]: { texte, ok } }))} />}
                  {filtre === 'fiches' && bouton(tv.relancer, () => lancer(v, v.wikidata_id ?? undefined))}
                  {filtre === 'a-verifier' && v.wikidata_id && bouton(remplir(tv.valider, { qid: v.wikidata_id ?? '' }), () => lancer(v, v.wikidata_id ?? undefined), true)}
                  {filtre === 'a-verifier' && bouton(tv.reessayer, () => lancer(v))}
                  {filtre !== 'sans-fiche' && bouton(tv.changer, () => changerQid(v))}
                </span>
              </div>
              {m && <p style={{ margin: '6px 0 0', fontSize: 'calc(12px * var(--lb-echelle, 1))', color: m.ok ? 'var(--lb-doux, #8C5A40)' : 'var(--lb-accent, #C8431A)' }}>{m.texte}</p>}
            </div>
          )
        })}
      </div>
      {filtre === 'a-verifier' && (
        <p style={{ fontSize: 'calc(12px * var(--lb-echelle, 1))', color: 'var(--lb-doux, #8C5A40)', marginTop: 10 }}>
          {tv.aideAVerifier}
        </p>
      )}
    </div>
  )
}
