// Anniversaire LOTBO (ancienneté du membre) — textes en 5 langues et outils purs,
// partagés par la carte (image), la fenêtre dans l'app, la page de partage et l'e-mail.

import type { Langue } from './i18n'

export interface StatsAnniversaire {
  prenom: string
  photo_url: string | null
  inscrit_le: string            // AAAA-MM-JJ
  evenements: number            // événements ajoutés et approuvés
  villes: number
  points: number
  rang: number | null           // au classement des points (null si 0 point)
  badge: string | null          // id du badge contributeur (lib/badges)
  favoris: number
  serai_la: number
}

export const LANGUES_ANNIV: Langue[] = ['fr', 'en', 'es', 'pt', 'ht']
export const langueAnniv = (l: string | null | undefined): Langue =>
  (LANGUES_ANNIV as string[]).includes(l ?? '') ? (l as Langue) : 'fr'

/** Palier → nombre de mois : 1_mois → 1, 1_an → 12, 3_ans → 36 */
export function moisDuPalier(palier: string): number {
  const m = palier.match(/^(\d+)_(mois|ans?)$/)
  if (!m) return 0
  return m[2] === 'mois' ? Number(m[1]) : Number(m[1]) * 12
}

/** Paliers jusqu'à `maxMois` : 1, 3, 6 mois, puis chaque année */
export function paliersJusqua(maxMois: number): { palier: string; mois: number }[] {
  const liste = [{ palier: '1_mois', mois: 1 }, { palier: '3_mois', mois: 3 }, { palier: '6_mois', mois: 6 }]
  for (let a = 1; a * 12 <= maxMois; a++) liste.push({ palier: a === 1 ? '1_an' : `${a}_ans`, mois: a * 12 })
  return liste.filter(p => p.mois <= maxMois)
}

const UNITE: Record<Langue, { mois: string; an: string; ans: string }> = {
  fr: { mois: 'mois', an: 'an', ans: 'ans' },
  en: { mois: 'months', an: 'year', ans: 'years' },
  es: { mois: 'meses', an: 'año', ans: 'años' },
  pt: { mois: 'meses', an: 'ano', ans: 'anos' },
  ht: { mois: 'mwa', an: 'an', ans: 'an' },
}

/** « 3 mois », « 1 year », « 2 años » */
export function libellePalier(palier: string, langue: Langue): string {
  const u = UNITE[langue]
  const mois = moisDuPalier(palier)
  if (mois < 12) return `${mois} ${langue === 'en' && mois === 1 ? 'month' : (langue === 'es' || langue === 'pt') && mois === 1 ? 'mes' : u.mois}`
  const a = mois / 12
  return `${a} ${a === 1 ? u.an : u.ans}`
}

const LOCALES: Record<Langue, string> = { fr: 'fr-FR', en: 'en-GB', es: 'es-ES', pt: 'pt-BR', ht: 'fr-HT' }
const MOIS_HT = ['janvye', 'fevriye', 'mas', 'avril', 'me', 'jen', 'jiyè', 'out', 'septanm', 'oktòb', 'novanm', 'desanm']

export function dateLongue(iso: string, langue: Langue): string {
  const d = new Date(`${iso.slice(0, 10)}T12:00:00Z`)
  if (Number.isNaN(d.getTime())) return iso
  if (langue === 'ht') return `${d.getUTCDate()} ${MOIS_HT[d.getUTCMonth()]} ${d.getUTCFullYear()}`
  return new Intl.DateTimeFormat(LOCALES[langue], { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' }).format(d)
}

export const nombre = (n: number, langue: Langue) => n.toLocaleString(LOCALES[langue])

export const estContributeur = (s: StatsAnniversaire) => s.evenements > 0

export interface TextesAnniv {
  surtitre: string
  cestTonAnniv: string          // {prenom}
  fete: string                  // {prenom} fête
  surLotbo: string
  depuis: string                // Depuis le {date}, tu as fait grandir…
  merci: string                 // non-contributeur : merci d'être là
  evenements: [string, string]
  villes: [string, string]
  points: string
  classement: string
  niveau: string
  favoris: [string, string]
  seraiLa: string               // {n} « Je serai là »
  membreDepuis: string          // Membre depuis le {date}
  slogan: string
  partager: string
  telecharger: string
  plusTard: string
  copie: string
  invitationTitre: string
  invitationTexte: string
  invitationBouton: string
  pageTitre: string             // {prenom} fête {palier} sur LOTBO
  pageTexte: string
  pageBouton: string
  emailObjet: string            // {prenom}
  emailEnsemble: string         // ensemble sur LOTBO
  emailMerci: string
  emailBouton: string
  emailPied: string
  emailRaison: string           // pourquoi ce message (e-mail promotionnel)
  emailDesinscription: string   // lien vers les préférences
}

export const TEXTES_ANNIV: Record<Langue, TextesAnniv> = {
  fr: {
    surtitre: 'ANNIVERSAIRE LOTBO', cestTonAnniv: "C'est ton anniversaire LOTBO, {prenom} !", fete: '{prenom} fête', surLotbo: 'sur LOTBO',
    depuis: 'Depuis le {date}, tu as fait grandir la carte des événements.', merci: "Merci d'être là depuis le {date}.",
    evenements: ['événement partagé', 'événements partagés'], villes: ['ville', 'villes'], points: 'points', classement: 'au classement', niveau: 'niveau',
    favoris: ['événement en favoris', 'événements en favoris'], seraiLa: '{n} « Je serai là »', membreDepuis: 'Membre depuis le {date}',
    slogan: 'Tous les événements, un seul endroit', partager: 'Partager ma carte', telecharger: "Télécharger l'image", plusTard: 'Plus tard', copie: 'Lien copié',
    invitationTitre: 'Et si tu partageais ton premier événement ?', invitationTexte: 'Une affiche suffit : prends-la en photo, LOTBO remplit le reste. +10 points à la publication.', invitationBouton: 'Scanner une affiche',
    pageTitre: '{prenom} fête {palier} sur LOTBO', pageTexte: 'LOTBO réunit tous les événements autour de toi : concerts, fêtes, marchés, sport. Rejoins la communauté.', pageBouton: 'Découvrir LOTBO',
    emailObjet: "C'est ton anniversaire LOTBO, {prenom}", emailEnsemble: 'ensemble sur LOTBO', emailMerci: 'Merci de faire vivre la carte des événements. Ta carte d’anniversaire t’attend.', emailBouton: 'Voir et partager ma carte', emailPied: 'LOTBO · Tous les événements, un seul endroit.', emailRaison: 'Tu reçois cet e-mail parce que tu as accepté les nouvelles de LOTBO.', emailDesinscription: 'Ne plus recevoir ces e-mails',
  },
  en: {
    surtitre: 'LOTBO ANNIVERSARY', cestTonAnniv: "It's your LOTBO anniversary, {prenom}!", fete: '{prenom} celebrates', surLotbo: 'on LOTBO',
    depuis: "Since {date}, you've helped the events map grow.", merci: 'Thanks for being here since {date}.',
    evenements: ['event shared', 'events shared'], villes: ['city', 'cities'], points: 'points', classement: 'in the ranking', niveau: 'level',
    favoris: ['event saved', 'events saved'], seraiLa: '{n} “I’ll be there”', membreDepuis: 'Member since {date}',
    slogan: 'All events, one place', partager: 'Share my card', telecharger: 'Download the image', plusTard: 'Later', copie: 'Link copied',
    invitationTitre: 'How about sharing your first event?', invitationTexte: 'A poster is enough: snap it, LOTBO fills in the rest. +10 points when it’s published.', invitationBouton: 'Scan a poster',
    pageTitre: '{prenom} celebrates {palier} on LOTBO', pageTexte: 'LOTBO brings together every event around you: concerts, parties, markets, sports. Join the community.', pageBouton: 'Discover LOTBO',
    emailObjet: "It's your LOTBO anniversary, {prenom}", emailEnsemble: 'together on LOTBO', emailMerci: 'Thanks for keeping the events map alive. Your anniversary card is waiting for you.', emailBouton: 'See and share my card', emailPied: 'LOTBO · All events, one place.', emailRaison: 'You are receiving this email because you agreed to receive news from LOTBO.', emailDesinscription: 'Stop receiving these emails',
  },
  es: {
    surtitre: 'ANIVERSARIO LOTBO', cestTonAnniv: '¡Es tu aniversario LOTBO, {prenom}!', fete: '{prenom} celebra', surLotbo: 'en LOTBO',
    depuis: 'Desde el {date}, has hecho crecer el mapa de eventos.', merci: 'Gracias por estar aquí desde el {date}.',
    evenements: ['evento compartido', 'eventos compartidos'], villes: ['ciudad', 'ciudades'], points: 'puntos', classement: 'en la clasificación', niveau: 'nivel',
    favoris: ['evento en favoritos', 'eventos en favoritos'], seraiLa: '{n} «Allí estaré»', membreDepuis: 'Miembro desde el {date}',
    slogan: 'Todos los eventos, un solo lugar', partager: 'Compartir mi tarjeta', telecharger: 'Descargar la imagen', plusTard: 'Más tarde', copie: 'Enlace copiado',
    invitationTitre: '¿Y si compartes tu primer evento?', invitationTexte: 'Basta un cartel: hazle una foto y LOTBO completa el resto. +10 puntos al publicarlo.', invitationBouton: 'Escanear un cartel',
    pageTitre: '{prenom} celebra {palier} en LOTBO', pageTexte: 'LOTBO reúne todos los eventos a tu alrededor: conciertos, fiestas, mercados, deporte. Únete a la comunidad.', pageBouton: 'Descubrir LOTBO',
    emailObjet: 'Es tu aniversario LOTBO, {prenom}', emailEnsemble: 'juntos en LOTBO', emailMerci: 'Gracias por dar vida al mapa de eventos. Tu tarjeta de aniversario te espera.', emailBouton: 'Ver y compartir mi tarjeta', emailPied: 'LOTBO · Todos los eventos, un solo lugar.', emailRaison: 'Recibes este correo porque aceptaste recibir noticias de LOTBO.', emailDesinscription: 'Dejar de recibir estos correos',
  },
  pt: {
    surtitre: 'ANIVERSÁRIO LOTBO', cestTonAnniv: 'É o seu aniversário LOTBO, {prenom}!', fete: '{prenom} comemora', surLotbo: 'na LOTBO',
    depuis: 'Desde {date}, você fez o mapa de eventos crescer.', merci: 'Obrigado por estar aqui desde {date}.',
    evenements: ['evento compartilhado', 'eventos compartilhados'], villes: ['cidade', 'cidades'], points: 'pontos', classement: 'no ranking', niveau: 'nível',
    favoris: ['evento nos favoritos', 'eventos nos favoritos'], seraiLa: '{n} «Vou estar lá»', membreDepuis: 'Membro desde {date}',
    slogan: 'Todos os eventos, um só lugar', partager: 'Compartilhar meu cartão', telecharger: 'Baixar a imagem', plusTard: 'Mais tarde', copie: 'Link copiado',
    invitationTitre: 'Que tal compartilhar seu primeiro evento?', invitationTexte: 'Basta um cartaz: tire uma foto e a LOTBO completa o resto. +10 pontos na publicação.', invitationBouton: 'Escanear um cartaz',
    pageTitre: '{prenom} comemora {palier} na LOTBO', pageTexte: 'A LOTBO reúne todos os eventos ao seu redor: shows, festas, feiras, esportes. Junte-se à comunidade.', pageBouton: 'Descobrir a LOTBO',
    emailObjet: 'É o seu aniversário LOTBO, {prenom}', emailEnsemble: 'juntos na LOTBO', emailMerci: 'Obrigado por dar vida ao mapa de eventos. Seu cartão de aniversário está esperando.', emailBouton: 'Ver e compartilhar meu cartão', emailPied: 'LOTBO · Todos os eventos, um só lugar.', emailRaison: 'Você recebe este e-mail porque aceitou receber novidades da LOTBO.', emailDesinscription: 'Deixar de receber estes e-mails',
  },
  ht: {
    surtitre: 'ANIVÈSÈ LOTBO', cestTonAnniv: 'Se anivèsè LOTBO ou, {prenom} !', fete: '{prenom} ap fete', surLotbo: 'sou LOTBO',
    depuis: 'Depi {date}, ou fè kat evènman yo grandi.', merci: 'Mèsi paske w la depi {date}.',
    evenements: ['evènman pataje', 'evènman pataje'], villes: ['vil', 'vil'], points: 'pwen', classement: 'nan klasman an', niveau: 'nivo',
    favoris: ['evènman nan favori', 'evènman nan favori'], seraiLa: '{n} « M ap la »', membreDepuis: 'Manm depi {date}',
    slogan: 'Tout evènman yo, yon sèl kote', partager: 'Pataje kat mwen', telecharger: 'Telechaje imaj la', plusTard: 'Pita', copie: 'Lyen an kopye',
    invitationTitre: 'E si w ta pataje premye evènman w ?', invitationTexte: 'Yon afich ase : pran foto l, LOTBO ranpli rès la. +10 pwen lè l pibliye.', invitationBouton: 'Eskane yon afich',
    pageTitre: '{prenom} ap fete {palier} sou LOTBO', pageTexte: 'LOTBO rasanble tout evènman ki bò kote w : konsè, fèt, mache, espò. Antre nan kominote a.', pageBouton: 'Dekouvri LOTBO',
    emailObjet: 'Se anivèsè LOTBO ou, {prenom}', emailEnsemble: 'ansanm sou LOTBO', emailMerci: 'Mèsi paske w fè kat evènman yo viv. Kat anivèsè w la ap tann ou.', emailBouton: 'Gade epi pataje kat mwen', emailPied: 'LOTBO · Tout evènman yo, yon sèl kote.', emailRaison: 'Ou resevwa imèl sa a paske ou te aksepte resevwa nouvèl LOTBO.', emailDesinscription: 'Pa resevwa imèl sa yo ankò',
  },
}

export const remplirA = (modele: string, v: Record<string, string | number>) =>
  modele.replace(/\{(\w+)\}/g, (_, k: string) => String(v[k] ?? `{${k}}`))

export const accorder = (n: number, formes: [string, string]) => (n > 1 ? formes[1] : formes[0])

export function initiales(prenom: string): string {
  return prenom.split(/\s+/).filter(Boolean).slice(0, 2).map(p => p[0]?.toUpperCase() ?? '').join('') || 'L'
}

/** Chiffres à afficher (non nuls seulement), dans l'ordre de la carte */
export function chiffresCarte(s: StatsAnniversaire, langue: Langue, libelleBadge: string | null): { valeur: string; libelle: string }[] {
  const t = TEXTES_ANNIV[langue]
  const liste: { valeur: string; libelle: string }[] = []
  if (s.evenements > 0) liste.push({ valeur: nombre(s.evenements, langue), libelle: accorder(s.evenements, t.evenements) })
  if (s.villes > 0) liste.push({ valeur: nombre(s.villes, langue), libelle: accorder(s.villes, t.villes) })
  if (libelleBadge && s.evenements > 0) liste.push({ valeur: libelleBadge, libelle: t.niveau })
  if (s.rang && s.points > 0) liste.push({ valeur: `n° ${nombre(s.rang, langue)}`, libelle: t.classement })
  else if (s.points > 0) liste.push({ valeur: nombre(s.points, langue), libelle: t.points })
  return liste.slice(0, 4)
}

/** Lignes du non-contributeur (favoris, Je serai là, date d'arrivée) */
export function lignesNonContributeur(s: StatsAnniversaire, langue: Langue): string[] {
  const t = TEXTES_ANNIV[langue]
  const l: string[] = []
  if (s.favoris > 0) l.push(`${nombre(s.favoris, langue)} ${accorder(s.favoris, t.favoris)}`)
  if (s.serai_la > 0) l.push(remplirA(t.seraiLa, { n: nombre(s.serai_la, langue) }))
  l.push(remplirA(t.membreDepuis, { date: dateLongue(s.inscrit_le, langue) }))
  return l
}

/** E-mail d'anniversaire de naissance (cron /api/cron/anniversaires), 5 langues.
 *  Le prénom n'est jamais précédé d'un article ; sans prénom, titre sans nom. */
export interface TextesEmailNaissance {
  titre: string          // {nom}
  titreSansNom: string
  voeux: string
  cadeau: string
  points: string         // {n}
  credites: string
  message: string
  bouton: string
}

export const TEXTES_EMAIL_NAISSANCE: Record<Langue, TextesEmailNaissance> = {
  fr: {
    titre: 'Joyeux anniversaire, {nom} !', titreSansNom: 'Joyeux anniversaire !',
    voeux: 'Toute la communauté LOTBO te souhaite une belle journée 🇭🇹',
    cadeau: "Cadeau d'anniversaire", points: '+{n} points', credites: 'crédités sur ton compte',
    message: 'Continue à cartographier le monde avec nous. Tu fais partie de quelque chose de grand.',
    bouton: 'Voir mon profil →',
  },
  en: {
    titre: 'Happy birthday, {nom}!', titreSansNom: 'Happy birthday!',
    voeux: 'The whole LOTBO community wishes you a wonderful day 🇭🇹',
    cadeau: 'Birthday gift', points: '+{n} points', credites: 'added to your account',
    message: 'Keep mapping the world with us. You are part of something big.',
    bouton: 'See my profile →',
  },
  es: {
    titre: '¡Feliz cumpleaños, {nom}!', titreSansNom: '¡Feliz cumpleaños!',
    voeux: 'Toda la comunidad LOTBO te desea un día maravilloso 🇭🇹',
    cadeau: 'Regalo de cumpleaños', points: '+{n} puntos', credites: 'acreditados en tu cuenta',
    message: 'Sigue mapeando el mundo con nosotros. Formas parte de algo grande.',
    bouton: 'Ver mi perfil →',
  },
  pt: {
    titre: 'Feliz aniversário, {nom}!', titreSansNom: 'Feliz aniversário!',
    voeux: 'Toda a comunidade LOTBO deseja a você um ótimo dia 🇭🇹',
    cadeau: 'Presente de aniversário', points: '+{n} pontos', credites: 'creditados na sua conta',
    message: 'Continue mapeando o mundo com a gente. Você faz parte de algo grande.',
    bouton: 'Ver meu perfil →',
  },
  ht: {
    titre: 'Bòn fèt, {nom} !', titreSansNom: 'Bòn fèt !',
    voeux: 'Tout kominote LOTBO a swete w yon bèl jounen 🇭🇹',
    cadeau: 'Kado fèt ou', points: '+{n} pwen', credites: 'ajoute sou kont ou',
    message: 'Kontinye fè kat mond lan avèk nou. Ou fè pati yon bagay ki gwo.',
    bouton: 'Gade pwofil mwen →',
  },
}
