'use client'

import { useEffect, useState } from 'react'
import { supabase } from '../../lib/supabase'
import { useLangue } from '../../lib/useLangue'
import { getTraductions } from '../../lib/i18n'
import type fr from '../../app/messages/fr.json'
import { Icone } from '../IconesEvenement'

// Profil › Mes événements › statut « Brouillons » : les brouillons que j'ai créés
interface BrouillonPerso { id: string; titre: string | null; date_debut: string | null; ville: string | null; image_url: string | null; updated_at: string; expire_le: string }

const JOUR = 86400000

export default function BrouillonsPersonnels() {
  const { langue } = useLangue()
  const tg = (getTraductions(langue) as typeof fr).organisation.gestion
  const [liste, setListe] = useState<BrouillonPerso[] | null>(null)
  const [maintenant] = useState(() => Date.now())
  const [aConfirmer, setAConfirmer] = useState<string | null>(null)

  useEffect(() => {
    let actif = true
    const charger = async () => {
      const { data: { session } } = await supabase.auth.getSession()
      if (!session) { if (actif) setListe([]); return }
      const res = await fetch('/api/brouillons', { headers: { Authorization: `Bearer ${session.access_token}` } }).catch(() => null)
      const json = res && res.ok ? await res.json() as { brouillons?: BrouillonPerso[] } : null
      if (actif) setListe(json?.brouillons ?? [])
    }
    const minuterie = setTimeout(() => { void charger() }, 0)
    return () => { actif = false; clearTimeout(minuterie) }
  }, [])

  const supprimer = async (id: string) => {
    const { data: { session } } = await supabase.auth.getSession()
    if (!session) return
    const res = await fetch(`/api/brouillons/${id}`, { method: 'DELETE', headers: { Authorization: `Bearer ${session.access_token}` } })
    if (res.ok) setListe(l => (l ?? []).filter(b => b.id !== id))
    setAConfirmer(null)
  }

  if (liste === null) return <p style={{ color: '#8C5A40', fontSize: 13, padding: '24px 0', textAlign: 'center' }}>{tg.chargement}</p>
  if (liste.length === 0) return <p style={{ color: '#8C5A40', fontSize: 13, padding: '24px 0', textAlign: 'center' }}>{tg.brouillonsVide}</p>

  const locale = langue === 'ht' ? 'fr' : langue
  const date = (d: string) => new Date(d).toLocaleDateString(locale, { day: 'numeric', month: 'short' })
  const expiration = (iso: string) => {
    const n = Math.max(0, Math.ceil((new Date(iso).getTime() - maintenant) / JOUR))
    return n <= 1 ? tg.expireDemain : tg.expireDans.replace('{n}', String(n))
  }

  return (
    <div>
      <p style={{ color: '#8C5A40', fontSize: 12, margin: '4px 0 8px' }}>{tg.noteBrouillons}</p>
      {liste.map(b => {
        const proche = new Date(b.expire_le).getTime() - maintenant < 7 * JOUR
        return (
          <div key={b.id} style={{ display: 'flex', gap: 12, alignItems: 'center', flexWrap: 'wrap', padding: '10px 0', borderBottom: '1px solid #EFE7DA' }}>
            {b.image_url
              ? <img src={b.image_url} alt="" style={{ width: 52, height: 52, objectFit: 'cover', borderRadius: 10, flexShrink: 0 }} />
              : <span aria-hidden="true" style={{ width: 52, height: 52, borderRadius: 10, background: '#EFE6D6', flexShrink: 0 }} />}
            <div style={{ flex: 1, minWidth: 0 }}>
              <p style={{ fontWeight: 'bold', fontSize: 14, color: '#1A1410', margin: 0, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{b.titre?.trim() || tg.sansTitre}</p>
              <p style={{ color: '#8C5A40', fontSize: 12, margin: '2px 0 4px', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                {[b.ville, b.date_debut ? date(`${b.date_debut}T12:00:00`) : null].filter(Boolean).join(' · ') || tg.modifieLe.replace('{date}', date(b.updated_at))}
              </p>
              <span style={{ fontSize: 10, fontWeight: 700, borderRadius: 999, padding: '1px 7px', background: proche ? 'rgba(200,67,26,.12)' : '#EFE6D6', color: proche ? '#C8431A' : '#5C4A3E' }}>{expiration(b.expire_le)}</span>
            </div>
            <div style={{ display: 'flex', gap: 6, flexShrink: 0 }}>
              <a href={`/ajouter?brouillon=${b.id}`} aria-label={`${tg.continuer} : ${b.titre ?? tg.sansTitre}`}
                style={{ display: 'inline-flex', alignItems: 'center', gap: 5, border: '1px solid #E0D5C4', borderRadius: 999, padding: '6px 11px', fontSize: 12, fontWeight: 600, color: '#1A1410', textDecoration: 'none', background: 'white' }}>
                <Icone nom="modifier" taille={13} />{tg.continuer}
              </a>
              {aConfirmer !== b.id && (
                <button type="button" onClick={() => setAConfirmer(b.id)} aria-label={`${tg.supprimer} : ${b.titre ?? tg.sansTitre}`}
                  style={{ background: 'white', color: '#8C5A40', border: '1px solid #E0D5C4', borderRadius: 999, padding: '6px 11px', fontSize: 12, fontWeight: 600, cursor: 'pointer' }}>{tg.supprimer}</button>
              )}
            </div>
            {aConfirmer === b.id && (
              <div role="alertdialog" aria-label={tg.supprimer} style={{ flexBasis: '100%', background: 'rgba(200,67,26,.08)', border: '1px solid rgba(200,67,26,.3)', borderRadius: 10, padding: '10px 12px', display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                <span style={{ flex: '1 1 200px', fontSize: 12, color: '#1A1410' }}>{tg.avertSuppression}</span>
                <button type="button" onClick={() => setAConfirmer(null)}
                  style={{ background: 'white', color: '#1A1410', border: '1px solid #E0D5C4', borderRadius: 999, padding: '6px 11px', fontSize: 12, fontWeight: 600, cursor: 'pointer' }}>{tg.annuler}</button>
                <button type="button" onClick={() => { void supprimer(b.id) }}
                  style={{ background: '#C8431A', color: '#fff', border: 'none', borderRadius: 999, padding: '6px 11px', fontSize: 12, fontWeight: 600, cursor: 'pointer' }}>{tg.confirmer}</button>
              </div>
            )}
          </div>
        )
      })}
    </div>
  )
}
