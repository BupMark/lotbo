import { NextResponse } from 'next/server'
import { createClient } from '@supabase/supabase-js'
import { paliersJusqua, langueAnniv } from '../../../../lib/textesAnniversaire'
import { calculerStats, envoyerEmailAnniversaire } from '../../../../lib/anniversaireLotbo'

export const maxDuration = 60

function makeAdminClient() {
  return createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_ROLE_KEY!,
    { auth: { autoRefreshToken: false, persistSession: false } }
  )
}

// Anniversaire LOTBO (30 nov. 2026) : paliers sur la vraie date d'inscription
// (1, 3, 6 mois, puis chaque année). Pour chaque palier atteint dans les 7 derniers
// jours : ligne anniversaires_lotbo (chiffres figés), e-mail, et ligne du fil Ansanm
// pour les membres visibles. La fenêtre de 7 jours évite de rattraper d'anciens paliers.
const FENETRE_JOURS = 7
const LANCEMENT = Date.UTC(2026, 4, 1)

/** Ajoute n mois à une date UTC (fin de mois respectée : 31 janv. + 1 mois → 28/29 févr.) */
function ajouterMois(d: Date, n: number): Date {
  const r = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + n, 1, d.getUTCHours(), d.getUTCMinutes()))
  const dernier = new Date(Date.UTC(r.getUTCFullYear(), r.getUTCMonth() + 1, 0)).getUTCDate()
  r.setUTCDate(Math.min(d.getUTCDate(), dernier))
  return r
}

export async function GET(request: Request) {
  const secret = request.headers.get('x-internal-secret')
  if (secret !== process.env.INTERNAL_API_SECRET) {
    return NextResponse.json({ error: 'Non autorisé' }, { status: 401 })
  }

  const admin = makeAdminClient()
  const now = new Date()
  let paliersLogges = 0
  let anniversairesLogges = 0
  const erreurs: string[] = []

  // ── 1. Anniversaires LOTBO (paliers d'ancienneté) ─────────────────
  const moisDepuisLancement = Math.ceil((now.getTime() - LANCEMENT) / (30.44 * 86400000)) + 1
  let emailsEnvoyes = 0
  for (const { palier, mois } of paliersJusqua(moisDepuisLancement)) {
    // Inscrits dont le palier tombe dans [aujourd'hui - 7 j, aujourd'hui]
    const fin = ajouterMois(now, -mois)
    const debut = new Date(fin.getTime() - FENETRE_JOURS * 86400000)
    const { data: profils } = await admin.from('profiles')
      .select('id, created_at, visible_ansanm, langue_preference, suppression_demandee_at, consent_newsletter')
      .gte('created_at', debut.toISOString()).lte('created_at', fin.toISOString())
      .limit(2000)

    for (const p of profils || []) {
      try {
        if (ajouterMois(new Date(p.created_at), mois) > now) continue
        const langue = langueAnniv(p.langue_preference)
        const { data: cree } = await admin.from('anniversaires_lotbo')
          .upsert({ user_id: p.id, palier, atteint_le: ajouterMois(new Date(p.created_at), mois).toISOString().slice(0, 10), langue },
            { onConflict: 'user_id,palier', ignoreDuplicates: true })
          .select('id').maybeSingle()
        const id = (cree as { id: string } | null)?.id
        if (!id) continue                                   // déjà fêté

        const stats = await calculerStats(admin, p.id)
        if (stats) await admin.from('anniversaires_lotbo').update({ stats }).eq('id', id)

        // E-mail promotionnel (avis juridique du 1er déc. 2026) : consentement newsletter requis.
        // Sans consentement, l'anniversaire reste fêté dans l'app (fenêtre, carte, fil Ansanm).
        if (stats && !p.suppression_demandee_at && p.consent_newsletter === true) {
          const { data: u } = await admin.auth.admin.getUserById(p.id)
          const email = u?.user?.email
          if (email && await envoyerEmailAnniversaire(email, id, palier, langue, stats)) {
            await admin.from('anniversaires_lotbo').update({ email_envoye_le: new Date().toISOString() }).eq('id', id)
            emailsEnvoyes++
          }
        }

        // Fil Ansanm : membres visibles seulement
        if (p.visible_ansanm) {
          const { data: dejaNotifie } = await admin.from('paliers_anciennete_notifies')
            .select('user_id').eq('user_id', p.id).eq('palier', palier).maybeSingle()
          if (!dejaNotifie) {
            await admin.from('activite_communautaire').insert([{
              type: 'palier_anciennete', user_id: p.id, ville: null,
              contenu: { palier, date_inscription: p.created_at },
            }])
            await admin.from('paliers_anciennete_notifies').insert([{ user_id: p.id, palier }])
          }
        }
        paliersLogges++
      } catch (e) {
        erreurs.push(`palier ${p.id}: ${String(e)}`)
      }
    }
  }

  // ── 2. Anniversaires ──────────────────────────────────────────────
  const moisJour = `${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`

  const { data: profilsAnniv } = await admin
    .from('profiles')
    .select('id, date_naissance, anniversaire_public, anniversaire_visibilite, visible_ansanm')
    .not('date_naissance', 'is', null)
    .eq('anniversaire_public', true)
    .eq('visible_ansanm', true)
    .limit(2000)

  for (const p of profilsAnniv || []) {
    try {
      const dateAnniv = new Date(p.date_naissance)
      const moisJourAnniv = `${String(dateAnniv.getMonth() + 1).padStart(2, '0')}-${String(dateAnniv.getDate()).padStart(2, '0')}`
      if (moisJourAnniv !== moisJour) continue

      const contenu: Record<string, unknown> = { type: 'naissance' }
      // L'âge n'est révélé que si l'utilisateur a choisi d'afficher l'année —
      // sinon on respecte son choix de visibilité 'mois' (pas de fuite d'âge)
      if (p.anniversaire_visibilite === 'annee' || p.anniversaire_visibilite === 'complet') {
        contenu.palier_annees = now.getFullYear() - dateAnniv.getFullYear()
      }

      await admin.from('activite_communautaire').insert([{
        type: 'anniversaire',
        user_id: p.id,
        ville: null,
        contenu,
      }])
      anniversairesLogges++
    } catch (e) {
      erreurs.push(`anniversaire ${p.id}: ${String(e)}`)
    }
  }

  return NextResponse.json({ success: true, paliersLogges, emailsEnvoyes, anniversairesLogges, erreurs })
}
