import { NextResponse } from 'next/server'
import { contexteSocial } from '../../../../lib/socialServeur'
import { acteurs, socialRestreint } from '../../../../lib/social'
import {
  DUREE_FIL_JOURS, estExpressionAnsanm, estPublicPartage, estTypePartage,
  type ExpressionAnsanm, type MonPartage, type PartageFil, type PublicPartage, type TypePartage,
} from '../../../../lib/partagesAnsanm'
import { FILTRE_EVENEMENT_PUBLIC, estEvenementPublic } from '../../../../lib/visibilite'
import type { StatsAnniversaire } from '../../../../lib/textesAnniversaire'

// Partager sur Ansanm (maquette validée le 19 déc. 2026), derrière l'interrupteur « social_leger ».
// GET                              → partages visibles par moi dans le fil
// GET ?anniversaire_id= | ?evenement_id=  → mon partage pour ce palier / cet événement (ou null), et si je peux partager
// POST { type, public, anniversaire_id | evenement_id + expression } → publie (ou remet en ligne) ma carte
// Visibilité : 'tous' = tout membre connecté ; 'abonnes' = mes abonnés ; jamais pour un profil privé,
// un membre absent d'Ansanm, ni entre membres qui se sont bloqués. Jamais pour un événement privé ou discret.

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i
const AUCUN_CACHE = { 'Cache-Control': 'private, no-store' }

type Ligne = {
  id: string; user_id: string; type: TypePartage; public: PublicPartage; anniversaire_id: string | null
  evenement_id: string | null; expression: ExpressionAnsanm | null; created_at: string
}

/** Fin d'affichage d'un « Je serai là » : le lendemain du dernier jour de l'événement, 6 h UTC. */
function finEvenement(dateDebut: string | null, dateFin: string | null): string {
  const jour = (dateFin || dateDebut || '').slice(0, 10)
  const d = /^\d{4}-\d{2}-\d{2}$/.test(jour) ? new Date(`${jour}T06:00:00Z`) : new Date(Date.now() + 30 * 86400000)
  if (/^\d{4}-\d{2}-\d{2}$/.test(jour)) d.setUTCDate(d.getUTCDate() + 1)
  return d.toISOString()
}

export async function GET(request: Request) {
  const ctx = await contexteSocial(request)
  if (!ctx.ok) return ctx.reponse
  const { db, userId } = ctx
  const url = new URL(request.url)

  // ── Mon partage pour un palier ou un événement ──
  const anniversaireId = url.searchParams.get('anniversaire_id')
  const evenementId = url.searchParams.get('evenement_id')
  if (anniversaireId || evenementId) {
    const cle = anniversaireId ? 'anniversaire_id' : 'evenement_id'
    const valeur = anniversaireId ?? evenementId ?? ''
    if (!UUID.test(valeur)) return NextResponse.json({ error: 'REQUETE' }, { status: 400 })
    const [{ data: p }, { data: prof }, { count }, evPublic] = await Promise.all([
      db.from('partages_ansanm').select('id, public, expression').eq('user_id', userId).eq(cle, valeur).is('retire_le', null).maybeSingle(),
      db.from('profiles').select('profil_prive').eq('id', userId).maybeSingle(),
      // peut : le palier est le mien / j'ai dit « Je serai là » à cet événement
      anniversaireId
        ? db.from('anniversaires_lotbo').select('id', { count: 'exact', head: true }).eq('id', valeur).eq('user_id', userId)
        : db.from('participations').select('id', { count: 'exact', head: true }).eq('evenement_id', valeur).eq('user_id', userId),
      anniversaireId
        ? Promise.resolve(true)
        : db.from('evenements').select('id', { count: 'exact', head: true }).eq('id', valeur).or(FILTRE_EVENEMENT_PUBLIC).then(r => (r.count ?? 0) > 0),
    ])
    const prive = !!(prof as { profil_prive: boolean | null } | null)?.profil_prive
    return NextResponse.json({ partage: (p as MonPartage | null) ?? null, prive, peut: (count ?? 0) > 0 && evPublic }, { headers: AUCUN_CACHE })
  }

  // ── Fil : partages des 14 derniers jours encore en ligne ──
  const depuis = new Date(Date.now() - DUREE_FIL_JOURS * 86400000).toISOString()
  const maintenant = new Date().toISOString()
  const { data: brut } = await db.from('partages_ansanm')
    .select('id, user_id, type, public, anniversaire_id, evenement_id, expression, created_at')
    .is('retire_le', null).gte('created_at', depuis).or(`expire_le.is.null,expire_le.gt.${maintenant}`)
    .order('created_at', { ascending: false }).limit(120)
  const lignes = (brut ?? []) as Ligne[]
  if (!lignes.length) return NextResponse.json({ partages: [] }, { headers: AUCUN_CACHE })

  const auteurs = [...new Set(lignes.map(l => l.user_id))]
  const autres = auteurs.filter(a => a !== userId)
  const [{ data: profs }, { data: suivis }, { data: blocs }] = await Promise.all([
    db.from('profiles').select('id, visible_ansanm, profil_prive').in('id', auteurs),
    autres.length ? db.from('suivis_utilisateurs').select('suivi_id').eq('suiveur_id', userId).in('suivi_id', autres) : Promise.resolve({ data: [] }),
    autres.length ? db.from('blocages_utilisateurs').select('bloqueur_id, bloque_id')
      .or(`and(bloqueur_id.eq.${userId},bloque_id.in.(${autres.join(',')})),and(bloque_id.eq.${userId},bloqueur_id.in.(${autres.join(',')}))`)
      : Promise.resolve({ data: [] }),
  ])
  const montres = new Set(((profs ?? []) as { id: string; visible_ansanm: boolean | null; profil_prive: boolean | null }[])
    .filter(p => p.visible_ansanm !== false && !p.profil_prive).map(p => p.id))
  const jeSuis = new Set(((suivis ?? []) as { suivi_id: string }[]).map(s => s.suivi_id))
  const bloques = new Set(((blocs ?? []) as { bloqueur_id: string; bloque_id: string }[])
    .map(b => b.bloqueur_id === userId ? b.bloque_id : b.bloqueur_id))

  const visibles = lignes.filter(l => {
    if (l.user_id === userId) return true
    if (!montres.has(l.user_id) || bloques.has(l.user_id)) return false
    return l.public === 'tous' || jeSuis.has(l.user_id)
  }).slice(0, 60)
  if (!visibles.length) return NextResponse.json({ partages: [] }, { headers: AUCUN_CACHE })

  const idsAnniv = visibles.map(l => l.anniversaire_id).filter((x): x is string => !!x)
  const idsEv = [...new Set(visibles.map(l => l.evenement_id).filter((x): x is string => !!x))]
  const auteursEv = [...new Set(visibles.filter(l => l.type === 'serai_la').map(l => l.user_id))]
  const [noms, { data: annivs }, { data: evs }, { data: mesParts }, { data: partsAuteurs }] = await Promise.all([
    acteurs(db, visibles.map(l => l.user_id)),
    idsAnniv.length ? db.from('anniversaires_lotbo').select('id, palier, stats').in('id', idsAnniv) : Promise.resolve({ data: [] }),
    idsEv.length ? db.from('evenements').select('id, titre, ville, date_debut, heure_debut, image_url, categorie, statut').in('id', idsEv).or(FILTRE_EVENEMENT_PUBLIC) : Promise.resolve({ data: [] }),
    idsEv.length ? db.from('participations').select('evenement_id').eq('user_id', userId).in('evenement_id', idsEv) : Promise.resolve({ data: [] }),
    // Une personne qui ne dit plus « Je serai là » : sa carte ne s'affiche plus
    idsEv.length ? db.from('participations').select('user_id, evenement_id').in('user_id', auteursEv).in('evenement_id', idsEv).limit(1000) : Promise.resolve({ data: [] }),
  ])
  const toujours = new Set(((partsAuteurs ?? []) as { user_id: string; evenement_id: string }[]).map(p => `${p.user_id}|${p.evenement_id}`))
  const annivMap = new Map(((annivs ?? []) as { id: string; palier: string; stats: Partial<StatsAnniversaire> | null }[]).map(a => [a.id, a]))
  const evMap = new Map(((evs ?? []) as { id: string; titre: string; ville: string | null; date_debut: string | null; heure_debut: string | null; image_url: string | null; categorie: string | null; statut: string | null }[])
    .filter(e => e.statut === 'approuve').map(e => [e.id, e]))
  const mesEvs = new Set(((mesParts ?? []) as { evenement_id: string }[]).map(p => p.evenement_id))
  const nbPart = new Map<string, number>()
  await Promise.all(idsEv.filter(id => evMap.has(id)).map(async id => {
    const { count } = await db.from('participations').select('id', { count: 'exact', head: true }).eq('evenement_id', id)
    nbPart.set(id, count ?? 0)
  }))

  const partages: PartageFil[] = []
  for (const l of visibles) {
    const auteur = noms.get(l.user_id)
    if (!auteur) continue
    const base = { id: l.id, type: l.type, public: l.public, created_at: l.created_at, auteur, mien: l.user_id === userId, suivi: jeSuis.has(l.user_id) }
    if (l.type === 'palier') {
      const a = l.anniversaire_id ? annivMap.get(l.anniversaire_id) : undefined
      if (!a) continue
      const s = a.stats ?? {}
      partages.push({ ...base, palier: { anniversaire_id: a.id, palier: a.palier, stats: { evenements: s.evenements, villes: s.villes, points: s.points, inscrit_le: s.inscrit_le } } })
    } else {
      const e = l.evenement_id ? evMap.get(l.evenement_id) : undefined
      if (!e || !l.expression || !toujours.has(`${l.user_id}|${e.id}`)) continue
      partages.push({ ...base, evenement: {
        id: e.id, titre: e.titre, ville: e.ville, date_debut: e.date_debut, heure_debut: e.heure_debut, image_url: e.image_url, categorie: e.categorie,
        expression: l.expression, nb_participants: nbPart.get(e.id) ?? 0, moi_aussi: mesEvs.has(e.id),
      } })
    }
  }
  return NextResponse.json({ partages }, { headers: AUCUN_CACHE })
}

export async function POST(request: Request) {
  const ctx = await contexteSocial(request)
  if (!ctx.ok) return ctx.reponse
  const { db, userId } = ctx
  const corps = (await request.json().catch(() => null)) as
    { type?: unknown; public?: unknown; anniversaire_id?: unknown; evenement_id?: unknown; expression?: unknown } | null
  if (!estTypePartage(corps?.type) || !estPublicPartage(corps?.public)) return NextResponse.json({ error: 'REQUETE' }, { status: 400 })
  const type = corps.type
  const pub = corps.public

  const { data: prof } = await db.from('profiles').select('profil_prive').eq('id', userId).maybeSingle()
  if ((prof as { profil_prive: boolean | null } | null)?.profil_prive) return NextResponse.json({ error: 'PRIVE' }, { status: 403 })
  if (await socialRestreint(db, userId)) return NextResponse.json({ error: 'RESTREINT' }, { status: 403 })

  let cle: 'anniversaire_id' | 'evenement_id'
  let valeur: string
  let expression: ExpressionAnsanm | null = null
  let expireLe: string | null = null

  if (type === 'palier') {
    valeur = typeof corps.anniversaire_id === 'string' ? corps.anniversaire_id : ''
    if (!UUID.test(valeur)) return NextResponse.json({ error: 'REQUETE' }, { status: 400 })
    const { data: a } = await db.from('anniversaires_lotbo').select('id').eq('id', valeur).eq('user_id', userId).maybeSingle()
    if (!a) return NextResponse.json({ error: 'INTROUVABLE' }, { status: 404 })
    cle = 'anniversaire_id'
  } else {
    valeur = typeof corps.evenement_id === 'string' ? corps.evenement_id : ''
    if (!UUID.test(valeur)) return NextResponse.json({ error: 'REQUETE' }, { status: 400 })
    // Seulement les 7 expressions prédéfinies : le texte libre reste réservé aux réseaux
    if (!estExpressionAnsanm(corps.expression)) return NextResponse.json({ error: 'EXPRESSION' }, { status: 400 })
    expression = corps.expression
    const [{ data: ev }, { count }] = await Promise.all([
      db.from('evenements').select('id, statut, visibilite, date_debut, date_fin, annule_at').eq('id', valeur).maybeSingle(),
      db.from('participations').select('id', { count: 'exact', head: true }).eq('evenement_id', valeur).eq('user_id', userId),
    ])
    const e = ev as { id: string; statut: string | null; visibilite: string | null; date_debut: string | null; date_fin: string | null; annule_at: string | null } | null
    if (!e || e.statut !== 'approuve' || e.annule_at || !estEvenementPublic(e.visibilite)) return NextResponse.json({ error: 'INTROUVABLE' }, { status: 404 })
    if (!count) return NextResponse.json({ error: 'PAS_INSCRIT' }, { status: 400 })   // il faut avoir dit « Je serai là »
    expireLe = finEvenement(e.date_debut, e.date_fin)
    if (new Date(expireLe).getTime() <= Date.now()) return NextResponse.json({ error: 'PASSE' }, { status: 400 })
    cle = 'evenement_id'
  }

  // Une carte par palier / événement : on remet en ligne (et on met à jour) celle qui existe déjà
  const { data: existant } = await db.from('partages_ansanm').select('id, retire_par_admin, retire_le').eq('user_id', userId).eq('type', type).eq(cle, valeur).maybeSingle()
  const ex = existant as { id: string; retire_par_admin: boolean; retire_le: string | null } | null
  if (ex?.retire_par_admin) return NextResponse.json({ error: 'RETIRE_ADMIN' }, { status: 403 })
  const champs = { public: pub, expression, expire_le: expireLe, retire_le: null }
  const { data, error } = ex
    // Remise en ligne après un retrait : la carte revient en haut du fil
    ? await db.from('partages_ansanm').update(ex.retire_le ? { ...champs, created_at: new Date().toISOString() } : champs).eq('id', ex.id).select('id, public, expression').single()
    : await db.from('partages_ansanm').insert({ user_id: userId, type, [cle]: valeur, ...champs }).select('id, public, expression').single()
  if (error || !data) return NextResponse.json({ error: 'ENREGISTREMENT' }, { status: 500 })
  return NextResponse.json({ partage: data as MonPartage })
}
