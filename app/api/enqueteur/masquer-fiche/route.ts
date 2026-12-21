import { createClient } from '@supabase/supabase-js'
import {
  verifierLienEnqueteur, pageEnqueteur, reponseHtml, MESSAGE_LIEN_INVALIDE,
} from '../../../../lib/lienSigneEnqueteur'

// Masquer sa fiche enquêteur depuis l'e-mail annuel.
// GET : vérifie le lien signé et affiche un bouton de confirmation (les antivirus
// de messagerie ouvrent les liens : un GET ne doit rien changer).
// POST : vérifie à nouveau la signature, puis masque la fiche.

const ACTION = '/api/enqueteur/masquer-fiche'

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url)
  const v = await verifierLienEnqueteur('masquer', searchParams.get('id'), searchParams.get('e'), searchParams.get('s'))
  if (!v.valide) return reponseHtml(pageEnqueteur('Lien invalide', MESSAGE_LIEN_INVALIDE), 400)

  return reponseHtml(pageEnqueteur(
    'Masquer ta fiche enquêteur ?',
    'Ta fiche ne sera plus visible sur la page publique des enquêteurs. Tes statistiques sont conservées et tu pourras la réactiver en nous écrivant à privacy@lotbo.app.',
    { action: ACTION, bouton: 'Oui, masquer ma fiche', champs: { id: v.id, e: v.expire, s: v.signature } }
  ), 200)
}

export async function POST(request: Request) {
  const form = await request.formData().catch(() => null)
  const lire = (k: string) => { const val = form?.get(k); return typeof val === 'string' ? val : null }
  const v = await verifierLienEnqueteur('masquer', lire('id'), lire('e'), lire('s'))
  if (!v.valide) return reponseHtml(pageEnqueteur('Lien invalide', MESSAGE_LIEN_INVALIDE), 400)

  const admin = createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_ROLE_KEY!,
    { auth: { autoRefreshToken: false, persistSession: false } }
  )

  const { data, error } = await admin
    .from('enqueteurs')
    .update({ fiche_masquee: true, masque_le: new Date().toISOString() })
    .eq('id', v.id)
    .is('anonymise_le', null)
    .select('id')
    .maybeSingle()

  if (error || !data) {
    return reponseHtml(pageEnqueteur('Fiche introuvable', 'Cette fiche enquêteur est introuvable ou a déjà été anonymisée.'), 404)
  }

  return reponseHtml(pageEnqueteur('Fiche masquée', 'Ta fiche a été masquée de la page publique. Tu peux la réactiver à tout moment en nous contactant à privacy@lotbo.app.'), 200)
}
