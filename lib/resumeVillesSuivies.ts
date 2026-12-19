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
}

export interface VilleResume {
  ville: string
  total: number                // événements distincts de la période dans cette ville
  evenements: EvenementResume[] // les premiers, par date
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

export function htmlEmail(
  villes: VilleResume[],
  periode: Periode,
  bornes: { debut: string; fin: string },
  l: Langue,
  destinataire: 'membre' | 'abonne',
): string {
  const t = TEXTES[l]
  const intro = remplir(t.intro[periode], { debut: dateCourte(bornes.debut, l), fin: dateCourte(bornes.fin, l) })

  const blocs = villes.slice(0, VILLES_MAX).map(v => {
    const urlVille = `${URL_APP}/ville/${encodeURIComponent(v.ville)}`
    const lignes = v.evenements.slice(0, EVENEMENTS_PAR_VILLE).map(ev => {
      const quand = ev.date_debut && ev.date_debut.slice(0, 10) >= bornes.debut ? dateCourte(ev.date_debut, l) : t.enCours
      const ou = ev.lieu ? ` · ${echapper(ev.lieu.slice(0, 80))}` : ''
      return `<tr><td style="padding:8px 0;border-top:1px solid #E8E0D0">
          <a href="${urlEvenement(ev.id, ev.titre)}" style="color:#1A1410;font-weight:bold;text-decoration:none;font-size:15px">${echapper(ev.titre.slice(0, 120))}</a>
          <div style="color:#8C5A40;font-size:13px;margin-top:2px">${echapper(quand)}${ou}</div>
        </td></tr>`
    }).join('')
    const bouton = v.total > 1 ? remplir(t.voirTout, { n: v.total, ville: echapper(v.ville) }) : remplir(t.voirUn, { ville: echapper(v.ville) })
    return `<div style="background:#ffffff;border:1px solid #E8E0D0;border-radius:12px;padding:16px 18px;margin:0 0 16px">
        <p style="margin:0 0 6px;font-family:Georgia,serif;font-size:19px;color:#1A1410">${echapper(v.ville)}
          <span style="font-family:Arial,sans-serif;font-size:13px;color:#C8431A;font-weight:bold">&nbsp;${v.total} ${motEvenement(v.total, l)}</span></p>
        <table role="presentation" width="100%" cellspacing="0" cellpadding="0">${lignes}</table>
        <p style="margin:12px 0 0"><a href="${urlVille}" style="background:#C8431A;color:#F7F2E8;text-decoration:none;padding:9px 16px;border-radius:999px;font-weight:bold;font-size:13px;display:inline-block">${bouton}</a></p>
      </div>`
  }).join('')

  const autres = villes.length > VILLES_MAX
    ? `<p style="color:#8C5A40;font-size:13px">${remplir(t.autresVilles, { n: villes.length - VILLES_MAX })}</p>`
    : ''

  const pied = destinataire === 'membre'
    ? `${t.piedMembre} <a href="${URL_APP}/profil" style="color:#C8431A">${t.reglages}</a>`
    : `${t.piedAbonne} <a href="${URL_APP}/desinscription" style="color:#C8431A">${t.desinscrire}</a>`

  return `<div style="background:#F7F2E8;padding:24px 16px;font-family:Arial,sans-serif;color:#1A1410;font-size:15px;line-height:1.5">
    <div style="max-width:600px;margin:0 auto">
      <p style="font-family:Georgia,serif;font-style:italic;font-size:24px;font-weight:bold;margin:0 0 16px"><span>lot</span><span style="color:#C8431A">bo</span></p>
      <h1 style="font-family:Georgia,serif;font-size:22px;margin:0 0 6px">${echapper(t.titre[periode])}</h1>
      <p style="color:#8C5A40;margin:0 0 20px">${echapper(intro)}</p>
      ${blocs}${autres}
      <p style="font-size:12px;color:#8C5A40;margin-top:24px">${pied}</p>
    </div>
  </div>`
}
