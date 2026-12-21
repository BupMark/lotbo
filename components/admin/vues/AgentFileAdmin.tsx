'use client'

// Admin › Agent de collecte › Prêts / À compléter / Doublons / Échecs / Publiés.
// Liste à gauche (sélection pour la publication en lot), fiche ouverte à droite.
// Règles : l'affiche source n'est jamais publiée ; seules les fiches « Prêtes » se publient.

import { useCallback, useEffect, useRef, useState, type CSSProperties } from 'react'
import { supabase } from '../../../lib/supabase'
import { EVENT_TYPES } from '../../../lib/typesEvenement'
import { type TextesAdmin, remplir } from '../../../lib/textesAdmin'

export type VueAgent = 'pret' | 'a_completer' | 'doublon' | 'echec' | 'publie'

interface FicheUI {
  id: string
  depot_id: string
  statut: string
  titre: string | null
  description: string | null
  date_debut: string | null
  date_fin: string | null
  heure_debut: string | null
  lieu: string | null
  ville: string | null
  pays: string | null
  prix: string | null
  lien: string | null
  organisateur: string | null
  categorie: string | null
  source_nom: string | null
  image_url: string | null
  champs_sources: Record<string, { origine: string }>
  champs_manquants: string[]
  similarite: number | null
  evenement_id: string | null
  depot_type: string | null
  depot_nom: string | null
  affiche_disponible: boolean
  existant: { id: string; titre: string; date: string | null; ville: string | null; lieu: string | null } | null
}
interface Echec { id: string; type: string; nom: string | null; raison: string | null; cree_le: string; reessayable: boolean }
interface PhotoUnsplash { url: string; thumb: string; author: string }

type Brouillon = Record<string, string>
const CHAMPS_TEXTE = ['titre', 'description', 'date_debut', 'date_fin', 'heure_debut', 'lieu', 'ville', 'pays', 'prix', 'lien', 'organisateur', 'categorie', 'source_nom'] as const

const COULEUR_ORIGINE: Record<string, { fond: string; bord: string }> = {
  ia: { fond: '#FBF0C9', bord: '#E3C56A' },
  geocodage: { fond: '#EEF3E6', bord: '#B9CFA0' },
  admin: { fond: '#E8EEF7', bord: '#A9BEDC' },
}

const st = {
  champ: { width: '100%', minHeight: 40, borderRadius: 'calc(8px * var(--lb-rayon, 1))', border: '1px solid var(--lb-bord, #E2D6C4)', padding: '8px 10px', fontSize: 'calc(14px * var(--lb-echelle, 1))', background: 'var(--lb-surface, #fff)', color: 'var(--lb-texte, #1A1410)' } as CSSProperties,
  etiquette: { display: 'block', fontSize: 'calc(12px * var(--lb-echelle, 1))', color: 'var(--lb-doux, #8C5A40)', marginBottom: 3 } as CSSProperties,
  bouton: { minHeight: 40, padding: '0 16px', borderRadius: 999, border: '1px solid #C8B9A6', background: 'var(--lb-surface, #fff)', color: 'var(--lb-texte, #1A1410)', fontSize: 'calc(13px * var(--lb-echelle, 1))', fontWeight: 600, cursor: 'pointer' } as CSSProperties,
  primaire: { minHeight: 40, padding: '0 18px', borderRadius: 999, border: 'none', background: 'var(--lb-accent, #C8431A)', color: '#fff', fontSize: 'calc(13px * var(--lb-echelle, 1))', fontWeight: 700, cursor: 'pointer' } as CSSProperties,
  pastille: { border: '1px solid #C8B9A6', borderRadius: 999, padding: '6px 12px', fontSize: 'calc(12px * var(--lb-echelle, 1))', background: 'var(--lb-surface, #fff)', cursor: 'pointer', minHeight: 36 } as CSSProperties,
}

function brouillonDe(f: FicheUI): Brouillon {
  const b: Brouillon = {}
  for (const c of CHAMPS_TEXTE) b[c] = (f[c] as string | null) ?? ''
  return b
}

export default function AgentFileAdmin({ jeton, ta, locale, vue }: { jeton: string; ta: TextesAdmin; locale: string; vue: VueAgent }) {
  const t = ta.agent
  const tf = t.file
  const [fiches, setFiches] = useState<FicheUI[] | null>(null)
  const [echecs, setEchecs] = useState<Echec[] | null>(null)
  const [ouverte, setOuverte] = useState<string | null>(null)
  const [brouillon, setBrouillon] = useState<Brouillon>({})
  const [selection, setSelection] = useState<Set<string>>(new Set())
  const [message, setMessage] = useState<string | null>(null)
  const [occupe, setOccupe] = useState(false)
  const [photos, setPhotos] = useState<PhotoUnsplash[]>([])
  const entreeImage = useRef<HTMLInputElement>(null)

  const entetes = useCallback((): Record<string, string> => ({ 'Content-Type': 'application/json', Authorization: `Bearer ${jeton}` }), [jeton])
  const fiche = fiches?.find(f => f.id === ouverte) ?? null

  const charger = useCallback(async () => {
    const res = await fetch(`/api/admin/collecte/fiches?vue=${vue}`, { headers: entetes() })
    if (!res.ok) return
    const d: { fiches?: FicheUI[]; echecs?: Echec[] } = await res.json()
    setFiches(d.fiches ?? null)
    setEchecs(d.echecs ?? null)
  }, [vue, entetes])

  useEffect(() => {
    const premier = setTimeout(charger, 0)
    return () => clearTimeout(premier)
  }, [charger])

  const ouvrir = (f: FicheUI) => {
    setOuverte(f.id)
    setBrouillon(brouillonDe(f))
    setMessage(null)
    setPhotos([])
    if (!f.image_url && f.statut !== 'publie') {
      const q = encodeURIComponent((f.titre ?? '').slice(0, 40))
      const cat = encodeURIComponent(f.categorie ?? '')
      fetch(`/api/unsplash?q=${q}&categorie=${cat}&count=3`, { headers: entetes() })
        .then(r => r.json()).then((d: { photos?: PhotoUnsplash[] }) => setPhotos(d.photos ?? [])).catch(() => setPhotos([]))
    }
  }

  const envoyer = async (corps: Record<string, unknown>): Promise<boolean> => {
    if (!fiche) return false
    setOccupe(true)
    const res = await fetch(`/api/admin/collecte/fiches/${fiche.id}`, { method: 'PATCH', headers: entetes(), body: JSON.stringify(corps) })
    setOccupe(false)
    if (!res.ok) { setMessage(t.erreur); return false }
    await charger()
    return true
  }

  const champsModifies = (): Record<string, string> => {
    if (!fiche) return {}
    const origine = brouillonDe(fiche)
    const modifies: Record<string, string> = {}
    for (const c of CHAMPS_TEXTE) if (brouillon[c] !== origine[c]) modifies[c] = brouillon[c]
    return modifies
  }

  const enregistrer = async () => { if (await envoyer({ champs: champsModifies() })) setMessage(tf.enregistre) }
  const choisirImage = async (url: string | null) => { await envoyer({ champs: { image_url: url ?? '' } }) }

  const publier = async (ids: string[]) => {
    if (!ids.length) return
    if (fiche && ids.includes(fiche.id)) {
      const modifies = champsModifies()
      if (Object.keys(modifies).length && !(await envoyer({ champs: modifies }))) return
    }
    setOccupe(true)
    const res = await fetch('/api/admin/collecte/publier', { method: 'POST', headers: entetes(), body: JSON.stringify({ ids }) })
    setOccupe(false)
    if (!res.ok) { setMessage(t.erreur); return }
    const d: { resultats: { ok: boolean; evenementId?: string }[] } = await res.json()
    // Annonce unique et push, comme pour une approbation (le serveur refuse une 2e annonce)
    for (const r of d.resultats) {
      if (!r.ok || !r.evenementId) continue
      fetch('/api/notify-abonnes', { method: 'POST', headers: entetes(), body: JSON.stringify({ id: r.evenementId }) }).catch(() => {})
    }
    const echoues = d.resultats.filter(r => !r.ok).length
    setMessage(echoues ? remplir(tf.erreurPublication, { n: echoues }) : tf.publie)
    setSelection(new Set())
    setOuverte(null)
    await charger()
  }

  const envoyerMonImage = async (f: File) => {
    const ext = (f.name.split('.').pop() ?? 'jpg').toLowerCase().replace(/[^a-z0-9]/g, '') || 'jpg'
    const nom = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}.${ext}`
    const { data, error } = await supabase.storage.from('evenements').upload(nom, f, { contentType: f.type })
    if (error || !data) { setMessage(t.erreur); return }
    await choisirImage(supabase.storage.from('evenements').getPublicUrl(data.path).data.publicUrl)
  }

  const voirAffiche = async () => {
    if (!fiche) return
    const res = await fetch(`/api/admin/collecte/affiche/${fiche.depot_id}`, { headers: entetes() })
    if (!res.ok) { setMessage(t.erreur); return }
    const { url }: { url: string } = await res.json()
    window.open(url, '_blank', 'noopener,noreferrer')
  }

  const reessayer = async (id: string) => {
    const res = await fetch(`/api/admin/collecte/depots/${id}/reessayer`, { method: 'POST', headers: entetes() })
    setMessage(res.ok ? tf.relance : t.erreur)
    await charger()
  }

  // ── Échecs ─────────────────────────────────────────────────────────────
  if (vue === 'echec') {
    return (
      <div style={{ background: 'var(--lb-surface, #fff)', border: '1px solid var(--lb-bord, #E2D6C4)', borderRadius: 'calc(12px * var(--lb-rayon, 1))', overflow: 'hidden' }}>
        {message && <p style={{ margin: 0, padding: '10px 14px', fontSize: 'calc(13px * var(--lb-echelle, 1))', color: 'var(--lb-doux, #5C4A3E)' }}>{message}</p>}
        {echecs?.length === 0 && <p style={{ padding: 14, margin: 0, color: 'var(--lb-doux, #8C5A40)' }}>{tf.aucune}</p>}
        {(echecs ?? []).map(e => (
          <div key={e.id} style={{ display: 'flex', gap: 10, alignItems: 'center', padding: '10px 14px', borderTop: '1px solid var(--lb-bord, #F3ECE0)', flexWrap: 'wrap' }}>
            <span style={{ fontSize: 'calc(12px * var(--lb-echelle, 1))', color: 'var(--lb-doux, #8C5A40)', minWidth: 48 }}>{(t.types as Record<string, string>)[e.type] ?? e.type}</span>
            <span style={{ flex: 1, minWidth: 160 }}>{e.nom ?? '—'}</span>
            <span style={{ fontSize: 'calc(12px * var(--lb-echelle, 1))', color: 'var(--lb-doux, #8A1F1F)' }}>{e.raison ? (t.raisons as Record<string, string>)[e.raison] ?? e.raison : ''}</span>
            {e.reessayable
              ? <button type="button" style={st.bouton} onClick={() => reessayer(e.id)}>{tf.reessayer}</button>
              : <span style={{ fontSize: 'calc(12px * var(--lb-echelle, 1))', color: 'var(--lb-doux, #8C5A40)', width: '100%' }}>{tf.nonReessayable}</span>}
          </div>
        ))}
      </div>
    )
  }

  // ── Fiches ─────────────────────────────────────────────────────────────
  const pretes = (fiches ?? []).filter(f => f.statut === 'pret')
  const tousCoches = pretes.length > 0 && pretes.every(f => selection.has(f.id))
  const basculer = (id: string) => setSelection(s => { const n = new Set(s); if (n.has(id)) n.delete(id); else n.add(id); return n })
  const origine = (c: string) => fiche?.champs_sources[c]?.origine
  const styleChamp = (c: string): CSSProperties => {
    const couleur = COULEUR_ORIGINE[origine(c) ?? '']
    return couleur ? { ...st.champ, background: couleur.fond, borderColor: couleur.bord } : st.champ
  }
  const libelleManquant = (c: string) => (tf.manquants as Record<string, string>)[c] ?? c
  const dateCourte = (iso: string | null) => iso
    ? new Intl.DateTimeFormat(locale === 'fr-HT' ? 'fr-FR' : locale, { weekday: 'short', day: 'numeric', month: 'short' }).format(new Date(`${iso}T12:00:00`))
    : '—'

  const champ = (c: typeof CHAMPS_TEXTE[number], type: 'text' | 'date' | 'time' | 'url' = 'text') => (
    <div>
      <label style={st.etiquette} htmlFor={`fiche-${c}`}>{(tf.champs as Record<string, string>)[c]}</label>
      <input id={`fiche-${c}`} type={type} value={brouillon[c] ?? ''} onChange={e => setBrouillon(b => ({ ...b, [c]: e.target.value }))} style={styleChamp(c)} />
    </div>
  )

  return (
    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(300px, 1fr))', gap: 16, alignItems: 'start' }}>
      {/* Liste */}
      <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
        {vue === 'pret' && pretes.length > 0 && (
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
            <label style={{ display: 'flex', gap: 8, alignItems: 'center', fontSize: 'calc(13px * var(--lb-echelle, 1))', minHeight: 40 }}>
              <input type="checkbox" checked={tousCoches} onChange={() => setSelection(tousCoches ? new Set() : new Set(pretes.map(f => f.id)))} style={{ width: 18, height: 18 }} />
              {remplir(tf.tout, { n: pretes.length })}
            </label>
            <button type="button" style={st.primaire} disabled={occupe || selection.size === 0} onClick={() => publier([...selection])}>
              {remplir(tf.publierSelection, { n: selection.size })}
            </button>
          </div>
        )}
        {fiches?.length === 0 && <p style={{ color: 'var(--lb-doux, #8C5A40)', margin: 0 }}>{tf.aucune}</p>}
        {(fiches ?? []).map(f => (
          <div key={f.id} onClick={() => ouvrir(f)} role="button" tabIndex={0} onKeyDown={e => { if (e.key === 'Enter') ouvrir(f) }}
            style={{ background: 'var(--lb-surface, #fff)', border: f.id === ouverte ? '2px solid var(--lb-accent, #C8431A)' : '1px solid var(--lb-bord, #E2D6C4)', borderRadius: 'calc(10px * var(--lb-rayon, 1))', padding: '10px 12px', cursor: 'pointer', display: 'flex', gap: 10 }}>
            {vue === 'pret' && (
              <input type="checkbox" checked={selection.has(f.id)} onClick={e => e.stopPropagation()} onChange={() => basculer(f.id)} style={{ width: 18, height: 18, marginTop: 2 }} aria-label={f.titre ?? ''} />
            )}
            <div style={{ minWidth: 0 }}>
              <div style={{ fontWeight: 600, fontSize: 'calc(14px * var(--lb-echelle, 1))', color: 'var(--lb-texte, #1A1410)' }}>{f.titre ?? tf.sansTitre}</div>
              <div style={{ fontSize: 'calc(12px * var(--lb-echelle, 1))', color: 'var(--lb-doux, #8C5A40)' }}>
                {[dateCourte(f.date_debut), f.ville, f.depot_nom ?? (t.types as Record<string, string>)[f.depot_type ?? ''] ?? ''].filter(Boolean).join(' · ')}
              </div>
              {vue === 'a_completer' && f.champs_manquants.length > 0 && (
                <div style={{ fontSize: 'calc(12px * var(--lb-echelle, 1))', color: 'var(--lb-alerte, #9A3412)', marginTop: 2 }}>{remplir(tf.aCompleter, { champs: f.champs_manquants.map(libelleManquant).join(', ') })}</div>
              )}
            </div>
          </div>
        ))}
      </div>

      {/* Fiche ouverte */}
      <div style={{ background: 'var(--lb-surface, #fff)', border: '1px solid var(--lb-bord, #E2D6C4)', borderRadius: 'calc(12px * var(--lb-rayon, 1))', padding: 14 }}>
        {!fiche && <p style={{ margin: 0, color: 'var(--lb-doux, #8C5A40)' }}>{tf.choisir}</p>}
        {fiche && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
            {fiche.champs_manquants.includes('verification_deces') && (
              <div style={{ background: 'var(--lb-puce, #F4ECCF)', border: '1px solid #E3C56A', borderRadius: 'calc(10px * var(--lb-rayon, 1))', padding: 10, fontSize: 'calc(13px * var(--lb-echelle, 1))', color: 'var(--lb-doux, #6B5410)' }}>
                {tf.decesAvert}{' '}
                <button type="button" style={{ ...st.bouton, minHeight: 32, marginTop: 6 }} onClick={() => envoyer({ action: 'deces_verifie' })}>{tf.decesVerifie}</button>
              </div>
            )}
            {fiche.statut === 'doublon' && fiche.existant && (
              <div style={{ background: 'var(--lb-fond, #F7F2E8)', border: '1px solid var(--lb-bord, #E2D6C4)', borderRadius: 'calc(10px * var(--lb-rayon, 1))', padding: 10, fontSize: 'calc(13px * var(--lb-echelle, 1))' }}>
                <div style={{ fontWeight: 600 }}>{remplir(tf.doublonTitre, { similarite: fiche.similarite ?? '—' })}</div>
                <div style={{ color: 'var(--lb-doux, #5C4A3E)', margin: '4px 0 8px' }}>{fiche.existant.titre} · {dateCourte(fiche.existant.date)} · {fiche.existant.lieu ?? fiche.existant.ville ?? ''}</div>
                <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                  <a href={`/evenement/${fiche.existant.id}`} target="_blank" rel="noopener noreferrer" style={{ ...st.bouton, display: 'inline-flex', alignItems: 'center', textDecoration: 'none' }}>{tf.voirExistant}</a>
                  <button type="button" style={st.bouton} onClick={() => envoyer({ action: 'pas_doublon' })}>{tf.pasDoublon}</button>
                </div>
              </div>
            )}

            {/* Image */}
            {fiche.statut !== 'publie' && (
              <div style={{ background: 'var(--lb-fond, #F7F2E8)', border: '1px solid var(--lb-bord, #E2D6C4)', borderRadius: 'calc(12px * var(--lb-rayon, 1))', padding: 12 }}>
                <div style={{ fontWeight: 600, fontSize: 'calc(13px * var(--lb-echelle, 1))' }}>{tf.image.titre}</div>
                <div style={{ fontSize: 'calc(12px * var(--lb-echelle, 1))', color: 'var(--lb-doux, #8C5A40)', marginBottom: 8 }}>{tf.image.note}</div>
                {fiche.image_url ? (
                  <img src={fiche.image_url} alt="" style={{ width: '100%', maxHeight: 180, objectFit: 'cover', borderRadius: 'calc(10px * var(--lb-rayon, 1))', marginBottom: 8 }} />
                ) : photos.length > 0 && (
                  <>
                    <div style={{ fontSize: 'calc(11px * var(--lb-echelle, 1))', color: 'var(--lb-doux, #8C5A40)', marginBottom: 6 }}>{tf.image.suggestions}</div>
                    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 8, marginBottom: 8 }}>
                      {photos.map(p => (
                        <button key={p.url} type="button" onClick={() => choisirImage(p.url)} style={{ padding: 0, border: '2px solid transparent', borderRadius: 'calc(10px * var(--lb-rayon, 1))', overflow: 'hidden', cursor: 'pointer', aspectRatio: '4 / 3' }}>
                          <img src={p.thumb} alt={p.author} style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
                        </button>
                      ))}
                    </div>
                  </>
                )}
                <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                  <button type="button" style={st.pastille} onClick={() => entreeImage.current?.click()}>{tf.image.mienne}</button>
                  <button type="button" style={st.pastille} onClick={() => choisirImage(null)}>{tf.image.sans}</button>
                  {fiche.affiche_disponible && <button type="button" style={{ ...st.pastille, color: 'var(--lb-doux, #8C5A40)' }} onClick={voirAffiche}>{tf.image.affiche}</button>}
                </div>
                <input ref={entreeImage} type="file" accept="image/jpeg,image/png,image/webp" hidden onChange={e => { const f = e.target.files?.[0]; if (f) envoyerMonImage(f); e.target.value = '' }} />
              </div>
            )}

            {/* Champs */}
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: 10 }}>
              {champ('titre')}
              <div>
                <label style={st.etiquette} htmlFor="fiche-categorie">{tf.champs.categorie}</label>
                <select id="fiche-categorie" value={brouillon.categorie ?? ''} onChange={e => setBrouillon(b => ({ ...b, categorie: e.target.value }))} style={styleChamp('categorie')}>
                  <option value="">—</option>
                  {EVENT_TYPES.map(et => <option key={et.id} value={et.nom}>{et.nom}</option>)}
                </select>
              </div>
              {champ('date_debut', 'date')}
              {champ('date_fin', 'date')}
              {champ('heure_debut', 'time')}
              {champ('lieu')}
              {champ('ville')}
              {champ('pays')}
              <div>
                <label style={st.etiquette} htmlFor="fiche-prix">{tf.champs.prix}</label>
                <select id="fiche-prix" value={brouillon.prix ?? ''} onChange={e => setBrouillon(b => ({ ...b, prix: e.target.value }))} style={styleChamp('prix')}>
                  <option value="">—</option>
                  <option value="gratuit">{tf.gratuit}</option>
                  <option value="payant">{tf.payant}</option>
                </select>
              </div>
              {champ('organisateur')}
              {champ('lien', 'url')}
              {champ('source_nom')}
            </div>
            <div>
              <label style={st.etiquette} htmlFor="fiche-description">{tf.champs.description}</label>
              <textarea id="fiche-description" rows={4} value={brouillon.description ?? ''} onChange={e => setBrouillon(b => ({ ...b, description: e.target.value }))} style={{ ...styleChamp('description'), resize: 'vertical' }} />
            </div>
            <p style={{ fontSize: 'calc(12px * var(--lb-echelle, 1))', color: 'var(--lb-doux, #5C4A3E)', margin: 0 }}>
              {remplir(tf.mention, { mention: brouillon.source_nom ? `Source : ${brouillon.source_nom} · importé par l'équipe LOTBO` : "Importé par l'équipe LOTBO" })}
            </p>
            <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap', fontSize: 'calc(11px * var(--lb-echelle, 1))', color: 'var(--lb-doux, #5C4A3E)' }}>
              <span><span style={{ display: 'inline-block', width: 10, height: 10, border: '1px solid #C8B9A6', background: 'var(--lb-surface, #fff)', marginRight: 4 }} />{tf.origines.source}</span>
              {(['ia', 'geocodage', 'admin'] as const).map(o => (
                <span key={o}><span style={{ display: 'inline-block', width: 10, height: 10, background: COULEUR_ORIGINE[o].fond, border: `1px solid ${COULEUR_ORIGINE[o].bord}`, marginRight: 4 }} />{tf.origines[o]}</span>
              ))}
            </div>
            {fiche.champs_manquants.filter(c => c !== 'verification_deces').length > 0 && (
              <p style={{ fontSize: 'calc(13px * var(--lb-echelle, 1))', color: 'var(--lb-alerte, #9A3412)', margin: 0 }}>{remplir(tf.aCompleter, { champs: fiche.champs_manquants.filter(c => c !== 'verification_deces').map(libelleManquant).join(', ') })}</p>
            )}
            {message && <p role="status" style={{ fontSize: 'calc(13px * var(--lb-echelle, 1))', color: 'var(--lb-doux, #5C4A3E)', margin: 0 }}>{message}</p>}

            {fiche.statut === 'publie' ? (
              fiche.evenement_id && <a href={`/evenement/${fiche.evenement_id}`} target="_blank" rel="noopener noreferrer" style={{ ...st.primaire, display: 'inline-flex', alignItems: 'center', textDecoration: 'none', alignSelf: 'flex-end' }}>{tf.voirEvenement}</a>
            ) : (
              <div style={{ display: 'flex', gap: 8, justifyContent: 'flex-end', flexWrap: 'wrap' }}>
                <button type="button" style={st.bouton} disabled={occupe} onClick={() => envoyer({ action: 'ecarter' }).then(ok => { if (ok) setOuverte(null) })}>{tf.ecarter}</button>
                <button type="button" style={st.bouton} disabled={occupe} onClick={enregistrer}>{tf.enregistrer}</button>
                {fiche.statut === 'pret' && <button type="button" style={st.primaire} disabled={occupe} onClick={() => publier([fiche.id])}>{tf.publier}</button>}
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  )
}
