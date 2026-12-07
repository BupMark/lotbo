import { NextResponse } from 'next/server'
import { makeAdminClient, verifierUtilisateurConnecte } from '../../../../../lib/adminAuth'

// Modifier les informations d'une organisation (propriétaire ou admin de l'organisation).
// Avant le 1er déc. 2026, la page écrivait directement depuis le navigateur : quand les règles de
// sécurité refusaient la ligne, Supabase ne renvoyait aucune erreur et rien n'était enregistré.
// Ici les droits sont vérifiés côté serveur, puis l'écriture passe par la clé service.

const TEXTES = ['nom', 'slogan', 'description', 'telephone', 'ville', 'pays', 'site_web', 'email_contact', 'logo_url', 'cover_url'] as const
const LONGUEUR_MAX: Record<string, number> = { nom: 120, slogan: 200, description: 5000 }

export async function PATCH(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const acces = await verifierUtilisateurConnecte(request)
  if (!acces.ok || !acces.userId) return NextResponse.json({ error: 'Non connecté' }, { status: 401 })
  const { id } = await params
  const admin = makeAdminClient()

  const { data: org } = await admin.from('organisations').select('id, owner_id, email_contact, email_contact_verifie').eq('id', id).maybeSingle()
  if (!org) return NextResponse.json({ error: 'Organisation introuvable' }, { status: 404 })
  let autorise = org.owner_id === acces.userId
  if (!autorise) {
    const { data: membre } = await admin.from('organisation_membres').select('role')
      .eq('org_id', id).eq('user_id', acces.userId).maybeSingle()
    autorise = membre?.role === 'owner' || membre?.role === 'admin'
  }
  if (!autorise) return NextResponse.json({ error: 'Non autorisé' }, { status: 403 })

  const brut: unknown = await request.json().catch(() => null)
  if (typeof brut !== 'object' || brut === null) return NextResponse.json({ error: 'Requête invalide' }, { status: 400 })
  const corps = brut as Record<string, unknown>

  const maj: Record<string, string | boolean | null> = {}
  for (const cle of TEXTES) {
    if (!(cle in corps)) continue
    const v = typeof corps[cle] === 'string' ? (corps[cle] as string).trim().slice(0, LONGUEUR_MAX[cle] ?? 300) : ''
    maj[cle] = v || null
  }
  if ('nom' in maj && !maj.nom) return NextResponse.json({ error: 'Le nom est obligatoire' }, { status: 400 })
  // Logo et couverture : seulement des fichiers de nos propres buckets Supabase (pas d'image hébergée ailleurs)
  const stockage = `${process.env.NEXT_PUBLIC_SUPABASE_URL}/storage/v1/object/public/`
  if (typeof maj.logo_url === 'string' && !maj.logo_url.startsWith(`${stockage}logos-organisations/`)) delete maj.logo_url
  if (typeof maj.cover_url === 'string' && !maj.cover_url.startsWith(`${stockage}covers-organisations/`)) delete maj.cover_url
  // Changer l'e-mail de contact annule sa vérification
  if ('email_contact' in maj && maj.email_contact !== (org.email_contact ?? null)) maj.email_contact_verifie = false

  const { data: ligne, error } = await admin.from('organisations').update(maj).eq('id', id).select('id').maybeSingle()
  if (error || !ligne) return NextResponse.json({ error: error?.message ?? 'Enregistrement impossible' }, { status: 500 })

  if (Array.isArray(corps.categories)) {
    const ids = corps.categories.filter((c): c is number => Number.isInteger(c)).slice(0, 12)
    await admin.from('organisation_categories_liees').delete().eq('organisation_id', id)
    if (ids.length) {
      const { error: errCat } = await admin.from('organisation_categories_liees').insert(ids.map(categorie_id => ({ organisation_id: id, categorie_id })))
      if (errCat) return NextResponse.json({ error: errCat.message }, { status: 500 })
    }
  }
  return NextResponse.json({ success: true, email_contact_verifie: maj.email_contact_verifie ?? org.email_contact_verifie })
}
