// Badge « Premier à publier à [ville] » (demande du 16 déc. 2026, règle du 19 déc.).
//
// Le registre villes_ouvertes (supabase/securite/2026-12-19_villes_ouvertes.sql) est rempli
// par un déclencheur à chaque événement approuvé, toutes sources confondues : la ville revient
// au tout premier événement. Ici, côté serveur seulement, on récompense le membre quand
// l'événement qui vient d'être approuvé est celui qui a ouvert la ville : +5 points, une
// notification (cloche + téléphone) et une ligne dans le fil Ansanm. Une seule fois par ville.

import type { SupabaseClient } from '@supabase/supabase-js'
import { POINTS_VILLE_OUVERTE } from './villesOuvertes'

export const POINTS_PREMIER_EN_VILLE = POINTS_VILLE_OUVERTE

export interface PremierEnVille {
  ville: string
  /** Nombre de villes ouvertes par le membre, celle-ci comprise */
  nb: number
}

/** Description de la transaction de points : sert aussi à éviter les doublons (rattrapage SQL compris). */
export function descriptionPremierEnVille(cle: string): string {
  return `premier_en_ville:${cle}`
}

/**
 * À appeler juste après les points « evenement_approuve », avant le recalcul du total.
 * Renvoie la ville ouverte (et le nombre de villes du membre) si c'est la première fois, sinon null.
 */
export async function accorderPremierEnVille(db: SupabaseClient, evenementId: string, userId: string): Promise<PremierEnVille | null> {
  try {
    const { data: ligne } = await db.from('villes_ouvertes')
      .select('cle, ville').eq('evenement_id', evenementId).eq('user_id', userId).maybeSingle()
    const ouverte = ligne as { cle: string; ville: string } | null
    if (!ouverte) return null

    const description = descriptionPremierEnVille(ouverte.cle)
    const { count: deja } = await db.from('transactions_points')
      .select('id', { count: 'exact', head: true })
      .eq('user_id', userId).eq('type', 'premier_en_ville').eq('description', description)
    if ((deja ?? 0) > 0) return null

    await db.from('transactions_points').insert([{
      user_id: userId, points: POINTS_PREMIER_EN_VILLE, type: 'premier_en_ville', description, evenement_id: evenementId,
    }])

    const { count } = await db.from('villes_ouvertes')
      .select('cle', { count: 'exact', head: true }).eq('user_id', userId)
    const nb = Math.max(1, count ?? 1)

    await Promise.allSettled([
      db.from('notifications').insert([{
        user_id: userId,
        type: 'badge_debloque',
        titre: `Premier à publier à ${ouverte.ville} · +${POINTS_PREMIER_EN_VILLE} pts`,
        message: nb > 1
          ? `Personne n'y avait encore publié d'événement. Tu as ouvert ${nb} villes sur LOTBO.`
          : `Personne n'y avait encore publié d'événement. Tu as ouvert ta première ville sur LOTBO.`,
        lien: '/profil?onglet=badges&badge=premier_en_ville',
        lu: false,
      }]),
      journaliserDansAnsanm(db, userId, ouverte.ville, nb, evenementId),
      pousserSurTelephone(db, userId, ouverte.ville, nb),
    ])

    return { ville: ouverte.ville, nb }
  } catch {
    return null
  }
}

async function journaliserDansAnsanm(db: SupabaseClient, userId: string, ville: string, nb: number, evenementId: string): Promise<void> {
  const { data: profil } = await db.from('profiles').select('visible_ansanm').eq('id', userId).maybeSingle()
  if ((profil as { visible_ansanm: boolean | null } | null)?.visible_ansanm === false) return
  await db.from('activite_communautaire').insert([{
    type: 'premier_en_ville', user_id: userId, ville, contenu: { nb_villes: nb, evenement_id: evenementId },
  }])
}

async function pousserSurTelephone(db: SupabaseClient, userId: string, ville: string, nb: number): Promise<void> {
  if (!process.env.VAPID_PRIVATE_KEY || !process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY || !process.env.VAPID_EMAIL) return
  const { data: abonnements } = await db.from('push_subscriptions').select('endpoint, p256dh, auth').eq('user_id', userId)
  const liste = (abonnements ?? []) as { endpoint: string; p256dh: string; auth: string }[]
  if (!liste.length) return
  const webpush = (await import('web-push')).default
  webpush.setVapidDetails(process.env.VAPID_EMAIL, process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY, process.env.VAPID_PRIVATE_KEY)
  const payload = JSON.stringify({
    title: `Premier à publier à ${ville} !`,
    body: `+${POINTS_PREMIER_EN_VILLE} pts · ${nb > 1 ? `${nb} villes ouvertes sur LOTBO` : 'ta première ville ouverte sur LOTBO'}`,
    url: 'https://app.lotbo.app/profil?onglet=badges&badge=premier_en_ville',
  })
  for (const sub of liste) {
    try {
      await webpush.sendNotification({ endpoint: sub.endpoint, keys: { p256dh: sub.p256dh, auth: sub.auth } }, payload)
    } catch {
      await db.from('push_subscriptions').delete().eq('endpoint', sub.endpoint)
    }
  }
}
