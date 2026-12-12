'use client'

// N° 16 : le social léger est-il ouvert pour ce compte ? (interrupteur « social_leger », ou compte admin)
// Sert à transformer les noms de membres en liens vers leur page publique.

import { useEffect, useState } from 'react'
import { entetesSociaux } from './OutilsSociaux'

let cache: Promise<boolean> | null = null

export function useSocialVisible(): boolean {
  const [visible, setVisible] = useState(false)
  useEffect(() => {
    let actif = true
    cache ??= entetesSociaux()
      .then(h => fetch('/api/social/etat', { headers: h }))
      .then(r => r.ok ? r.json() as Promise<{ visible: boolean }> : { visible: false })
      .then(d => !!d.visible)
      .catch(() => false)
    void cache.then(v => { if (actif) setVisible(v) })
    return () => { actif = false }
  }, [])
  return visible
}
