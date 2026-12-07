import { NextResponse } from 'next/server'
import { verifierAdmin } from '../../../../../lib/adminAuth'
import { imageCommons } from '../../../../../lib/wikidataVille'

// Campagnes Ansanm (n° 13) : remplir auteur, licence et adresse d'image depuis la page Commons d'un fichier.
// GET ?lien=https://commons.wikimedia.org/wiki/File:… → { url, page, auteur, licence }

function nomFichier(lien: string): string | null {
  try {
    const u = new URL(lien.trim())
    if (!/(^|\.)wikimedia\.org$/.test(u.hostname)) return null
    const titre = decodeURIComponent(u.pathname.replace(/^\/wiki\//, ''))
    const m = titre.match(/^(?:File|Fichier|Archivo|Arquivo):(.+)$/i)
    return m ? m[1].replace(/_/g, ' ') : null
  } catch {
    return null
  }
}

export async function GET(request: Request) {
  const acces = await verifierAdmin(request)
  if (!acces.ok) return NextResponse.json({ error: 'Non autorisé' }, { status: 401 })
  const lien = new URL(request.url).searchParams.get('lien') ?? ''
  const fichier = nomFichier(lien)
  if (!fichier) return NextResponse.json({ error: 'LIEN_INVALIDE' }, { status: 400 })
  const info = await imageCommons(fichier).catch(() => null)
  if (!info) return NextResponse.json({ error: 'INTROUVABLE' }, { status: 404 })
  return NextResponse.json({ url: info.url, page: info.page ?? lien, auteur: info.auteur ?? '', licence: info.licence })
}
