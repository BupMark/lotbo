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
  rejete: { fond: 'rgba(200,67,26,.12)', texte: '#C8431A' },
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
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12, flexWrap: 'wrap', marginBottom: 16 }}>
        <h1 style={{ fontFamily: 'serif', fontStyle: 'italic', fontSize: 24, margin: 0 }}>
          {tg.rail.evenements} · {tg.vues[vue]}
        </h1>
        <Link href={`/ajouter?organisation_id=${donnees.org.id}&organisateur=${encodeURIComponent(donnees.org.nom)}`}
          style={{ background: '#C8431A', color: '#fff', borderRadius: 999, padding: '9px 16px', fontSize: 14, fontWeight: 700, textDecoration: 'none' }}>
          + {tg.ajouter}
        </Link>
      </div>

      {!chargement && evenements.length === 0 && (
        <p style={{ color: '#8C5A40', background: '#fff', border: '1px solid #E8E0D0', borderRadius: 12, padding: '20px 16px', textAlign: 'center' }}>{tg.aucun}</p>
      )}

      <ul style={{ listStyle: 'none', padding: 0, margin: 0, display: 'flex', flexDirection: 'column', gap: 10 }}>
        {evenements.map(e => {
          const cle = (e.statut && e.statut in COULEUR_STATUT ? e.statut : 'en_attente') as CleStatut
          const lieu = [e.lieu, e.ville].filter(Boolean).join(', ')
          return (
            <li key={e.id} style={{ display: 'flex', gap: 12, alignItems: 'center', background: '#fff', border: '1px solid #E8E0D0', borderRadius: 14, padding: 10 }}>
              {e.image_url
                ? <img src={e.image_url} alt="" style={{ width: 64, height: 64, borderRadius: 10, objectFit: 'cover', flex: 'none' }} />
                : <span style={{ width: 64, height: 64, borderRadius: 10, background: '#EFE6D6', flex: 'none' }} aria-hidden="true" />}
              <div style={{ flex: 1, minWidth: 0 }}>
                <Link href={`/evenement/${e.id}`} style={{ color: '#1A1410', fontWeight: 700, fontSize: 15, textDecoration: 'none', display: 'block', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                  {e.titre}
                </Link>
                <p style={{ margin: '3px 0 6px', fontSize: 12, color: '#5C4A3E', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                  {formatDate(e.date_debut)}{e.date_fin && e.date_fin !== e.date_debut ? ` → ${formatDate(e.date_fin)}` : ''}{lieu ? ` · ${lieu}` : ''}
                </p>
                <span style={{ fontSize: 11, fontWeight: 700, borderRadius: 999, padding: '2px 8px', background: COULEUR_STATUT[cle].fond, color: COULEUR_STATUT[cle].texte }}>
                  {tg.statuts[cle]}
                </span>
              </div>
              <Link href={`/evenement/${e.id}/modifier`} aria-label={`${tg.modifier} : ${e.titre}`}
                style={{ display: 'inline-flex', alignItems: 'center', gap: 6, flex: 'none', color: '#1A1410', border: '1px solid #E8E0D0', borderRadius: 999, padding: '7px 12px', fontSize: 13, fontWeight: 600, textDecoration: 'none' }}>
                <Icone nom="modifier" taille={14} /><span className="og-txt-modifier">{tg.modifier}</span>
              </Link>
            </li>
          )
        })}
      </ul>

      {chargement && <p style={{ color: '#8C5A40', textAlign: 'center', padding: 20 }}>{tg.chargement}</p>}
      {!chargement && suite && (
        <button type="button" onClick={() => { void charger(page + 1) }}
          style={{ display: 'block', margin: '16px auto 0', background: '#fff', border: '1px solid #E8E0D0', borderRadius: 999, padding: '10px 20px', fontSize: 14, fontWeight: 600, color: '#1A1410', cursor: 'pointer' }}>
          {tg.voirPlus}
        </button>
      )}
    </div>
  )
}
