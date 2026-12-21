import { createClient } from '@supabase/supabase-js'
import {
  verifierLienEnqueteur, pageEnqueteur, reponseHtml, MESSAGE_LIEN_INVALIDE,
} from '../../../../lib/lienSigneEnqueteur'

// Renouveler son consentement d'enquêteur (1 an) depuis l'e-mail annuel.
// GET : vérifie le lien signé et affiche un bouton de confirmation (un consentement
// doit venir d'un geste de la personne, pas de l'ouverture automatique du lien).
// POST : vérifie à nouveau la signature, puis renouvelle et réaffiche la fiche.

const ACTION = '/api/enqueteur/renouveler'

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url)
  const v = await verifierLienEnqueteur('renouveler', searchParams.get('id'), searchParams.get('e'), searchParams.get('s'))
  if (!v.valide) return reponseHtml(pageEnqueteur('Lien invalide', MESSAGE_LIEN_INVALIDE), 400)

  return reponseHtml(pageEnqueteur(
    'Continuer comme enquêteur LOTBO ?',
    'En confirmant, tu renouvelles ton accord pour une année : ta fiche reste visible sur la page publique des enquêteurs.',
    { action: ACTION, bouton: 'Oui, je continue', champs: { id: v.id, e: v.expire, s: v.signature } }
  ), 200)
}

export async function POST(request: Request) {
  const form = await request.formData().catch(() => null)
  const lire = (k: string) => { const val = form?.get(k); return typeof val === 'string' ? val : null }
  const v = await verifierLienEnqueteur('renouveler', lire('id'), lire('e'), lire('s'))
  if (!v.valide) return reponseHtml(pageEnqueteur('Lien invalide', MESSAGE_LIEN_INVALIDE), 400)

  const admin = createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_ROLE_KEY!,
    { auth: { autoRefreshToken: false, persistSession: false } }
  )

  const now = new Date()
  const dansUnAn = new Date(now.getTime() + 365 * 24 * 60 * 60 * 1000)

  const { data, error } = await admin
    .from('enqueteurs')
    .update({
      consent_revue_at: now.toISOString(),
      consent_revue_due: dansUnAn.toISOString(),
      renouvellement_notifie_le: null,
      fiche_masquee: false,
      masque_le: null,
    })
    .eq('id', v.id)
    .is('anonymise_le', null)
    .select('id')
    .maybeSingle()

  if (error || !data) {
    return reponseHtml(pageEnqueteur('Fiche introuvable', 'Cette fiche enquêteur est introuvable ou a déjà été anonymisée.'), 404)
  }

  return reponseHtml(pageEnqueteur('Participation confirmée', 'Ta fiche enquêteur reste active pour une année supplémentaire. Merci de continuer à contribuer !'), 200)
}
