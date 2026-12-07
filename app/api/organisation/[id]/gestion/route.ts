import { NextResponse } from 'next/server'
import { makeAdminClient, verifierUtilisateurConnecte } from '../../../../../lib/adminAuth'
import { roleGestion } from '../../../../../lib/organisation/droits'
import { fonctionnaliteVisible } from '../../../../../lib/fonctionnalites'

// Espace de gestion d'une organisation : rôle, compteurs d'événements, critères des badges.
const SEUIL_EVENEMENTS = 3
const SEUIL_ANCIENNETE_JOURS = 30

export async function GET(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const acces = await verifierUtilisateurConnecte(request)
  if (!acces.ok || !acces.userId) return NextResponse.json({ error: 'Non connecté' }, { status: 401 })
  const { id } = await params
  const admin = makeAdminClient()
  const role = await roleGestion(admin, id, acces.userId)
  if (!role) return NextResponse.json({ error: 'Non autorisé' }, { status: 403 })

  const { data: org } = await admin.from('organisations')
    .select('id, nom, slug, owner_id, logo_url, description, email_contact_verifie, site_web, verified, created_at')
    .eq('id', id).maybeSingle()
  if (!org) return NextResponse.json({ error: 'Introuvable' }, { status: 404 })

  const aujourdhui = new Date().toISOString().slice(0, 10)
  const base = () => admin.from('evenements').select('id', { count: 'exact', head: true }).eq('organisation_id', id).is('parent_id', null)
  const compter = async (f: (q: ReturnType<typeof base>) => ReturnType<typeof base>) => (await f(base())).count ?? 0

  const [aVenir, enCours, passes, approuves, signalements, categories, admins, brouillons] = await Promise.all([
    compter(q => q.gt('date_debut', aujourdhui)),
    compter(q => q.lte('date_debut', aujourdhui).or(`date_fin.gte.${aujourdhui},and(date_fin.is.null,date_debut.eq.${aujourdhui})`)),
    compter(q => q.lt('date_debut', aujourdhui).or(`date_fin.lt.${aujourdhui},date_fin.is.null`)),
    compter(q => q.eq('statut', 'approuve')),
    admin.from('signalements').select('id', { count: 'exact', head: true }).eq('organisation_id', id).eq('statut', 'nouveau').then(r => r.count ?? 0),
    admin.from('organisation_categories_liees').select('organisation_id', { count: 'exact', head: true }).eq('organisation_id', id).then(r => r.count ?? 0),
    admin.from('organisation_membres').select('user_id').eq('org_id', id).in('role', ['owner', 'admin']).then(r => (r.data ?? []).map(m => m.user_id as string)),
    admin.from('evenements_brouillons').select('id', { count: 'exact', head: true }).eq('organisation_id', id).then(r => r.count ?? 0),
  ])
  const ids = [...new Set([...admins, org.owner_id as string | undefined].filter((v): v is string => !!v))]
  const { data: profils } = ids.length ? await admin.from('profiles').select('charte_organisateur').in('id', ids) : { data: [] }
  const chartes = (profils ?? []).length > 0 && (profils ?? []).every(p => p.charte_organisateur === true)

  const profil = {
    logo: !!org.logo_url, description: !!org.description?.trim(), email_verifie: !!org.email_contact_verifie,
    site_web: !!org.site_web?.trim(), categorie: categories > 0, charte_organisateur: chartes,
  }
  const anciennete = new Date(org.created_at as string).getTime() < Date.now() - SEUIL_ANCIENNETE_JOURS * 86400000
  const { visible: avisVisible } = await fonctionnaliteVisible(admin, 'avis_organisations', acces.userId)
  return NextResponse.json({
    role,
    avisVisible,
    org: { id: org.id, nom: org.nom, slug: org.slug, logo_url: org.logo_url },
    compteurs: { a_venir: aVenir, en_cours: enCours, passes, brouillons },
    badges: {
      verifie: !!org.verified,
      profil,
      criteres: {
        profil_complet: profil.logo && profil.description && profil.email_verifie && profil.site_web,
        evenements: { n: approuves, seuil: SEUIL_EVENEMENTS, ok: approuves >= SEUIL_EVENEMENTS },
        anciennete,
        signalements: signalements === 0,
      },
    },
  })
}
