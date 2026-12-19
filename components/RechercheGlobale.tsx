'use client'

// Boîte de recherche ouverte par la loupe de la barre du bas.
// Valider mène à la page des événements en vue liste, déjà filtrée (?q= ou ?categorie=).
// Sur l'accueil, l'événement 'lotbo:recherche' applique la recherche sans recharger la page.

import { useEffect, useRef, useState } from 'react'
import { usePathname, useRouter } from 'next/navigation'
import { Icone } from './IconesEvenement'
import Icone3D from './Icone3D'

const CLE_RECENTES = 'lotbo_recherches_recentes'
const NB_RECENTES = 5

const CATEGORIES: { nom: string; icone: 'festival' | 'musique' | 'art' | 'sport' | 'gastronomie' | 'culture' | 'conference' }[] = [
  { nom: 'Musique', icone: 'musique' },
  { nom: 'Festival', icone: 'festival' },
  { nom: 'Sport', icone: 'sport' },
  { nom: 'Art', icone: 'art' },
  { nom: 'Gastronomie', icone: 'gastronomie' },
  { nom: 'Culture', icone: 'culture' },
  { nom: 'Conference', icone: 'conference' },
]

export type DetailRecherche = { q?: string; categorie?: string }

type Libelles = {
  placeholder: string
  annuler: string
  recentes: string
  effacerRecentes: string
  villesPopulaires: string
  categories: string
  voirEvenements: string
}

function lireRecentes(): string[] {
  try {
    const brut = localStorage.getItem(CLE_RECENTES)
    const liste: unknown = brut ? JSON.parse(brut) : []
    return Array.isArray(liste) ? liste.filter((x): x is string => typeof x === 'string').slice(0, NB_RECENTES) : []
  } catch { return [] }
}

function memoriser(terme: string) {
  try {
    const liste = [terme, ...lireRecentes().filter(x => x.toLowerCase() !== terme.toLowerCase())].slice(0, NB_RECENTES)
    localStorage.setItem(CLE_RECENTES, JSON.stringify(liste))
  } catch { /* stockage indisponible */ }
}

export default function RechercheGlobale({ ouvert, onFermer, libelles }: {
  ouvert: boolean
  onFermer: () => void
  libelles: Libelles
}) {
  const router = useRouter()
  const pathname = usePathname()
  const champRef = useRef<HTMLInputElement>(null)
  const [terme, setTerme] = useState('')
  const [recentes, setRecentes] = useState<string[]>([])
  const [villes, setVilles] = useState<string[]>([])
  const [villesChargees, setVillesChargees] = useState(false)

  // À l'ouverture : focus, récentes, villes populaires (une seule fois)
  useEffect(() => {
    if (!ouvert) return
    const t = setTimeout(() => {
      champRef.current?.focus()
      setRecentes(lireRecentes())
    }, 30)
    if (!villesChargees) {
      fetch('/api/top')
        .then(r => r.json())
        .then((d: { topVilles?: { ville: string }[] }) => {
          setVilles((d.topVilles ?? []).map(v => v.ville).filter(Boolean).slice(0, 6))
          setVillesChargees(true)
        })
        .catch(() => setVillesChargees(true))
    }
    const surTouche = (e: KeyboardEvent) => { if (e.key === 'Escape') onFermer() }
    window.addEventListener('keydown', surTouche)
    const debordement = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => {
      clearTimeout(t)
      window.removeEventListener('keydown', surTouche)
      document.body.style.overflow = debordement
    }
  }, [ouvert, onFermer, villesChargees])

  if (!ouvert) return null

  const aller = (detail: DetailRecherche) => {
    if (detail.q) memoriser(detail.q)
    onFermer()
    setTerme('')
    if (pathname === '/') {
      window.dispatchEvent(new CustomEvent<DetailRecherche>('lotbo:recherche', { detail }))
    } else {
      const p = new URLSearchParams()
      if (detail.q) p.set('q', detail.q)
      if (detail.categorie) p.set('categorie', detail.categorie)
      router.push(`/?${p.toString()}`)
    }
  }

  const valider = (e: React.FormEvent) => {
    e.preventDefault()
    const q = terme.trim()
    aller(q ? { q } : {})
  }

  const effacerRecentes = () => {
    try { localStorage.removeItem(CLE_RECENTES) } catch { /* rien */ }
    setRecentes([])
  }

  const titreSection = (texte: string) => (
    <p style={{ fontSize: 'calc(12px * var(--lb-echelle, 1))', fontWeight: 700, color: 'var(--lb-doux, #8C5A40)', margin: '16px 0 8px' }}>{texte}</p>
  )
  const pastille: React.CSSProperties = {
    fontSize: 'calc(13px * var(--lb-echelle, 1))', background: 'var(--lb-surface, #FFFFFF)', border: '1px solid var(--lb-bord, #E8E0D0)', borderRadius: 999,
    padding: '6px 12px', color: 'var(--lb-texte, #1A1410)', cursor: 'pointer',
  }

  return (
    <div className="lotbo-recherche-voile" role="dialog" aria-modal="true" aria-label={libelles.placeholder}
      onClick={e => { if (e.target === e.currentTarget) onFermer() }}>
      <style>{`
        .lotbo-recherche-voile { position: fixed; inset: 0; z-index: 1200; background: rgba(26,20,16,.55); display: flex; flex-direction: column; align-items: stretch; animation: lotboVoile .18s ease-out; }
        .lotbo-recherche-boite { background: var(--lb-fond, #F7F2E8); border-radius: 0 0 20px 20px; padding: calc(14px + env(safe-area-inset-top)) 14px 18px; max-height: 88dvh; overflow-y: auto; animation: lotboBoiteHaut .22s ease-out; }
        @media (min-width: 768px) {
          .lotbo-recherche-voile { align-items: center; padding-top: 10vh; }
          .lotbo-recherche-boite { width: min(560px, 92vw); border-radius: calc(20px * var(--lb-rayon, 1)); padding: 18px 20px 20px; box-shadow: 0 18px 50px rgba(0,0,0,.25); }
        }
        @keyframes lotboVoile { from { opacity: 0 } to { opacity: 1 } }
        @keyframes lotboBoiteHaut { from { transform: translateY(-14px); opacity: 0 } to { transform: none; opacity: 1 } }
        @media (prefers-reduced-motion: reduce) { .lotbo-recherche-voile, .lotbo-recherche-boite { animation: none; } }
      `}</style>
      {/* Sur mobile, toucher un bouton retirait d'abord le focus du champ : le clavier se fermait,
          la boîte bougeait, et le toucher tombait sur un autre bouton (« Voir les événements » sans filtre).
          On garde le focus pendant le toucher : le choix touché est bien celui appliqué. */}
      <div className="lotbo-recherche-boite"
        onMouseDown={e => { if ((e.target as HTMLElement).closest('button')) e.preventDefault() }}>
        <form onSubmit={valider} role="search" style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          <label style={{ flex: 1, display: 'flex', alignItems: 'center', gap: 8, background: 'var(--lb-surface, #FFFFFF)', border: '2px solid var(--lb-accent, #C8431A)', borderRadius: 999, padding: '9px 14px', color: 'var(--lb-accent, #C8431A)' }}>
            <Icone nom="recherche" taille={18} />
            <input ref={champRef} type="search" enterKeyHint="search" value={terme} onChange={e => setTerme(e.target.value)}
              placeholder={libelles.placeholder} aria-label={libelles.placeholder}
              style={{ flex: 1, minWidth: 0, border: 'none', outline: 'none', background: 'transparent', fontSize: 'calc(16px * var(--lb-echelle, 1))', color: 'var(--lb-texte, #1A1410)' }} />
          </label>
          <button type="button" onClick={onFermer} style={{ background: 'none', border: 'none', color: 'var(--lb-doux, #8C5A40)', fontSize: 'calc(14px * var(--lb-echelle, 1))', cursor: 'pointer', padding: '6px 2px' }}>
            {libelles.annuler}
          </button>
        </form>

        {recentes.length > 0 && (
          <>
            <div style={{ display: 'flex', alignItems: 'baseline', justifyContent: 'space-between' }}>
              {titreSection(libelles.recentes)}
              <button type="button" onClick={effacerRecentes} style={{ background: 'none', border: 'none', color: 'var(--lb-doux, #8C5A40)', fontSize: 'calc(12px * var(--lb-echelle, 1))', textDecoration: 'underline', cursor: 'pointer' }}>{libelles.effacerRecentes}</button>
            </div>
            <ul style={{ listStyle: 'none', padding: 0, margin: 0 }}>
              {recentes.map(r => (
                <li key={r}>
                  <button type="button" onClick={() => aller({ q: r })}
                    style={{ display: 'flex', alignItems: 'center', gap: 10, width: '100%', background: 'none', border: 'none', padding: '8px 2px', fontSize: 'calc(14px * var(--lb-echelle, 1))', color: 'var(--lb-texte, #1A1410)', cursor: 'pointer', textAlign: 'left' }}>
                    <span style={{ color: 'var(--lb-doux, #8C5A40)', display: 'inline-flex' }}><Icone nom="heure" taille={16} /></span>{r}
                  </button>
                </li>
              ))}
            </ul>
          </>
        )}

        {villes.length > 0 && (
          <>
            {titreSection(libelles.villesPopulaires)}
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
              {villes.map(v => (
                <button key={v} type="button" onClick={() => aller({ q: v })} style={pastille}>
                  <span style={{ display: 'inline-flex', verticalAlign: '-3px', marginRight: 4, color: 'var(--lb-accent, #C8431A)' }}><Icone nom="lieu" taille={14} /></span>{v}
                </button>
              ))}
            </div>
          </>
        )}

        {titreSection(libelles.categories)}
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(76px, 1fr))', gap: 8 }}>
          {CATEGORIES.map(c => (
            <button key={c.nom} type="button" onClick={() => { const q = terme.trim(); aller(q ? { q, categorie: c.nom } : { categorie: c.nom }) }}
              className="l-carte" style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 4, borderRadius: 'calc(14px * var(--lb-rayon, 1))', padding: '10px 4px', fontSize: 'calc(12px * var(--lb-echelle, 1))', color: 'var(--lb-texte, #1A1410)', cursor: 'pointer' }}>
              <Icone3D nom={c.icone} taille={32} />
              {c.nom === 'Conference' ? 'Conférence' : c.nom}
            </button>
          ))}
        </div>

        <button type="button" onClick={() => { const q = terme.trim(); aller(q ? { q } : {}) }}
          style={{ width: '100%', marginTop: 18, background: 'var(--lb-accent, #C8431A)', color: '#F7F2E8', border: 'none', borderRadius: 'calc(12px * var(--lb-rayon, 1))', padding: '13px', fontSize: 'calc(15px * var(--lb-echelle, 1))', fontWeight: 700, cursor: 'pointer' }}>
          {libelles.voirEvenements}
        </button>
      </div>
    </div>
  )
}
