// Catégories d'événement (colonne evenements.categorie + event_type_id), partagées
// entre l'ajout (/ajouter) et la modification (/evenement/[id]/modifier).
import type { NomIcone } from '../components/IconesEvenement'

// icone = nom d'une icône au trait (components/IconesEvenement.tsx), plus d'émoji (7 déc. 2026)
export const EVENT_TYPES: { id: number; nom: string; icone: NomIcone }[] = [
  { id: 1,  nom: 'Conférence / Sommet',          icone: 'conference' },
  { id: 2,  nom: 'Concert / Spectacle',           icone: 'musique' },
  { id: 3,  nom: 'Foire / Exposition',            icone: 'foire' },
  { id: 4,  nom: 'Culte / Cérémonie religieuse',  icone: 'culte' },
  { id: 5,  nom: 'Festival',                      icone: 'festival' },
  { id: 6,  nom: 'Tournoi / Compétition',         icone: 'trophee' },
  { id: 7,  nom: 'Inauguration / Lancement',      icone: 'inauguration' },
  { id: 8,  nom: 'Assemblée / Réunion',           icone: 'equipe' },
  { id: 9,  nom: 'Formation / Séminaire',         icone: 'formation' },
  { id: 10, nom: 'Célébration communautaire',     icone: 'globe' },
  { id: 11, nom: 'Droit / Juridique',             icone: 'droit' },
  { id: 12, nom: 'Loisir',                        icone: 'cible' },
]

export interface EventTheme { id: number, nom: string, icone: string | null, parent_id: number | null }

/** Thèmes à enregistrer : un parent dont un sous-thème est coché n'est pas gardé seul */
export function themesAEnregistrer(choisis: number[], tous: EventTheme[]): number[] {
  const parents = new Set(choisis.map(id => tous.find(t => t.id === id)).filter((t): t is EventTheme => !!t && t.parent_id !== null).map(t => t.parent_id))
  return choisis.filter(id => !parents.has(id))
}
