'use client'
import { useEffect, useState } from 'react'
import { supabase } from '../lib/supabase'
import { Icone } from './IconesEvenement'

interface VilleSuivie {
  id: string
  ville: string
  pays: string | null
}

export default function VillesSuiviesAnsanm({ userId }: { userId: string }) {
  const [suivies, setSuivies] = useState<VilleSuivie[]>([])
  const [chargement, setChargement] = useState(true)

  useEffect(() => {
    const charger = async () => {
      const { data } = await supabase
        .from('villes_suivies')
        .select('id, ville, pays')
        .eq('user_id', userId)
        .order('created_at', { ascending: false })
      setSuivies(data || [])
      setChargement(false)
    }
    charger()
  }, [userId])

  if (chargement) return null

  return (
    <div id="ansanm-villes-suivies" style={{ background: 'var(--lb-surface, #FFFFFF)', border: '1px solid var(--lb-bord, #E8E0D0)', borderRadius: 'calc(12px * var(--lb-rayon, 1))', padding: 20, marginTop: 16 }}>
      <p style={{ color: 'var(--lb-accent, #C8431A)', fontSize: 'calc(13px * var(--lb-echelle, 1))', fontWeight: 'bold', marginBottom: 14 }}><Icone nom="lieu" taille={15} />{' '}Tes villes suivies</p>
      {suivies.length === 0 && (
        <p style={{ color: 'var(--lb-doux, #8C5A40)', fontSize: 'calc(13px * var(--lb-echelle, 1))', marginBottom: 4 }}>
          Suis une ville pour recevoir un résumé quotidien de ses nouveaux événements.
        </p>
      )}
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
        {suivies.map(v => (
          <a key={v.id} href={`/ville/${encodeURIComponent(v.ville)}`} style={{
            background: 'color-mix(in srgb, var(--lb-accent, #C8431A) 8%, transparent)', color: 'var(--lb-texte, #1A1410)', textDecoration: 'none',
            borderRadius: 999, padding: '7px 14px', fontSize: 'calc(13px * var(--lb-echelle, 1))', fontWeight: 500,
            border: '1px solid color-mix(in srgb, var(--lb-accent, #C8431A) 20%, transparent)',
          }}>
            {v.ville}
          </a>
        ))}
      </div>
      <a href="/profil?onglet=favoris" style={{ color: 'var(--lb-accent, #C8431A)', fontSize: 'calc(13px * var(--lb-echelle, 1))', fontWeight: 'bold', textDecoration: 'none', marginTop: 14, display: 'inline-block' }}>
        + Suivre une nouvelle ville
      </a>
    </div>
  )
}
