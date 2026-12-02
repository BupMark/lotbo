import { redirect } from 'next/navigation'

// Le profil est maintenant dans Réglages
export default async function ProfilGestion({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params
  redirect(`/organisation/${slug}/gerer/reglages`)
}
