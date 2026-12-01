// Catégories d'événement (colonne evenements.categorie + event_type_id), partagées
// entre l'ajout (/ajouter) et la modification (/evenement/[id]/modifier).
export const EVENT_TYPES = [
  { id: 1,  nom: 'Conférence / Sommet',          icone: '🎤' },
  { id: 2,  nom: 'Concert / Spectacle',           icone: '🎶' },
  { id: 3,  nom: 'Foire / Exposition',            icone: '🏪' },
  { id: 4,  nom: 'Culte / Cérémonie religieuse',  icone: '⛪' },
  { id: 5,  nom: 'Festival',                      icone: '🎉' },
  { id: 6,  nom: 'Tournoi / Compétition',         icone: '🏆' },
  { id: 7,  nom: 'Inauguration / Lancement',      icone: '🎊' },
  { id: 8,  nom: 'Assemblée / Réunion',           icone: '🤝' },
  { id: 9,  nom: 'Formation / Séminaire',         icone: '📚' },
  { id: 10, nom: 'Célébration communautaire',     icone: '🌍' },
  { id: 11, nom: 'Droit / Juridique',             icone: '⚖️' },
  { id: 12, nom: 'Loisir',                        icone: '🎯' },
]

export interface EventTheme { id: number, nom: string, icone: string | null, parent_id: number | null }

/** Thèmes à enregistrer : un parent dont un sous-thème est coché n'est pas gardé seul */
export function themesAEnregistrer(choisis: number[], tous: EventTheme[]): number[] {
  const parents = new Set(choisis.map(id => tous.find(t => t.id === id)).filter((t): t is EventTheme => !!t && t.parent_id !== null).map(t => t.parent_id))
  return choisis.filter(id => !parents.has(id))
}
