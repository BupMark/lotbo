// Anniversaire LOTBO — partie serveur (clé service) : statistiques, badge traduit, e-mail Brevo.

import type { SupabaseClient } from '@supabase/supabase-js'
import type { Langue } from './i18n'
import fr from '../app/messages/fr.json'
import en from '../app/messages/en.json'
import es from '../app/messages/es.json'
import pt from '../app/messages/pt.json'
import ht from '../app/messages/ht.json'
import { BADGES_CONTRIBUTEUR, getBadgeActuel } from './badges'
import {
  type StatsAnniversaire, TEXTES_ANNIV, remplirA, libellePalier, dateLongue, chiffresCarte,
  lignesNonContributeur, estContributeur,
} from './textesAnniversaire'

export const URL_APP = 'https://app.lotbo.app'

type Badges = Record<string, { label: string }>
const MESSAGES: Record<Langue, { profil: { badges: { contributeur: Badges } } }> = { fr, en, es, pt, ht } as never

/** Nom du badge contributeur dans la langue voulue */
export function libelleBadge(id: string | null, langue: Langue): string | null {
  if (!id) return null
  return MESSAGES[langue]?.profil?.badges?.contributeur?.[id]?.label
    ?? BADGES_CONTRIBUTEUR.find(b => b.id === id)?.label ?? null
}

/** Chiffres du membre aujourd'hui */
export async function calculerStats(admin: SupabaseClient, userId: string): Promise<StatsAnniversaire | null> {
  const { data: p } = await admin.from('profiles')
    .select('nom, photo_url, created_at, points_total').eq('id', userId).maybeSingle()
  const prof = p as { nom: string | null; photo_url: string | null; created_at: string; points_total: number | null } | null
  if (!prof) return null

  const [evs, fav, part] = await Promise.all([
    admin.from('evenements').select('ville').eq('user_id', userId).eq('statut', 'approuve').limit(2000),
    admin.from('favoris').select('evenement_id', { count: 'exact', head: true }).eq('user_id', userId),
    admin.from('participations').select('evenement_id', { count: 'exact', head: true }).eq('user_id', userId),
  ])
  const lignes = (evs.data ?? []) as { ville: string | null }[]
  const points = prof.points_total ?? 0
  let rang: number | null = null
  if (points > 0) {
    const { count } = await admin.from('profiles').select('id', { count: 'exact', head: true }).gt('points_total', points)
    rang = (count ?? 0) + 1
  }
  const prenom = (prof.nom ?? '').trim().split(/\s+/)[0] || 'LOTBO'
  return {
    prenom,
    photo_url: prof.photo_url && /^https:\/\//.test(prof.photo_url) ? prof.photo_url : null,
    inscrit_le: prof.created_at.slice(0, 10),
    evenements: lignes.length,
    villes: new Set(lignes.map(l => (l.ville ?? '').trim().toLowerCase()).filter(Boolean)).size,
    points,
    rang,
    badge: getBadgeActuel(lignes.length, BADGES_CONTRIBUTEUR)?.id ?? null,
    favoris: fav.count ?? 0,
    serai_la: part.count ?? 0,
  }
}

const echapper = (s: string) => s.replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]!))

/** Échappement HTML pour les e-mails construits ailleurs (ex. anniversaire de naissance). */
export const echapperHtml = echapper

/** Lien des préférences e-mail (consentement newsletter) : obligatoire dans tout e-mail promotionnel. */
export const URL_PREFERENCES_EMAIL = `${URL_APP}/profil?tab=parametres`

/** Pied d'e-mail promotionnel : raison de l'envoi + lien pour ne plus recevoir ces e-mails. */
export function piedDesinscription(langue: Langue): string {
  const t = TEXTES_ANNIV[langue]
  return `<p style="color:#8C7A6A;font-size:11px;text-align:center;margin-top:8px">${echapper(t.emailRaison)}<br><a href="${URL_PREFERENCES_EMAIL}" style="color:#8C7A6A">${echapper(t.emailDesinscription)}</a></p>`
}

/** E-mail d'anniversaire (Brevo). Renvoie true si Brevo l'a accepté. */
export async function envoyerEmailAnniversaire(
  email: string, id: string, palier: string, langue: Langue, s: StatsAnniversaire
): Promise<boolean> {
  const cle = process.env.BREVO_API_KEY
  if (!cle) return false
  const t = TEXTES_ANNIV[langue]
  const lien = `${URL_APP}/anniversaire/${id}`
  const contributeur = estContributeur(s)
  const resume = contributeur
    ? chiffresCarte(s, langue, libelleBadge(s.badge, langue)).map(c => `${c.valeur} ${c.libelle}`).join(' · ')
    : lignesNonContributeur(s, langue).join(' · ')
  const invitation = contributeur ? '' : `
    <div style="background:#fff;border:1px dashed #E8865F;border-radius:12px;padding:16px;text-align:center;margin:0 0 18px">
      <p style="margin:0 0 6px;font-weight:bold;color:#1A1410;font-size:15px">${echapper(t.invitationTitre)}</p>
      <p style="margin:0 0 12px;color:#5C4A3E;font-size:13px">${echapper(t.invitationTexte)}</p>
      <a href="${URL_APP}/ajouter?utm_source=email&utm_campaign=anniversaire" style="display:inline-block;background:#C8431A;color:#fff;padding:10px 20px;border-radius:999px;text-decoration:none;font-weight:bold;font-size:13px">${echapper(t.invitationBouton)}</a>
    </div>`
  const html = `
  <div style="font-family:Arial,Helvetica,sans-serif;max-width:520px;margin:0 auto;padding:24px;background:#F7F2E8;border-radius:16px">
    <p style="margin:0 0 14px;color:#C8431A;font-weight:bold;font-size:14px;letter-spacing:.04em">LOTBO</p>
    <div style="background:#C8431A;color:#fff;border-radius:14px;padding:22px;text-align:center;margin:0 0 18px">
      <div style="font-size:13px;letter-spacing:.08em;opacity:.9">${echapper(t.surtitre)}</div>
      <div style="font-size:42px;font-weight:bold;line-height:1.1;margin:6px 0">${echapper(libellePalier(palier, langue))}</div>
      <div style="font-size:14px">${echapper(t.emailEnsemble)}</div>
    </div>
    <p style="margin:0 0 6px;color:#1A1410;font-size:16px;font-weight:bold">${echapper(remplirA(t.cestTonAnniv, { prenom: s.prenom }))}</p>
    <p style="margin:0 0 6px;color:#1A1410;font-size:14px">${echapper(resume)}</p>
    <p style="margin:0 0 18px;color:#5C4A3E;font-size:13px">${echapper(t.emailMerci)}</p>
    ${invitation}
    <div style="text-align:center">
      <a href="${lien}?utm_source=email&utm_campaign=anniversaire" style="display:inline-block;background:#C8431A;color:#fff;padding:14px 28px;border-radius:999px;text-decoration:none;font-weight:bold;font-size:14px">${echapper(t.emailBouton)}</a>
    </div>
    <p style="color:#8C7A6A;font-size:11px;text-align:center;margin-top:24px">${echapper(t.emailPied)}</p>
    ${piedDesinscription(langue)}
  </div>`
  const res = await fetch('https://api.brevo.com/v3/smtp/email', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'api-key': cle },
    body: JSON.stringify({
      sender: { name: 'LOTBO', email: 'hello@lotbo.app' },
      to: [{ email, name: s.prenom }],
      subject: remplirA(t.emailObjet, { prenom: s.prenom }),
      htmlContent: html,
      tags: ['anniversaire-lotbo'],
    }),
  }).catch(() => null)
  return !!res?.ok
}

export { dateLongue }
