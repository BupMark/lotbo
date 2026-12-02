// Où envoyer quelqu'un qui vient d'accepter une invitation d'organisation :
// l'espace « Gérer » s'il peut gérer, sinon la page publique de l'organisation.
const ROLES_GESTION = ['owner', 'admin', 'editeur']

export function cheminApresInvitation(slug: string, role: string | null | undefined): string {
  if (!slug) return '/'
  return ROLES_GESTION.includes(role ?? '') ? `/organisation/${slug}/gerer` : `/organisation/${slug}`
}
