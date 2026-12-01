import type { Metadata } from 'next'
import { metaPage } from '../../../lib/seo'

export const metadata: Metadata = metaPage({
  titre: "Charte des contributeurs",
  description: 'Les règles pour enrichir Lotbo : publier des événements exacts, commenter avec respect et contribuer à un agenda fiable.',
  chemin: '/contributeur/charte',
})

export default function Layout({ children }: { children: React.ReactNode }) {
  return children
}
