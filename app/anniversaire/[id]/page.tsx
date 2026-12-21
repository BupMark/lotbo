import type { Metadata } from 'next'
import Link from 'next/link'
import { notFound } from 'next/navigation'
import { chargerAnniversaire } from '../../../lib/carteAnniversaire'
import { TEXTES_ANNIV, remplirA, libellePalier } from '../../../lib/textesAnniversaire'
import PartagerSurAnsanm from '../../../components/ansanm/PartagerSurAnsanm'

// Page publique d'une carte d'anniversaire LOTBO (lien partagé sur les réseaux)

export async function generateMetadata({ params }: { params: Promise<{ id: string }> }): Promise<Metadata> {
  const { id } = await params
  const a = await chargerAnniversaire(id)
  if (!a) return { title: 'LOTBO', robots: { index: false }, alternates: { canonical: null } }
  const t = TEXTES_ANNIV[a.langue]
  const titre = remplirA(t.pageTitre, { prenom: a.stats.prenom, palier: libellePalier(a.palier, a.langue) })
  const image = `/anniversaire/${a.id}/image?format=og`
  return {
    title: { absolute: `${titre} | Lotbo` },
    description: t.pageTexte,
    robots: { index: false },
    alternates: { canonical: null },
    openGraph: { title: titre, description: t.pageTexte, type: 'website', siteName: 'Lotbo', url: `/anniversaire/${a.id}`, images: [{ url: image, width: 1200, height: 630, alt: titre }] },
    twitter: { card: 'summary_large_image', site: '@Lotboapp', title: titre, description: t.pageTexte, images: [image] },
  }
}

export default async function PageAnniversaire({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  const a = await chargerAnniversaire(id)
  if (!a) notFound()
  const t = TEXTES_ANNIV[a.langue]
  const titre = remplirA(t.pageTitre, { prenom: a.stats.prenom, palier: libellePalier(a.palier, a.langue) })
  return (
    <main style={{ minHeight: '100dvh', background: 'var(--lb-fond, #F7F2E8)', padding: '28px 16px 110px', display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={`/anniversaire/${a.id}/image?format=portrait`} alt={titre} width={1080} height={1350}
        style={{ width: '100%', maxWidth: 420, height: 'auto', borderRadius: 'calc(18px * var(--lb-rayon, 1))', boxShadow: '0 12px 32px rgba(26,20,16,.18)' }} />
      <h1 style={{ fontSize: 'calc(22px * var(--lb-echelle, 1))', color: 'var(--lb-texte, #1A1410)', margin: '22px 0 8px', textAlign: 'center', maxWidth: 420 }}>{titre}</h1>
      <p style={{ fontSize: 'calc(15px * var(--lb-echelle, 1))', color: 'var(--lb-doux, #5C4A3E)', margin: '0 0 18px', textAlign: 'center', maxWidth: 420, lineHeight: 1.5 }}>{t.pageTexte}</p>
      <Link href="/?utm_source=anniversaire&utm_medium=partage" style={{ background: 'var(--lb-accent, #C8431A)', color: '#fff', borderRadius: 999, padding: '12px 26px', fontWeight: 700, fontSize: 'calc(15px * var(--lb-echelle, 1))', textDecoration: 'none' }}>{t.pageBouton}</Link>
      {/* Partager sur Ansanm : visible seulement par la personne dont c'est le palier (et si le social est ouvert) */}
      <div style={{ width: '100%', maxWidth: 420, marginTop: 22 }}><PartagerSurAnsanm type="palier" anniversaireId={a.id} theme="blanc" /></div>
    </main>
  )
}
