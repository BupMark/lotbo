// Supporteurs Fondateurs (campagne de mai 2026) — côté serveur, clé service.
// Relie un compte LOTBO à sa ligne de la table supporters quand l'e-mail du compte
// est celui du paiement Stripe, puis annonce le badge (notification dans l'app + e-mail).
// Appelé après chaque connexion (Google, Apple, Facebook, lien e-mail, mot de passe)
// et à l'ouverture du profil : idempotent, ne notifie qu'une fois.
import type { SupabaseClient } from '@supabase/supabase-js'
import { PALIERS_SUPPORTEUR, NOM_PALIER, estPalierSupporteur, type PalierSupporteur } from './supporteurs'

export interface ResultatSupporteur {
  palier: PalierSupporteur | null
  nouveau: boolean
}

type Langue = 'fr' | 'en' | 'es' | 'pt' | 'ht'

interface TexteBadge { titre: string; message: string; sujet: string; bonjour: string; corps: string; bouton: string; raison: string }

// « {palier} » = nom du palier (Graine, Bouquet, Lotbo Fam…). Créole (ht) à faire valider.
const TEXTES: Record<Langue, TexteBadge> = {
  fr: {
    titre: 'Ton badge Supporteur Fondateur est là',
    message: 'Merci d\'avoir cru en LOTBO dès le début. Ton badge {palier} s\'affiche maintenant sur ton profil.',
    sujet: 'Ton badge Supporteur Fondateur {palier} est sur ton profil',
    bonjour: 'Bonjour {prenom},',
    corps: 'En mai 2026, tu as soutenu LOTBO avant même son lancement. Ton compte est maintenant relié à ce soutien : ton badge Supporteur Fondateur {palier} s\'affiche sur ton profil, et ton nom reste sur lotbo.app/supporters. Merci, sincèrement.',
    bouton: 'Voir mon profil',
    raison: 'Tu reçois cet e-mail parce que tu es Supporteur Fondateur de LOTBO.',
  },
  en: {
    titre: 'Your Founding Supporter badge is here',
    message: 'Thank you for believing in LOTBO from the start. Your {palier} badge now shows on your profile.',
    sujet: 'Your {palier} Founding Supporter badge is on your profile',
    bonjour: 'Hello {prenom},',
    corps: 'In May 2026, you supported LOTBO before it even launched. Your account is now linked to that support: your {palier} Founding Supporter badge shows on your profile, and your name stays on lotbo.app/supporters. Thank you, truly.',
    bouton: 'See my profile',
    raison: 'You are receiving this email because you are a LOTBO Founding Supporter.',
  },
  es: {
    titre: 'Tu insignia de Patrocinador Fundador ya está aquí',
    message: 'Gracias por creer en LOTBO desde el principio. Tu insignia {palier} ya aparece en tu perfil.',
    sujet: 'Tu insignia de Patrocinador Fundador {palier} ya está en tu perfil',
    bonjour: 'Hola {prenom}:',
    corps: 'En mayo de 2026 apoyaste a LOTBO incluso antes de su lanzamiento. Tu cuenta ya está vinculada a ese apoyo: tu insignia de Patrocinador Fundador {palier} aparece en tu perfil y tu nombre sigue en lotbo.app/supporters. Gracias, de verdad.',
    bouton: 'Ver mi perfil',
    raison: 'Recibes este correo porque eres Patrocinador Fundador de LOTBO.',
  },
  pt: {
    titre: 'Seu selo de Apoiador Fundador chegou',
    message: 'Obrigado por acreditar no LOTBO desde o início. Seu selo {palier} agora aparece no seu perfil.',
    sujet: 'Seu selo de Apoiador Fundador {palier} está no seu perfil',
    bonjour: 'Olá {prenom},',
    corps: 'Em maio de 2026, você apoiou o LOTBO antes mesmo do lançamento. Sua conta agora está ligada a esse apoio: seu selo de Apoiador Fundador {palier} aparece no seu perfil, e seu nome continua em lotbo.app/supporters. Obrigado, de verdade.',
    bouton: 'Ver meu perfil',
    raison: 'Você recebe este e-mail porque é Apoiador Fundador do LOTBO.',
  },
  ht: {
    titre: 'Badj Sipòtè Fondatè ou a rive',
    message: 'Mèsi paske ou te kwè nan LOTBO depi nan kòmansman. Badj {palier} ou a parèt sou pwofil ou kounye a.',
    sujet: 'Badj Sipòtè Fondatè {palier} ou a sou pwofil ou',
    bonjour: 'Bonjou {prenom},',
    corps: 'An me 2026, ou te sipòte LOTBO menm anvan li te lanse. Kont ou a konekte ak sipò sa a kounye a : badj Sipòtè Fondatè {palier} ou a parèt sou pwofil ou, epi non ou rete sou lotbo.app/supporters. Mèsi anpil.',
    bouton: 'Wè pwofil mwen',
    raison: 'Ou resevwa imèl sa a paske ou se Sipòtè Fondatè LOTBO.',
  },
}

function langueDe(v: unknown): Langue {
  return v === 'en' || v === 'es' || v === 'pt' || v === 'ht' ? v : 'fr'
}

function echapper(s: string): string {
  return s.replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', '\'': '&#39;' }[c] ?? c))
}

/** E-mail exact, sans tenir compte des majuscules (ilike sans jokers). */
function motifEmail(email: string): string {
  return email.trim().toLowerCase().replace(/[\\%_]/g, c => `\\${c}`)
}

async function envoyerEmailBadge(email: string, prenom: string, palier: PalierSupporteur, langue: Langue): Promise<void> {
  const cle = process.env.BREVO_API_KEY
  if (!cle) return
  const t = TEXTES[langue]
  const nom = NOM_PALIER[palier]
  const html = `<div style="font-family:Georgia,serif;background:#F7F2E8;padding:32px 16px">
  <div style="max-width:520px;margin:0 auto;background:#fff;border-radius:16px;padding:28px">
    <p style="color:#C8431A;font-weight:bold;font-size:13px;letter-spacing:.06em;text-transform:uppercase;margin:0 0 8px">LOTBO</p>
    <h1 style="color:#1A1410;font-size:22px;margin:0 0 16px">${echapper(t.titre)}</h1>
    <p style="color:#1A1410;font-size:15px;line-height:1.6">${echapper(t.bonjour.replace('{prenom}', prenom))}</p>
    <p style="color:#1A1410;font-size:15px;line-height:1.6">${echapper(t.corps.replace('{palier}', nom))}</p>
    <div style="text-align:center;margin:24px 0">
      <a href="https://app.lotbo.app/profil" style="display:inline-block;background:#C8431A;color:#fff;padding:12px 24px;border-radius:999px;text-decoration:none;font-weight:bold;font-size:14px">${echapper(t.bouton)}</a>
    </div>
    <p style="color:#1A1410;font-size:15px;line-height:1.6">Handgod Abraham<br/>LOTBO</p>
    <p style="color:#8C7A6A;font-size:11px;text-align:center;margin-top:24px">${echapper(t.raison)}</p>
  </div>
</div>`
  await fetch('https://api.brevo.com/v3/smtp/email', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'api-key': cle },
    body: JSON.stringify({
      sender: { name: 'LOTBO', email: 'hello@lotbo.app' }, replyTo: { email: 'lotbo@bup-mark.com' },
      to: [{ email }], subject: t.sujet.replace('{palier}', nom), htmlContent: html, tags: ['badge-supporteur'],
    }),
  }).catch(() => null)
}

/**
 * Relie le compte à son soutien si l'e-mail correspond, pose le badge sur le profil
 * et, la première fois seulement, annonce le badge (notification + e-mail).
 * Renvoie le palier du compte (déjà relié ou relié maintenant), sinon null.
 */
export async function lierSupporterSiEmailCorrespond(
  admin: SupabaseClient,
  userId: string,
  email: string
): Promise<ResultatSupporteur> {
  // Déjà relié : on renvoie le meilleur palier, sans rien annoncer
  const { data: dejaLies } = await admin.from('supporters').select('palier').eq('user_id', userId)
  const paliersLies = ((dejaLies ?? []) as { palier: string | null }[]).map(s => s.palier).filter(estPalierSupporteur)

  const { data: aLier } = await admin
    .from('supporters')
    .select('id, palier, nom')
    .ilike('email', motifEmail(email))
    .is('user_id', null)
  const nouveaux = ((aLier ?? []) as { id: string; palier: string | null; nom: string | null }[])
    .filter(s => estPalierSupporteur(s.palier))

  const tous = [...paliersLies, ...nouveaux.map(s => s.palier as PalierSupporteur)]
  if (!tous.length) return { palier: null, nouveau: false }
  const palier = tous.reduce((a, b) => (PALIERS_SUPPORTEUR.indexOf(b) > PALIERS_SUPPORTEUR.indexOf(a) ? b : a))

  if (!nouveaux.length) return { palier, nouveau: false }

  await admin.from('supporters')
    .update({ user_id: userId, badge_attribue: true })
    .in('id', nouveaux.map(s => s.id))
    .is('user_id', null)
  await admin.from('profiles').update({ badge: palier }).eq('id', userId)

  const { data: profil } = await admin.from('profiles').select('nom, langue_preference').eq('id', userId).maybeSingle()
  const p = profil as { nom: string | null; langue_preference: string | null } | null
  const langue = langueDe(p?.langue_preference)
  const t = TEXTES[langue]
  const prenom = (p?.nom || nouveaux[0].nom || '').trim().split(/\s+/)[0] || 'LOTBO'

  await admin.from('notifications').insert([{
    user_id: userId,
    type: 'badge_supporteur',
    titre: t.titre,
    message: t.message.replace('{palier}', NOM_PALIER[palier]),
    lien: '/profil',
    lu: false,
  }])
  await envoyerEmailBadge(email, prenom, palier, langue)

  return { palier, nouveau: true }
}
