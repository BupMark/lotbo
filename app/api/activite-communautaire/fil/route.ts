import { FILTRE_EVENEMENT_PUBLIC } from '../../../../lib/visibilite'
import { NextResponse } from 'next/server'
import { createClient } from '@supabase/supabase-js'
import { verifierUtilisateurConnecte } from '../../../../lib/adminAuth'
import { fonctionnaliteVisible } from '../../../../lib/fonctionnalites'
import { acteurs, type ActeurPublic } from '../../../../lib/social'
import { verifiesParmi } from '../../../../lib/compteVerifie'

function makeAdminClient() {
  return createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_ROLE_KEY!,
    { auth: { autoRefreshToken: false, persistSession: false } }
  )
}

type Langue = 'fr' | 'en' | 'es' | 'pt' | 'ht'
const LANGUES_VALIDES: Langue[] = ['fr', 'en', 'es', 'pt', 'ht']

const TYPES_AVEC_PRENOMS = new Set(['badge_debloque', 'palier_anciennete', 'anniversaire', 'premier_en_ville'])

type LibelleFn = (n: number, ville: string | null) => string

const LIBELLES: Record<string, Record<Langue, LibelleFn>> = {
  evenement_approuve: {
    fr: (n, ville) => `${n} nouvel${n > 1 ? 's' : ''} événement${n > 1 ? 's' : ''} approuvé${n > 1 ? 's' : ''}${ville ? ` à ${ville}` : ''}`,
    en: (n, ville) => `${n} new event${n > 1 ? 's' : ''} approved${ville ? ` in ${ville}` : ''}`,
    es: (n, ville) => `${n} nuevo${n > 1 ? 's' : ''} evento${n > 1 ? 's' : ''} aprobado${n > 1 ? 's' : ''}${ville ? ` en ${ville}` : ''}`,
    pt: (n, ville) => `${n} novo${n > 1 ? 's' : ''} evento${n > 1 ? 's' : ''} aprovado${n > 1 ? 's' : ''}${ville ? ` em ${ville}` : ''}`,
    ht: (n, ville) => `${n} nouvo evènman apwouve${ville ? ` nan ${ville}` : ''}`,
  },
  nouveau_membre: {
    fr: (n) => `${n} nouveau${n > 1 ? 'x' : ''} membre${n > 1 ? 's' : ''} ${n > 1 ? 'ont' : 'a'} rejoint LOTBO`,
    en: (n) => `${n} new member${n > 1 ? 's' : ''} joined LOTBO`,
    es: (n) => `${n} nuevo${n > 1 ? 's' : ''} miembro${n > 1 ? 's' : ''} se ${n > 1 ? 'unieron' : 'unió'} a LOTBO`,
    pt: (n) => `${n} novo${n > 1 ? 's' : ''} membro${n > 1 ? 's' : ''} ${n > 1 ? 'entraram' : 'entrou'} no LOTBO`,
    ht: (n) => `${n} nouvo manm vin jwenn LOTBO`,
  },
  objectif_enqueteur: {
    fr: (n, ville) => `${n} enquêteur${n > 1 ? 's' : ''} terrain ${n > 1 ? 'ont' : 'a'} atteint son objectif${ville ? ` à ${ville}` : ''}`,
    en: (n, ville) => `${n} field investigator${n > 1 ? 's' : ''} reached their goal${ville ? ` in ${ville}` : ''}`,
    es: (n, ville) => `${n} investigador${n > 1 ? 'es' : ''} de campo ${n > 1 ? 'alcanzaron' : 'alcanzó'} su objetivo${ville ? ` en ${ville}` : ''}`,
    pt: (n, ville) => `${n} investigador${n > 1 ? 'es' : ''} de campo ${n > 1 ? 'atingiram' : 'atingiu'} sua meta${ville ? ` em ${ville}` : ''}`,
    ht: (n, ville) => `${n} anketè teren atenn objektif yo${ville ? ` nan ${ville}` : ''}`,
  },
  badge_debloque: {
    fr: (n) => `${n > 1 ? 'ont' : 'a'} débloqué un badge`,
    en: () => 'unlocked a badge',
    es: (n) => `${n > 1 ? 'desbloquearon' : 'desbloqueó'} una insignia`,
    pt: (n) => `${n > 1 ? 'desbloquearam' : 'desbloqueou'} um badge`,
    ht: () => 'debloke yon badj',
  },
  // Badge « Premier à publier » (19 déc. 2026) : une ville par ligne
  premier_en_ville: {
    fr: (n, ville) => `${n > 1 ? 'ont' : 'a'} publié le premier événement de ${ville} sur LOTBO`,
    en: (n, ville) => `published the first event in ${ville} on LOTBO`,
    es: (n, ville) => `${n > 1 ? 'publicaron' : 'publicó'} el primer evento de ${ville} en LOTBO`,
    pt: (n, ville) => `${n > 1 ? 'publicaram' : 'publicou'} o primeiro evento de ${ville} no LOTBO`,
    ht: (n, ville) => `pibliye premye evènman nan ${ville} sou LOTBO`,
  },
  palier_anciennete: {
    fr: (n) => `${n > 1 ? 'fêtent' : 'fête'} un palier d'ancienneté sur LOTBO`,
    en: (n) => `${n > 1 ? 'are' : 'is'} celebrating a milestone on LOTBO`,
    es: (n) => `${n > 1 ? 'están' : 'está'} celebrando un hito en LOTBO`,
    pt: (n) => `${n > 1 ? 'estão' : 'está'} celebrando um marco no LOTBO`,
    ht: () => 'ap selebre yon etap sou LOTBO',
  },
  anniversaire: {
    fr: (n) => n > 1 ? 'fêtent leur anniversaire aujourd\'hui' : 'fête son anniversaire aujourd\'hui',
    en: (n) => `${n > 1 ? 'are' : 'is'} celebrating their birthday today`,
    es: (n) => `${n > 1 ? 'están' : 'está'} celebrando su cumpleaños hoy`,
    pt: (n) => `${n > 1 ? 'estão' : 'está'} celebrando seu aniversário hoje`,
    ht: () => 'ap fete anivèsè yo jodi a',
  },
  ville_top_changee: {
    fr: (n, ville) => `${ville} est maintenant #1 sur LOTBO`,
    en: (n, ville) => `${ville} is now #1 on LOTBO`,
    es: (n, ville) => `${ville} es ahora #1 en LOTBO`,
    pt: (n, ville) => `${ville} agora é #1 no LOTBO`,
    ht: (n, ville) => `${ville} se #1 kounye a sou LOTBO`,
  },
}

// Ville n° 1 déjà détrônée (7 déc. 2026) : seule la plus récente est « maintenant » n° 1
const LIBELLE_VILLE_PASSEE: Record<Langue, (ville: string | null) => string> = {
  fr: (ville) => `${ville} a été #1 sur LOTBO`,
  en: (ville) => `${ville} was #1 on LOTBO`,
  es: (ville) => `${ville} fue #1 en LOTBO`,
  pt: (ville) => `${ville} foi #1 no LOTBO`,
  ht: (ville) => `${ville} te #1 sou LOTBO`,
}

const MEMBRES_DEFAUT: Record<Langue, string> = {
  fr: 'Des membres', en: 'Some members', es: 'Algunos miembros',
  pt: 'Alguns membros', ht: 'Kèk manm',
}

const AUTRES_MOT: Record<Langue, (reste: number) => string> = {
  fr: (r) => `et ${r} autre${r > 1 ? 's' : ''}`,
  en: (r) => `and ${r} other${r > 1 ? 's' : ''}`,
  es: (r) => `y ${r} otro${r > 1 ? 's' : ''}`,
  pt: (r) => `e mais ${r} outro${r > 1 ? 's' : ''}`,
  ht: (r) => `ak ${r} lòt ankò`,
}

const contenuDe = (c: unknown): Record<string, unknown> =>
  c && typeof c === 'object' ? (c as Record<string, unknown>) : {}

function formatNoms(prenoms: string[], suffixe: string, langue: Langue): string {
  if (prenoms.length === 0) return `${MEMBRES_DEFAUT[langue]} ${suffixe}`
  if (prenoms.length <= 3) return `${prenoms.join(', ')} ${suffixe}`
  const reste = prenoms.length - 3
  return `${prenoms.slice(0, 3).join(', ')} ${AUTRES_MOT[langue](reste)} ${suffixe}`
}

export async function GET(request: Request) {
  const acces = await verifierUtilisateurConnecte(request)
  if (!acces.ok) {
    return NextResponse.json({ error: 'Non autorisé' }, { status: 401 })
  }

  const url = new URL(request.url)
  const langueParam = url.searchParams.get('langue') || 'fr'
  const langue: Langue = LANGUES_VALIDES.includes(langueParam as Langue) ? (langueParam as Langue) : 'fr'

  const admin = makeAdminClient()

  try {
    // Personnes que je suis (n° 16, social ouvert) : seulement celles qui apparaissent dans Ansanm et n'ont pas un profil privé
    const suivis = new Set<string>()
    if (acces.userId) {
      const { visible } = await fonctionnaliteVisible(admin, 'social_leger', acces.userId)
      if (visible) {
        const { data: lignes } = await admin.from('suivis_utilisateurs').select('suivi_id').eq('suiveur_id', acces.userId).limit(500)
        const ids = ((lignes ?? []) as { suivi_id: string }[]).map(l => l.suivi_id)
        if (ids.length) {
          const { data: profs } = await admin.from('profiles').select('id, visible_ansanm, profil_prive').in('id', ids)
          for (const p of (profs ?? []) as { id: string; visible_ansanm: boolean | null; profil_prive: boolean | null }[]) {
            if (p.visible_ansanm !== false && !p.profil_prive) suivis.add(p.id)
          }
        }
      }
    }

    const { data: entrees } = await admin
      .from('activite_communautaire')
      .select('id, type, user_id, ville, contenu, created_at')
      .order('created_at', { ascending: false })
      .limit(1000)

    if (!entrees || entrees.length === 0) {
      return NextResponse.json({ fil_evenements: [], fil_autres: [] })
    }

    const userIds = [...new Set(entrees.filter(e => e.user_id && (TYPES_AVEC_PRENOMS.has(e.type) || e.type === 'nouveau_membre')).map(e => e.user_id))]
    const prenomsMap = new Map<string, string>()
    // Photo et prénom pour les cartes du fil (29 nov. 2026), seulement si le membre
    // accepte d'apparaître dans Ansanm (visible_ansanm)
    const personnesMap = new Map<string, { prenom: string, photo_url: string | null }>()
    if (userIds.length > 0) {
      const { data: profils } = await admin.from('profiles').select('id, nom, photo_url, visible_ansanm').in('id', userIds)
      for (const p of profils || []) {
        const prenom = (p.nom || '').split(' ')[0] || 'Un membre'
        prenomsMap.set(p.id, prenom)
        if (p.visible_ansanm !== false) personnesMap.set(p.id, { prenom, photo_url: p.photo_url || null })
      }
    }

    const groupes = new Map<string, typeof entrees>()
    for (const e of entrees) {
      const jour = e.created_at.slice(0, 10)
      const cle = `${e.type}|${e.ville || ''}|${jour}`
      if (!groupes.has(cle)) groupes.set(cle, [])
      groupes.get(cle)!.push(e)
    }

    const fil = Array.from(groupes.entries()).map(([cle, items]) => {
      const [type, ville] = cle.split('|')
      const n = items.length
      const villeAffichee = ville || null
      const estHighlight = items.some(i =>
        contenuDe(i.contenu).certificat === true ||
        ['legende', 'elite', 'champion'].includes(String(contenuDe(i.contenu).badge ?? ''))
      )

      const libelleFn = LIBELLES[type]?.[langue]
      let libelle: string
      if (TYPES_AVEC_PRENOMS.has(type)) {
        // Une personne citée une seule fois ; l'accord du verbe suit les personnes affichées
        // (« Lambert fête », « Lambert, Ana fêtent », « Des membres fêtent »)
        const idsCites = [...new Set(items.map(i => i.user_id).filter((id): id is string => !!id && prenomsMap.has(id)))]
        const prenoms = idsCites.map(id => prenomsMap.get(id)!)
        const nAccord = prenoms.length === 1 ? 1 : 2
        libelle = libelleFn ? formatNoms(prenoms, libelleFn(nAccord, villeAffichee), langue) : type
      } else {
        libelle = libelleFn ? libelleFn(n, villeAffichee) : type
      }

      const evenementIds = type === 'evenement_approuve'
        ? items.map(i => contenuDe(i.contenu).evenement_id).filter((x): x is string => typeof x === 'string' && x.length > 0)
        : []

      const estCelebrationVille = type === 'ville_top_changee'

      const personnes = [...new Set(items.map(i => i.user_id).filter(Boolean))]
        .map(id => personnesMap.get(id as string))
        .filter((x): x is { prenom: string, photo_url: string | null } => !!x)
        .slice(0, 4)
      const premier = (items[0].contenu || {}) as Record<string, unknown>
      const details = {
        palier: typeof premier.palier === 'string' ? premier.palier : null,
        pays: typeof premier.pays === 'string' ? premier.pays : null,
        nb_evenements: typeof premier.nb_evenements === 'number' ? premier.nb_evenements : null,
        nb_villes: typeof premier.nb_villes === 'number' ? premier.nb_villes : null,
      }

      return {
        type, ville: villeAffichee, evenement_ids: evenementIds, count: n, libelle, personnes, details,
        highlight: estHighlight,
        derniere_activite: items[0].created_at,
        celebration_ville: estCelebrationVille,
      }
    })

    // Règle des annonces (12 déc. 2026) : les événements publiés par une personne que je suis forment
    // une carte personnalisée par personne, ville et jour ; ils sont retirés de la carte impersonnelle de la ville.
    type Groupe = typeof fil[number] & { personnel: boolean; suivi: boolean; auteur: ActeurPublic | null }
    const auteurParEvenement = new Map<string, string>()
    if (suivis.size) {
      const { data: evsSuivis } = await admin.from('evenements').select('id, user_id').in('user_id', [...suivis]).eq('statut', 'approuve').or(FILTRE_EVENEMENT_PUBLIC)
        .order('created_at', { ascending: false }).limit(1000)
      for (const e of (evsSuivis ?? []) as { id: string; user_id: string }[]) auteurParEvenement.set(e.id, e.user_id)
    }
    const auteurs = suivis.size ? await acteurs(admin, [...new Set(auteurParEvenement.values())]) : new Map<string, ActeurPublic>()
    // Coche « compte vérifié » (interrupteur compte_verifie, fermé : admins seulement)
    if (auteurs.size) {
      const verifies = await verifiesParmi(admin, [...auteurs.keys()], acces.userId)
      for (const [id, a] of auteurs) if (verifies.has(id)) auteurs.set(id, { ...a, verifie: true })
    }
    const groupesFinaux: Groupe[] = []
    for (const g of fil) {
      const suivi = g.type !== 'evenement_approuve' && suivis.size > 0
        && (groupes.get(`${g.type}|${g.ville || ''}|${g.derniere_activite.slice(0, 10)}`) ?? []).some(i => !!i.user_id && suivis.has(i.user_id))
      if (g.type !== 'evenement_approuve' || !auteurParEvenement.size) { groupesFinaux.push({ ...g, personnel: false, suivi, auteur: null }); continue }
      const items = groupes.get(`${g.type}|${g.ville || ''}|${g.derniere_activite.slice(0, 10)}`) ?? []
      const parAuteur = new Map<string, { ids: string[]; derniere: string }>()
      const restants: string[] = []
      for (const i of items) {
        const id = contenuDe(i.contenu).evenement_id
        if (typeof id !== 'string' || !id) continue
        const auteur = auteurParEvenement.get(id)
        if (auteur && auteurs.has(auteur)) {
          const p = parAuteur.get(auteur) ?? { ids: [] as string[], derniere: i.created_at }
          p.ids.push(id)
          parAuteur.set(auteur, p)
        } else restants.push(id)
      }
      for (const [auteurId, p] of parAuteur) {
        groupesFinaux.push({ ...g, evenement_ids: p.ids, count: p.ids.length, derniere_activite: p.derniere,
          libelle: g.libelle, personnel: true, suivi: true, auteur: auteurs.get(auteurId) ?? null })
      }
      const nbRetires = [...parAuteur.values()].reduce((n, p) => n + p.ids.length, 0)
      if (!parAuteur.size) groupesFinaux.push({ ...g, personnel: false, suivi: false, auteur: null })
      else if (g.count - nbRetires > 0) {
        const n = g.count - nbRetires
        groupesFinaux.push({ ...g, evenement_ids: restants, count: n, libelle: LIBELLES.evenement_approuve[langue](n, g.ville),
          personnel: false, suivi: false, auteur: null })
      }
    }

    const trierParRecence = (a: Groupe, b: Groupe) =>
      new Date(b.derniere_activite).getTime() - new Date(a.derniere_activite).getTime()

    const groupesEvenements = groupesFinaux.filter(g => g.type === 'evenement_approuve').sort(trierParRecence)
    const groupesAutres     = groupesFinaux.filter(g => g.type !== 'evenement_approuve').sort(trierParRecence)
      .map(g => ({ ...g, actuel: false }))
    // Plusieurs paliers « ville n° 1 » : la plus récente est l'actuelle, les autres sont passées
    let actuelleTrouvee = false
    for (const g of groupesAutres) {
      if (g.type !== 'ville_top_changee') continue
      if (!actuelleTrouvee) { g.actuel = true; actuelleTrouvee = true }
      else g.libelle = LIBELLE_VILLE_PASSEE[langue](g.ville)
    }

    return NextResponse.json({
      fil_evenements: groupesEvenements,
      fil_autres: groupesAutres.slice(0, 40),
    }, { headers: { 'Cache-Control': 'private, no-store' } })
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Erreur inconnue'
    return NextResponse.json({ error: message }, { status: 500 })
  }
}
