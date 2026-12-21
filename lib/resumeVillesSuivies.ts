// Résumé des villes suivies (décision du fondateur, 16 déc. 2026).
//
// Avant : un e-mail, une notification et un push PAR événement approuvé, envoyés à
// tous les membres (sans tenir compte de leurs villes) et à tous les appareils.
// Maintenant : un seul envoi groupé, deux fois par semaine, qui contient les
// événements de chaque ville suivie :
//   - lundi  : « Cette semaine » = du lundi au jeudi ;
//   - jeudi  : « Ce week-end »   = du vendredi au dimanche.
// Les deux périodes ne se chevauchent pas : un événement n'est annoncé qu'une fois
// (sauf un événement long, qui court sur les deux périodes).
//
// Ce fichier ne lit pas la base : périodes, textes en 5 langues et mise en forme.
// La route app/api/cron/resume-villes-suivies fait les lectures et les envois.

import { URL_APP, urlEvenement } from './lienEvenement'
import { getEventImage } from './fallbackImages'

export type Langue = 'fr' | 'en' | 'es' | 'pt' | 'ht'
export type Periode = 'semaine' | 'weekend'

export const langueDe = (l: string | null | undefined): Langue =>
  (['fr', 'en', 'es', 'pt', 'ht'].includes(l ?? '') ? l as Langue : 'fr')

export const estPeriode = (p: string | null): p is Periode => p === 'semaine' || p === 'weekend'

/** Combien d'événements montrer par ville, et combien de villes au plus par envoi. */
export const EVENEMENTS_PAR_VILLE = 5
export const VILLES_MAX = 10

// ── Périodes (dates UTC, AAAA-MM-JJ) ────────────────────────────────────────

const iso = (d: Date) => d.toISOString().slice(0, 10)
const plusJours = (d: Date, n: number) => new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate() + n))

/**
 * « semaine » : d'aujourd'hui au jeudi qui vient (lundi → jeudi quand l'envoi part un lundi).
 * « weekend » : du vendredi au dimanche qui viennent (aujourd'hui compris si on y est déjà).
 */
export function bornesPeriode(periode: Periode, maintenant: Date = new Date()): { debut: string; fin: string } {
  const jour = new Date(Date.UTC(maintenant.getUTCFullYear(), maintenant.getUTCMonth(), maintenant.getUTCDate()))
  const js = jour.getUTCDay() // 0 = dimanche … 6 = samedi
  if (periode === 'semaine') {
    return { debut: iso(jour), fin: iso(plusJours(jour, (4 - js + 7) % 7)) }
  }
  if (js === 0) return { debut: iso(jour), fin: iso(jour) }                 // dimanche
  if (js === 5 || js === 6) return { debut: iso(jour), fin: iso(plusJours(jour, 7 - js)) } // vendredi, samedi
  const vendredi = plusJours(jour, 5 - js)
  return { debut: iso(vendredi), fin: iso(plusJours(vendredi, 2)) }
}

// ── Textes ──────────────────────────────────────────────────────────────────

interface Textes {
  titre: Record<Periode, string>          // titre de la notification et du push
  sujet: Record<Periode, string>          // objet de l'e-mail ; {resume} = « 15 à Cotonou, 4 à Lomé »
  intro: Record<Periode, string>
  ligneResume: string                     // « {n} à {ville} »
  et: string                              // séparateur du dernier élément
  autresVilles: string                    // « … et {n} autres villes »
  evenement: [string, string]             // singulier, pluriel
  villeMot: [string, string]
  bilan: string                           // « {n} {evenements} dans {v} {villes} »
  photo: string                           // crédit photo de la ville
  voirTout: string                        // « Voir les {n} événements à {ville} »
  voirUn: string                          // « Voir l'événement à {ville} » (n = 1)
  enCours: string                         // événement commencé avant la période
  piedMembre: string
  reglages: string
  piedAbonne: string
  desinscrire: string
  jours: string[]                         // dimanche → samedi
  mois: string[]
}

const TEXTES: Record<Langue, Textes> = {
  fr: {
    titre: { semaine: 'Cette semaine dans tes villes', weekend: 'Ce week-end dans tes villes' },
    sujet: { semaine: 'Cette semaine : {resume}', weekend: 'Ce week-end : {resume}' },
    intro: {
      semaine: 'Voici ce qui se passe du {debut} au {fin} dans les villes que tu suis.',
      weekend: 'Voici ce qui se passe du {debut} au {fin} dans les villes que tu suis.',
    },
    ligneResume: '{n} à {ville}', et: ' et ', autresVilles: 'et {n} autres villes',
    evenement: ['événement', 'événements'],
    villeMot: ['ville', 'villes'], bilan: '{n} {evenements} dans {v} {villes}', photo: 'Photo',
    voirTout: 'Voir les {n} événements à {ville}', voirUn: 'Voir l’événement à {ville}',
    enCours: 'en ce moment',
    piedMembre: 'Tu reçois ce résumé deux fois par semaine parce que tu suis ces villes sur LOTBO.',
    reglages: 'Gérer mes notifications',
    piedAbonne: 'Tu reçois ce résumé deux fois par semaine parce que tu t’es inscrit aux alertes de cette ville sur LOTBO.',
    desinscrire: 'Se désinscrire',
    jours: ['dim.', 'lun.', 'mar.', 'mer.', 'jeu.', 'ven.', 'sam.'],
    mois: ['janv.', 'févr.', 'mars', 'avr.', 'mai', 'juin', 'juil.', 'août', 'sept.', 'oct.', 'nov.', 'déc.'],
  },
  en: {
    titre: { semaine: 'This week in your cities', weekend: 'This weekend in your cities' },
    sujet: { semaine: 'This week: {resume}', weekend: 'This weekend: {resume}' },
    intro: {
      semaine: 'Here is what’s on from {debut} to {fin} in the cities you follow.',
      weekend: 'Here is what’s on from {debut} to {fin} in the cities you follow.',
    },
    ligneResume: '{n} in {ville}', et: ' and ', autresVilles: 'and {n} more cities',
    evenement: ['event', 'events'],
    villeMot: ['city', 'cities'], bilan: '{n} {evenements} in {v} {villes}', photo: 'Photo',
    voirTout: 'See all {n} events in {ville}', voirUn: 'See the event in {ville}',
    enCours: 'on now',
    piedMembre: 'You get this summary twice a week because you follow these cities on LOTBO.',
    reglages: 'Manage my notifications',
    piedAbonne: 'You get this summary twice a week because you signed up for alerts for this city on LOTBO.',
    desinscrire: 'Unsubscribe',
    jours: ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'],
    mois: ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'],
  },
  es: {
    titre: { semaine: 'Esta semana en tus ciudades', weekend: 'Este fin de semana en tus ciudades' },
    sujet: { semaine: 'Esta semana: {resume}', weekend: 'Este fin de semana: {resume}' },
    intro: {
      semaine: 'Esto es lo que pasa del {debut} al {fin} en las ciudades que sigues.',
      weekend: 'Esto es lo que pasa del {debut} al {fin} en las ciudades que sigues.',
    },
    ligneResume: '{n} en {ville}', et: ' y ', autresVilles: 'y {n} ciudades más',
    evenement: ['evento', 'eventos'],
    villeMot: ['ciudad', 'ciudades'], bilan: '{n} {evenements} en {v} {villes}', photo: 'Foto',
    voirTout: 'Ver los {n} eventos en {ville}', voirUn: 'Ver el evento en {ville}',
    enCours: 'en curso',
    piedMembre: 'Recibes este resumen dos veces por semana porque sigues estas ciudades en LOTBO.',
    reglages: 'Gestionar mis notificaciones',
    piedAbonne: 'Recibes este resumen dos veces por semana porque te suscribiste a las alertas de esta ciudad en LOTBO.',
    desinscrire: 'Darse de baja',
    jours: ['dom.', 'lun.', 'mar.', 'mié.', 'jue.', 'vie.', 'sáb.'],
    mois: ['ene.', 'feb.', 'mar.', 'abr.', 'may.', 'jun.', 'jul.', 'ago.', 'sept.', 'oct.', 'nov.', 'dic.'],
  },
  pt: {
    titre: { semaine: 'Esta semana nas suas cidades', weekend: 'Este fim de semana nas suas cidades' },
    sujet: { semaine: 'Esta semana: {resume}', weekend: 'Este fim de semana: {resume}' },
    intro: {
      semaine: 'Veja o que acontece de {debut} a {fin} nas cidades que você segue.',
      weekend: 'Veja o que acontece de {debut} a {fin} nas cidades que você segue.',
    },
    ligneResume: '{n} em {ville}', et: ' e ', autresVilles: 'e mais {n} cidades',
    evenement: ['evento', 'eventos'],
    villeMot: ['cidade', 'cidades'], bilan: '{n} {evenements} em {v} {villes}', photo: 'Foto',
    voirTout: 'Ver os {n} eventos em {ville}', voirUn: 'Ver o evento em {ville}',
    enCours: 'em andamento',
    piedMembre: 'Você recebe este resumo duas vezes por semana porque segue estas cidades no LOTBO.',
    reglages: 'Gerenciar minhas notificações',
    piedAbonne: 'Você recebe este resumo duas vezes por semana porque se inscreveu nos alertas desta cidade no LOTBO.',
    desinscrire: 'Cancelar inscrição',
    jours: ['dom.', 'seg.', 'ter.', 'qua.', 'qui.', 'sex.', 'sáb.'],
    mois: ['jan.', 'fev.', 'mar.', 'abr.', 'mai.', 'jun.', 'jul.', 'ago.', 'set.', 'out.', 'nov.', 'dez.'],
  },
  // Kreyòl : à faire valider par le fondateur avant la fusion
  ht: {
    titre: { semaine: 'Semèn sa a nan vil ou yo', weekend: 'Wikenn sa a nan vil ou yo' },
    sujet: { semaine: 'Semèn sa a : {resume}', weekend: 'Wikenn sa a : {resume}' },
    intro: {
      semaine: 'Men sa k ap pase depi {debut} rive {fin} nan vil ou swiv yo.',
      weekend: 'Men sa k ap pase depi {debut} rive {fin} nan vil ou swiv yo.',
    },
    ligneResume: '{n} nan {ville}', et: ' ak ', autresVilles: 'ak {n} lòt vil',
    evenement: ['evènman', 'evènman'],
    villeMot: ['vil', 'vil'], bilan: '{n} {evenements} nan {v} {villes}', photo: 'Foto',
    voirTout: 'Gade {n} evènman yo nan {ville}', voirUn: 'Gade evènman an nan {ville}',
    enCours: 'k ap fèt kounye a',
    piedMembre: 'Ou resevwa rezime sa a de fwa pa semèn paske ou swiv vil sa yo sou LOTBO.',
    reglages: 'Jere notifikasyon m yo',
    piedAbonne: 'Ou resevwa rezime sa a de fwa pa semèn paske ou te enskri pou alèt vil sa a sou LOTBO.',
    desinscrire: 'Dezabòne',
    jours: ['dimanch', 'lendi', 'madi', 'mèkredi', 'jedi', 'vandredi', 'samdi'],
    mois: ['janvye', 'fevriye', 'mas', 'avril', 'me', 'jen', 'jiyè', 'out', 'septanm', 'oktòb', 'novanm', 'desanm'],
  },
}

export const textesResume = (l: Langue): Textes => TEXTES[l]

const remplir = (modele: string, valeurs: Record<string, string | number>) =>
  modele.replace(/\{(\w+)\}/g, (_, k: string) => String(valeurs[k] ?? ''))

const echapper = (s: string) =>
  s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;')

export function dateCourte(isoJour: string, l: Langue): string {
  const t = TEXTES[l]
  const d = new Date(`${isoJour.slice(0, 10)}T12:00:00Z`)
  if (Number.isNaN(d.getTime())) return ''
  return `${t.jours[d.getUTCDay()]} ${d.getUTCDate()} ${t.mois[d.getUTCMonth()]}`
}

export const motEvenement = (n: number, l: Langue) => TEXTES[l].evenement[n > 1 ? 1 : 0]

// ── Contenu d'un résumé ─────────────────────────────────────────────────────

export interface EvenementResume {
  id: string
  titre: string
  lieu: string | null
  date_debut: string | null
  image_url: string | null
  categorie: string | null
}

export interface PhotoVille {
  url: string
  auteur: string | null
  licence: string | null
}

export interface VilleResume {
  ville: string
  total: number                // événements distincts de la période dans cette ville
  evenements: EvenementResume[] // les premiers, par date
  photo?: PhotoVille | null      // photo de la fiche ville (bandeau de l'e-mail)
}

/** « 15 à Cotonou, 4 à Lomé et 2 à Paris » (3 villes au plus, puis « et N autres villes »). */
export function phraseResume(villes: VilleResume[], l: Langue): string {
  const t = TEXTES[l]
  const montrees = villes.slice(0, 3).map(v => remplir(t.ligneResume, { n: v.total, ville: v.ville }))
  const reste = villes.length - montrees.length
  if (reste > 0) return `${montrees.join(', ')} ${remplir(t.autresVilles, { n: reste })}`
  if (montrees.length <= 1) return montrees.join('')
  return `${montrees.slice(0, -1).join(', ')}${t.et}${montrees[montrees.length - 1]}`
}

/** Notification dans l'app et push : un titre court et une ligne par ville. */
export function texteNotification(villes: VilleResume[], periode: Periode, l: Langue): { titre: string; message: string; lien: string } {
  const t = TEXTES[l]
  const lignes = villes.slice(0, VILLES_MAX).map(v => `${v.ville} : ${v.total} ${motEvenement(v.total, l)}`)
  if (villes.length > VILLES_MAX) lignes.push(remplir(t.autresVilles, { n: villes.length - VILLES_MAX }))
  // Le lien ouvre la ville la plus fournie (les autres sont listées dans le message)
  const lien = villes.length > 0 ? `/ville/${encodeURIComponent(villes[0].ville)}` : '/'
  return { titre: t.titre[periode], message: lignes.join('\n'), lien }
}

export function sujetEmail(villes: VilleResume[], periode: Periode, l: Langue): string {
  return `📍 ${remplir(TEXTES[l].sujet[periode], { resume: phraseResume(villes, l) })}`.slice(0, 200)
}

const MARRON = '#8C5A40'
const BRIQUE = '#C8431A'
const SOMBRE = '#1A1410'
const CREME = '#F7F2E8'

/** Pastille calendrier : « SAM. / 26 / DÉC. » (ou « en ce moment » pour un événement déjà commencé). */
function pastilleDate(ev: EvenementResume, debutPeriode: string, l: Langue): string {
  const t = TEXTES[l]
  const commence = !ev.date_debut || ev.date_debut.slice(0, 10) < debutPeriode
  if (commence) {
    return `<td width="56" valign="top" style="width:56px;padding:0 12px 0 0">
      <div style="width:56px;border-radius:10px;background:${BRIQUE};color:${CREME};text-align:center;padding:8px 0;font-size:10px;font-weight:bold;line-height:1.2;text-transform:uppercase">${echapper(t.enCours)}</div></td>`
  }
  const d = new Date(`${ev.date_debut!.slice(0, 10)}T12:00:00Z`)
  return `<td width="56" valign="top" style="width:56px;padding:0 12px 0 0">
    <div style="width:56px;border-radius:10px;background:${CREME};border:1px solid #E8E0D0;text-align:center;padding:5px 0 6px;line-height:1.1">
      <div style="font-size:10px;font-weight:bold;color:${BRIQUE};text-transform:uppercase">${echapper(t.jours[d.getUTCDay()].slice(0, 4))}</div>
      <div style="font-family:Georgia,serif;font-size:22px;font-weight:bold;color:${SOMBRE}">${d.getUTCDate()}</div>
      <div style="font-size:10px;color:${MARRON};text-transform:uppercase">${echapper(t.mois[d.getUTCMonth()].slice(0, 4))}</div>
    </div></td>`
}

function ligneEvenement(ev: EvenementResume, debutPeriode: string, l: Langue): string {
  const lien = urlEvenement(ev.id, ev.titre)
  const image = getEventImage(ev.image_url, ev.categorie ?? '')
  const details = [ev.lieu?.slice(0, 60), ev.categorie].filter(Boolean).map(x => echapper(x as string)).join(' · ')
  return `<tr><td style="padding:12px 0;border-top:1px solid #EFE7DA">
    <table role="presentation" width="100%" cellspacing="0" cellpadding="0"><tr>
      ${pastilleDate(ev, debutPeriode, l)}
      <td valign="top" style="padding:0 10px 0 0">
        <a href="${lien}" style="color:${SOMBRE};font-weight:bold;text-decoration:none;font-size:15px;line-height:1.3">${echapper(ev.titre.slice(0, 110))}</a>
        ${details ? `<div style="color:${MARRON};font-size:12px;margin-top:3px">${details}</div>` : ''}
      </td>
      <td width="64" valign="top" style="width:64px">
        <a href="${lien}"><img src="${echapper(image)}" width="64" height="64" alt="" style="display:block;width:64px;height:64px;border-radius:10px;object-fit:cover;border:0"></a>
      </td>
    </tr></table>
  </td></tr>`
}

function blocVille(v: VilleResume, debutPeriode: string, l: Langue): string {
  const t = TEXTES[l]
  const urlVille = `${URL_APP}/ville/${encodeURIComponent(v.ville)}`
  const bouton = v.total > 1 ? remplir(t.voirTout, { n: v.total, ville: echapper(v.ville) }) : remplir(t.voirUn, { ville: echapper(v.ville) })
  const pastille = `<span style="display:inline-block;background:${BRIQUE};color:${CREME};border-radius:999px;padding:3px 10px;font-size:12px;font-weight:bold;font-family:Arial,sans-serif">${v.total} ${motEvenement(v.total, l)}</span>`
  // Bandeau : photo de la fiche ville avec le nom par-dessus, sinon bandeau sombre
  const entete = v.photo
    ? `<tr><td style="padding:0">
        <a href="${urlVille}" style="text-decoration:none"><img src="${echapper(v.photo.url)}" width="598" height="150" alt="${echapper(v.ville)}" style="display:block;width:100%;height:150px;object-fit:cover;border-radius:14px 14px 0 0;border:0;background:${SOMBRE}"></a>
        <div style="padding:14px 18px 0">
          <span style="font-family:Georgia,serif;font-size:22px;font-weight:bold;color:${SOMBRE}">${echapper(v.ville)}</span>&nbsp; ${pastille}
          ${v.photo.auteur ? `<div style="font-size:10px;color:#B0977A;margin-top:2px">${t.photo} : ${echapper(v.photo.auteur.slice(0, 60))}${v.photo.licence ? `, ${echapper(v.photo.licence.slice(0, 30))}` : ''}</div>` : ''}
        </div></td></tr>`
    : `<tr><td style="padding:16px 18px 4px;background:${SOMBRE};border-radius:14px 14px 0 0">
        <span style="font-family:Georgia,serif;font-size:22px;font-weight:bold;color:${CREME}">${echapper(v.ville)}</span>&nbsp; ${pastille}
        <div style="height:12px"></div></td></tr>`
  const lignes = v.evenements.slice(0, EVENEMENTS_PAR_VILLE).map(ev => ligneEvenement(ev, debutPeriode, l)).join('')
  return `<table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background:#ffffff;border:1px solid #E8E0D0;border-radius:14px;margin:0 0 18px;border-collapse:separate">
    ${entete}
    <tr><td style="padding:6px 18px 4px"><table role="presentation" width="100%" cellspacing="0" cellpadding="0">${lignes}</table></td></tr>
    <tr><td style="padding:8px 18px 18px"><a href="${urlVille}" style="background:${BRIQUE};color:${CREME};text-decoration:none;padding:10px 18px;border-radius:999px;font-weight:bold;font-size:13px;display:inline-block">${bouton} →</a></td></tr>
  </table>`
}

export function htmlEmail(
  villes: VilleResume[],
  periode: Periode,
  bornes: { debut: string; fin: string },
  l: Langue,
  destinataire: 'membre' | 'abonne',
): string {
  const t = TEXTES[l]
  const montrees = villes.slice(0, VILLES_MAX)
  const total = villes.reduce((s, v) => s + v.total, 0)
  const bilan = remplir(t.bilan, {
    n: total, evenements: motEvenement(total, l),
    v: villes.length, villes: t.villeMot[villes.length > 1 ? 1 : 0],
  })
  const dates = `${dateCourte(bornes.debut, l)} → ${dateCourte(bornes.fin, l)}`
  const autres = villes.length > VILLES_MAX
    ? `<p style="color:${MARRON};font-size:13px;text-align:center">${remplir(t.autresVilles, { n: villes.length - VILLES_MAX })}</p>`
    : ''
  const pied = destinataire === 'membre'
    ? `${t.piedMembre}<br><a href="${URL_APP}/profil" style="color:${BRIQUE}">${t.reglages}</a>`
    : `${t.piedAbonne}<br><a href="${URL_APP}/desinscription" style="color:${BRIQUE}">${t.desinscrire}</a>`

  return `<div style="background:${CREME};padding:20px 10px;font-family:Arial,Helvetica,sans-serif;color:${SOMBRE};font-size:15px;line-height:1.5">
  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:600px;margin:0 auto"><tr><td>
    <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background:${SOMBRE};border-radius:16px;margin:0 0 18px"><tr><td style="padding:22px 22px 24px">
      <div style="font-family:Georgia,serif;font-style:italic;font-size:26px;font-weight:bold;margin:0 0 18px"><span style="color:${CREME}">lot</span><span style="color:${BRIQUE}">bo</span></div>
      <div style="display:inline-block;background:rgba(200,67,26,0.18);color:#F2A27E;border-radius:999px;padding:4px 12px;font-size:12px;font-weight:bold;margin:0 0 10px">📍 ${echapper(dates)}</div>
      <h1 style="font-family:Georgia,serif;font-size:26px;line-height:1.2;color:${CREME};margin:0 0 8px">${echapper(t.titre[periode])}</h1>
      <div style="font-size:15px;color:#E8D9C4;margin:0 0 16px">${echapper(remplir(t.intro[periode], { debut: dateCourte(bornes.debut, l), fin: dateCourte(bornes.fin, l) }))}</div>
      <div style="font-family:Georgia,serif;font-size:20px;font-weight:bold;color:#E8620A">${echapper(bilan)}</div>
    </td></tr></table>
    ${montrees.map(v => blocVille(v, bornes.debut, l)).join('')}
    ${autres}
    <p style="font-size:12px;color:${MARRON};margin:22px 0 0;text-align:center;line-height:1.6">${pied}</p>
  </td></tr></table>
</div>`
}
