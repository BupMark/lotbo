// Charte de mouvement (11 déc. 2026) : chaque changement de rubrique entre en fondu (400 ms).
// Le modèle est recréé quand on change de premier segment d'adresse (accueil → fiche, → organisation…),
// pas en naviguant à l'intérieur de l'admin ou de l'espace Gérer (rien n'est rechargé).
export default function Template({ children }: { children: React.ReactNode }) {
  return <div className="lb-entree-page">{children}</div>
}
