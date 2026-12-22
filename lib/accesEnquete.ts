// Accès au tableau de bord enquêteur (/enquete/…).
// Une seule liste, partagée par le middleware et la page, pour qu'elles ne divergent pas.
const ROLES_ADMIN_ENQUETE = ['admin', 'admin_enqueteur']
const ROLES_ENQUETE = ['contributeur_terrain', ...ROLES_ADMIN_ENQUETE]

export function peutVoirEnquetes(role: string | null | undefined): boolean {
  return !!role && ROLES_ENQUETE.includes(role)
}

export function estAdminEnquetes(role: string | null | undefined): boolean {
  return !!role && ROLES_ADMIN_ENQUETE.includes(role)
}

// « /enquete » exact ou suivi de « / » : /enqueteur/consentement, la candidature
// publique, commence par les mêmes lettres et ne doit pas être protégée.
export function estCheminEnquete(chemin: string): boolean {
  return chemin === '/enquete' || chemin.startsWith('/enquete/')
}
