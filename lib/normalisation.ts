// ── Normalisation des noms de villes et pays ──────────────────────────────────
// Clés stockées sans diacritiques / lowercase pour correspondre à n'importe
// quelle variante saisie ou renvoyée par Google Places / scrapers.

const VILLE_MAP: Record<string, string> = {
  'petion-ville':   'Pétionville',
  'petion ville':   'Pétionville',
  'petionville':    'Pétionville',
  'cap-haitien':    'Cap-Haïtien',
  'cap haitien':    'Cap-Haïtien',
  'okap':           'Cap-Haïtien',
  'les cayes':      'Les Cayes',
  'cayes':          'Les Cayes',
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

function strip(s: string): string {
  return s.trim().toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '')
}

function capitaliserMots(s: string): string {
  return s.trim().toLowerCase().replace(/(^|[\s-])(\w)/g, (_, sep, c) => sep + c.toUpperCase())
}

export function normaliserVille(ville: string): string {
  return VILLE_MAP[strip(ville)] ?? capitaliserMots(ville)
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
  'USA ':                            'USA',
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
  'Republique democratique du Congo':'Congo (RDC)',
  'République démocratique du Congo':'Congo (RDC)',
}

export function codeVersNomPays(v: string): string {
  return CODE_PAYS[v] ?? v
}