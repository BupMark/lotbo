'use client'

import { useCallback, useEffect, useState } from 'react'
import Link from 'next/link'
import { supabase } from '../../../../../../lib/supabase'
import { useLangue } from '../../../../../../lib/useLangue'
import { getTraductions } from '../../../../../../lib/i18n'
import type fr from '../../../../../messages/fr.json'
import { Icone } from '../../../../../../components/IconesEvenement'
import { useDonneesGestion } from '../../../../../../lib/organisation/contexteGestion'

interface BrouillonListe {
  id: string
  titre: string | null
  date_debut: string | null
  ville: string | null
  image_url: string | null
  updated_at: string
  expire_le: string
}

const JOUR = 86400000

export default function BrouillonsGestion() {
  const donnees = useDonneesGestion()
  const { langue } = useLangue()
  const tg = (getTraductions(langue) as typeof fr).organisation.gestion
  const [brouillons, setBrouillons] = useState<BrouillonListe[]>([])
  const [chargement, setChargement] = useState(true)
  const [maintenant] = useState(() => Date.now())
  const [aConfirmer, setAConfirmer] = useState<string | null>(null)
  const [enSuppression, setEnSuppression] = useState<string | null>(null)

  const jeton = async () => (await supabase.auth.getSession()).data.session?.access_token ?? null

  const charger = useCallback(async () => {
    if (!donnees) return
    const t = await jeton()
    if (!t) return
    const res = await fetch(`/api/brouillons?organisation_id=${donnees.org.id}`, { headers: { Authorization: `Bearer ${t}` } })
    const json = await res.json() as { brouillons?: BrouillonListe[] }
    setBrouillons(json.brouillons ?? [])
    setChargement(false)
  }, [donnees])

  useEffect(() => {
    const minuterie = setTimeout(() => { void charger() }, 0)
    return () => clearTimeout(minuterie)
  }, [charger])

  const supprimer = async (id: string) => {
    const t = await jeton()
    if (!t) return
    setEnSuppression(id)
    const res = await fetch(`/api/brouillons/${id}`, { method: 'DELETE', headers: { Authorization: `Bearer ${t}` } })
    if (res.ok) setBrouillons(prec => prec.filter(b => b.id !== id))
    setEnSuppression(null)
    setAConfirmer(null)
  }

  if (!donnees) return null
  const locale = langue === 'ht' ? 'fr' : langue
  const formatDate = (d: string) => new Date(d).toLocaleDateString(locale, { day: 'numeric', month: 'short', year: 'numeric' })
  const expiration = (iso: string) => {
    const n = Math.max(0, Math.ceil((new Date(iso).getTime() - maintenant) / JOUR))
    return n <= 1 ? tg.expireDemain : tg.expireDans.replace('{n}', String(n))
  }

  return (
    <div>
      <div style={{ display: 'flex', alignItems: 'baseline', gap: 12, flexWrap: 'wrap', marginBottom: 8 }}>
        <h1 style={{ fontFamily: 'serif', fontStyle: 'italic', fontSize: 24, margin: 0 }}>{tg.brouillons}</h1>
        <span style={{ color: '#8C5A40', fontSize: 14, marginRight: 'auto' }}>{brouillons.length}</span>
        <Link href={`/ajouter?organisation_id=${donnees.org.id}&organisateur=${encodeURIComponent(donnees.org.nom)}`}
          style={{ background: '#C8431A', color: '#fff', borderRadius: 999, padding: '9px 16px', fontSize: 14, fontWeight: 700, textDecoration: 'none' }}>
          + {tg.ajouter}
        </Link>
      </div>
      <p style={{ color: '#8C5A40', fontSize: 13, margin: '0 0 16px' }}>{tg.noteBrouillons}</p>

      {chargement && <p style={{ color: '#8C5A40', textAlign: 'center', padding: 20 }}>{tg.chargement}</p>}
      {!chargement && brouillons.length === 0 && (
        <p style={{ color: '#8C5A40', background: '#fff', border: '1px solid #E8E0D0', borderRadius: 12, padding: '20px 16px', textAlign: 'center' }}>{tg.brouillonsVide}</p>
      )}

      {brouillons.length > 0 && (
        <ul className="og-table" style={{ listStyle: 'none', padding: 0, margin: 0 }}>
          {brouillons.map(b => {
            const proche = new Date(b.expire_le).getTime() - maintenant < 7 * JOUR
            return (
              <li key={b.id} className="og-ev">
                {b.image_url
                  ? <img src={b.image_url} alt="" className="og-ev-img" />
                  : <span className="og-ev-img" aria-hidden="true" />}
                <div style={{ minWidth: 0 }}>
                  <span className="og-ev-titre">{b.titre?.trim() || tg.sansTitre}</span>
                  <p className="og-ev-lieu">{[b.ville, b.date_debut ? formatDate(`${b.date_debut}T12:00:00`) : null].filter(Boolean).join(' · ') || tg.modifieLe.replace('{date}', formatDate(b.updated_at))}</p>
                  <p className="og-ev-date-mobile">{tg.modifieLe.replace('{date}', formatDate(b.updated_at))}</p>
                </div>
                <span className="og-ev-date">{tg.modifieLe.replace('{date}', formatDate(b.updated_at))}</span>
                <span className="og-ev-statut">
                  <span style={{ fontSize: 11, fontWeight: 700, borderRadius: 999, padding: '2px 8px', whiteSpace: 'nowrap', background: proche ? 'rgba(200,67,26,.12)' : '#EFE6D6', color: proche ? '#C8431A' : '#5C4A3E' }}>
                    {expiration(b.expire_le)}
                  </span>
                </span>
                <span className="og-ev-modifier" style={{ border: 'none', padding: 0, gap: 6 }}>
                  <Link href={`/ajouter?brouillon=${b.id}`} className="og-ev-modifier" aria-label={`${tg.continuer} : ${b.titre ?? tg.sansTitre}`}>
                    <Icone nom="modifier" taille={14} /><span>{tg.continuer}</span>
                  </Link>
                  {aConfirmer !== b.id && (
                    <button type="button" onClick={() => setAConfirmer(b.id)} aria-label={`${tg.supprimer} : ${b.titre ?? tg.sansTitre}`}
                      style={{ background: 'none', color: '#8C5A40', border: '1px solid #E8E0D0', borderRadius: 999, padding: '7px 12px', fontSize: 13, fontWeight: 600, cursor: 'pointer' }}>
                      {tg.supprimer}
                    </button>
                  )}
                </span>
                {aConfirmer === b.id && (
                  <div role="alertdialog" aria-label={tg.supprimer} className="og-ev-confirm" style={{ background: 'rgba(200,67,26,.08)', border: '1px solid rgba(200,67,26,.3)', borderRadius: 10, padding: '10px 12px', display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap', marginTop: 6 }}>
                    <span style={{ flex: '1 1 220px', fontSize: 13, color: '#1A1410' }}>{tg.avertSuppression}</span>
                    <button type="button" onClick={() => setAConfirmer(null)}
                      style={{ background: 'white', color: '#1A1410', border: '1px solid #E8E0D0', borderRadius: 999, padding: '7px 12px', fontSize: 13, fontWeight: 600, cursor: 'pointer' }}>{tg.annuler}</button>
                    <button type="button" onClick={() => { void supprimer(b.id) }} disabled={enSuppression === b.id}
                      style={{ background: '#C8431A', color: '#fff', border: 'none', borderRadius: 999, padding: '7px 12px', fontSize: 13, fontWeight: 600, cursor: 'pointer' }}>{tg.confirmer}</button>
                  </div>
                )}
              </li>
            )
          })}
        </ul>
      )}
    </div>
  )
}
