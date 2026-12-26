import { NextResponse } from 'next/server'
import { contexteSocial } from '../../../../lib/socialServeur'
import { acteurs, memePays, nomsPays, type ElementFil } from '../../../../lib/social'
import { FILTRE_EVENEMENT_PUBLIC } from '../../../../lib/visibilite'

// Fil Ansanm « Les personnes que tu suis » (n° 16) : événements publiés et badges obtenus,
// seulement des contributions publiques, de membres qui apparaissent dans Ansanm et n'ont pas un profil privé.
// Pour l'instant limité au pays du visiteur (d'après son adresse IP, rien n'est enregistré) ;
// pays inconnu : pas de filtre.

export async function GET(request: Request) {
  const ctx = await contexteSocial(request)
  if (!ctx.ok) return ctx.reponse
  const { db, userId } = ctx

  const { data: suivis } = await db.from('suivis_utilisateurs').select('suivi_id').eq('suiveur_id', userId).limit(500)
  const ids = ((suivis ?? []) as { suivi_id: string }[]).map(s => s.suivi_id)
  if (!ids.length) return NextResponse.json({ fil: [], suit: 0 })

  const { data: profs } = await db.from('profiles').select('id, visible_ansanm, profil_prive').in('id', ids)
  const montres = ((profs ?? []) as { id: string; visible_ansanm: boolean | null; profil_prive: boolean | null }[])
    .filter(p => p.visible_ansanm !== false && !p.profil_prive).map(p => p.id)
  if (!montres.length) return NextResponse.json({ fil: [], suit: ids.length })

  const pays = nomsPays((request.headers.get('x-vercel-ip-country') ?? '').toUpperCase())
  const [{ data: evs }, { data: badges }] = await Promise.all([
    db.from('evenements').select('id, titre, ville, pays, user_id, created_at').in('user_id', montres).eq('statut', 'approuve').or(FILTRE_EVENEMENT_PUBLIC)
      .order('created_at', { ascending: false }).limit(60),
    db.from('activite_communautaire').select('user_id, ville, contenu, created_at').eq('type', 'badge_debloque').in('user_id', montres)
      .order('created_at', { ascending: false }).limit(30),
  ])
  const noms = await acteurs(db, montres)
  const fil: ElementFil[] = []
  for (const e of (evs ?? []) as { id: string; titre: string; ville: string | null; pays: string | null; user_id: string; created_at: string }[]) {
    if (pays.length && !pays.some(p => memePays(p, e.pays))) continue
    const personne = noms.get(e.user_id)
    if (personne) fil.push({ type: 'publie', date: e.created_at, personne, evenement: { id: e.id, titre: e.titre, ville: e.ville } })
  }
  for (const b of (badges ?? []) as { user_id: string; contenu: unknown; created_at: string }[]) {
    const personne = noms.get(b.user_id)
    const contenu = b.contenu && typeof b.contenu === 'object' ? b.contenu as Record<string, unknown> : {}
    if (personne) fil.push({ type: 'badge', date: b.created_at, personne, badge: typeof contenu.badge === 'string' ? contenu.badge : null,
      badge_type: contenu.type === 'organisateur' ? 'organisateur' : contenu.type === 'contributeur' ? 'contributeur' : null })
  }
  fil.sort((a, b) => b.date.localeCompare(a.date))
  return NextResponse.json({ fil: fil.slice(0, 30), suit: ids.length }, { headers: { 'Cache-Control': 'private, no-store' } })
}
