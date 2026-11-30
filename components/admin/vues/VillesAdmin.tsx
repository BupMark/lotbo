'use client'

// Admin › Villes : fiches de ville (Wikidata, Wikipédia, Commons).
// Fiches · Sans fiche (50 villes avec le plus d'événements) · À vérifier (élément introuvable ou trop loin).
// Les actions appellent /api/admin/villes-infos directement, sans passer par GitHub.

import { useEffect, useMemo, useState } from 'react'
import { Icone } from '../../IconesEvenement'

export type FiltreVilles = 'fiches' | 'sans-fiche' | 'a-verifier'

interface Fiche {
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

const LIBELLE_STATUT: Record<string, string> = {
  enregistre: 'Fiche enregistrée',
  a_verifier: 'Trop loin des événements : mise de côté pour vérification',
  introuvable: 'Aucun élément Wikidata trouvé',
  erreur_wikidata: 'Wikidata n’a pas répondu, réessaie',
}

export default function VillesAdmin({ filtre, jeton, onCompteurs }: {
  filtre: FiltreVilles
  jeton: string
  onCompteurs: (c: Partial<Record<'fiches' | 'aVerifier' | 'sansFiche', number>>) => void
}) {
  const [villes, setVilles] = useState<Fiche[] | null>(null)
  const [erreur, setErreur] = useState<string | null>(null)
  const [q, setQ] = useState('')
  const [enCours, setEnCours] = useState<string | null>(null)
  const [messages, setMessages] = useState<Record<string, { texte: string; ok: boolean }>>({})
  const [rechargement, setRechargement] = useState(0)

  useEffect(() => {
    let annule = false
    fetch(`/api/admin/villes-infos?vue=${filtre}`, { headers: { Authorization: `Bearer ${jeton}` } })
      .then(r => r.json())
      .then((d: { villes?: Fiche[]; compteurs?: { fiches: number; aVerifier: number }; error?: string }) => {
        if (annule) return
        if (!d.villes) { setErreur(d.error ?? 'Chargement impossible'); return }
        setVilles(d.villes)
        setErreur(null)
        if (d.compteurs) onCompteurs(d.compteurs)
        if (filtre === 'sans-fiche') onCompteurs({ sansFiche: d.villes.length })
      })
      .catch(() => { if (!annule) setErreur('Chargement impossible') })
    return () => { annule = true }
  }, [filtre, jeton, onCompteurs, rechargement])

  const cle = (v: Fiche) => `${v.ville}|${v.pays}`

  const lancer = async (v: Fiche, qid?: string) => {
    setEnCours(cle(v))
    setMessages(m => ({ ...m, [cle(v)]: { texte: 'Recherche sur Wikidata…', ok: true } }))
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
      const details = [r.qid, r.km !== null && r.km !== undefined ? `${r.km} km` : null, r.population ? `${r.population.toLocaleString('fr-FR')} hab.` : null].filter(Boolean).join(' · ')
      setMessages(m => ({ ...m, [cle(v)]: { texte: `${LIBELLE_STATUT[r.statut] ?? r.statut}${details ? ` (${details})` : ''}`, ok } }))
      if (ok) setTimeout(() => setRechargement(n => n + 1), 1200)
    } catch {
      setMessages(m => ({ ...m, [cle(v)]: { texte: 'Échec de la demande, réessaie.', ok: false } }))
    }
    setEnCours(null)
  }

  const changerQid = (v: Fiche) => {
    const saisie = window.prompt(`Élément Wikidata à utiliser pour ${v.ville} (${v.pays}) — par exemple Q216912 :`, v.wikidata_id ?? '')
    if (!saisie) return
    const qid = saisie.trim().toUpperCase()
    if (!/^Q\d+$/.test(qid)) { window.alert('Le format attendu est Q suivi de chiffres, par exemple Q216912.'); return }
    void lancer(v, qid)
  }

  const visibles = useMemo(() => {
    const t = q.trim().toLowerCase()
    return (villes ?? []).filter(v => !t || v.ville.toLowerCase().includes(t) || v.pays.toLowerCase().includes(t))
  }, [villes, q])

  const bouton = (texte: string, onClick: () => void, plein = false) => (
    <button type="button" onClick={onClick} disabled={enCours !== null}
      style={{ fontSize: 12, fontWeight: 700, borderRadius: 999, padding: '4px 11px', cursor: enCours ? 'wait' : 'pointer', whiteSpace: 'nowrap', border: '1px solid #C8431A', background: plein ? '#C8431A' : 'white', color: plein ? 'white' : '#C8431A' }}>
      {texte}
    </button>
  )

  if (erreur && !villes) return <p style={{ color: '#C8431A', fontSize: 14 }}>{erreur}</p>
  if (!villes) return <p style={{ color: '#8C5A40', fontSize: 14 }}>Chargement des villes…</p>

  return (
    <div>
      <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', alignItems: 'center', marginBottom: 12 }}>
        <label style={{ flex: '1 1 240px', display: 'flex', alignItems: 'center', gap: 8, background: 'white', border: '1px solid #E8E0D0', borderRadius: 999, padding: '8px 14px', color: '#8C5A40' }}>
          <Icone nom="recherche" taille={16} />
          <input value={q} onChange={e => setQ(e.target.value)} placeholder="Ville ou pays…" aria-label="Rechercher une ville"
            style={{ flex: 1, minWidth: 0, border: 'none', outline: 'none', background: 'transparent', fontSize: 14, color: '#1A1410' }} />
        </label>
        <span style={{ fontSize: 12, color: '#8C5A40' }}>
          {filtre === 'sans-fiche' ? `Les ${villes.length} villes sans fiche qui ont le plus d'événements` : `${visibles.length.toLocaleString('fr-FR')} ville${visibles.length > 1 ? 's' : ''}`}
        </span>
      </div>

      <div style={{ background: 'white', border: '1px solid #E8E0D0', borderRadius: 14 }}>
        {visibles.length === 0 && <p style={{ padding: 16, margin: 0, fontSize: 13, color: '#8C5A40' }}>Aucune ville ici.</p>}
        {visibles.map((v, i) => {
          const m = messages[cle(v)]
          return (
            <div key={cle(v)} style={{ borderTop: i ? '1px solid #F0E8DA' : 'none', padding: '10px 14px', opacity: enCours === cle(v) ? 0.6 : 1 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
                <span style={{ flex: '1 1 200px', minWidth: 0 }}>
                  <a href={`/ville/${encodeURIComponent(v.ville)}`} target="_blank" rel="noreferrer" style={{ fontWeight: 700, color: '#1A1410', textDecoration: 'none' }}>{v.ville}</a>
                  <span style={{ color: '#8C5A40', fontSize: 13 }}> · {v.pays}</span>
                  {v.statut === 'verifie' && <span style={{ fontSize: 10.5, fontWeight: 700, background: '#F2EBDD', color: '#8C5A40', borderRadius: 999, padding: '2px 8px', marginLeft: 6 }}>vérifiée</span>}
                </span>
                <span style={{ fontSize: 12, color: '#5C4A3E', display: 'flex', gap: 12, flexWrap: 'wrap' }}>
                  {v.wikidata_id && <a href={`https://www.wikidata.org/wiki/${v.wikidata_id}`} target="_blank" rel="noreferrer" style={{ color: '#C8431A' }}>{v.wikidata_id}</a>}
                  {v.evenements !== undefined && <span>{Number(v.evenements).toLocaleString('fr-FR')} événements</span>}
                  {v.population ? <span>{v.population.toLocaleString('fr-FR')} hab.</span> : null}
                  {filtre === 'fiches' && <span>{v.photo ? 'photo' : 'sans photo'} · {v.langues?.length ?? 0}/5 langues</span>}
                </span>
                <span style={{ display: 'flex', gap: 6 }}>
                  {filtre === 'sans-fiche' && bouton('Créer la fiche', () => lancer(v), true)}
                  {filtre === 'fiches' && bouton('Relancer', () => lancer(v, v.wikidata_id ?? undefined))}
                  {filtre === 'a-verifier' && v.wikidata_id && bouton(`Valider ${v.wikidata_id}`, () => lancer(v, v.wikidata_id ?? undefined), true)}
                  {filtre === 'a-verifier' && bouton('Réessayer', () => lancer(v))}
                  {filtre !== 'sans-fiche' && bouton('Changer Q…', () => changerQid(v))}
                </span>
              </div>
              {m && <p style={{ margin: '6px 0 0', fontSize: 12, color: m.ok ? '#8C5A40' : '#C8431A' }}>{m.texte}</p>}
            </div>
          )
        })}
      </div>
      {filtre === 'a-verifier' && (
        <p style={{ fontSize: 12, color: '#8C5A40', marginTop: 10 }}>
          « Valider » force l&apos;élément proposé même s&apos;il est loin des événements. « Changer Q… » impose un autre élément Wikidata.
        </p>
      )}
    </div>
  )
}
