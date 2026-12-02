import { NextResponse, after } from 'next/server'
import { makeAdminClient, verifierAdmin } from '../../../../../lib/adminAuth'
import { traiterDepot } from '../../../../../lib/collecte/traitement'
import { masquerTexte } from '../../../../../lib/collecte/masquage'
import { domaineDe, estDomaineInterdit } from '../../../../../lib/collecte/sources'

// Agent de collecte : créer un dépôt (fichier déjà envoyé, lien ou texte) et lister les derniers.
// Le traitement démarre tout seul juste après la réponse (after()) ; la reprise horaire rattrape le reste.

export const maxDuration = 60

const MIMES_FICHIER: Record<string, 'image' | 'pdf'> = {
  'image/jpeg': 'image', 'image/png': 'image', 'image/webp': 'image', 'image/heic': 'image', 'application/pdf': 'pdf',
}
const TEXTE_MAX = 20000

function lire(corps: Record<string, unknown>, cle: string): string {
  const v = corps[cle]
  return typeof v === 'string' ? v.trim() : ''
}

export async function POST(request: Request) {
  const acces = await verifierAdmin(request)
  if (!acces.ok) return NextResponse.json({ error: 'Non autorisé' }, { status: 401 })
  const brut: unknown = await request.json().catch(() => null)
  if (typeof brut !== 'object' || brut === null) return NextResponse.json({ error: 'Requête invalide' }, { status: 400 })
  const corps = brut as Record<string, unknown>
  const type = lire(corps, 'type')

  let ligne: Record<string, unknown>
  if (type === 'fichier') {
    const chemin = lire(corps, 'chemin')
    const mime = lire(corps, 'mime')
    const genre = MIMES_FICHIER[mime]
    if (!genre || !/^\d+-[a-z0-9]+\.(jpg|png|webp|heic|pdf)$/.test(chemin)) return NextResponse.json({ error: 'Fichier invalide' }, { status: 400 })
    ligne = { type: genre, fichier_chemin: chemin, fichier_mime: mime, fichier_nom: lire(corps, 'nom').slice(0, 200) || null }
  } else if (type === 'lien') {
    const url = lire(corps, 'url')
    const domaine = domaineDe(url)
    if (!domaine || url.length > 2000) return NextResponse.json({ error: 'Lien invalide' }, { status: 400 })
    // Règle 2.1 : pour une source interdite (Facebook, Instagram, LinkedIn, WhatsApp), on ne garde
    // que le domaine, jamais l'adresse complète (elle peut contenir un numéro ou un identifiant).
    ligne = { type: 'lien', url: estDomaineInterdit(domaine) ? `https://${domaine}` : url, domaine }
  } else if (type === 'texte') {
    const texte = lire(corps, 'texte')
    if (!texte || texte.length > TEXTE_MAX) return NextResponse.json({ error: 'Texte vide ou trop long' }, { status: 400 })
    // Règle 2.3 : le texte original n'est jamais stocké, seulement sa version masquée
    ligne = { type: 'texte', texte_masque: masquerTexte(texte).texte }
  } else {
    return NextResponse.json({ error: 'Type de dépôt inconnu' }, { status: 400 })
  }

  const admin = makeAdminClient()
  const { data, error } = await admin.from('collecte_depots')
    .insert({ ...ligne, cree_par: acces.userId })
    .select('id').single()
  if (error || !data) return NextResponse.json({ error: 'Dépôt impossible' }, { status: 500 })

  const id = data.id as string
  after(async () => { await traiterDepot(makeAdminClient(), id) })
  return NextResponse.json({ id })
}

export async function GET(request: Request) {
  const acces = await verifierAdmin(request)
  if (!acces.ok) return NextResponse.json({ error: 'Non autorisé' }, { status: 401 })
  const { data, error } = await makeAdminClient().from('collecte_depots')
    .select('id, type, fichier_nom, url, domaine, statut, raison, nb_evenements, essais, cree_le, traite_le')
    .order('cree_le', { ascending: false })
    .limit(50)
  if (error) return NextResponse.json({ error: 'Lecture impossible' }, { status: 500 })
  return NextResponse.json({ depots: data ?? [] })
}
