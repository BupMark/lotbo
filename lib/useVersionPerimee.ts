import { useEffect, useState } from 'react'
import { compterEtRecharger, estVersionPerimee, prochainDelai } from './versionPerimee'

/** Pour les pages d'erreur : « enAttente » tant que la page va se recharger toute seule. */
export function useVersionPerimee(erreur: Error, reset: () => void): { enAttente: boolean; reessayer: () => void } {
  const [dejaProgramme] = useState(() => typeof window !== 'undefined' && window.__lotboRecharge === true)
  const [delai] = useState(() => (dejaProgramme ? null : prochainDelai(erreur)))

  useEffect(() => {
    if (delai === null) return
    const minuterie = setTimeout(compterEtRecharger, delai)
    return () => clearTimeout(minuterie)
  }, [delai])

  return {
    enAttente: dejaProgramme || delai !== null,
    reessayer: () => { if (estVersionPerimee(erreur)) window.location.reload(); else reset() },
  }
}
