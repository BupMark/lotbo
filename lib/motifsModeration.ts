// N° 15 : motifs et types des décisions de modération (partagés entre l'admin et le serveur).

export const MOTIFS_MODERATION = [
  'informations_incorrectes', 'contenu_inapproprie', 'insulte', 'faux_avis', 'doublon', 'evenement_passe',
  'image_non_conforme', 'lieu_invalide', 'donnees_personnelles', 'spam', 'usurpation', 'non_autorise', 'hors_sujet', 'autre',
] as const
export type MotifModeration = typeof MOTIFS_MODERATION[number]

export type ObjetModeration = 'evenement' | 'organisation' | 'compte' | 'avis' | 'reponse_avis' | 'profil_social' | 'felicitation' | 'suivi' | 'partage'
export type DecisionModeration = 'refuse' | 'hors_ligne' | 'suspendu' | 'retire' | 'averti' | 'restreint' | 'supprime' | 'bloque'
export type DureeModeration = { type: 'definitive' } | { type: 'correction' } | { type: 'jusqua'; date: string }

/** Motifs proposés à l'admin selon l'objet. */
export const MOTIFS_PAR_OBJET: Record<ObjetModeration, MotifModeration[]> = {
  evenement: ['informations_incorrectes', 'contenu_inapproprie', 'doublon', 'evenement_passe', 'image_non_conforme', 'lieu_invalide', 'donnees_personnelles', 'spam', 'non_autorise', 'autre'],
  organisation: ['usurpation', 'informations_incorrectes', 'contenu_inapproprie', 'spam', 'non_autorise', 'autre'],
  compte: ['spam', 'usurpation', 'insulte', 'contenu_inapproprie', 'faux_avis', 'autre'],
  avis: ['faux_avis', 'insulte', 'donnees_personnelles', 'hors_sujet', 'contenu_inapproprie', 'autre'],
  reponse_avis: ['insulte', 'donnees_personnelles', 'hors_sujet', 'contenu_inapproprie', 'autre'],
  // N° 16 : social léger (profil, félicitation, relation de suivi)
  profil_social: ['insulte', 'usurpation', 'spam', 'contenu_inapproprie', 'autre'],
  felicitation: ['insulte', 'spam', 'contenu_inapproprie', 'autre'],
  suivi: ['insulte', 'spam', 'autre'],
  partage: ['contenu_inapproprie', 'insulte', 'donnees_personnelles', 'spam', 'autre'],
}

/** Motif de l'ancienne liste de refus (texte français enregistré dans raison_rejet). */
export function motifDepuisRaisonRejet(raison: string): MotifModeration {
  const r = raison.toLowerCase()
  if (r.includes('incorrect')) return 'informations_incorrectes'
  if (r.includes('inapproprié') || r.includes('cgu')) return 'contenu_inapproprie'
  if (r.includes('passé')) return 'evenement_passe'
  if (r.includes('doublon')) return 'doublon'
  if (r.includes('image')) return 'image_non_conforme'
  if (r.includes('lieu')) return 'lieu_invalide'
  return 'autre'
}

