// N° 15 (7 déc. 2026) : notification générique d'une décision de modération.
// Toujours : objet, motif (liste fixe), précision facultative, durée, voie de recours.
// Jamais le nom de la personne qui a signalé. Texte dans la langue du destinataire.
// Chaque décision est inscrite au journal admin (12 mois). E-mail seulement pour un compte suspendu
// (la personne ne peut plus se connecter pour lire la notification).
import type { SupabaseClient } from '@supabase/supabase-js'
import { getTraductions, type Langue } from './i18n'

import { type DecisionModeration, type DureeModeration, type MotifModeration, type ObjetModeration } from './motifsModeration'
export { MOTIFS_MODERATION, MOTIFS_PAR_OBJET, motifDepuisRaisonRejet } from './motifsModeration'
export type { DecisionModeration, DureeModeration, MotifModeration, ObjetModeration } from './motifsModeration'

const TABLES: Record<ObjetModeration, string> = {
  evenement: 'evenements', organisation: 'organisations', compte: 'profiles', avis: 'avis_organisations', reponse_avis: 'avis_organisations',
  profil_social: 'profiles', felicitation: 'felicitations', suivi: 'suivis_utilisateurs', partage: 'partages_ansanm',
}

export interface DecisionANotifier {
  destinataire: string
  objet: ObjetModeration
  objetId: string
  decision: DecisionModeration
  titreObjet: string
  motif: MotifModeration
  precision?: string | null
  duree: DureeModeration
  lien?: string | null
  acteur?: string | null
}

function echapper(s: string): string {
  return s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')
}

export async function notifierDecisionModeration(db: SupabaseClient, d: DecisionANotifier): Promise<void> {
  const { data: profil } = await db.from('profiles').select('langue_preference').eq('id', d.destinataire).maybeSingle()
  const brute = (profil as { langue_preference: string | null } | null)?.langue_preference ?? 'fr'
  const langue = (['fr', 'en', 'es', 'pt', 'ht'].includes(brute) ? brute : 'fr') as Langue
  const t = getTraductions(langue).moderation as {
    titres: Record<string, string>; motifs: Record<string, string>; durees: Record<string, string>
    libMotif: string; libPrecision: string; libDuree: string; recours: string
  }
  const titre = t.titres[`${d.objet}_${d.decision}`] ?? t.titres.defaut
  const duree = d.duree.type === 'jusqua'
    ? t.durees.jusqua.replace('{date}', new Date(d.duree.date).toLocaleDateString(langue === 'ht' ? 'fr-FR' : langue, { day: 'numeric', month: 'long', year: 'numeric' }))
    : t.durees[d.duree.type]
  const precision = d.precision?.trim().slice(0, 500) || null
  const lignes = [
    `« ${d.titreObjet} »`,
    `${t.libMotif} : ${t.motifs[d.motif] ?? d.motif}`,
    ...(precision ? [`${t.libPrecision} : ${precision}`] : []),
    `${t.libDuree} : ${duree}`,
    t.recours,
  ]

  await db.from('notifications').insert({
    user_id: d.destinataire, type: 'moderation', lu: false, titre, message: lignes.join('\n'), lien: d.lien ?? null,
  })

  await db.from('journal_admin').insert({
    acteur: d.acteur ?? null, origine: 'serveur', table_nom: TABLES[d.objet], ligne_id: d.objetId, action: 'UPDATE',
    avant: null,
    apres: { moderation: true, objet: d.objet, decision: d.decision, motif: d.motif, precision, duree: d.duree, destinataire: d.destinataire },
  })

  // Compte suspendu : la personne ne peut plus se connecter, l'e-mail est le seul moyen de la prévenir
  if (d.objet === 'compte' && d.decision === 'suspendu' && process.env.BREVO_API_KEY) {
    const { data: u } = await db.auth.admin.getUserById(d.destinataire)
    const email = u.user?.email
    if (email) {
      const html = `
  <div style="font-family:Arial,Helvetica,sans-serif;max-width:520px;margin:0 auto;padding:24px;background:#F7F2E8;border-radius:16px">
    <p style="margin:0 0 14px;color:#C8431A;font-weight:bold;font-size:14px;letter-spacing:.04em">LOTBO</p>
    <p style="margin:0 0 12px;color:#1A1410;font-size:17px;font-weight:bold">${echapper(titre)}</p>
    ${lignes.map(l => `<p style="margin:0 0 8px;color:#3D2F25;font-size:14px;line-height:1.6">${echapper(l)}</p>`).join('')}
  </div>`
      await fetch('https://api.brevo.com/v3/smtp/email', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'api-key': process.env.BREVO_API_KEY },
        body: JSON.stringify({
          sender: { name: 'LOTBO', email: 'hello@lotbo.app' }, replyTo: { email: 'contact@lotbo.app' },
          to: [{ email }], subject: titre, htmlContent: html, tags: ['moderation', 'compte-suspendu'],
        }),
      }).catch(() => null)
    }
  }
}
