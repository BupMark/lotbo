// Nom d'une ville affiché dans la langue du visiteur.
// En base, une ville n'a qu'un nom (forme canonique de lib/normalisation.ts) ;
// ici, les villes dont le nom change vraiment d'une langue à l'autre.

import type { Langue } from './i18n'

const NOMS_LOCALISES: Record<string, Partial<Record<Langue, string>>> = {
  'Ciudad de México': {
    fr: 'Ville de Mexico',
    en: 'Mexico City',
    es: 'Ciudad de México',
    pt: 'Cidade do México',
    ht: 'Vil Mexico',
  },
}

export function nomVilleAffiche(ville: string, langue: Langue): string {
  return NOMS_LOCALISES[ville]?.[langue] ?? ville
}
