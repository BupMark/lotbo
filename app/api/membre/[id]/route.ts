import { NextResponse } from 'next/server'
import { makeAdminClient, verifierUtilisateurConnecte } from '../../../../lib/adminAuth'
import { fonctionnaliteVisible, estAdminLotbo } from '../../../../lib/fonctionnalites'
import { BADGES_CONTRIBUTEUR, BADGES_ORGANISATEUR, getBadgeActuel } from '../../../../lib/badges'
import { DELAI_FELICITATION_MS, villePrincipale, type EvenementMembre, type PageMembre, type BadgeMembre } from '../../../../lib/social'
import { assurerPseudo, idDepuisAdresse } from '../../../../lib/pseudo'
import { verifiesParmi } from '../../../../lib/compteVerifie'
import { FILTRE_EVENEMENT_PUBLIC, estEvenementPublic } from '../../../../lib/visibilite'
import { PALIERS_SUPPORTEUR, estPalierSupporteur } from '../../../../lib/supporteurs'

// Page publique d'un membre (n° 16). GET → PageMembre.
// Seulement des informations publiques : nom, photo, ville (déduite des événements publiés), badges,
// événements publiés approuvés (jamais les événements privés ou discrets, même sur ma propre page), et « Je serai là » / « A été à » si le membre l'a choisi
// (montrer_participations, désactivé par défaut). Profil privé : rien n'est renvoyé.
// Blocage : la page s'affiche normalement (blocage silencieux).

const CHAMPS_EV = 'id, titre, ville, pays, date_debut, image_url, categorie'

type Profil = {
  id: string; nom: string | null; photo_url: string | null; created_at: string | null
  autoriser_abonnes: boolean | null; profil_prive: boolean | null; montrer_participations: boolean | null
  pseudo: string | null; couverture_url: string | null
}

export async function GET(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id: segment } = await params
  const db = makeAdminClient()
  const acces = await verifierUtilisateurConnecte(request)
  const userId = acces.ok ? acces.userId : undefined
  const { visible, active } = await fonctionnaliteVisible(db, 'social_leger', userId)
  const base: PageMembre = { visible, active }
  if (!visible) return NextResponse.json(base)
  // L'adresse donne l'uuid (anciens liens) ou le nom de profil (/membre/reve-vu)
  const id = await idDepuisAdresse(db, segment)
  if (!id) return NextResponse.json({ ...base, introuvable: true })

  const { data: brut } = await db.from('profiles')
    .select('id, nom, photo_url, created_at, autoriser_abonnes, profil_prive, montrer_participations, pseudo, couverture_url')
    .eq('id', id).maybeSingle()
  const p = brut as Profil | null
  if (!p) return NextResponse.json({ ...base, introuvable: true })
  const moi = userId === id
  // Profil privé : caché à tous, sauf à son titulaire et à l'admin LOTBO (vérification depuis /admin)
  if (p.profil_prive && !moi && !(await estAdminLotbo(db, userId))) return NextResponse.json({ ...base, prive: true })

  const pseudo = await assurerPseudo(db, p.id, p.nom, p.pseudo)
  const [{ data: evs }, { count: nbAbonnes }, { count: nbFelicitations }, verifies, { count: nbEnqueteur }, { data: soutiens }] = await Promise.all([
    db.from('evenements').select(`${CHAMPS_EV}, soumis_en_tant_que, visibilite, created_at`).eq('user_id', id).eq('statut', 'approuve')
      .order('created_at', { ascending: false }).limit(2000),
    db.from('suivis_utilisateurs').select('id', { count: 'exact', head: true }).eq('suivi_id', id),
    db.from('felicitations').select('id', { count: 'exact', head: true }).eq('destinataire_id', id),
    verifiesParmi(db, [id], userId),
    // Enquêteur terrain actif : pastille sur la page publique (décision du fondateur, 12 déc. 2026)
    db.from('enqueteurs').select('id', { count: 'exact', head: true }).eq('user_id', id).eq('statut', 'actif'),
    // Supporteur Fondateur (campagne de mai 2026) : pastille avec son palier
    db.from('supporters').select('palier').eq('user_id', id),
  ])
  const paliers = ((soutiens ?? []) as { palier: string | null }[]).map(x => x.palier).filter(estPalierSupporteur)
  const supporteur = paliers.length ? paliers.reduce((a, b) => (PALIERS_SUPPORTEUR.indexOf(b) > PALIERS_SUPPORTEUR.indexOf(a) ? b : a)) : null
  // Les badges récompensent toutes les publications ; la page ne montre et ne compte que les événements publics
  const tous = (evs ?? []) as (EvenementMembre & { soumis_en_tant_que: string | null; visibilite: string | null })[]
  const publies = tous.filter(e => estEvenementPublic(e.visibilite))
  const badges: BadgeMembre[] = []
  const nbC = tous.filter(e => e.soumis_en_tant_que === 'contributeur').length
  const nbO = tous.filter(e => e.soumis_en_tant_que === 'organisateur').length
  const bC = getBadgeActuel(nbC, BADGES_CONTRIBUTEUR)
  const bO = getBadgeActuel(nbO, BADGES_ORGANISATEUR)
  if (bC) badges.push({ type: 'contributeur', id: bC.id, nb: nbC })
  if (bO) badges.push({ type: 'organisateur', id: bO.id, nb: nbO })

  let participations: { a_venir: EvenementMembre[]; passees: EvenementMembre[] } | null = null
  if (p.montrer_participations) {
    const { data: parts } = await db.from('participations').select('evenement_id').eq('user_id', id).limit(500)
    const ids = [...new Set(((parts ?? []) as { evenement_id: string }[]).map(x => x.evenement_id))]
    const liste = ids.length
      ? ((await db.from('evenements').select(CHAMPS_EV).in('id', ids).eq('statut', 'approuve').or(FILTRE_EVENEMENT_PUBLIC)).data ?? []) as EvenementMembre[]
      : []
    const aujourdhui = new Date().toISOString().slice(0, 10)
    const futur = (e: EvenementMembre) => (e.date_debut ?? '').slice(0, 10) >= aujourdhui
    participations = {
      a_venir: liste.filter(futur).sort((a, b) => (a.date_debut ?? '').localeCompare(b.date_debut ?? '')).slice(0, 10),
      passees: liste.filter(e => !futur(e)).sort((a, b) => (b.date_debut ?? '').localeCompare(a.date_debut ?? '')).slice(0, 10),
    }
  }

  let relation: PageMembre['relation'] = { connecte: !!userId, je_suis: false, felicite_jusqu_au: null, bloque_par_moi: false }
  if (userId && !moi) {
    const [{ count: suis }, { data: derniere }, { count: bloque }] = await Promise.all([
      db.from('suivis_utilisateurs').select('id', { count: 'exact', head: true }).eq('suiveur_id', userId).eq('suivi_id', id),
      db.from('felicitations').select('created_at').eq('emetteur_id', userId).eq('destinataire_id', id)
        .order('created_at', { ascending: false }).limit(1).maybeSingle(),
      db.from('blocages_utilisateurs').select('id', { count: 'exact', head: true }).eq('bloqueur_id', userId).eq('bloque_id', id),
    ])
    const der = (derniere as { created_at: string } | null)?.created_at
    const prochaine = der ? new Date(new Date(der).getTime() + DELAI_FELICITATION_MS) : null
    relation = {
      connecte: true, je_suis: (suis ?? 0) > 0, bloque_par_moi: (bloque ?? 0) > 0,
      felicite_jusqu_au: prochaine && prochaine.getTime() > Date.now() ? prochaine.toISOString() : null,
    }
  }

  const page: PageMembre = {
    ...base, moi,
    membre: {
      id: p.id, pseudo, nom: p.nom?.trim() || '', photo_url: p.photo_url, couverture_url: p.couverture_url, verifie: verifies.has(p.id), enqueteur: (nbEnqueteur ?? 0) > 0, supporteur, membre_depuis: p.created_at,
      nb_publies: publies.length, nb_felicitations: nbFelicitations ?? 0,
      ville: villePrincipale(publies), badges,
      autorise_abonnes: p.autoriser_abonnes !== false,
      nb_abonnes: p.autoriser_abonnes !== false ? nbAbonnes ?? 0 : null,
      publies: publies.slice(0, 20).map(({ id: i, titre, ville, pays, date_debut, image_url, categorie }) => ({ id: i, titre, ville, pays, date_debut, image_url, categorie })),
      participations,
    },
    relation,
  }
  return NextResponse.json(page, { headers: { 'Cache-Control': 'private, no-store' } })
}
