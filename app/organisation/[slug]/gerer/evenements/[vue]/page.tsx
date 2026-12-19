'use client'

import { useCallback, useEffect, useState } from 'react'
import Link from 'next/link'
import { useParams } from 'next/navigation'
import { supabase } from '../../../../../../lib/supabase'
import { useLangue } from '../../../../../../lib/useLangue'
import { getTraductions } from '../../../../../../lib/i18n'
import type fr from '../../../../../messages/fr.json'
import { Icone } from '../../../../../../components/IconesEvenement'
import { useDonneesGestion, VUES_URL } from '../../../../../../lib/organisation/contexteGestion'

interface EvenementGestion {
  id: string
  titre: string
  date_debut: string | null
  date_fin: string | null
  heure_debut: string | null
  ville: string | null
  lieu: string | null
  image_url: string | null
  statut: string | null
}

type CleStatut = keyof typeof fr.organisation.gestion.statuts

const COULEUR_STATUT: Record<CleStatut, { fond: string; texte: string }> = {
  approuve: { fond: '#1A1410', texte: '#F7F2E8' },
  en_attente: { fond: '#FBF1E6', texte: '#8C5A40' },
  rejete: { fond: 'color-mix(in srgb, var(--lb-accent, #C8431A) 12%, transparent)', texte: '#C8431A' },
  hors_ligne: { fond: '#EFE6D6', texte: '#5C4A3E' },
}

export default function ListeEvenementsGestion() {
  const params = useParams()
  const slugVue = params.vue as string
  const donnees = useDonneesGestion()
  const { langue } = useLangue()
  const tr = getTraductions(langue) as typeof fr
  const tg = tr.organisation.gestion
  const vue = VUES_URL.find(v => v.url === slugVue)?.vue ?? 'a_venir'

  const [evenements, setEvenements] = useState<EvenementGestion[]>([])
  const [page, setPage] = useState(0)
  const [suite, setSuite] = useState(false)
  const [chargement, setChargement] = useState(true)

  const charger = useCallback(async (p: number) => {
    if (!donnees) return
    setChargement(true)
    const { data: s } = await supabase.auth.getSession()
    if (!s.session) return
    const res = await fetch(`/api/organisation/${donnees.org.id}/evenements?vue=${vue}&page=${p}`, {
      headers: { Authorization: `Bearer ${s.session.access_token}` },
    })
    const json = await res.json() as { evenements?: EvenementGestion[]; suite?: boolean }
    setEvenements(prec => p === 0 ? (json.evenements ?? []) : [...prec, ...(json.evenements ?? [])])
    setSuite(!!json.suite)
    setPage(p)
    setChargement(false)
  }, [donnees, vue])

  useEffect(() => {
    const minuterie = setTimeout(() => { void charger(0) }, 0)
    return () => clearTimeout(minuterie)
  }, [charger])

  if (!donnees) return null

  const formatDate = (d: string | null) => d
    ? new Date(`${d}T12:00:00`).toLocaleDateString(langue === 'ht' ? 'fr' : langue, { day: 'numeric', month: 'short', year: 'numeric' })
    : ''

  return (
    <div>
      <div style={{ display: 'flex', alignItems: 'baseline', gap: 12, flexWrap: 'wrap', marginBottom: 16 }}>
        <h1 style={{ fontFamily: 'serif', fontStyle: 'italic', fontSize: 'calc(24px * var(--lb-echelle, 1))', margin: 0 }}>{tg.vues[vue]}</h1>
        <span style={{ color: 'var(--lb-doux, #8C5A40)', fontSize: 'calc(14px * var(--lb-echelle, 1))', marginRight: 'auto' }}>{donnees.compteurs[vue]}</span>
        <Link href={`/ajouter?organisation_id=${donnees.org.id}&organisateur=${encodeURIComponent(donnees.org.nom)}`}
          style={{ background: 'var(--lb-accent, #C8431A)', color: '#fff', borderRadius: 999, padding: '9px 16px', fontSize: 'calc(14px * var(--lb-echelle, 1))', fontWeight: 700, textDecoration: 'none' }}>
          + {tg.ajouter}
        </Link>
      </div>

      {!chargement && evenements.length === 0 && (
        <p style={{ color: 'var(--lb-doux, #8C5A40)', background: 'var(--lb-surface, #fff)', border: '1px solid var(--lb-bord, #E8E0D0)', borderRadius: 'calc(12px * var(--lb-rayon, 1))', padding: '20px 16px', textAlign: 'center' }}>{tg.aucun}</p>
      )}

      {evenements.length > 0 && (
        <div className="og-table">
          <div className="og-ev og-ev-tete" aria-hidden="true">
            <span /><span>{tg.rail.evenements}</span><span>{tg.colDate}</span><span>{tg.colStatut}</span><span />
          </div>
          <ul style={{ listStyle: 'none', padding: 0, margin: 0 }}>
            {evenements.map(e => {
              const cle = (e.statut && e.statut in COULEUR_STATUT ? e.statut : 'en_attente') as CleStatut
              const lieu = [e.lieu, e.ville].filter(Boolean).join(', ')
              const date = `${formatDate(e.date_debut)}${e.date_fin && e.date_fin !== e.date_debut ? ` → ${formatDate(e.date_fin)}` : ''}`
              return (
                <li key={e.id} className="og-ev">
                  {e.image_url
                    ? <img src={e.image_url} alt="" className="og-ev-img" />
                    : <span className="og-ev-img" aria-hidden="true" />}
                  <div style={{ minWidth: 0 }}>
                    <Link href={`/evenement/${e.id}`} className="og-ev-titre">{e.titre}</Link>
                    {lieu && <p className="og-ev-lieu">{lieu}</p>}
                    <p className="og-ev-date-mobile">{date}</p>
                  </div>
                  <span className="og-ev-date">{date}</span>
                  <span className="og-ev-statut">
                    <span style={{ fontSize: 'calc(11px * var(--lb-echelle, 1))', fontWeight: 700, borderRadius: 999, padding: '2px 8px', whiteSpace: 'nowrap', background: COULEUR_STATUT[cle].fond, color: COULEUR_STATUT[cle].texte }}>
                      {tg.statuts[cle]}
                    </span>
                  </span>
                  <Link href={`/evenement/${e.id}/modifier`} aria-label={`${tg.modifier} : ${e.titre}`} className="og-ev-modifier">
                    <Icone nom="modifier" taille={14} /><span>{tg.modifier}</span>
                  </Link>
                </li>
              )
            })}
          </ul>
        </div>
      )}

      {chargement && <p style={{ color: 'var(--lb-doux, #8C5A40)', textAlign: 'center', padding: 20 }}>{tg.chargement}</p>}
      {!chargement && suite && (
        <button type="button" onClick={() => { void charger(page + 1) }}
          style={{ display: 'block', margin: '16px auto 0', background: 'var(--lb-surface, #fff)', border: '1px solid var(--lb-bord, #E8E0D0)', borderRadius: 999, padding: '10px 20px', fontSize: 'calc(14px * var(--lb-echelle, 1))', fontWeight: 600, color: 'var(--lb-texte, #1A1410)', cursor: 'pointer' }}>
          {tg.voirPlus}
        </button>
      )}
    </div>
  )
}
