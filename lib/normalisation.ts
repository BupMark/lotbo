// ── Normalisation des noms de villes et pays ──────────────────────────────────
// Clés stockées sans diacritiques / lowercase pour correspondre à n'importe
// quelle variante saisie ou renvoyée par Google Places / scrapers.

const VILLE_MAP: Record<string, string> = {
  'petion-ville':   'Pétion-Ville',
  'petion ville':   'Pétion-Ville',
  'petionville':    'Pétion-Ville',
  'cap-haitien':    'Cap-Haïtien',
  'cap haitien':    'Cap-Haïtien',
  'okap':           'Cap-Haïtien',
  'les cayes':      'Les Cayes',
  'cayes':          'Les Cayes',
  'ville des cayes': 'Les Cayes',
  'aux cayes':      'Les Cayes',
  'brussels':       'Bruxelles',
  'port-au-prince': 'Port-au-Prince',
  'pap':            'Port-au-Prince',
  'trou-du-nord':   'Trou-du-Nord',
  'trou du nord':   'Trou-du-Nord',
  'port-de-paix':   'Port-de-Paix',
  'port de paix':   'Port-de-Paix',
  'saint-marc':     'Saint-Marc',
  'saint marc':     'Saint-Marc',
  'petit-goave':    'Petit-Goâve',
  'petit goave':    'Petit-Goâve',
  'petit goâve':    'Petit-Goâve',
  'tigwav':         'Petit-Goâve',
  'brussel':        'Bruxelles',
  'montreal':       'Montréal',
  'cap haïtien':    'Cap-Haïtien',
  'bogota':         'Bogotá',
  'ciudad de mexico':  'Ciudad de México',
  'ciudad de méxico':  'Ciudad de México',
  'cdmx':              'Ciudad de México',
  'sao paulo':         'São Paulo',
  'são paulo':         'São Paulo',
  'rio de janeiro':    'Rio de Janeiro',
  'medellin':          'Medellín',
  'medellín':          'Medellín',
  'santiago':          'Santiago',
  'montevideo':        'Montevideo',
}

// Phase 2 (29 nov. 2026) : écritures officielles retenues lors du regroupement
// des doublons (supabase/securite/2026-11-29_villes_doublons.sql). Clé = nom
// sans accents, majuscules, espaces, tirets, points ni apostrophes. Les noms
// ambigus d'un pays à l'autre (León/Léon, Mexico) n'y figurent pas.
const VILLE_CANON: Record<string, string> = {
  newyork: 'New York', fortdefrance: 'Fort-de-France', montreal: 'Montréal',
  lestroisilets: 'Les Trois-Îlets', bruxelles: 'Bruxelles', jacmel: 'Jacmel',
  petitgoave: 'Petit-Goâve', petionville: 'Pétion-Ville',
  newcastleupontyne: 'Newcastle upon Tyne', quebec: 'Québec',
  sannicolas: 'San Nicolás',
  ciudadautonomadebuenosaires: 'Buenos Aires', ciudadautonomabuenosaires: 'Buenos Aires', ciudaddebuenosaires: 'Buenos Aires', capitalfederal: 'Buenos Aires',
  legosier: 'Le Gosier', rivieresalee: 'Rivière-Salée', caphaitien: 'Cap-Haïtien',
  cuauhtemoc: 'Cuauhtémoc', caba: 'Buenos Aires', leogane: 'Léogâne', miragoane: 'Miragoâne',
  sainteanne: 'Sainte-Anne', codublin: 'Co. Dublin', stpetersburg: 'St. Petersburg',
  jeremie: 'Jérémie', stlouis: 'St. Louis', pointeapitre: 'Pointe-à-Pitre',
  stcatharines: 'St. Catharines', cayesjacmel: 'Cayes-Jacmel',
  rivierepilote: 'Rivière-Pilote', portmargot: 'Port-Margot', portauciel: 'Port-au-Ciel',
  tlajomulcodezuniga: 'Tlajomulco de Zúñiga', staugustine: 'St. Augustine',
  cocavan: 'Co. Cavan', legrosmorne: 'Le Gros-Morne', villaortuzar: 'Villa Ortúzar',
  adzope: 'Adzopé', azove: 'Azovè', ciudaddemexico: 'Ciudad de México', mexicocity: 'Ciudad de México',
  newyorkcity: 'New York', sepangdistrict: 'Sepang', villeneuvedascq: "Villeneuve-d'Ascq",
}

function strip(s: string): string {
  return s.trim().toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '')
}

function capitaliserMots(s: string): string {
  return s.trim().toLowerCase().replace(/(^|[\s-])(\w)/g, (_, sep, c) => sep + c.toUpperCase())
}

export function normaliserVille(ville: string): string {
  // Retire les émojis et symboles parasites (ex. « Yamoussoukro 📍 »)
  const propre = ville.replace(/[^\p{L}\p{N}\s.'’()-]/gu, '').replace(/\s+/g, ' ').trim()
  const s = strip(propre)
  return VILLE_MAP[s] ?? VILLE_CANON[s.replace(/[^a-z0-9]/g, '')] ?? capitaliserMots(propre)
}

export function normaliserPays(p: string): string {
  const s = strip(p)
  if (s === 'haiti' || s === 'ht') return 'Haïti'
  if (s === 'republique dominicaine' || s === 'dominican republic' || s === 'rd' || s === 'dom. rep.' || s === 'dom rep') return 'République Dominicaine'
  if (s === 'bahamas' || s === 'the bahamas') return 'Bahamas'
  return codeVersNomPays(p.trim())
}

// Convertit codes ISO 2 lettres et variantes textuelles → noms FR normalisés.
const CODE_PAYS: Record<string, string> = {
  'US':                              'USA',
  'United States':                   'USA',
  'États-Unis':                      'USA',
  'Etats-Unis':                      'USA',
  'Floride':                         'USA',
  'FR':                              'France',
  'France':                          'France',
  'CA':                              'Canada',
  'Canada':                          'Canada',
  'HT':                              'Haïti',
  'Haiti':                           'Haïti',
  'Haïti':                           'Haïti',
  'NG':                              'Nigeria',
  'Nigeria':                         'Nigeria',
  'MQ':                              'Martinique',
  'Martinique':                      'Martinique',
  'GP':                              'Guadeloupe',
  'Guadeloupe':                      'Guadeloupe',
  'DO':                              'République Dominicaine',
  'République Dominicaine':          'République Dominicaine',
  'Dominican Republic':              'République Dominicaine',
  'JM':                              'Jamaïque',
  'Jamaïque':                        'Jamaïque',
  'Jamaica':                         'Jamaïque',
  'CI':                              "Côte d'Ivoire",
  "Côte d'Ivoire":                   "Côte d'Ivoire",
  'SN':                              'Sénégal',
  'Sénégal':                         'Sénégal',
  'Senegal':                         'Sénégal',
  'CD':                              'Congo (RDC)',
  'Democratic Republic of Congo':    'Congo (RDC)',
  'Congo (RDC)':                     'Congo (RDC)',
  'DR Congo':                        'Congo (RDC)',
  'Mexico':                          'Mexique',
  'Mexique':                         'Mexique',
  'MX':                              'Mexique',
  'PH':                              'Philippines',
  'Philippines':                     'Philippines',
  'CH':                              'Suisse',
  'BS':                              'Bahamas',
  'Bahamas':                         'Bahamas',
  'The Bahamas':                     'Bahamas',
  'AR':                              'Argentine',
  'Argentina':                       'Argentine',
  'Argentine':                       'Argentine',
  'CO':                              'Colombie',
  'Colombia':                        'Colombie',
  'Colombie':                        'Colombie',
  // LATAM v2
  'PE':                              'Pérou',
  'Peru':                            'Pérou',
  'Pérou':                           'Pérou',
  'CL':                              'Chili',
  'Chile':                           'Chili',
  'Chili':                           'Chili',
  'BR':                              'Brésil',
  'Brazil':                          'Brésil',
  'Brésil':                          'Brésil',
  'UY':                              'Uruguay',
  'Uruguay':                         'Uruguay',
  // Asie du Sud
  'IN':                              'Inde',
  'India':                           'Inde',
  'Inde':                            'Inde',
  'LK':                              'Sri Lanka',
  'Sri Lanka':                       'Sri Lanka',
  'NP':                              'Népal',
  'Nepal':                           'Népal',
  'Népal':                           'Népal',
  // Phase 2 (29 nov.) : variantes vues en base et pays Ticketmaster / TheSportsDB
  'United States Of America':        'USA',
  'United States of America':        'USA',
  'GB':                              'Royaume-Uni',
  'United Kingdom':                  'Royaume-Uni',
  'Great Britain':                   'Royaume-Uni',
  'England':                         'Royaume-Uni',
  'Angleterre':                      'Royaume-Uni',
  'Royaume-Uni':                     'Royaume-Uni',
  'IE':                              'Irlande',
  'Ireland':                         'Irlande',
  'DE':                              'Allemagne',
  'Germany':                         'Allemagne',
  'ES':                              'Espagne',
  'Spain':                           'Espagne',
  'IT':                              'Italie',
  'Italy':                           'Italie',
  'NL':                              'Pays-Bas',
  'Netherlands':                     'Pays-Bas',
  'BE':                              'Belgique',
  'Belgium':                         'Belgique',
  'Switzerland':                     'Suisse',
  'AT':                              'Autriche',
  'Austria':                         'Autriche',
  'SE':                              'Suède',
  'Sweden':                          'Suède',
  'NO':                              'Norvège',
  'Norway':                          'Norvège',
  'DK':                              'Danemark',
  'Denmark':                         'Danemark',
  'PL':                              'Pologne',
  'Poland':                          'Pologne',
  'PT':                              'Portugal',
  'Portugal':                        'Portugal',
  'AU':                              'Australie',
  'Australia':                       'Australie',
  'NZ':                              'Nouvelle-Zélande',
  'New Zealand':                     'Nouvelle-Zélande',
  'AE':                              'Émirats arabes unis',
  'United Arab Emirates':            'Émirats arabes unis',
  'TR':                              'Turquie',
  'Turkey':                          'Turquie',
  'FI':                              'Finlande',
  'Finland':                         'Finlande',
  'GR':                              'Grèce',
  'Greece':                          'Grèce',
  'CZ':                              'République tchèque',
  'Czech Republic':                  'République tchèque',
  'Czechia':                         'République tchèque',
  'ZA':                              'Afrique du Sud',
  'South Africa':                    'Afrique du Sud',
  'Republique democratique du Congo':'Congo (RDC)',
  'République démocratique du Congo':'Congo (RDC)',
}

// Code ISO à 2 lettres absent de CODE_PAYS : nom français standard (ex. 'MY' → 'Malaisie')
function nomPaysIso(code: string): string | null {
  if (!/^[A-Z]{2}$/.test(code)) return null
  try {
    const nom = new Intl.DisplayNames(['fr'], { type: 'region' }).of(code)
    return nom && nom !== code ? nom : null
  } catch {
    return null
  }
}

export function codeVersNomPays(v: string): string {
  return CODE_PAYS[v] ?? nomPaysIso(v) ?? v
}
/** Nom de pays (tel qu'enregistré dans LOTBO) → code ISO à 2 lettres, ou null */
export function nomVersCodePays(nom: string): string | null {
  const cible = normaliserPays(nom)
  if (!cible) return null
  for (const [cle, valeur] of Object.entries(CODE_PAYS)) {
    if (/^[A-Z]{2}$/.test(cle) && valeur === cible) return cle
  }
  try {
    const noms = new Intl.DisplayNames(['fr'], { type: 'region' })
    for (let a = 65; a <= 90; a++) {
      for (let b = 65; b <= 90; b++) {
        const code = String.fromCharCode(a, b)
        if (noms.of(code) === cible) return code
      }
    }
  } catch {
    // Intl indisponible
  }
  return null
}

// ── Quartiers enregistrés comme villes (30 nov. 2026) ────────────────────────
// Eventbrite renvoie souvent le quartier (Palermo, Botafogo, Ixelles…) au lieu de la ville.
// Clé : nom du pays tel qu'enregistré (FR) → quartier sans accents ni espaces → ville.
const QUARTIERS: Record<string, { ville: string; quartiers: string[] }[]> = {
  'Brésil': [
    { ville: 'Rio de Janeiro', quartiers: ['botafogo', 'leblon', 'jardimbotanico', 'copacabana', 'ipanema', 'lapa', 'flamengo', 'laranjeiras', 'gavea', 'barradatijuca', 'tijuca', 'santateresa', 'urca', 'humaita', 'catete', 'gloria'] },
    { ville: 'São Paulo', quartiers: ['pinheiros', 'jardimpaulista', 'republica', 'vilamadalena', 'belavista', 'consolacao', 'moema', 'itaimbibi', 'liberdade', 'vilamariana', 'jardins', 'perdizes', 'brooklin', 'santacecilia', 'higienopolis'] },
  ],
  'Argentine': [
    { ville: 'Buenos Aires', quartiers: ['palermo', 'villacrespo', 'retiro', 'sannicolas', 'recoleta', 'santelmo', 'belgrano', 'almagro', 'balvanera', 'montserrat', 'monserrat', 'colegiales', 'chacarita', 'nunez', 'caballito', 'puertomadero', 'laboca', 'villaurquiza', 'ach'] },
  ],
  'Mexique': [
    { ville: 'Ciudad de México', quartiers: ['cuauhtemoc', 'xochimilco', 'coyoacan', 'miguelhidalgo', 'benitojuarez', 'romanorte', 'condesa', 'polanco', 'tlalpan', 'azcapotzalco', 'iztapalapa', 'alvaroobregon'] },
  ],
  'Belgique': [
    { ville: 'Bruxelles', quartiers: ['ixelles', 'etterbeek', 'saintgilles', 'schaerbeek', 'uccle', 'anderlecht', 'jette', 'forest', 'auderghem', 'evere', 'koekelberg', 'molenbeeksaintjean', 'sainttossenoode', 'woluwesaintlambert', 'woluwesaintpierre', 'brussels', 'brussel', 'bruxellesville'] },
  ],
  'Pérou': [
    { ville: 'Lima', quartiers: ['sanisidro', 'miraflores', 'barranco', 'surco', 'santiagodesurco', 'lince', 'jesusmaria'] },
  ],
}

/** Ville principale si `ville` est un quartier connu du pays donné ; sinon `ville` inchangée. */
export function villeDepuisQuartier(ville: string, pays: string | null | undefined): string {
  const cle = strip(ville).replace(/[^a-z0-9]/g, '')
  for (const { ville: principale, quartiers } of QUARTIERS[pays ?? ''] ?? []) {
    if (quartiers.includes(cle)) return principale
  }
  return ville
}

/** Alias connu (sans recapitaliser) : « Brussels » → « Bruxelles » ; sinon `ville` inchangée. */
export function aliasVille(ville: string): string {
  const s = strip(ville)
  return VILLE_MAP[s] ?? VILLE_CANON[s.replace(/[^a-z0-9]/g, '')] ?? ville
}
