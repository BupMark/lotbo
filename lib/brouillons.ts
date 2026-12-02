// Brouillons d'événements (côté serveur, clé service).
// Table evenements_brouillons : aucune écriture depuis le navigateur.
import type { SupabaseClient } from '@supabase/supabase-js'
import { roleGestion } from './organisation/droits'

export const COLONNES_BROUILLON = 'id, user_id, organisation_id, titre, date_debut, ville, image_url, donnees, created_at, updated_at, expire_le'

export interface Brouillon {
  id: string
  user_id: string
  organisation_id: string | null
  titre: string | null
  date_debut: string | null
  ville: string | null
  image_url: string | null
  donnees: Record<string, unknown>
  created_at: string
  updated_at: string
  expire_le: string
}

/** L'auteur, ou un gestionnaire (owner, admin, éditeur) de l'organisation du brouillon. */
export async function peutModifierBrouillon(admin: SupabaseClient, b: Pick<Brouillon, 'user_id' | 'organisation_id'>, userId: string): Promise<boolean> {
  if (b.user_id === userId) return true
  if (!b.organisation_id) return false
  return (await roleGestion(admin, b.organisation_id, userId)) !== null
}

const PREFIXE_BUCKET = '/storage/v1/object/public/evenements/'

/** Supprime l'image d'un brouillon du bucket « evenements » si aucun événement ni autre brouillon ne l'utilise. */
export async function supprimerImageSiOrpheline(admin: SupabaseClient, url: string | null, brouillonId: string): Promise<void> {
  if (!url) return
  const i = url.indexOf(PREFIXE_BUCKET)
  if (i < 0) return
  const chemin = decodeURIComponent(url.slice(i + PREFIXE_BUCKET.length).split('?')[0])
  if (!chemin || chemin.includes('..')) return
  const [ev, autres] = await Promise.all([
    admin.from('evenements').select('id', { count: 'exact', head: true }).eq('image_url', url),
    admin.from('evenements_brouillons').select('id', { count: 'exact', head: true }).eq('image_url', url).neq('id', brouillonId),
  ])
  if ((ev.count ?? 0) > 0 || (autres.count ?? 0) > 0) return
  await admin.storage.from('evenements').remove([chemin])
}

type Langue = 'fr' | 'en' | 'es' | 'pt' | 'ht'

interface TexteAvertissement {
  titre7: string; titre1: string; message: string; sansTitre: string
  sujet7: string; sujet1: string; bouton: string; raison: string
}

// Avertissements avant suppression (J-7 et J-1), dans l'app et par e-mail.
// « {titre} » = titre du brouillon ; « {org} » = nom de l'organisation (ou « LOTBO »).
export const TEXTES_AVERTISSEMENT: Record<Langue, TexteAvertissement> = {
  fr: {
    titre7: 'Brouillon supprimé dans 7 jours', titre1: 'Brouillon supprimé demain',
    message: 'Le brouillon « {titre} » sera supprimé s\'il n\'est pas publié d\'ici là. Ouvre-le pour le terminer.',
    sansTitre: 'Sans titre', sujet7: 'Brouillon « {titre} » : supprimé dans 7 jours', sujet1: 'Brouillon « {titre} » : supprimé demain',
    bouton: 'Ouvrir le brouillon', raison: 'Tu reçois cet e-mail parce que tu gères les brouillons d\'événements de {org} sur LOTBO.',
  },
  en: {
    titre7: 'Draft deleted in 7 days', titre1: 'Draft deleted tomorrow',
    message: 'The draft "{titre}" will be deleted unless it is published by then. Open it to finish it.',
    sansTitre: 'Untitled', sujet7: 'Draft "{titre}": deleted in 7 days', sujet1: 'Draft "{titre}": deleted tomorrow',
    bouton: 'Open the draft', raison: 'You are receiving this email because you manage event drafts for {org} on LOTBO.',
  },
  es: {
    titre7: 'Borrador eliminado en 7 días', titre1: 'Borrador eliminado mañana',
    message: 'El borrador «{titre}» se eliminará si no se publica antes. Ábrelo para terminarlo.',
    sansTitre: 'Sin título', sujet7: 'Borrador «{titre}»: se elimina en 7 días', sujet1: 'Borrador «{titre}»: se elimina mañana',
    bouton: 'Abrir el borrador', raison: 'Recibes este correo porque gestionas los borradores de eventos de {org} en LOTBO.',
  },
  pt: {
    titre7: 'Rascunho excluído em 7 dias', titre1: 'Rascunho excluído amanhã',
    message: 'O rascunho "{titre}" será excluído se não for publicado até lá. Abra-o para terminá-lo.',
    sansTitre: 'Sem título', sujet7: 'Rascunho "{titre}": excluído em 7 dias', sujet1: 'Rascunho "{titre}": excluído amanhã',
    bouton: 'Abrir o rascunho', raison: 'Você recebe este e-mail porque gerencia os rascunhos de eventos de {org} na LOTBO.',
  },
  ht: {
    titre7: 'Bouyon an ap efase nan 7 jou', titre1: 'Bouyon an ap efase demen',
    message: 'Bouyon « {titre} » a ap efase si yo pa pibliye l anvan sa. Louvri l pou fini l.',
    sansTitre: 'San tit', sujet7: 'Bouyon « {titre} » : ap efase nan 7 jou', sujet1: 'Bouyon « {titre} » : ap efase demen',
    bouton: 'Louvri bouyon an', raison: 'Ou resevwa imèl sa a paske ou jere bouyon evènman {org} sou LOTBO.',
  },
}

export function langueNotif(l: string | null | undefined): Langue {
  return l === 'en' || l === 'es' || l === 'pt' || l === 'ht' ? l : 'fr'
}

function echapper(s: string): string {
  return s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')
}

/** E-mail d'avertissement (Brevo, transactionnel). Renvoie true si Brevo l'a accepté. */
export async function envoyerEmailAvertissement(
  email: string, langue: Langue, quand: 'j7' | 'j1', titre: string, org: string, lien: string,
): Promise<boolean> {
  const cle = process.env.BREVO_API_KEY
  if (!cle) return false
  const t = TEXTES_AVERTISSEMENT[langue]
  const sujet = (quand === 'j1' ? t.sujet1 : t.sujet7).replace('{titre}', titre)
  const html = `
  <div style="font-family:Arial,Helvetica,sans-serif;max-width:520px;margin:0 auto;padding:24px;background:#F7F2E8;border-radius:16px">
    <p style="margin:0 0 14px;color:#C8431A;font-weight:bold;font-size:14px;letter-spacing:.04em">LOTBO</p>
    <p style="margin:0 0 8px;color:#1A1410;font-size:17px;font-weight:bold">${echapper(quand === 'j1' ? t.titre1 : t.titre7)}</p>
    <p style="margin:0 0 20px;color:#3D2F25;font-size:14px;line-height:1.6">${echapper(t.message.replace('{titre}', titre))}</p>
    <div style="text-align:center">
      <a href="https://app.lotbo.app${lien}" style="display:inline-block;background:#C8431A;color:#fff;padding:12px 24px;border-radius:999px;text-decoration:none;font-weight:bold;font-size:14px">${echapper(t.bouton)}</a>
    </div>
    <p style="color:#8C7A6A;font-size:11px;text-align:center;margin-top:24px">${echapper(t.raison.replace('{org}', org))}</p>
  </div>`
  const res = await fetch('https://api.brevo.com/v3/smtp/email', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'api-key': cle },
    body: JSON.stringify({
      sender: { name: 'LOTBO', email: 'hello@lotbo.app' }, replyTo: { email: 'lotbo@bup-mark.com' },
      to: [{ email }], subject: sujet, htmlContent: html, tags: ['brouillon-expiration', quand],
    }),
  }).catch(() => null)
  return !!res && res.ok
}
