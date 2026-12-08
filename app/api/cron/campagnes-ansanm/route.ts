import { NextResponse } from 'next/server'
import { makeAdminClient } from '../../../../lib/adminAuth'
import { aujourdhuiIso, adresseImageValide, type TexteLangues, type TypeCampagne } from '../../../../lib/campagnesAnsanm'

/**
 * CRON — Campagnes Ansanm (n° 13, décisions de Handgod du 7 déc. 2026)
 * 1. Brouillons DÉSACTIVÉS 21 jours avant chaque grande date du calendrier de l'Assistant (ansanm_contextes),
 *    tâche « à traiter » pour les admins + notification.
 * 2. Ville devenue n° 1 : campagne PUBLIÉE automatiquement pour 7 jours (filtre sur la ville, photo de la fiche
 *    de la ville si elle est créditée), notification aux admins.
 * 3. Rappels d'activation arrivés à échéance : notification aux admins.
 * Un brouillon n'est jamais proposé deux fois (ansanm_campagnes_cles_vues), même après suppression.
 * Déclenché par GitHub Actions chaque nuit (.github/workflows/cron-campagnes-ansanm.yml).
 */

export const dynamic = 'force-dynamic'
export const maxDuration = 60

const AVANCE_JOURS = 21        // brouillon proposé 3 semaines avant la grande date
const AFFICHAGE_AVANT = 7      // affichage prévu 7 jours avant la date
const DUREE_VILLE_N1 = 7       // campagne « ville n° 1 » affichée 7 jours

const decaler = (iso: string, jours: number) => {
  const d = new Date(`${iso}T12:00:00Z`)
  d.setUTCDate(d.getUTCDate() + jours)
  return d.toISOString().slice(0, 10)
}

/** « kanaval_haiti_2027 » → « Kanaval haiti » (titre provisoire, à revoir par l'admin) */
const titreProvisoire = (nom: string) => {
  const t = nom.replace(/_\d{4}$/, '').replace(/_/g, ' ').trim()
  return t.charAt(0).toUpperCase() + t.slice(1)
}
const typeCalendrier = (nom: string): TypeCampagne => (/independance|fete_nationale|drapeau/.test(nom) ? 'fete_nationale' : 'grand_evenement')

const VILLE_N1: Record<'titre' | 'description' | 'bouton', TexteLangues> = {
  titre: {
    fr: '{ville}, n° 1 sur LOTBO', en: '{ville}, no. 1 on LOTBO', es: '{ville}, n.º 1 en LOTBO',
    pt: '{ville}, n.º 1 no LOTBO', ht: '{ville}, nimewo 1 sou LOTBO',
  },
  description: {
    fr: '{ville} compte aujourd\'hui le plus d\'événements à venir sur LOTBO. Découvre-les !',
    en: '{ville} now has the most upcoming events on LOTBO. Discover them!',
    es: '{ville} tiene hoy la mayor cantidad de eventos próximos en LOTBO. ¡Descúbrelos!',
    pt: '{ville} tem hoje o maior número de eventos futuros no LOTBO. Descubra-os!',
    ht: '{ville} gen plis evènman k ap vini sou LOTBO kounye a. Vin dekouvri yo !',
  },
  bouton: {},
}
const remplirVille = (t: TexteLangues, ville: string): TexteLangues =>
  Object.fromEntries(Object.entries(t).map(([l, v]) => [l, (v ?? '').replace('{ville}', ville)])) as TexteLangues

export async function GET(request: Request) {
  const secret = request.headers.get('x-internal-secret')
  if (secret !== process.env.INTERNAL_API_SECRET) {
    return NextResponse.json({ error: 'Non autorisé' }, { status: 401 })
  }
  const db = makeAdminClient()
  const auj = aujourdhuiIso()
  const rapport = { brouillons: 0, villeN1: 0, rappels: 0, photosAjoutees: 0 }

  const { data: vues } = await db.from('ansanm_campagnes_cles_vues').select('cle_auto').limit(5000)
  const dejaVues = new Set(((vues ?? []) as { cle_auto: string }[]).map(v => v.cle_auto))
  const { data: admins } = await db.from('profiles').select('id').eq('role', 'admin').limit(50)
  const notifier = async (titre: string, message: string, lien: string) => {
    const lignes = ((admins ?? []) as { id: string }[]).map(a => ({ user_id: a.id, type: 'campagne_ansanm', titre, message, lien, lu: false }))
    if (lignes.length > 0) await db.from('notifications').insert(lignes)
  }
  const memoriser = (cle: string) => db.from('ansanm_campagnes_cles_vues').insert({ cle_auto: cle })

  // 1. Brouillons avant les grandes dates du calendrier
  const { data: contextes } = await db.from('ansanm_contextes')
    .select('nom, date_debut, date_fin, messages')
    .eq('type', 'evenement').eq('actif', true)
    .gte('date_debut', auj).lte('date_debut', decaler(auj, AVANCE_JOURS))
  for (const c of (contextes ?? []) as { nom: string; date_debut: string; date_fin: string | null; messages: TexteLangues | null }[]) {
    const cle = `calendrier:${c.nom}:${c.date_debut}`
    if (dejaVues.has(cle)) continue
    const debut = [decaler(c.date_debut, -AFFICHAGE_AVANT), auj].sort().pop() as string
    const titre = titreProvisoire(c.nom)
    const { error } = await db.from('ansanm_campagnes').insert({
      type: typeCalendrier(c.nom), titre: { fr: titre }, description: c.messages ?? {},
      actif: false, a_traiter: true, date_debut: debut, date_fin: c.date_fin ?? c.date_debut,
      origine: 'auto_calendrier', cle_auto: cle,
    })
    if (error) { console.error('[CRON campagnes] brouillon :', error.message); continue }
    await memoriser(cle); dejaVues.add(cle); rapport.brouillons++
    await notifier(`Nouvelle campagne à préparer : ${titre}`, `Brouillon prêt, à compléter avant le ${debut}.`, '/admin/campagnes/a-traiter')
  }

  // Photo de la fiche ville (8 déc. 2026) : première fiche (hors « introuvable ») avec une photo Commons complète
  // (auteur, licence, page du fichier).
  type FichePhoto = { image_url: string | null; image_auteur: string | null; image_licence: string | null; image_page: string | null; image_source: string | null }
  const photoVille = async (ville: string): Promise<FichePhoto | null> => {
    const { data } = await db.from('villes_infos')
      .select('image_url, image_auteur, image_licence, image_page, image_source')
      .eq('ville', ville).neq('statut', 'introuvable').not('image_url', 'is', null).limit(10)
    for (const f of (data ?? []) as FichePhoto[]) {
      if (f.image_source === 'manuelle' || !f.image_auteur || !f.image_licence || !f.image_page) continue
      // La fiche ville garde souvent une copie de la photo dans notre stockage (bucket « villes ») ;
      // la campagne exige l'adresse Commons : on la reconstruit depuis la page du fichier (Special:FilePath).
      const fichier = /^https:\/\/commons\.wikimedia\.org\/wiki\/File:(.+)$/.exec(f.image_page)?.[1]
      const url = f.image_url && adresseImageValide(f.image_url) && /wikimedia\.org\//.test(f.image_url) ? f.image_url
        : fichier ? `https://commons.wikimedia.org/wiki/Special:FilePath/${fichier}?width=1280` : null
      if (url) return { ...f, image_url: url }
    }
    return null
  }

  // 2. Ville devenue n° 1 (dans les 2 derniers jours) : publication automatique
  const { data: tops } = await db.from('classement_villes_historique')
    .select('ville, devenue_top_le')
    .gte('devenue_top_le', new Date(Date.now() - 2 * 24 * 3600 * 1000).toISOString())
    .order('devenue_top_le', { ascending: false }).limit(5)
  for (const t of (tops ?? []) as { ville: string; devenue_top_le: string }[]) {
    const jour = t.devenue_top_le.slice(0, 10)
    const cle = `ville_n1:${t.ville}:${jour}`
    if (dejaVues.has(cle)) continue
    const f = await photoVille(t.ville)
    const photoOk = !!f
    const { error } = await db.from('ansanm_campagnes').insert({
      type: 'conquete_ville',
      titre: remplirVille(VILLE_N1.titre, t.ville),
      description: remplirVille(VILLE_N1.description, t.ville),
      bouton: VILLE_N1.bouton,
      image_url_wikimedia: photoOk ? f!.image_url : null,
      credit_auteur: photoOk ? f!.image_auteur : null,
      licence: photoOk ? f!.image_licence : null,
      lien_source: photoOk ? f!.image_page : null,
      filtre_ville: t.ville,
      actif: true, a_traiter: false, date_debut: auj, date_fin: decaler(auj, DUREE_VILLE_N1),
      origine: 'auto_ville_n1', cle_auto: cle,
    })
    if (error) { console.error('[CRON campagnes] ville n° 1 :', error.message); continue }
    await memoriser(cle); dejaVues.add(cle); rapport.villeN1++
    await notifier(`Campagne publiée : ${t.ville}, n° 1 sur LOTBO`, 'Publiée automatiquement pour 7 jours. Tu peux la modifier ou la désactiver.', '/admin/campagnes/en-cours')
  }

  // 2 bis. Campagnes « ville n° 1 » en cours restées sans photo : on réessaie (la fiche a pu être complétée depuis)
  const { data: sansPhoto } = await db.from('ansanm_campagnes')
    .select('id, filtre_ville').eq('origine', 'auto_ville_n1').eq('actif', true).is('image_url_wikimedia', null).gte('date_fin', auj).limit(20)
  for (const c of (sansPhoto ?? []) as { id: string; filtre_ville: string | null }[]) {
    if (!c.filtre_ville) continue
    const f = await photoVille(c.filtre_ville)
    if (!f) continue
    const { error } = await db.from('ansanm_campagnes').update({
      image_url_wikimedia: f.image_url, credit_auteur: f.image_auteur, licence: f.image_licence, lien_source: f.image_page,
    }).eq('id', c.id)
    if (!error) rapport.photosAjoutees++
  }

  // 3. Rappels d'activation arrivés à échéance aujourd'hui
  const { data: rappels } = await db.from('ansanm_campagnes')
    .select('titre').eq('rappel_le', auj).eq('actif', false).eq('a_traiter', true).is('ignoree_le', null).limit(50)
  for (const r of (rappels ?? []) as { titre: TexteLangues }[]) {
    rapport.rappels++
    await notifier(`Rappel : activer « ${r.titre?.fr ?? ''} »`, 'Tu avais demandé un rappel pour aujourd\'hui.', '/admin/campagnes/a-traiter')
  }

  return NextResponse.json({ success: true, ...rapport })
}
