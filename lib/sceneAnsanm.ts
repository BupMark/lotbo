// Scènes de fête et de saison du héro d'Ansanm (25 déc. 2026).
// La vidéo d'en-tête habituelle laisse la place à une scène de la fête ou de la saison, à la date locale du téléphone.
// Une fête passe toujours avant une saison.
// Les dates se calculent (Pâques, ou « 1er lundi d'août ») : elles reviennent seules chaque année.
// Aperçu hors période : /ansanm?scene=kanaval-jakmel, kanaval-ayiti ou hiver

export type IdScene = 'kanaval-jakmel' | 'kanaval-ayiti' | 'hiver'

export interface SceneAnsanm {
  id: IdScene
  /** Nom du contexte (ansanm_contextes.nom sans l'année) dont le bandeau reprendrait la même image. */
  contexte: string
}

const SCENES: Record<IdScene, SceneAnsanm> = {
  'kanaval-jakmel': { id: 'kanaval-jakmel', contexte: 'kanaval_jakmel' },
  'kanaval-ayiti': { id: 'kanaval-ayiti', contexte: 'kanaval_haiti' },
  hiver: { id: 'hiver', contexte: 'hiver' },
}

/** Dimanche de Pâques (calendrier grégorien, algorithme de Meeus). */
function paques(annee: number): Date {
  const a = annee % 19
  const b = Math.floor(annee / 100)
  const c = annee % 100
  const d = Math.floor(b / 4)
  const e = b % 4
  const g = Math.floor((8 * b + 13) / 25)
  const h = (19 * a + b - d - g + 15) % 30
  const i = Math.floor(c / 4)
  const k = c % 4
  const l = (32 + 2 * e + 2 * i - h - k) % 7
  const m = Math.floor((a + 11 * h + 22 * l) / 451)
  const total = h + l - 7 * m + 114
  return new Date(annee, Math.floor(total / 31) - 1, (total % 31) + 1)
}

/** Le n-ième lundi d'août. */
function lundiAout(annee: number, n: number): Date {
  const premier = 1 + ((8 - new Date(annee, 7, 1).getDay()) % 7)
  return new Date(annee, 7, premier + 7 * (n - 1))
}

/**
 * Carnavals de la Caraïbe hors février : montrés seulement dans le pays, d'après le fuseau du téléphone.
 * Ils reprennent la scène Kanaval Ayiti (char, tambours, foule), qui ne porte aucun signe propre à Haïti.
 */
const CARNAVALS_PAYS: Record<string, (annee: number) => { debut: Date; jours: number }> = {
  // Road March : le dimanche après Pâques
  'America/Jamaica': annee => {
    const p = paques(annee)
    return { debut: new Date(annee, p.getMonth(), p.getDate() + 7), jours: 1 }
  },
  // Crop Over, Grand Kadooment : 1er lundi d'août
  'America/Barbados': annee => ({ debut: lundiAout(annee, 1), jours: 1 }),
  // Spicemas : 2e lundi d'août et le mardi
  'America/Grenada': annee => ({ debut: lundiAout(annee, 2), jours: 2 }),
}

/**
 * Où il fait froid l'hiver, d'après le fuseau du téléphone (mois le plus froid sous 12 °C environ).
 * Le fuseau est large : Miami partage celui de New York, Seattle celui de Los Angeles (écarté, trop doux).
 * Tout fuseau absent (tropiques, climats doux) garde la vidéo habituelle : pas de neige en Haïti.
 */
const HIVER_NORD = new Set([
  // Canada et Saint-Pierre-et-Miquelon
  'America/St_Johns', 'America/Halifax', 'America/Glace_Bay', 'America/Moncton', 'America/Goose_Bay', 'America/Toronto',
  'America/Montreal', 'America/Iqaluit', 'America/Winnipeg', 'America/Regina', 'America/Swift_Current', 'America/Rankin_Inlet',
  'America/Resolute', 'America/Edmonton', 'America/Cambridge_Bay', 'America/Inuvik', 'America/Yellowknife', 'America/Vancouver',
  'America/Creston', 'America/Dawson_Creek', 'America/Fort_Nelson', 'America/Whitehorse', 'America/Dawson', 'America/Miquelon',
  // États-Unis
  'America/New_York', 'America/Detroit', 'America/Chicago', 'America/Menominee', 'America/Denver', 'America/Boise',
  'America/Louisville', 'America/Indianapolis',
  'America/Anchorage', 'America/Juneau', 'America/Sitka', 'America/Metlakatla', 'America/Yakutat', 'America/Nome', 'America/Adak',
  // Groenland, Islande, îles Féroé
  'America/Nuuk', 'America/Godthab', 'America/Scoresbysund', 'America/Danmarkshavn', 'America/Thule', 'Atlantic/Reykjavik',
  'Atlantic/Faroe', 'Atlantic/Faeroe',
  // Asie
  'Asia/Tokyo', 'Asia/Seoul', 'Asia/Pyongyang', 'Asia/Shanghai', 'Asia/Urumqi', 'Asia/Ulaanbaatar', 'Asia/Hovd', 'Asia/Almaty',
  'Asia/Aqtau', 'Asia/Aqtobe', 'Asia/Atyrau', 'Asia/Oral', 'Asia/Qostanay', 'Asia/Qyzylorda', 'Asia/Tashkent', 'Asia/Samarkand',
  'Asia/Bishkek', 'Asia/Dushanbe', 'Asia/Ashgabat', 'Asia/Kabul', 'Asia/Tehran', 'Asia/Tbilisi', 'Asia/Yerevan', 'Asia/Baku',
  'Asia/Yekaterinburg', 'Asia/Omsk', 'Asia/Novosibirsk', 'Asia/Barnaul', 'Asia/Tomsk', 'Asia/Novokuznetsk', 'Asia/Krasnoyarsk',
  'Asia/Irkutsk', 'Asia/Chita', 'Asia/Yakutsk', 'Asia/Khandyga', 'Asia/Vladivostok', 'Asia/Ust-Nera', 'Asia/Magadan',
  'Asia/Sakhalin', 'Asia/Srednekolymsk', 'Asia/Kamchatka', 'Asia/Anadyr',
])
const HIVER_SUD = new Set([
  'America/Santiago', 'America/Coyhaique', 'America/Punta_Arenas', 'America/Montevideo', 'America/Buenos_Aires', 'America/Cordoba',
  'America/Mendoza', 'Atlantic/Stanley', 'Australia/Melbourne', 'Australia/Hobart', 'Australia/Currie', 'Pacific/Auckland',
])
/** Fuseaux d'Europe au bord de la Méditerranée où il fait trop doux. */
const EUROPE_DOUCE = new Set(['Europe/Malta', 'Europe/Gibraltar'])

/** Hiver météorologique : décembre à février au nord, juin à août au sud. */
function estHiver(maintenant: Date, fuseau: string): boolean {
  const mois = maintenant.getMonth()
  if (mois === 11 || mois <= 1) {
    return HIVER_NORD.has(fuseau)
      || (fuseau.startsWith('Europe/') && !EUROPE_DOUCE.has(fuseau))
      || /^America\/(Indiana|Kentucky|North_Dakota)\//.test(fuseau)
  }
  if (mois >= 5 && mois <= 7) return HIVER_SUD.has(fuseau) || fuseau.startsWith('America/Argentina/')
  return false
}

/**
 * Scène à jouer aujourd'hui, ou null (vidéo habituelle).
 * Kanaval Jakmèl : le dimanche qui précède le dimanche gras (56 jours avant Pâques), dès le vendredi.
 * Kanaval Ayiti : dimanche, lundi et mardi gras (49 à 47 jours avant Pâques).
 * Puis les carnavals de CARNAVALS_PAYS, seulement dans leur pays.
 * Hors fête, l'hiver là où il fait froid.
 */
export function sceneDuJour(
  maintenant: Date = new Date(),
  apercu: string | null = null,
  fuseau: string = Intl.DateTimeFormat().resolvedOptions().timeZone
): SceneAnsanm | null {
  if (apercu && Object.hasOwn(SCENES, apercu)) return SCENES[apercu as IdScene]
  const p = paques(maintenant.getFullYear())
  const jour = (avant: number) => new Date(p.getFullYear(), p.getMonth(), p.getDate() - avant)
  if (maintenant >= jour(58) && maintenant < jour(55)) return SCENES['kanaval-jakmel']
  if (maintenant >= jour(49) && maintenant < jour(46)) return SCENES['kanaval-ayiti']
  if (Object.hasOwn(CARNAVALS_PAYS, fuseau)) {
    const { debut, jours } = CARNAVALS_PAYS[fuseau](maintenant.getFullYear())
    const fin = new Date(debut.getFullYear(), debut.getMonth(), debut.getDate() + jours)
    if (maintenant >= debut && maintenant < fin) return SCENES['kanaval-ayiti']
  }
  return estHiver(maintenant, fuseau) ? SCENES.hiver : null
}

/** Fichier de l'en-tête : celui de la scène, sinon l'en-tête habituel. */
export function fichierEntete(scene: SceneAnsanm | null, large: boolean, ext: 'mp4' | 'webp'): string {
  const format = large ? 'large' : 'mobile'
  return scene ? `/ansanm/scenes/${scene.id}-${format}.${ext}` : `/ansanm/entete-${format}.${ext}`
}
