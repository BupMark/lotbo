// Agent de collecte — masquage des données personnelles AVANT tout stockage
// (avis juridique du 1er déc. 2026, règle 2.3 : « en cas de doute, masquer »).
// Ne garde que le compteur de masquages, jamais le contenu masqué.

export const JETON_MASQUE = '[CONTACT MASQUÉ]'

const MOTIFS: RegExp[] = [
  // Adresses e-mail
  /[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/g,
  // Liens WhatsApp vers un numéro (wa.me/509…, api.whatsapp.com/send?phone=…)
  /\b(?:https?:\/\/)?(?:wa\.me|api\.whatsapp\.com\/send\?phone=)[^\s]*/gi,
]

// Numéros de téléphone : 8 à 15 chiffres, avec +, espaces, points, tirets ou parenthèses.
// Les dates (2026-12-05, 05/12/2026, 05.12.2026) ne sont pas masquées.
const CANDIDAT_TELEPHONE = /(?:\+|\b00|\()?\d[\d\s.\-()]{6,}\d/g
const DATE = /^(\d{4}[-./]\d{1,2}[-./]\d{1,2}|\d{1,2}[-./]\d{1,2}[-./]\d{2,4})$/

function estTelephone(fragment: string): boolean {
  const chiffres = fragment.replace(/\D/g, '').length
  if (chiffres < 8 || chiffres > 15) return false
  return !DATE.test(fragment.trim())
}

export interface ResultatMasquage { texte: string; masquages: number }

export function masquerTexte(brut: string): ResultatMasquage {
  let texte = brut
  let masquages = 0
  for (const motif of MOTIFS) {
    texte = texte.replace(motif, () => { masquages++; return JETON_MASQUE })
  }
  texte = texte.replace(CANDIDAT_TELEPHONE, fragment => {
    if (!estTelephone(fragment)) return fragment
    masquages++
    return JETON_MASQUE
  })
  return { texte, masquages }
}
