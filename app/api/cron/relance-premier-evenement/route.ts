import { NextResponse } from 'next/server'
import { createClient } from '@supabase/supabase-js'

// FEAT-RELANCE-PREMIER-EVENEMENT-1 (30 nov. 2026)
// Organisations au profil complet sans aucun événement : e-mail + notification à J+3,
// rappel à J+7 si toujours rien. 2 envois maximum (table relances_premier_evenement).
// Point de départ : organisations.profil_complet_le, posé le premier jour où le profil est vu complet.
// ?dry_run=true : calcule sans rien écrire ni envoyer.

export const maxDuration = 60

type Langue = 'fr' | 'en' | 'es' | 'pt' | 'ht'
type Etape = 'j3' | 'j7'

interface Org {
  id: string; nom: string; slug: string | null; ville: string | null
  logo_url: string | null; description: string | null; email_contact_verifie: boolean | null
  site_web: string | null; profil_complet_le: string | null
}

interface T {
  sujet3: string; profil: string; intro3Ville: string; intro3: string; etapes: [string, string, string]; cta3: string; aide3: string
  sujet7Ville: string; sujet7: string; chiffre7: string; intro7Ville: string; intro7: string; pasPrevu: string; cta7: string
  notif3Titre: string; notif3: string; notif7Titre: string; notif7: string; pied: string
}

const TEXTES: Record<Langue, T> = {
  fr: {
    sujet3: "La vitrine de {nom} est prête, il ne manque qu'un événement", profil: 'Profil complet · 0 événement',
    intro3Ville: 'Bravo, ta vitrine est complète. Publie ton premier événement pour que les gens de {ville} te trouvent.',
    intro3: 'Bravo, ta vitrine est complète. Publie ton premier événement pour que ton public te trouve.',
    etapes: ['Prends ton affiche en photo', 'LOTBO remplit titre, date et lieu', "Vérifie, publie : c'est en ligne"],
    cta3: 'Publier mon premier événement', aide3: 'Le bouton ouvre Scan & Publie, déjà rattaché à {nom}.',
    sujet7Ville: '{n} événements à venir à {ville}. Et le tien ?', sujet7: 'Ton public t’attend sur LOTBO',
    chiffre7: 'événements à venir à {ville} sur LOTBO',
    intro7Ville: 'Ton public les consulte déjà. Ajoute ton prochain rendez-vous : un atelier, une répétition, un concert.',
    intro7: 'Ajoute ton prochain rendez-vous : un atelier, une répétition, un concert. Ton public le retrouvera sur ta vitrine.',
    pasPrevu: "Pas d'événement prévu ? Réponds simplement à cet e-mail, on n'insistera pas.", cta7: 'Ajouter un événement',
    notif3Titre: 'Ta vitrine {nom} est prête', notif3: 'Publie ton premier événement en prenant ton affiche en photo.',
    notif7Titre: 'Ajoute ton prochain événement', notif7: 'Ton public peut le retrouver sur la vitrine de {nom}.',
    pied: 'LOTBO · Tous les événements, un seul endroit.',
  },
  en: {
    sujet3: "{nom}'s page is ready, it only needs an event", profil: 'Profile complete · 0 events',
    intro3Ville: 'Well done, your page is complete. Publish your first event so people in {ville} can find you.',
    intro3: 'Well done, your page is complete. Publish your first event so your audience can find you.',
    etapes: ['Take a photo of your poster', 'LOTBO fills in the title, date and place', 'Check, publish: it’s live'],
    cta3: 'Publish my first event', aide3: 'The button opens Scan & Publish, already linked to {nom}.',
    sujet7Ville: '{n} upcoming events in {ville}. What about yours?', sujet7: 'Your audience is waiting on LOTBO',
    chiffre7: 'upcoming events in {ville} on LOTBO',
    intro7Ville: 'Your audience is already browsing them. Add your next date: a workshop, a rehearsal, a concert.',
    intro7: 'Add your next date: a workshop, a rehearsal, a concert. Your audience will find it on your page.',
    pasPrevu: 'Nothing planned? Just reply to this email and we won’t insist.', cta7: 'Add an event',
    notif3Titre: 'Your {nom} page is ready', notif3: 'Publish your first event by taking a photo of your poster.',
    notif7Titre: 'Add your next event', notif7: 'Your audience can find it on the {nom} page.',
    pied: 'LOTBO · All events, one place.',
  },
  es: {
    sujet3: 'La página de {nom} está lista, solo falta un evento', profil: 'Perfil completo · 0 eventos',
    intro3Ville: 'Bravo, tu página está completa. Publica tu primer evento para que la gente de {ville} te encuentre.',
    intro3: 'Bravo, tu página está completa. Publica tu primer evento para que tu público te encuentre.',
    etapes: ['Hazle una foto a tu cartel', 'LOTBO completa título, fecha y lugar', 'Revisa, publica: ya está en línea'],
    cta3: 'Publicar mi primer evento', aide3: 'El botón abre Escanea y Publica, ya vinculado a {nom}.',
    sujet7Ville: '{n} eventos próximos en {ville}. ¿Y el tuyo?', sujet7: 'Tu público te espera en LOTBO',
    chiffre7: 'eventos próximos en {ville} en LOTBO',
    intro7Ville: 'Tu público ya los consulta. Añade tu próxima cita: un taller, un ensayo, un concierto.',
    intro7: 'Añade tu próxima cita: un taller, un ensayo, un concierto. Tu público la encontrará en tu página.',
    pasPrevu: '¿Nada previsto? Responde a este correo y no insistiremos.', cta7: 'Añadir un evento',
    notif3Titre: 'Tu página {nom} está lista', notif3: 'Publica tu primer evento haciéndole una foto a tu cartel.',
    notif7Titre: 'Añade tu próximo evento', notif7: 'Tu público puede encontrarlo en la página de {nom}.',
    pied: 'LOTBO · Todos los eventos, un solo lugar.',
  },
  pt: {
    sujet3: 'A página de {nom} está pronta, só falta um evento', profil: 'Perfil completo · 0 eventos',
    intro3Ville: 'Parabéns, sua página está completa. Publique seu primeiro evento para que as pessoas de {ville} encontrem você.',
    intro3: 'Parabéns, sua página está completa. Publique seu primeiro evento para que seu público encontre você.',
    etapes: ['Tire uma foto do seu cartaz', 'A LOTBO preenche título, data e local', 'Confira, publique: está no ar'],
    cta3: 'Publicar meu primeiro evento', aide3: 'O botão abre o Escaneie e Publique, já ligado a {nom}.',
    sujet7Ville: '{n} eventos por vir em {ville}. E o seu?', sujet7: 'Seu público espera você na LOTBO',
    chiffre7: 'eventos por vir em {ville} na LOTBO',
    intro7Ville: 'Seu público já está vendo esses eventos. Adicione seu próximo encontro: uma oficina, um ensaio, um show.',
    intro7: 'Adicione seu próximo encontro: uma oficina, um ensaio, um show. Seu público vai encontrá-lo na sua página.',
    pasPrevu: 'Nada previsto? É só responder a este e-mail, não vamos insistir.', cta7: 'Adicionar um evento',
    notif3Titre: 'Sua página {nom} está pronta', notif3: 'Publique seu primeiro evento tirando uma foto do seu cartaz.',
    notif7Titre: 'Adicione seu próximo evento', notif7: 'Seu público pode encontrá-lo na página de {nom}.',
    pied: 'LOTBO · Todos os eventos, um só lugar.',
  },
  ht: {
    sujet3: 'Vitrin {nom} pare, se yon evènman sèlman ki manke', profil: 'Pwofil konplè · 0 evènman',
    intro3Ville: 'Bravo, vitrin ou konplè. Pibliye premye evènman w pou moun ki nan {ville} ka jwenn ou.',
    intro3: 'Bravo, vitrin ou konplè. Pibliye premye evènman w pou piblik ou ka jwenn ou.',
    etapes: ['Pran foto afich ou', 'LOTBO ranpli tit, dat ak kote', 'Verifye, pibliye : li an liy'],
    cta3: 'Pibliye premye evènman mwen', aide3: 'Bouton an louvri Eskane & Pibliye, ki deja lye ak {nom}.',
    sujet7Ville: '{n} evènman k ap vini nan {ville}. E pa w ?', sujet7: 'Piblik ou ap tann ou sou LOTBO',
    chiffre7: 'evènman k ap vini nan {ville} sou LOTBO',
    intro7Ville: 'Piblik ou deja ap gade yo. Ajoute pwochen randevou w : yon atelye, yon repetisyon, yon konsè.',
    intro7: 'Ajoute pwochen randevou w : yon atelye, yon repetisyon, yon konsè. Piblik ou ap jwenn li sou vitrin ou.',
    pasPrevu: 'Ou pa gen evènman ki prevwa ? Jis reponn imèl sa a, nou p ap ensiste.', cta7: 'Ajoute yon evènman',
    notif3Titre: 'Vitrin {nom} pare', notif3: 'Pibliye premye evènman w lè w pran foto afich ou.',
    notif7Titre: 'Ajoute pwochen evènman w', notif7: 'Piblik ou ka jwenn li sou vitrin {nom}.',
    pied: 'LOTBO · Tout evènman yo, yon sèl kote.',
  },
}

const MIN_EVENEMENTS_VILLE = 3
const r = (m: string, v: Record<string, string | number>) => m.replace(/\{(\w+)\}/g, (_, k: string) => String(v[k] ?? ''))
const ech = (s: string) => s.replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]!))
const langueDe = (l: string | null): Langue => (['fr', 'en', 'es', 'pt', 'ht'].includes(l ?? '') ? l as Langue : 'fr')
const initiales = (nom: string) => nom.trim().split(/\s+/).map(n => n[0]).join('').toUpperCase().slice(0, 2) || 'OR'

function html(etape: Etape, t: T, org: Org, nbVille: number, lienAjout: string): { sujet: string; corps: string } {
  const avecVille = !!org.ville && nbVille >= MIN_EVENEMENTS_VILLE
  const v = { nom: org.nom, ville: org.ville ?? '', n: nbVille }
  const entete = `<p style="margin:0 0 14px;color:#C8431A;font-weight:bold;font-size:14px;letter-spacing:.04em">LOTBO</p>`
  const bouton = (texte: string) => `<div style="text-align:center"><a href="${lienAjout}" style="display:inline-block;background:#C8431A;color:#fff;padding:13px 26px;border-radius:999px;text-decoration:none;font-weight:bold;font-size:14px">${ech(texte)}</a></div>`
  const pied = `<p style="color:#8C7A6A;font-size:11px;text-align:center;margin-top:24px">${ech(t.pied)}</p>`
  const cadre = (contenu: string) => `<div style="font-family:Arial,Helvetica,sans-serif;max-width:520px;margin:0 auto;padding:24px;background:#F7F2E8;border-radius:16px;color:#1A1410">${entete}${contenu}${pied}</div>`

  if (etape === 'j3') {
    const logo = org.logo_url
      ? `<img src="${ech(org.logo_url)}" width="44" height="44" alt="" style="border-radius:50%;object-fit:cover;display:block">`
      : `<div style="width:44px;height:44px;border-radius:50%;background:#C8431A;color:#fff;text-align:center;line-height:44px;font-weight:bold;font-size:15px">${ech(initiales(org.nom))}</div>`
    const etapes = t.etapes.map((e, i) => `<div style="margin:0 0 8px;font-size:14px;color:#5C4A3E"><b style="color:#C8431A">${i + 1}.</b> ${ech(e)}</div>`).join('')
    return {
      sujet: r(t.sujet3, v),
      corps: cadre(`
        <table role="presentation" style="width:100%;background:#fff;border-radius:12px;margin:0 0 14px"><tr>
          <td style="padding:10px;width:44px">${logo}</td>
          <td style="padding:10px 10px 10px 4px;font-size:14px"><b>${ech(org.nom)}</b><br><span style="color:#8C5A40;font-size:13px">${ech(t.profil)}</span></td>
        </tr></table>
        <p style="font-size:15px;margin:0 0 12px">${ech(r(avecVille ? t.intro3Ville : t.intro3, v))}</p>
        <div style="background:#fff;border-radius:12px;padding:14px 14px 6px;margin:0 0 16px">${etapes}</div>
        ${bouton(t.cta3)}
        <p style="font-size:12px;color:#8C7A6A;text-align:center;margin:10px 0 0">${ech(r(t.aide3, v))}</p>`),
    }
  }
  const chiffre = avecVille
    ? `<div style="background:#1A1410;color:#F7F2E8;border-radius:12px;padding:16px;text-align:center;margin:0 0 14px">
         <div style="font-size:34px;font-weight:bold">${nbVille.toLocaleString('fr-FR')}</div>
         <div style="font-size:13px;color:#C9B79F">${ech(r(t.chiffre7, v))}</div></div>`
    : ''
  return {
    sujet: r(avecVille ? t.sujet7Ville : t.sujet7, v),
    corps: cadre(`${chiffre}
      <p style="font-size:15px;margin:0 0 10px">${ech(avecVille ? t.intro7Ville : t.intro7)}</p>
      <p style="font-size:13px;color:#5C4A3E;margin:0 0 16px">${ech(t.pasPrevu)}</p>
      ${bouton(t.cta7)}`),
  }
}

export async function GET(request: Request) {
  if (request.headers.get('x-internal-secret') !== process.env.INTERNAL_API_SECRET) {
    return NextResponse.json({ error: 'Non autorisé' }, { status: 401 })
  }
  const dryRun = new URL(request.url).searchParams.get('dry_run') === 'true'
  const admin = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!,
    { auth: { autoRefreshToken: false, persistSession: false } })
  const maintenant = new Date()
  const aujourdhui = maintenant.toISOString().slice(0, 10)

  const { data, error } = await admin.from('organisations')
    .select('id, nom, slug, ville, logo_url, description, email_contact_verifie, site_web, profil_complet_le, suspendue')
    .or('suspendue.is.null,suspendue.eq.false').limit(2000)
  if (error) return NextResponse.json({ error: error.message }, { status: 500 })

  const resultat = { organisations: 0, profilsMarques: [] as string[], relances: [] as { org: string; etape: Etape; destinataires: number }[] }

  for (const org of (data ?? []) as Org[]) {
    resultat.organisations++
    // Un événement (publié ou en attente) arrête tout
    const { count: nbEv } = await admin.from('evenements').select('id', { count: 'exact', head: true })
      .eq('organisation_id', org.id).in('statut', ['approuve', 'en_attente'])
    if ((nbEv ?? 0) > 0) continue

    const { data: membres } = await admin.from('organisation_membres').select('user_id').eq('org_id', org.id).in('role', ['owner', 'admin'])
    const ids = ((membres ?? []) as { user_id: string }[]).map(m => m.user_id)
    if (ids.length === 0) continue
    const { data: profils } = await admin.from('profiles').select('id, nom, charte_organisateur, langue_preference').in('id', ids)
    const listeProfils = (profils ?? []) as { id: string; nom: string | null; charte_organisateur: boolean | null; langue_preference: string | null }[]

    // 1) Premier constat du profil complet → point de départ, pas d'envoi ce jour-là
    if (!org.profil_complet_le) {
      const { count: nbCat } = await admin.from('organisation_categories_liees').select('organisation_id', { count: 'exact', head: true }).eq('organisation_id', org.id)
      const complet = !!org.logo_url && !!org.description?.trim() && !!org.email_contact_verifie && !!org.site_web?.trim()
        && (nbCat ?? 0) > 0 && listeProfils.length > 0 && listeProfils.every(p => p.charte_organisateur === true)
      if (complet) {
        resultat.profilsMarques.push(org.nom)
        if (!dryRun) await admin.from('organisations').update({ profil_complet_le: maintenant.toISOString() }).eq('id', org.id)
      }
      continue
    }

    // 2) J+3 puis J+7 (fenêtre close à J+14 : pas de relance tardive)
    const jours = (maintenant.getTime() - new Date(org.profil_complet_le).getTime()) / 86400000
    const etape: Etape | null = jours >= 14 ? null : jours >= 7 ? 'j7' : jours >= 3 ? 'j3' : null
    if (!etape) continue

    let nbVille = 0
    if (org.ville) {
      const { count } = await admin.from('evenements').select('id', { count: 'exact', head: true })
        .eq('statut', 'approuve').eq('ville', org.ville).gte('date_debut', aujourdhui)
      nbVille = count ?? 0
    }

    if (dryRun) { resultat.relances.push({ org: org.nom, etape, destinataires: listeProfils.length }); continue }

    // Réservation de l'étape (clé primaire org + étape) : si la ligne existe déjà, on n'envoie rien
    const { data: reserve } = await admin.from('relances_premier_evenement')
      .upsert({ org_id: org.id, etape }, { onConflict: 'org_id,etape', ignoreDuplicates: true }).select('org_id').maybeSingle()
    if (!reserve) continue

    const lienAjout = `https://app.lotbo.app/ajouter?organisation_id=${org.id}&organisateur=${encodeURIComponent(org.nom)}&utm_source=email&utm_campaign=premier_evenement_${etape}`
    let envoyes = 0
    for (const p of listeProfils) {
      const langue = langueDe(p.langue_preference)
      const t = TEXTES[langue]
      const v = { nom: org.nom }
      await admin.from('notifications').insert([{
        user_id: p.id, type: 'organisation_premier_evenement',
        titre: r(etape === 'j3' ? t.notif3Titre : t.notif7Titre, v), message: r(etape === 'j3' ? t.notif3 : t.notif7, v),
        lien: `/ajouter?organisation_id=${org.id}&organisateur=${encodeURIComponent(org.nom)}`, lu: false,
      }])
      const { data: u } = await admin.auth.admin.getUserById(p.id)
      const email = u?.user?.email
      if (!email || !process.env.BREVO_API_KEY) continue
      const { sujet, corps } = html(etape, t, org, nbVille, lienAjout)
      const res = await fetch('https://api.brevo.com/v3/smtp/email', {
        method: 'POST', headers: { 'Content-Type': 'application/json', 'api-key': process.env.BREVO_API_KEY },
        body: JSON.stringify({
          sender: { name: 'LOTBO', email: 'hello@lotbo.app' }, replyTo: { email: 'lotbo@bup-mark.com' },
          to: [{ email, name: p.nom ?? undefined }], subject: sujet, htmlContent: corps, tags: ['premier-evenement', etape],
        }),
      }).catch(() => null)
      if (res?.ok) envoyes++
    }
    await admin.from('relances_premier_evenement').update({ destinataires: envoyes }).eq('org_id', org.id).eq('etape', etape)
    resultat.relances.push({ org: org.nom, etape, destinataires: envoyes })
  }

  return NextResponse.json({ success: true, dryRun, ...resultat })
}
