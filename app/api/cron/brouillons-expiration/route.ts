import { NextResponse } from 'next/server'
import { makeAdminClient } from '../../../../lib/adminAuth'
import { TEXTES_AVERTISSEMENT, envoyerEmailAvertissement, langueNotif, supprimerImageSiOrpheline } from '../../../../lib/brouillons'

// Brouillons d'événements : avertissements J-7 et J-1 (notification dans l'app + e-mail Brevo
// à l'auteur et à tous les gestionnaires de l'organisation : owner, admin, éditeur), puis suppression
// à la date d'expiration (plan gratuit : 30 jours après la création). Décision de Handgod, 2 déc. 2026.

export const maxDuration = 60
const PAR_PASSAGE = 300
const JOUR = 86400000

interface Ligne { id: string; user_id: string; organisation_id: string | null; titre: string | null; image_url: string | null }

export async function GET(request: Request) {
  if (request.headers.get('x-internal-secret') !== process.env.INTERNAL_API_SECRET) {
    return NextResponse.json({ error: 'Non autorisé' }, { status: 401 })
  }
  const admin = makeAdminClient()
  const maintenant = Date.now()
  const iso = (ms: number) => new Date(ms).toISOString()
  const colonnes = 'id, user_id, organisation_id, titre, image_url'

  // 1) Suppression des brouillons expirés
  const { data: expires, error: e1 } = await admin.from('evenements_brouillons').select(colonnes)
    .lt('expire_le', iso(maintenant)).limit(PAR_PASSAGE)
  if (e1) return NextResponse.json({ error: 'Lecture impossible' }, { status: 500 })
  let supprimes = 0
  for (const b of (expires ?? []) as Ligne[]) {
    const { error } = await admin.from('evenements_brouillons').delete().eq('id', b.id)
    if (error) continue
    supprimes++
    await supprimerImageSiOrpheline(admin, b.image_url, b.id)
  }

  // 2) Avertissements : J-1 d'abord (un brouillon averti à J-1 ne reçoit plus celui de J-7)
  const [{ data: j1 }, { data: j7 }] = await Promise.all([
    admin.from('evenements_brouillons').select(colonnes)
      .gte('expire_le', iso(maintenant)).lt('expire_le', iso(maintenant + JOUR)).is('averti_j1_le', null).limit(PAR_PASSAGE),
    admin.from('evenements_brouillons').select(colonnes)
      .gte('expire_le', iso(maintenant + JOUR)).lt('expire_le', iso(maintenant + 7 * JOUR)).is('averti_j7_le', null).limit(PAR_PASSAGE),
  ])
  const a1 = await avertir(admin, (j1 ?? []) as Ligne[], 'j1')
  const a7 = await avertir(admin, (j7 ?? []) as Ligne[], 'j7')

  return NextResponse.json({ supprimes, avertis_j1: a1, avertis_j7: a7 })
}

async function avertir(admin: ReturnType<typeof makeAdminClient>, lignes: Ligne[], quand: 'j1' | 'j7'): Promise<number> {
  if (lignes.length === 0) return 0
  const orgIds = [...new Set(lignes.map(l => l.organisation_id).filter((v): v is string => !!v))]
  const [{ data: orgs }, { data: membres }] = await Promise.all([
    orgIds.length ? admin.from('organisations').select('id, slug, nom, owner_id').in('id', orgIds) : Promise.resolve({ data: [] }),
    orgIds.length ? admin.from('organisation_membres').select('org_id, user_id').in('org_id', orgIds).in('role', ['owner', 'admin', 'editeur']) : Promise.resolve({ data: [] }),
  ])
  const orgParId = new Map(((orgs ?? []) as { id: string; slug: string; nom: string; owner_id: string | null }[]).map(o => [o.id, o]))
  const destinataires = (l: Ligne): string[] => {
    const ids = new Set<string>([l.user_id])
    if (l.organisation_id) {
      const o = orgParId.get(l.organisation_id)
      if (o?.owner_id) ids.add(o.owner_id)
      for (const m of (membres ?? []) as { org_id: string; user_id: string }[]) if (m.org_id === l.organisation_id) ids.add(m.user_id)
    }
    return [...ids]
  }
  const tous = [...new Set(lignes.flatMap(destinataires))]
  const { data: profils } = await admin.from('profiles').select('id, langue_preference').in('id', tous)
  const langueDe = new Map(((profils ?? []) as { id: string; langue_preference: string | null }[]).map(p => [p.id, langueNotif(p.langue_preference)]))

  let n = 0
  for (const l of lignes) {
    const slug = l.organisation_id ? orgParId.get(l.organisation_id)?.slug : null
    const lien = slug ? `/organisation/${slug}/gerer/evenements/brouillons` : `/ajouter?brouillon=${l.id}`
    const notifs = destinataires(l).map(uid => {
      const t = TEXTES_AVERTISSEMENT[langueDe.get(uid) ?? 'fr']
      return {
        user_id: uid, type: 'brouillon_expiration', lu: false, lien,
        titre: quand === 'j1' ? t.titre1 : t.titre7,
        message: t.message.replace('{titre}', l.titre?.trim() || t.sansTitre),
      }
    })
    const { error } = await admin.from('notifications').insert(notifs)
    if (error) continue
    // E-mails (un par destinataire, dans sa langue)
    const nomOrg = l.organisation_id ? orgParId.get(l.organisation_id)?.nom ?? 'LOTBO' : 'LOTBO'
    for (const uid of destinataires(l)) {
      const { data: u } = await admin.auth.admin.getUserById(uid)
      const email = u?.user?.email
      if (!email) continue
      const langue = langueDe.get(uid) ?? 'fr'
      await envoyerEmailAvertissement(email, langue, quand, l.titre?.trim() || TEXTES_AVERTISSEMENT[langue].sansTitre, nomOrg, lien)
    }
    const maj = quand === 'j1'
      ? { averti_j1_le: new Date().toISOString(), averti_j7_le: new Date().toISOString() }
      : { averti_j7_le: new Date().toISOString() }
    await admin.from('evenements_brouillons').update(maj).eq('id', l.id)
    n++
  }
  return n
}
