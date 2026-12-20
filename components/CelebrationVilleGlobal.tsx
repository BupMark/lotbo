'use client'

import { useEffect, useState } from 'react'
import { useSearchParams } from 'next/navigation'
import { supabase } from '../lib/supabase'
import CarteVilleCelebration from './CarteVilleCelebration'
import { lireChoixCookies, EVT_COOKIES_CHANGES } from '../lib/consentementCookies'

interface DonneesCelebration {
  ville: string
  pays: string | null
  nbEvenements: number
}

interface DonneesPhoto {
  image_url: string | null
  auteur: string | null
  licence: string | null
}

const CLE_LOCALSTORAGE = 'lotbo_derniere_celebration_ville_vue'

// Demande du fondateur (19 déc. 2026) : trop d'obstacles à l'arrivée (chargement, cookies, bonjour du guide,
// tour de la mascotte). La carte « ville n° 1 » attend 20 s après l'arrivée ET que le bandeau cookies soit fermé.
const DELAI_ARRIVEE_MS = 20_000

/** Se résout quand le visiteur a fait son choix de cookies (tout de suite s'il l'a déjà fait). */
function attendreChoixCookies(): Promise<void> {
  return new Promise(resolve => {
    if (lireChoixCookies()) { resolve(); return }
    const surChoix = () => { window.removeEventListener(EVT_COOKIES_CHANGES, surChoix); resolve() }
    window.addEventListener(EVT_COOKIES_CHANGES, surChoix)
  })
}

export default function CelebrationVilleGlobal() {
  const searchParams = useSearchParams()
  const [donnees, setDonnees] = useState<DonneesCelebration | null>(null)
  const [photo, setPhoto] = useState<DonneesPhoto | null>(null)
  const [afficher, setAfficher] = useState(false)

  useEffect(() => {
    let annule = false
    const verifier = async () => {
      const forcerOuverture = searchParams.get('celebration') === '1'

      const { data: sessionData } = await supabase.auth.getSession()
      const uid = sessionData.session?.user?.id

      const url = uid
        ? `/api/classement-villes/celebration-a-voir?user_id=${uid}`
        : `/api/classement-villes/celebration-a-voir`
      const res = await fetch(url)
      if (!res.ok) return
      const etat = await res.json()

      if (!etat.ville) return

      let doitAfficher = forcerOuverture

      if (!doitAfficher) {
        if (uid) {
          doitAfficher = etat.aVoir
        } else {
          const stocke = localStorage.getItem(CLE_LOCALSTORAGE)
          doitAfficher = !stocke || new Date(stocke) < new Date(etat.devenueTopLe)
        }
      }

      if (!doitAfficher) return

      if (!forcerOuverture) {
        const ecoule = performance.now()
        if (ecoule < DELAI_ARRIVEE_MS) await new Promise(r => setTimeout(r, DELAI_ARRIVEE_MS - ecoule))
        await attendreChoixCookies()
      }
      if (annule) return

      setDonnees({ ville: etat.ville, pays: etat.pays, nbEvenements: etat.nbEvenements })

      const resPhoto = await fetch(`/api/wikimedia-ville-photo?ville=${encodeURIComponent(etat.ville)}`)
      const dataPhoto = resPhoto.ok ? await resPhoto.json() : { trouve: false }
      setPhoto({
        image_url: dataPhoto.trouve ? dataPhoto.image_url : null,
        auteur: dataPhoto.auteur || null,
        licence: dataPhoto.licence || null,
      })

      if (annule) return
      setAfficher(true)
    }
    verifier()
    return () => { annule = true }
  }, [searchParams])

  const fermer = async () => {
    setAfficher(false)
    const maintenant = new Date().toISOString()
    const { data: sessionData } = await supabase.auth.getSession()
    const uid = sessionData.session?.user?.id

    if (uid) {
      await supabase.from('profiles').update({ derniere_celebration_ville_vue: maintenant }).eq('id', uid)
    } else {
      localStorage.setItem(CLE_LOCALSTORAGE, maintenant)
    }
  }

  if (!afficher || !donnees) return null

  return (
    <CarteVilleCelebration
      ville={donnees.ville}
      pays={donnees.pays}
      nbEvenements={donnees.nbEvenements}
      imageUrl={photo?.image_url || null}
      auteur={photo?.auteur || null}
      licence={photo?.licence || null}
      onClose={fermer}
    />
  )
}
