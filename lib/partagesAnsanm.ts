// Partager sur Ansanm (maquette validée le 19 déc. 2026) : types et constantes partagés client / serveur.
// Un membre publie, par un geste volontaire, un palier d'ancienneté ou sa carte « Je serai là ».
// Public choisi à chaque partage ; par défaut « Tout Ansanm » pour un palier, « Mes abonnés » pour « Je serai là ».

import type { StatsAnniversaire } from './textesAnniversaire'

export const TYPES_PARTAGE = ['palier', 'serai_la'] as const
export type TypePartage = typeof TYPES_PARTAGE[number]

export const PUBLICS_PARTAGE = ['abonnes', 'tous'] as const
export type PublicPartage = typeof PUBLICS_PARTAGE[number]

/** Les 7 expressions prédéfinies de la carte « Je serai là » (le texte libre ne va jamais sur Ansanm). */
export const EXPRESSIONS_ANSANM = ['sera_la', 'ecoute', 'regarde', 'lis', 'place', 'passe', 'fete'] as const
export type ExpressionAnsanm = typeof EXPRESSIONS_ANSANM[number]

export const PUBLIC_PAR_DEFAUT: Record<TypePartage, PublicPartage> = { palier: 'tous', serai_la: 'abonnes' }

/** Durée pendant laquelle un partage reste dans le fil (palier) ; « Je serai là » s'arrête à la fin de l'événement. */
export const DUREE_FIL_JOURS = 14

export const estExpressionAnsanm = (x: unknown): x is ExpressionAnsanm =>
  typeof x === 'string' && (EXPRESSIONS_ANSANM as readonly string[]).includes(x)
export const estPublicPartage = (x: unknown): x is PublicPartage =>
  typeof x === 'string' && (PUBLICS_PARTAGE as readonly string[]).includes(x)
export const estTypePartage = (x: unknown): x is TypePartage =>
  typeof x === 'string' && (TYPES_PARTAGE as readonly string[]).includes(x)

/** Mon partage existant pour un palier ou un événement (bouton « Partager sur Ansanm »). */
export interface MonPartage { id: string; public: PublicPartage; expression: ExpressionAnsanm | null }

/** Un partage tel qu'il s'affiche dans le fil Ansanm. */
export interface PartageFil {
  id: string
  type: TypePartage
  public: PublicPartage
  created_at: string
  auteur: { id: string; nom: string; photo_url: string | null }
  mien: boolean
  suivi: boolean
  palier?: { anniversaire_id: string; palier: string; stats: Partial<StatsAnniversaire> }
  evenement?: {
    id: string; titre: string; ville: string | null; date_debut: string | null; heure_debut: string | null
    image_url: string | null; categorie: string | null; expression: ExpressionAnsanm; nb_participants: number; moi_aussi: boolean
  }
}
