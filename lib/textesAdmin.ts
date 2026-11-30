// Textes de l'espace admin dans les 5 langues (section « admin » de app/messages/*.json).
import fr from '../app/messages/fr.json'
import en from '../app/messages/en.json'
import es from '../app/messages/es.json'
import pt from '../app/messages/pt.json'
import ht from '../app/messages/ht.json'
import type { Langue } from './i18n'

type Base = typeof fr.admin
type AccueilAdmin = Omit<Base['accueil'], 'joursLongs' | 'moisLongs'> & { joursLongs: string[]; moisLongs: string[] }
export type TextesAdmin = Omit<Base, 'accueil'> & { accueil: AccueilAdmin }

const TEXTES: Record<Langue, TextesAdmin> = {
  fr: fr.admin as TextesAdmin, en: en.admin as TextesAdmin, es: es.admin as TextesAdmin, pt: pt.admin as TextesAdmin, ht: ht.admin as TextesAdmin,
}

export function getTextesAdmin(langue: Langue): TextesAdmin {
  return TEXTES[langue] ?? TEXTES.fr
}

/** Remplace {cle} par sa valeur */
export function remplir(modele: string, valeurs: Record<string, string | number>): string {
  return modele.replace(/\{(\w+)\}/g, (_, k: string) => String(valeurs[k] ?? `{${k}}`))
}

/** « 3 événements en attente » : [singulier, pluriel] */
export function pluriel(n: number, formes: string[], locale: string): string {
  return `${n.toLocaleString(locale)} ${n > 1 ? formes[1] : formes[0]}`
}

export const LOCALE_ADMIN: Record<Langue, string> = { fr: 'fr-FR', en: 'en-GB', es: 'es-ES', pt: 'pt-BR', ht: 'fr-HT' }
