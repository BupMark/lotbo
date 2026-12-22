import { NextResponse } from 'next/server'
import { makeAdminClient } from '../../../../lib/adminAuth'
import { datesCritiques, rappelDuJour, type Credit, type DateCritique, type Echeance, type Tache } from '../../../../lib/comptabilite'
import { nettoyerPreferences, type PreferencesAdmin } from '../../../../components/admin/preferencesAdminModele'

// Alertes des admins (Paramètres admin › Alertes), 30 nov. 2026.
// POST ?type=scrapers : e-mail aux admins qui l'ont demandé si un scraper a échoué depuis le dernier passage (toutes les heures).
// POST ?type=resume   : résumé « À traiter » du matin (7 h, heure de Port-au-Prince).
//   Le même passage envoie les rappels de la Comptabilité (22 déc. 2026), aux seuls comptes autorisés.
// Appelé par .github/workflows/alertes-admin.yml avec x-internal-secret.

export const dynamic = 'force-dynamic'
export const maxDuration = 60

const DEPOT = 'BupMark/lotbo'

interface Admin { id: string; email: string; prenom: string; prefs: PreferencesAdmin }

async function adminsAvec(cle: 'alerteScraperEmail' | 'resumeMatin'): Promise<Admin[]> {
  const db = makeAdminClient()
  const { data: lignes } = await db.from('preferences_admin').select('user_id, preferences').limit(200)
  const candidats = (lignes ?? []).map(l => ({ id: l.user_id as string, prefs: nettoyerPreferences(l.preferences) })).filter(l => l.prefs[cle])
  if (candidats.length === 0) return []
  const { data: profils } = await db.from('profiles').select('id, nom, role').in('id', candidats.map(c => c.id))
  const admins: Admin[] = []
  for (const c of candidats) {
    const p = (profils ?? []).find(x => x.id === c.id)
    if (!p || (p.role !== 'admin' && p.role !== 'admin_enqueteur')) continue
    if (cle === 'alerteScraperEmail' && p.role !== 'admin') continue
    const { data } = await db.auth.admin.getUserById(c.id)
    const email = data.user?.email
    if (email) admins.push({ id: c.id, email, prenom: ((p.nom as string | null) ?? '').trim().split(/\s+/)[0] ?? '', prefs: c.prefs })
  }
  return admins
}

async function envoyer(a: Pick<Admin, 'email' | 'prenom'>, sujet: string, html: string): Promise<boolean> {
  const rep = await fetch('https://api.brevo.com/v3/smtp/email', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'api-key': process.env.BREVO_API_KEY! },
    body: JSON.stringify({
      sender: { name: 'LOTBO admin', email: 'hello@lotbo.app' },
      to: [{ email: a.email, name: a.prenom || a.email }],
      subject: sujet,
      htmlContent: html,
    }),
  })
  return rep.ok
}

const PIED_OPTION = `Tu reçois cet e-mail parce que l'option est activée dans <a href="https://app.lotbo.app/admin/parametres/preferences" style="color:#C8431A">Paramètres admin</a>.`

function cadre(titre: string, corps: string, pied: string = PIED_OPTION): string {
  return `<div style="background:#F7F2E8;padding:24px;font-family:Arial,sans-serif;color:#1A1410">
<div style="max-width:560px;margin:0 auto;background:#fff;border:1px solid #E8E0D0;border-radius:14px;padding:20px 22px">
<p style="margin:0 0 4px;font-family:Georgia,serif;font-style:italic;font-weight:bold;font-size:20px"><span>lot</span><span style="color:#C8431A">bo</span> <span style="font-size:13px;color:#8C5A40;font-weight:normal">admin</span></p>
<h1 style="font-size:18px;margin:12px 0 10px">${titre}</h1>${corps}
<p style="font-size:12px;color:#8C5A40;margin:18px 0 0">${pied}</p>
</div></div>`
}

const echapper = (t: string) => t.replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c] as string))

async function alerteScrapers() {
  const jeton = process.env.GITHUB_ACTIONS_TOKEN
  if (!jeton) return { erreur: 'GITHUB_ACTIONS_TOKEN manquant' }
  const depuis = new Date(Date.now() - 65 * 60 * 1000).toISOString().slice(0, 19) + 'Z'
  const rep = await fetch(`https://api.github.com/repos/${DEPOT}/actions/runs?status=failure&created=${encodeURIComponent('>=' + depuis)}&per_page=50`, {
    // User-Agent obligatoire pour GitHub (absent par défaut sur Cloudflare Workers : 403).
    headers: { 'User-Agent': 'lotbo-app', Authorization: `Bearer ${jeton}`, Accept: 'application/vnd.github+json' }, cache: 'no-store',
  })
  if (!rep.ok) return { erreur: `GitHub ${rep.status}` }
  const { workflow_runs } = await rep.json() as { workflow_runs: { name: string; path: string; html_url: string; created_at: string }[] }
  const echecs = workflow_runs.filter(r => /scrap|import/.test(r.path.split('/').pop() ?? ''))
  if (echecs.length === 0) return { echecs: 0, envoyes: 0 }
  const admins = await adminsAvec('alerteScraperEmail')
  const liste = echecs.map(r => `<li style="margin:0 0 6px"><a href="${r.html_url}" style="color:#C8431A">${echapper(r.name)}</a> · ${new Date(r.created_at).toLocaleString('fr-FR', { timeZone: 'America/Port-au-Prince', hour: '2-digit', minute: '2-digit', day: 'numeric', month: 'short' })}</li>`).join('')
  let envoyes = 0
  for (const a of admins) {
    const ok = await envoyer(a, `Scraper en échec : ${echecs[0].name}${echecs.length > 1 ? ` (+${echecs.length - 1})` : ''}`,
      cadre(`${echecs.length} scraper${echecs.length > 1 ? 's ont' : ' a'} échoué`, `<ul style="padding-left:18px;font-size:14px">${liste}</ul>
<p style="font-size:14px"><a href="https://app.lotbo.app/admin/import/etat" style="color:#C8431A">Voir l'état des scrapers</a></p>`))
    if (ok) envoyes++
  }
  return { echecs: echecs.length, envoyes }
}

async function resumeMatin() {
  const db = makeAdminClient()
  // Campagnes Ansanm (n° 13) : brouillons à traiter, rappel absent ou arrivé à échéance
  const campagnesATraiter = async () => {
    const auj = new Date().toISOString().slice(0, 10)
    const { count } = await db.from('ansanm_campagnes').select('id', { count: 'exact', head: true })
      .eq('a_traiter', true).eq('actif', false).is('ignoree_le', null).or(`rappel_le.is.null,rappel_le.lte.${auj}`)
    return count ?? 0
  }
  const compte = async (table: string, colonne: string, valeur: string | null) => {
    const base = db.from(table).select('id', { count: 'exact', head: true })
    const { count } = valeur === null ? await base.is(colonne, null) : await base.eq(colonne, valeur)
    return count ?? 0
  }
  // Révision géo : seulement les événements pas encore passés (8 déc. 2026)
  const revisionGeoAVenir = async () => {
    const { count } = await db.from('revision_geolocalisation').select('id', { count: 'exact', head: true })
      .eq('statut', 'a_reviser').or(`date_expiration.is.null,date_expiration.gte.${new Date().toISOString().slice(0, 10)}`)
    return count ?? 0
  }
  const lignes = [
    { lib: 'événements en attente', n: await compte('evenements', 'statut', 'en_attente'), lien: '/admin/evenements/en-attente' },
    { lib: 'signalements', n: await compte('signalements', 'traite_le', null), lien: '/admin/moderation/signalements' },
    { lib: "réclamations d'événement", n: await compte('reclamations_evenements', 'statut', 'en_attente'), lien: '/admin/moderation/reclamations' },
    { lib: "réclamations d'organisation", n: await compte('reclamations_organisations', 'statut', 'en_attente'), lien: '/admin/moderation/reclamations-organisations' },
    { lib: 'candidatures enquêteurs', n: await compte('enqueteurs_consentements', 'statut_traitement', 'en_attente'), lien: '/admin/enqueteurs/candidatures' },
    { lib: 'propositions de modification', n: await compte('propositions_modifications', 'statut', 'en_attente'), lien: '/admin/evenements/propositions' },
    { lib: 'événements à replacer sur la carte', n: await revisionGeoAVenir(), lien: '/admin/evenements/revision-geo' },
    { lib: 'campagnes Ansanm à traiter', n: await campagnesATraiter(), lien: '/admin/campagnes/a-traiter' },
  ]
  const total = lignes.reduce((t, l) => t + l.n, 0)
  const admins = await adminsAvec('resumeMatin')
  const date = new Intl.DateTimeFormat('fr-FR', { weekday: 'long', day: 'numeric', month: 'long', timeZone: 'America/Port-au-Prince' }).format(new Date())
  let envoyes = 0
  for (const a of admins) {
    const visibles = lignes.filter(l => l.n > 0)
    const corps = total === 0
      ? '<p style="font-size:14px">Rien à traiter ce matin.</p>'
      : `<ul style="padding-left:18px;font-size:14px">${visibles.map(l => `<li style="margin:0 0 6px"><a href="https://app.lotbo.app${l.lien}" style="color:#C8431A">${l.n.toLocaleString('fr-FR')} ${l.lib}</a></li>`).join('')}</ul>`
    const ok = await envoyer(a, total === 0 ? `LOTBO · rien à traiter ce ${date}` : `LOTBO · ${total} élément${total > 1 ? 's' : ''} à traiter`,
      cadre(`Bonjour${a.prenom ? `, ${echapper(a.prenom)}` : ''}`, `<p style="font-size:13px;color:#8C5A40;margin:0 0 10px;text-transform:capitalize">${date}</p>${corps}
<p style="font-size:14px"><a href="https://app.lotbo.app/admin" style="color:#C8431A">Ouvrir l'admin</a></p>`))
    if (ok) envoyes++
  }
  return { total, envoyes }
}

// ─── Comptabilité : rappels d'échéance (7 jours avant, la veille, le jour même, puis chaque semaine) ───

function ligneRappel(d: DateCritique): string {
  const nom = d.type === 'echeance' ? d.element.service : d.type === 'credit' ? d.element.programme : d.element.titre
  const quoi = d.type === 'credit' ? 'crédit qui expire' : d.type === 'tache' ? 'tâche' : d.element.nature === 'fin_plan' ? 'fin de plan' : 'paiement'
  const montant = d.type === 'echeance' && d.element.montant !== null
    ? ` · ${Number(d.element.montant).toLocaleString('fr-FR', { minimumFractionDigits: 2 })} ${d.element.devise}` : ''
  const quand = d.jours === 0 ? "aujourd'hui" : d.jours === 1 ? 'demain' : d.jours > 0 ? `dans ${d.jours} jours` : `en retard de ${-d.jours} jours`
  const approx = d.type !== 'tache' && d.element.date_approx ? ' (date approximative)' : ''
  return `<li style="margin:0 0 6px"><strong>${echapper(nom)}</strong> : ${quoi} ${quand}${approx}${montant}</li>`
}

async function rappelsComptabilite(): Promise<{ rappels: number; envoyes: number }> {
  const db = makeAdminClient()
  const [acces, echeances, credits, taches] = await Promise.all([
    db.from('comptabilite_acces').select('user_id'),
    db.from('comptabilite_echeances').select('*').eq('terminee', false),
    db.from('comptabilite_credits').select('*').neq('statut', 'termine'),
    db.from('comptabilite_taches').select('*').eq('faite', false),
  ])
  const erreur = acces.error ?? echeances.error ?? credits.error ?? taches.error
  if (erreur) throw new Error(erreur.message)
  const auj = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Port-au-Prince' }).format(new Date())
  const dus = datesCritiques({ echeances: echeances.data as Echeance[], credits: credits.data as Credit[], taches: taches.data as Tache[] }, auj, 7)
    .filter(d => rappelDuJour(d.jours))
  if (dus.length === 0) return { rappels: 0, envoyes: 0 }

  const ids = (acces.data ?? []).map(a => a.user_id as string)
  const { data: profils } = await db.from('profiles').select('id, nom').in('id', ids).eq('role', 'admin')
  let envoyes = 0
  for (const p of profils ?? []) {
    const { data } = await db.auth.admin.getUserById(p.id as string)
    const email = data.user?.email
    if (!email) continue
    const prenom = ((p.nom as string | null) ?? '').trim().split(/\s+/)[0] ?? ''
    // Le détail reste dans le message : l'objet peut s'afficher sur un écran verrouillé.
    const ok = await envoyer({ email, prenom }, `LOTBO · ${dus.length} date${dus.length > 1 ? 's' : ''} à surveiller`,
      cadre('Dates à surveiller', `<ul style="padding-left:18px;font-size:14px">${dus.map(ligneRappel).join('')}</ul>
<p style="font-size:14px"><a href="https://app.lotbo.app/admin/comptabilite/echeances" style="color:#C8431A">Ouvrir la Comptabilité</a></p>`, 'Seuls les comptes autorisés à voir la Comptabilité reçoivent ce rappel. Pour l\'arrêter, marque la date comme réglée ou change-la dans la Comptabilité.'))
    if (ok) envoyes++
  }
  return { rappels: dus.length, envoyes }
}

export async function POST(request: Request) {
  const secret = request.headers.get('x-internal-secret')
  if (!secret || secret !== process.env.INTERNAL_API_SECRET) return NextResponse.json({ error: 'Non autorisé' }, { status: 401 })
  const type = new URL(request.url).searchParams.get('type')
  if (type === 'scrapers') return NextResponse.json(await alerteScrapers())
  if (type === 'resume') {
    // Un problème de comptabilité (ex. tables pas encore créées) ne doit pas bloquer le résumé du matin.
    const [resume, comptabilite] = await Promise.all([
      resumeMatin(),
      rappelsComptabilite().catch((e: unknown) => {
        console.error('[alertes-admin] rappels comptabilité', e instanceof Error ? e.message : e)
        return { erreur: 'rappels indisponibles' }
      }),
    ])
    return NextResponse.json({ ...resume, comptabilite })
  }
  return NextResponse.json({ error: 'type attendu : scrapers ou resume' }, { status: 400 })
}
