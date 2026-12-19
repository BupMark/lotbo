'use client'

// Médaillon du palier sur un petit avatar (fil Ansanm, commentaires, suggestions) pour les
// Supporteurs Fondateurs reliés à un compte. La liste (une dizaine de comptes) est chargée
// une fois par page et partagée.
import { useEffect, useState, type ReactNode } from 'react'
import { NOM_PALIER, imagePalier, type PalierSupporteur } from '../../lib/supporteurs'

let paliersPromesse: Promise<Record<string, PalierSupporteur>> | null = null

function chargerPaliers(): Promise<Record<string, PalierSupporteur>> {
  if (!paliersPromesse) {
    paliersPromesse = fetch('/api/supporteurs/paliers')
      .then(r => (r.ok ? r.json() : {}))
      .catch(() => ({})) as Promise<Record<string, PalierSupporteur>>
  }
  return paliersPromesse
}

export function usePalierSupporteur(userId: string | null | undefined): PalierSupporteur | null {
  const [palier, setPalier] = useState<PalierSupporteur | null>(null)
  useEffect(() => {
    if (!userId) return
    let actif = true
    void chargerPaliers().then(p => { if (actif) setPalier(p[userId] ?? null) })
    return () => { actif = false }
  }, [userId])
  return palier
}

/** Entoure un avatar rond de `taille` px et y pose le médaillon si le membre est Supporteur Fondateur. */
export function AvecMedaille({ userId, taille, children }: { userId: string | null | undefined; taille: number; children: ReactNode }) {
  const palier = usePalierSupporteur(userId)
  if (!palier) return <>{children}</>
  const m = Math.max(14, Math.round(taille * 0.46))
  return (
    <span style={{ position: 'relative', display: 'inline-block', width: taille, height: taille, flex: 'none', lineHeight: 0 }}>
      {children}
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={imagePalier(palier)} alt="" title={`Supporteur Fondateur · ${NOM_PALIER[palier]}`} width={m} height={m}
        style={{ position: 'absolute', right: -3, bottom: -3, width: m, height: m, borderRadius: '50%', border: '2px solid var(--lb-bord, #F7F2E8)', background: 'var(--lb-fond, #F7F2E8)', objectFit: 'cover', boxShadow: '0 1px 4px rgba(26,20,16,.25)' }} />
    </span>
  )
}
