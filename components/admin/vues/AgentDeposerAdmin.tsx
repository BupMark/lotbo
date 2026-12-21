'use client'

// Admin › Agent de collecte › Déposer : fichiers (glisser, coller, choisir), liens et textes.
// Tout est traité automatiquement côté serveur ; cette vue montre le flux des derniers dépôts.

import { useCallback, useEffect, useRef, useState, type ClipboardEvent, type DragEvent } from 'react'
import { supabase } from '../../../lib/supabase'
import { type TextesAdmin, pluriel } from '../../../lib/textesAdmin'

type StatutDepot = 'en_attente' | 'en_cours' | 'traite' | 'echec' | 'suspendu' | 'a_transferer'
type TypeDepot = 'image' | 'pdf' | 'lien' | 'texte'

interface Depot {
  id: string
  type: TypeDepot
  fichier_nom: string | null
  url: string | null
  domaine: string | null
  statut: StatutDepot
  raison: string | null
  nb_evenements: number
  cree_le: string
}

const MIMES = ['image/jpeg', 'image/png', 'image/webp', 'image/heic', 'application/pdf']
const TAILLE_MAX = 15 * 1024 * 1024
const RAFRAICHIR_MS = 8000

const COULEURS: Record<StatutDepot, { fond: string; texte: string }> = {
  en_attente: { fond: '#EFE6D8', texte: '#5C4A3E' },
  en_cours: { fond: '#FBE3D6', texte: '#9A3412' },
  traite: { fond: '#E6EFE0', texte: '#3B5B23' },
  echec: { fond: '#F7DADA', texte: '#8A1F1F' },
  suspendu: { fond: '#F4ECCF', texte: '#6B5410' },
  a_transferer: { fond: '#E8E0F0', texte: '#4B3A6B' },
}

export default function AgentDeposerAdmin({ jeton, ta, locale }: { jeton: string; ta: TextesAdmin; locale: string }) {
  const t = ta.agent
  const [depots, setDepots] = useState<Depot[] | null>(null)
  const [envois, setEnvois] = useState(0)
  const [erreur, setErreur] = useState<string | null>(null)
  const [lien, setLien] = useState('')
  const [texte, setTexte] = useState('')
  const [survol, setSurvol] = useState(false)
  const entreeFichiers = useRef<HTMLInputElement>(null)

  const entetes = useCallback((): Record<string, string> => ({ 'Content-Type': 'application/json', Authorization: `Bearer ${jeton}` }), [jeton])

  const charger = useCallback(async () => {
    const res = await fetch('/api/admin/collecte/depots', { headers: entetes() })
    if (res.ok) {
      const donnees: { depots: Depot[] } = await res.json()
      setDepots(donnees.depots)
    }
  }, [entetes])

  useEffect(() => {
    const premier = setTimeout(charger, 0)
    const minuterie = setInterval(charger, RAFRAICHIR_MS)
    return () => { clearTimeout(premier); clearInterval(minuterie) }
  }, [charger])

  const creerDepot = async (corps: Record<string, string>): Promise<boolean> => {
    const res = await fetch('/api/admin/collecte/depots', { method: 'POST', headers: entetes(), body: JSON.stringify(corps) })
    return res.ok
  }

  const envoyerFichiers = async (fichiers: File[]) => {
    setErreur(null)
    for (const f of fichiers) {
      if (!MIMES.includes(f.type)) { setErreur(`${f.name} : ${t.erreurType}`); continue }
      if (f.size > TAILLE_MAX) { setErreur(`${f.name} : ${t.erreurTaille}`); continue }
      setEnvois(n => n + 1)
      try {
        const res = await fetch('/api/admin/collecte/televersement', {
          method: 'POST', headers: entetes(), body: JSON.stringify({ mime: f.type, taille: f.size }),
        })
        if (!res.ok) throw new Error('url')
        const { chemin, token }: { chemin: string; token: string } = await res.json()
        const { error } = await supabase.storage.from('collecte').uploadToSignedUrl(chemin, token, f, { contentType: f.type })
        if (error) throw new Error('envoi')
        if (!(await creerDepot({ type: 'fichier', chemin, mime: f.type, nom: f.name }))) throw new Error('depot')
      } catch {
        setErreur(`${f.name} : ${t.erreur}`)
      } finally {
        setEnvois(n => n - 1)
      }
    }
    charger()
  }

  const surDepot = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault()
    setSurvol(false)
    envoyerFichiers(Array.from(e.dataTransfer.files))
  }
  const surCollage = (e: ClipboardEvent<HTMLDivElement>) => {
    const fichiers = Array.from(e.clipboardData.files)
    if (fichiers.length) { e.preventDefault(); envoyerFichiers(fichiers) }
  }

  const ajouterLien = async () => {
    if (!lien.trim()) return
    setErreur(null)
    if (await creerDepot({ type: 'lien', url: lien.trim() })) { setLien(''); charger() } else setErreur(t.erreur)
  }
  const ajouterTexte = async () => {
    if (!texte.trim()) return
    setErreur(null)
    if (await creerDepot({ type: 'texte', texte: texte.trim() })) { setTexte(''); charger() } else setErreur(t.erreur)
  }

  const champ = { width: '100%', minHeight: 44, borderRadius: 'calc(10px * var(--lb-rayon, 1))', border: '1px solid var(--lb-bord, #E2D6C4)', padding: '10px 12px', fontSize: 'calc(14px * var(--lb-echelle, 1))', background: 'var(--lb-surface, #fff)', color: 'var(--lb-texte, #1A1410)' } as const
  const bouton = { minHeight: 44, padding: '0 16px', borderRadius: 999, border: 'none', background: 'var(--lb-accent, #C8431A)', color: '#fff', fontWeight: 700, fontSize: 'calc(14px * var(--lb-echelle, 1))', cursor: 'pointer' } as const

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
      <p style={{ color: 'var(--lb-doux, #5C4A3E)', fontSize: 'calc(14px * var(--lb-echelle, 1))', margin: 0 }}>{t.intro}</p>

      <div
        onDragOver={e => { e.preventDefault(); setSurvol(true) }}
        onDragLeave={() => setSurvol(false)}
        onDrop={surDepot}
        onPaste={surCollage}
        tabIndex={0}
        style={{
          border: `2px dashed ${survol ? 'var(--lb-accent, #C8431A)' : 'var(--lb-bord, #D8C8B2)'}`, borderRadius: 'calc(16px * var(--lb-rayon, 1))', padding: '28px 16px',
          background: survol ? 'var(--lb-puce, #FBE3D6)' : 'var(--lb-puce, #FFFDF8)', textAlign: 'center', outline: 'none',
        }}>
        <p style={{ margin: '0 0 12px', fontWeight: 600, color: 'var(--lb-texte, #1A1410)' }}>{t.zoneFichiers}</p>
        <button type="button" style={bouton} onClick={() => entreeFichiers.current?.click()}>{t.choisir}</button>
        <input ref={entreeFichiers} type="file" multiple accept={MIMES.join(',')} hidden
          onChange={e => { envoyerFichiers(Array.from(e.target.files ?? [])); e.target.value = '' }} />
        {envois > 0 && <p style={{ margin: '12px 0 0', color: 'var(--lb-alerte, #9A3412)', fontSize: 'calc(13px * var(--lb-echelle, 1))' }}>{t.envoi} ({envois})</p>}
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))', gap: 12 }}>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
          <label style={{ fontSize: 'calc(13px * var(--lb-echelle, 1))', fontWeight: 600 }} htmlFor="agent-lien">{t.lien}</label>
          <input id="agent-lien" type="url" inputMode="url" placeholder="https://" value={lien} onChange={e => setLien(e.target.value)} style={champ} />
          <button type="button" style={{ ...bouton, alignSelf: 'flex-start' }} onClick={ajouterLien}>{t.ajouterLien}</button>
          <p style={{ fontSize: 'calc(12px * var(--lb-echelle, 1))', color: 'var(--lb-doux, #8C5A40)', margin: 0 }}>{t.noteLiens}</p>
        </div>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
          <label style={{ fontSize: 'calc(13px * var(--lb-echelle, 1))', fontWeight: 600 }} htmlFor="agent-texte">{t.texte}</label>
          <textarea id="agent-texte" rows={4} value={texte} onChange={e => setTexte(e.target.value)} style={{ ...champ, resize: 'vertical' }} />
          <button type="button" style={{ ...bouton, alignSelf: 'flex-start' }} onClick={ajouterTexte}>{t.ajouterTexte}</button>
          <p style={{ fontSize: 'calc(12px * var(--lb-echelle, 1))', color: 'var(--lb-doux, #8C5A40)', margin: 0 }}>{t.noteTexte}</p>
        </div>
      </div>

      {erreur && <p role="alert" style={{ color: 'var(--lb-doux, #8A1F1F)', fontSize: 'calc(13px * var(--lb-echelle, 1))', margin: 0 }}>{erreur}</p>}

      <div style={{ background: 'var(--lb-surface, #fff)', border: '1px solid var(--lb-bord, #E2D6C4)', borderRadius: 'calc(12px * var(--lb-rayon, 1))', overflow: 'hidden' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '10px 14px', borderBottom: '1px solid var(--lb-bord, #EFE6D8)' }}>
          <span style={{ fontWeight: 700 }}>{t.flux}</span>
          <button type="button" onClick={charger} style={{ background: 'none', border: 'none', color: 'var(--lb-accent, #C8431A)', fontSize: 'calc(13px * var(--lb-echelle, 1))', cursor: 'pointer', minHeight: 44 }}>{t.actualiser}</button>
        </div>
        {depots && depots.length === 0 && <p style={{ padding: 14, margin: 0, color: 'var(--lb-doux, #8C5A40)' }}>{t.vide}</p>}
        {(depots ?? []).map(d => {
          const c = COULEURS[d.statut]
          const raison = d.raison ? (t.raisons as Record<string, string>)[d.raison] : null
          return (
            <div key={d.id} style={{ display: 'flex', gap: 10, alignItems: 'center', padding: '10px 14px', borderTop: '1px solid var(--lb-bord, #F3ECE0)', flexWrap: 'wrap' }}>
              <span style={{ fontSize: 'calc(12px * var(--lb-echelle, 1))', color: 'var(--lb-doux, #8C5A40)', minWidth: 48 }}>{t.types[d.type]}</span>
              <span style={{ flex: 1, minWidth: 160, fontSize: 'calc(14px * var(--lb-echelle, 1))', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                {d.fichier_nom ?? d.domaine ?? d.url ?? t.types.texte}
              </span>
              {d.statut === 'traite' && d.nb_evenements > 0 && (
                <span style={{ fontSize: 'calc(13px * var(--lb-echelle, 1))', color: 'var(--lb-texte, #1A1410)' }}>{pluriel(d.nb_evenements, t.fiches, locale)}</span>
              )}
              <span style={{ background: c.fond, color: c.texte, borderRadius: 999, padding: '3px 10px', fontSize: 'calc(12px * var(--lb-echelle, 1))', fontWeight: 600 }}>{t.statuts[d.statut]}</span>
              {raison && <span style={{ width: '100%', fontSize: 'calc(12px * var(--lb-echelle, 1))', color: 'var(--lb-doux, #8C5A40)' }}>{raison}</span>}
            </div>
          )
        })}
      </div>
    </div>
  )
}
