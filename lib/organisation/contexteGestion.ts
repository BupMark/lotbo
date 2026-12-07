'use client'

import { createContext, useContext } from 'react'

// Vrai quand une page d'organisation (membres, profil, réglages) est affichée dans l'espace « Gérer »
export const ContexteEspaceGestion = createContext(false)

export function useEspaceGestion(): boolean {
  return useContext(ContexteEspaceGestion)
}

import type { RoleGestion } from './droits'
export type { RoleGestion }
export type VueEvenements = 'a_venir' | 'en_cours' | 'passes'

export interface DonneesGestion {
  role: RoleGestion
  avisVisible?: boolean // n° 14 : rubrique « Avis » seulement si la fonctionnalité est ouverte (ou pour un admin LOTBO)
  org: { id: string; nom: string; slug: string; logo_url: string | null }
  compteurs: Record<VueEvenements, number> & { brouillons: number }
  badges: {
    verifie: boolean
    profil: { logo: boolean; description: boolean; email_verifie: boolean; site_web: boolean; categorie: boolean; charte_organisateur: boolean }
    criteres: {
      profil_complet: boolean
      evenements: { n: number; seuil: number; ok: boolean }
      anciennete: boolean
      signalements: boolean
    }
  }
}

// Données de l'espace « Gérer » chargées une fois par le layout
export const ContexteDonneesGestion = createContext<DonneesGestion | null>(null)

export function useDonneesGestion(): DonneesGestion | null {
  return useContext(ContexteDonneesGestion)
}

// Segments d'URL des listes d'événements de l'espace « Gérer »
export const VUES_URL: { url: string; vue: VueEvenements }[] = [
  { url: 'a-venir', vue: 'a_venir' },
  { url: 'en-cours', vue: 'en_cours' },
  { url: 'passes', vue: 'passes' },
]
