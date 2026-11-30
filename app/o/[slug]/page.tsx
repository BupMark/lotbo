import { permanentRedirect } from 'next/navigation'

// Lien court de partage d'une organisation : redirection serveur (308) vers la vitrine.
// Les robots de partage suivent la redirection et lisent les métadonnées de la vitrine.
export default async function LienCourtOrganisation({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params
  permanentRedirect(`/organisation/${encodeURIComponent(slug)}?utm_source=share&utm_medium=deeplink&utm_campaign=org`)
}
