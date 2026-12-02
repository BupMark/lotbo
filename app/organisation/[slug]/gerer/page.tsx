import { redirect } from 'next/navigation'

export default async function AccueilGestion({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params
  redirect(`/organisation/${slug}/gerer/evenements/a-venir`)
}
