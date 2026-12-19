'use client'
import { useEffect, useState } from 'react'
import { supabase } from '../lib/supabase'
import { toastAmbiantLoyita } from '../lib/celebrerAction'

interface Props {
  ville: string
  pays?: string | null
  /** Libellés traduits (page ville) ; sinon textes français d'origine */
  libelles?: { suivre: string; suivie: string }
  /** 'pilule' : bouton arrondi de la page ville */
  variante?: 'pilule'
}

export default function SuivreVilleBouton({ ville, pays, libelles, variante }: Props) {
  const [userId, setUserId] = useState<string | null>(null)
  const [suivie, setSuivie] = useState(false)
  const [chargement, setChargement] = useState(true)

  useEffect(() => {
    const init = async () => {
      const { data } = await supabase.auth.getSession()
      const uid = data.session?.user?.id || null
      setUserId(uid)
      if (uid) {
        const { data: ligne } = await supabase
          .from('villes_suivies')
          .select('id')
          .eq('user_id', uid)
          .eq('ville', ville)
          .maybeSingle()
        setSuivie(!!ligne)
      }
      setChargement(false)
    }
    init()
  }, [ville])

  const toggle = async () => {
    if (!userId) {
      window.location.href = '/inscription'
      return
    }
    if (suivie) {
      const { error } = await supabase.from('villes_suivies').delete().eq('user_id', userId).eq('ville', ville)
      if (error) { console.error('[SuivreVilleBouton] delete error:', error); return }
      setSuivie(false)
    } else {
      const { error } = await supabase.from('villes_suivies').insert([{ user_id: userId, ville, pays: pays || null }])
      if (error) { console.error('[SuivreVilleBouton] insert error:', error); return }
      setSuivie(true)
      toastAmbiantLoyita('ville_suivie_repetee')
    }
  }

  if (chargement) return null

  return (
    <button onClick={toggle} className={suivie ? 'l-btn-clair' : 'l-btn'} style={{
      ...(suivie ? { color: 'var(--lb-accent, #C8431A)' } : {}),
      ...(variante === 'pilule' ? { padding: '10px 18px', fontSize: 'calc(13px * var(--lb-echelle, 1))' } : { borderRadius: 'calc(10px * var(--lb-rayon, 1))', padding: '11px 20px', fontSize: 'calc(13px * var(--lb-echelle, 1))' }),
    }}>
      {libelles
        ? (suivie ? `✓ ${libelles.suivie}` : `+ ${libelles.suivre}`)
        : (suivie ? '✓ Ville suivie' : 'Suivre cette ville')}
    </button>
  )
}
