// lib/ia.ts
// Module IA unique de LOTBO. SERVEUR UNIQUEMENT : ne jamais importer depuis un composant client.
//
// Fournisseurs, choisis par la variable d'environnement AI_PROVIDER :
//   - "gemini"    (défaut) : Gemini via Vertex AI, facturé sur le crédit Google Cloud
//   - "anthropic"          : API Anthropic directe (le code d'origine, conservé)
//
// Les deux routes (loyita-chat et scan-event) n'appellent que chatIA() et scannerAffiche() :
// changer de fournisseur = changer une variable dans Vercel, sans toucher au code.

import { createSign } from 'node:crypto'

// ---------------------------------------------------------------------------
// Types publics
// ---------------------------------------------------------------------------

export type RoleChat = 'user' | 'assistant'

export interface MessageEntree {
  role: RoleChat
  content: string
}

export interface SourceWeb {
  titre: string
  uri: string
}

export interface ParamsRechercheEvenements {
  ville?: string
  categorie?: string
  dateDebut?: string
  dateFin?: string
  limite?: number
}

export interface ReponseChatIA {
  texte: string
  sources: SourceWeb[]
  suggestionsHtml: string | null
  rechercheWebUtilisee: boolean
}

export interface ParamsChat {
  system: string
  messages: MessageEntree[]
  rechercherEvenements: (params: ParamsRechercheEvenements) => Promise<unknown[]>
}

export interface ParamsScan {
  imageBase64: string
  mimeType: string
  prompt: string
}

/** Agent de collecte (admin) : un document (image ou PDF) et/ou un texte, réponse JSON. */
export interface ParamsExtraction {
  prompt: string
  document?: { mimeType: string; base64: string }
  texte?: string
}

export class IaIndisponibleError extends Error {
  constructor(message = 'Service IA indisponible') {
    super(message)
    this.name = 'IaIndisponibleError'
  }
}

// ---------------------------------------------------------------------------
// Messages « indisponible » (le texte HT est à faire valider par Handgod)
// ---------------------------------------------------------------------------

const MESSAGES_INDISPONIBLE: Record<string, string> = {
  fr: "L'Assistant IA LOTBO est momentanément indisponible. Réessaie dans quelques minutes.",
  en: 'The LOTBO AI Assistant is temporarily unavailable. Please try again in a few minutes.',
  es: 'El Asistente IA de LOTBO no está disponible por el momento. Inténtalo de nuevo en unos minutos.',
  pt: 'O Assistente de IA do LOTBO está temporariamente indisponível. Tente novamente em alguns minutos.',
  ht: 'Asistan IA LOTBO a pa disponib pou kounye a. Tanpri eseye ankò nan kèk minit.',
}

export function messageIndisponible(langue: string | undefined): string {
  return MESSAGES_INDISPONIBLE[langue ?? 'fr'] ?? MESSAGES_INDISPONIBLE.fr
}

// ---------------------------------------------------------------------------
// Utilitaires de typage (aucun `any`)
// ---------------------------------------------------------------------------

type Objet = Record<string, unknown>

function estObjet(valeur: unknown): valeur is Objet {
  return typeof valeur === 'object' && valeur !== null && !Array.isArray(valeur)
}

function lireChaine(valeur: unknown): string | null {
  return typeof valeur === 'string' ? valeur : null
}

function lireTableau(valeur: unknown): unknown[] {
  return Array.isArray(valeur) ? valeur : []
}

function entierEnv(nom: string, defaut: number): number {
  const brut = process.env[nom]
  const nombre = brut ? Number.parseInt(brut, 10) : Number.NaN
  return Number.isFinite(nombre) && nombre > 0 ? nombre : defaut
}

function fournisseur(): 'gemini' | 'anthropic' {
  return process.env.AI_PROVIDER?.toLowerCase() === 'anthropic' ? 'anthropic' : 'gemini'
}

// Nettoyage du texte : l'interface n'affiche pas le Markdown.
export function nettoyerTexte(brut: string): string {
  return brut
    .replace(/\*\*/g, '')
    .replace(/^[ \t]*[*-][ \t]+/gm, '• ')
    .replace(/[ \t]+\n/g, '\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim()
}

function fusionnerSources(cible: SourceWeb[], nouvelles: SourceWeb[]): void {
  for (const source of nouvelles) {
    if (cible.length >= 6) return
    if (!cible.some(existante => existante.uri === source.uri)) cible.push(source)
  }
}

// ---------------------------------------------------------------------------
// Gemini via Vertex AI
// ---------------------------------------------------------------------------

interface CompteService {
  client_email: string
  private_key: string
}

interface ConfigGemini {
  projet: string
  localisation: string
  modeleChat: string
  modeleScan: string
  compte: CompteService
}

const MAX_TOURS_OUTILS = 3

function lireCompteService(brut: string): CompteService {
  let analyse: unknown
  try {
    analyse = JSON.parse(brut)
  } catch {
    throw new IaIndisponibleError('GCP_SERVICE_ACCOUNT_JSON invalide')
  }
  if (!estObjet(analyse)) throw new IaIndisponibleError('GCP_SERVICE_ACCOUNT_JSON invalide')
  const email = lireChaine(analyse.client_email)
  const cle = lireChaine(analyse.private_key)
  if (!email || !cle) throw new IaIndisponibleError('GCP_SERVICE_ACCOUNT_JSON incomplet')
  return { client_email: email, private_key: cle.replace(/\\n/g, '\n') }
}

function configGemini(): ConfigGemini {
  const projet = process.env.GCP_PROJECT_ID
  const compteBrut = process.env.GCP_SERVICE_ACCOUNT_JSON
  if (!projet || !compteBrut) throw new IaIndisponibleError('Configuration Gemini manquante')
  return {
    projet,
    localisation: process.env.GCP_LOCATION ?? 'global',
    modeleChat: process.env.AI_MODEL_CHAT ?? 'gemini-3.8-flash',
    modeleScan: process.env.AI_MODEL_SCAN ?? 'gemini-3.8-flash',
    compte: lireCompteService(compteBrut),
  }
}

let jetonCache: { valeur: string; expireA: number } | null = null

function base64url(entree: string | Buffer): string {
  const tampon = typeof entree === 'string' ? Buffer.from(entree, 'utf8') : entree
  return tampon.toString('base64url')
}

async function obtenirJeton(compte: CompteService): Promise<string> {
  const maintenant = Date.now()
  if (jetonCache && jetonCache.expireA - 60_000 > maintenant) return jetonCache.valeur

  const emisA = Math.floor(maintenant / 1000)
  const entete = base64url(JSON.stringify({ alg: 'RS256', typ: 'JWT' }))
  const charge = base64url(
    JSON.stringify({
      iss: compte.client_email,
      scope: 'https://www.googleapis.com/auth/cloud-platform',
      aud: 'https://oauth2.googleapis.com/token',
      iat: emisA,
      exp: emisA + 3600,
    })
  )
  const aSigner = `${entete}.${charge}`
  let signature: Buffer
  try {
    signature = createSign('RSA-SHA256').update(aSigner).sign(compte.private_key)
  } catch {
    throw new IaIndisponibleError('Clé du compte de service illisible')
  }
  const assertion = `${aSigner}.${base64url(signature)}`

  const res = await fetch('https://oauth2.googleapis.com/token', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      grant_type: 'urn:ietf:params:oauth:grant-type:jwt-bearer',
      assertion,
    }),
  })
  if (!res.ok) {
    console.error('[ia] Jeton Google refusé, statut', res.status)
    throw new IaIndisponibleError('Authentification Google refusée')
  }
  const donnees: unknown = await res.json()
  if (!estObjet(donnees)) throw new IaIndisponibleError('Réponse jeton invalide')
  const jeton = lireChaine(donnees.access_token)
  const duree = typeof donnees.expires_in === 'number' ? donnees.expires_in : 3600
  if (!jeton) throw new IaIndisponibleError('Jeton Google absent')
  jetonCache = { valeur: jeton, expireA: maintenant + duree * 1000 }
  return jeton
}

function blocReflexion(niveau: string | undefined): Objet {
  return niveau ? { thinkingConfig: { thinkingLevel: niveau } } : {}
}

async function appelGemini(config: ConfigGemini, modele: string, corps: Objet): Promise<Objet> {
  const jeton = await obtenirJeton(config.compte)
  const hote =
    config.localisation === 'global'
      ? 'aiplatform.googleapis.com'
      : `${config.localisation}-aiplatform.googleapis.com`
  const url = `https://${hote}/v1/projects/${config.projet}/locations/${config.localisation}/publishers/google/models/${modele}:generateContent`

  const envoyer = (contenu: Objet): Promise<Response> =>
    fetch(url, {
      method: 'POST',
      headers: { Authorization: `Bearer ${jeton}`, 'Content-Type': 'application/json' },
      body: JSON.stringify(contenu),
    })

  let res = await envoyer(corps)

  // Si le paramètre de réflexion est refusé par le modèle, on réessaie une fois sans lui.
  if (res.status === 400 && estObjet(corps.generationConfig) && 'thinkingConfig' in corps.generationConfig) {
    console.warn('[ia] Requête refusée (400), nouvel essai sans thinkingConfig')
    const configSansReflexion: Objet = { ...corps.generationConfig }
    delete configSansReflexion.thinkingConfig
    res = await envoyer({ ...corps, generationConfig: configSansReflexion })
  }

  if (!res.ok) {
    const detail = (await res.text()).slice(0, 500)
    console.error('[ia] Gemini erreur', res.status, detail)
    throw new IaIndisponibleError(`Gemini a répondu ${res.status}`)
  }
  const donnees: unknown = await res.json()
  if (!estObjet(donnees)) throw new IaIndisponibleError('Réponse Gemini invalide')
  return donnees
}

interface Candidat {
  contenu: Objet | null
  parts: Objet[]
  grounding: Objet | null
}

function lireCandidat(donnees: Objet): Candidat {
  const premier = lireTableau(donnees.candidates)[0]
  if (!estObjet(premier)) return { contenu: null, parts: [], grounding: null }
  const contenu = estObjet(premier.content) ? premier.content : null
  const parts = contenu ? lireTableau(contenu.parts).filter(estObjet) : []
  const grounding = estObjet(premier.groundingMetadata) ? premier.groundingMetadata : null
  return { contenu, parts, grounding }
}

function texteDesParts(parts: Objet[]): string {
  return parts
    .filter(part => part.thought !== true)
    .map(part => lireChaine(part.text) ?? '')
    .join('')
}

function extraireGrounding(grounding: Objet | null): { sources: SourceWeb[]; suggestionsHtml: string | null } {
  if (!grounding) return { sources: [], suggestionsHtml: null }
  const sources: SourceWeb[] = []
  for (const morceau of lireTableau(grounding.groundingChunks)) {
    if (!estObjet(morceau) || !estObjet(morceau.web)) continue
    const uri = lireChaine(morceau.web.uri)
    if (!uri) continue
    sources.push({ titre: lireChaine(morceau.web.title) ?? uri, uri })
  }
  const pointEntree = estObjet(grounding.searchEntryPoint) ? grounding.searchEntryPoint : null
  const suggestionsHtml = pointEntree ? lireChaine(pointEntree.renderedContent) : null
  return { sources, suggestionsHtml }
}

const CONSIGNE_RECHERCHE_WEB =
  "Tu es un moteur de recherche factuel. Réponds en français, en moins de 200 mots, en texte brut sans mise en forme. N'affirme que ce que les résultats confirment. Pour chaque fait, indique la commune ou le lieu et la date quand ils sont connus. Si les résultats sont partiels ou incertains, dis-le explicitement. N'invente rien."

async function rechercheWebAncree(
  config: ConfigGemini,
  question: string
): Promise<{ texte: string; sources: SourceWeb[]; suggestionsHtml: string | null }> {
  const donnees = await appelGemini(config, config.modeleChat, {
    systemInstruction: { parts: [{ text: CONSIGNE_RECHERCHE_WEB }] },
    contents: [{ role: 'user', parts: [{ text: question }] }],
    tools: [{ googleSearch: {} }],
    generationConfig: {
      maxOutputTokens: entierEnv('AI_MAX_TOKENS_WEB', 3000),
      temperature: 0.2,
      ...blocReflexion(process.env.AI_THINKING_WEB ?? process.env.AI_THINKING_CHAT),
    },
  })
  const candidat = lireCandidat(donnees)
  const { sources, suggestionsHtml } = extraireGrounding(candidat.grounding)
  return { texte: nettoyerTexte(texteDesParts(candidat.parts)), sources, suggestionsHtml }
}

const DECLARATIONS_GEMINI = [
  {
    name: 'rechercher_evenements',
    description:
      "Recherche des événements réels sur LOTBO par ville, catégorie et/ou période. Utilise cet outil dès que l'utilisateur demande des événements concrets (ex: 'quoi faire à Jacmel ce soir', 'des concerts cette semaine', 'les événements de décembre').",
    parameters: {
      type: 'OBJECT',
      properties: {
        ville: { type: 'STRING', description: 'Nom de la ville, optionnel' },
        categorie: {
          type: 'STRING',
          description: 'Catégorie (Concert / Spectacle, Festival, Sport, etc.), optionnel',
        },
        date_debut: { type: 'STRING', description: 'Début de la période, format YYYY-MM-DD, optionnel' },
        date_fin: { type: 'STRING', description: 'Fin de la période, format YYYY-MM-DD, optionnel' },
        limite: { type: 'NUMBER', description: 'Nombre max de résultats, défaut 8, maximum 20' },
      },
    },
  },
  {
    name: 'rechercher_web',
    description:
      "Recherche sur le web (Google) pour vérifier un fait précis : dates historiques, fêtes patronales, faits culturels. Ne l'utilise pas pour les événements de LOTBO.",
    parameters: {
      type: 'OBJECT',
      properties: {
        question: {
          type: 'STRING',
          description: 'Question précise à vérifier, avec le pays, la ville et la période si connus',
        },
      },
      required: ['question'],
    },
  },
]

async function chatGemini(params: ParamsChat): Promise<ReponseChatIA> {
  const config = configGemini()
  const contents: Objet[] = params.messages.map(message => ({
    role: message.role === 'assistant' ? 'model' : 'user',
    parts: [{ text: message.content }],
  }))
  const sources: SourceWeb[] = []
  let suggestionsHtml: string | null = null
  let rechercheWebUtilisee = false

  for (let tour = 0; tour <= MAX_TOURS_OUTILS; tour++) {
    const outilsPermis = tour < MAX_TOURS_OUTILS
    const corps: Objet = {
      systemInstruction: { parts: [{ text: params.system }] },
      contents,
      generationConfig: {
        maxOutputTokens: entierEnv('AI_MAX_TOKENS_CHAT', 4096),
        temperature: 0.4,
        ...blocReflexion(process.env.AI_THINKING_CHAT),
      },
      ...(outilsPermis ? { tools: [{ functionDeclarations: DECLARATIONS_GEMINI }] } : {}),
    }
    const donnees = await appelGemini(config, config.modeleChat, corps)
    const candidat = lireCandidat(donnees)
    const appels = candidat.parts.filter(part => estObjet(part.functionCall))

    if (appels.length === 0 || !outilsPermis) {
      const texte = nettoyerTexte(texteDesParts(candidat.parts))
      if (!texte) throw new IaIndisponibleError('Réponse vide')
      return { texte, sources, suggestionsHtml, rechercheWebUtilisee }
    }

    // On renvoie le contenu du modèle tel quel (les signatures de réflexion doivent être conservées).
    contents.push(candidat.contenu ?? { role: 'model', parts: candidat.parts })

    const reponses: Objet[] = []
    for (const part of appels) {
      const appel = part.functionCall
      if (!estObjet(appel)) continue
      const nom = lireChaine(appel.name) ?? ''
      const args: Objet = estObjet(appel.args) ? appel.args : {}

      if (nom === 'rechercher_evenements') {
        const limite = typeof args.limite === 'number' ? args.limite : undefined
        const resultats = await params.rechercherEvenements({
          ville: lireChaine(args.ville) ?? undefined,
          categorie: lireChaine(args.categorie) ?? undefined,
          dateDebut: lireChaine(args.date_debut) ?? undefined,
          dateFin: lireChaine(args.date_fin) ?? undefined,
          limite,
        })
        reponses.push({ functionResponse: { name: nom, response: { resultats } } })
      } else if (nom === 'rechercher_web') {
        const question = lireChaine(args.question)
        if (!question) {
          reponses.push({ functionResponse: { name: nom, response: { erreur: 'question manquante' } } })
          continue
        }
        const resultat = await rechercheWebAncree(config, question)
        rechercheWebUtilisee = true
        fusionnerSources(sources, resultat.sources)
        if (resultat.suggestionsHtml) suggestionsHtml = resultat.suggestionsHtml
        reponses.push({
          functionResponse: {
            name: nom,
            response: { resultat: resultat.texte, sources: resultat.sources.map(source => source.titre) },
          },
        })
      } else {
        reponses.push({ functionResponse: { name: nom, response: { erreur: 'outil inconnu' } } })
      }
    }
    contents.push({ role: 'user', parts: reponses })
  }
  throw new IaIndisponibleError('Boucle outils sans réponse')
}

async function scanGemini(params: ParamsScan): Promise<string> {
  const config = configGemini()
  const donnees = await appelGemini(config, config.modeleScan, {
    contents: [
      {
        role: 'user',
        parts: [
          { inlineData: { mimeType: params.mimeType, data: params.imageBase64 } },
          { text: params.prompt },
        ],
      },
    ],
    generationConfig: {
      maxOutputTokens: entierEnv('AI_MAX_TOKENS_SCAN', 8000),
      temperature: 0,
      responseMimeType: 'application/json',
      ...blocReflexion(process.env.AI_THINKING_SCAN),
    },
  })
  return texteDesParts(lireCandidat(donnees).parts)
}

async function extractionGemini(params: ParamsExtraction): Promise<string> {
  const config = configGemini()
  const parts: Objet[] = []
  if (params.document) parts.push({ inlineData: { mimeType: params.document.mimeType, data: params.document.base64 } })
  if (params.texte) parts.push({ text: `DOCUMENT TEXTE À ANALYSER :\n${params.texte}` })
  parts.push({ text: params.prompt })
  const donnees = await appelGemini(config, config.modeleScan, {
    contents: [{ role: 'user', parts }],
    generationConfig: {
      maxOutputTokens: entierEnv('AI_MAX_TOKENS_SCAN', 8000),
      temperature: 0,
      responseMimeType: 'application/json',
      ...blocReflexion(process.env.AI_THINKING_SCAN),
    },
  })
  return texteDesParts(lireCandidat(donnees).parts)
}

// ---------------------------------------------------------------------------
// Anthropic direct (comportement d'origine conservé)
// ---------------------------------------------------------------------------

async function appelAnthropic(corps: Objet): Promise<Objet> {
  const cle = process.env.ANTHROPIC_API_KEY
  if (!cle) throw new IaIndisponibleError('ANTHROPIC_API_KEY manquante')
  const res = await fetch('https://api.anthropic.com/v1/messages', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'x-api-key': cle,
      'anthropic-version': '2023-06-01',
    },
    body: JSON.stringify(corps),
  })
  if (!res.ok) {
    const detail = (await res.text()).slice(0, 500)
    console.error('[ia] Anthropic erreur', res.status, detail)
    throw new IaIndisponibleError(`Anthropic a répondu ${res.status}`)
  }
  const donnees: unknown = await res.json()
  if (!estObjet(donnees)) throw new IaIndisponibleError('Réponse Anthropic invalide')
  return donnees
}

const OUTIL_ANTHROPIC_EVENEMENTS = {
  name: 'rechercher_evenements',
  description:
    "Recherche des événements réels sur LOTBO par ville, catégorie et/ou période. Utilise cet outil dès que l'utilisateur demande des événements concrets (ex: 'quoi faire à Jacmel ce soir', 'des concerts cette semaine').",
  input_schema: {
    type: 'object',
    properties: {
      ville: { type: 'string', description: 'Nom de la ville, optionnel' },
      categorie: { type: 'string', description: 'Catégorie (Concert / Spectacle, Festival, Sport, etc.), optionnel' },
      date_debut: { type: 'string', description: 'Début de la période, format YYYY-MM-DD, optionnel' },
      date_fin: { type: 'string', description: 'Fin de la période, format YYYY-MM-DD, optionnel' },
      limite: { type: 'number', description: 'Nombre max de résultats, défaut 8' },
    },
  },
}

async function chatAnthropic(params: ParamsChat): Promise<ReponseChatIA> {
  const modele = process.env.AI_MODEL_CHAT_ANTHROPIC ?? 'claude-haiku-4-5-20251001'
  let messages: unknown[] = params.messages.map(m => ({ role: m.role, content: m.content }))

  const appel = (): Promise<Objet> =>
    appelAnthropic({
      model: modele,
      max_tokens: 600,
      system: params.system,
      tools: [OUTIL_ANTHROPIC_EVENEMENTS, { type: 'web_search_20250305', name: 'web_search' }],
      messages,
    })

  let donnees = await appel()
  for (let tour = 0; tour < MAX_TOURS_OUTILS; tour++) {
    if (donnees.stop_reason !== 'tool_use') break
    const blocs = lireTableau(donnees.content).filter(estObjet)
    const utilisation = blocs.find(bloc => bloc.type === 'tool_use')
    if (!utilisation) break
    const entree: Objet = estObjet(utilisation.input) ? utilisation.input : {}
    const resultats = await params.rechercherEvenements({
      ville: lireChaine(entree.ville) ?? undefined,
      categorie: lireChaine(entree.categorie) ?? undefined,
      dateDebut: lireChaine(entree.date_debut) ?? undefined,
      dateFin: lireChaine(entree.date_fin) ?? undefined,
      limite: typeof entree.limite === 'number' ? entree.limite : undefined,
    })
    messages = [
      ...messages,
      { role: 'assistant', content: donnees.content },
      {
        role: 'user',
        content: [
          {
            type: 'tool_result',
            tool_use_id: lireChaine(utilisation.id) ?? '',
            content: JSON.stringify(resultats),
          },
        ],
      },
    ]
    donnees = await appel()
  }

  const blocs = lireTableau(donnees.content).filter(estObjet)
  const texte = nettoyerTexte(
    blocs
      .filter(bloc => bloc.type === 'text')
      .map(bloc => lireChaine(bloc.text) ?? '')
      .join(' ')
  )
  if (!texte) throw new IaIndisponibleError('Réponse vide')
  return {
    texte,
    sources: [],
    suggestionsHtml: null,
    rechercheWebUtilisee: blocs.some(bloc => bloc.type === 'server_tool_use'),
  }
}

async function scanAnthropic(params: ParamsScan): Promise<string> {
  const donnees = await appelAnthropic({
    model: process.env.AI_MODEL_SCAN_ANTHROPIC ?? 'claude-haiku-4-5-20251001',
    max_tokens: 2000,
    messages: [
      {
        role: 'user',
        content: [
          { type: 'image', source: { type: 'base64', media_type: params.mimeType, data: params.imageBase64 } },
          { type: 'text', text: params.prompt },
        ],
      },
    ],
  })
  const premier = lireTableau(donnees.content)[0]
  return estObjet(premier) ? (lireChaine(premier.text) ?? '') : ''
}

async function extractionAnthropic(params: ParamsExtraction): Promise<string> {
  const contenu: Objet[] = []
  if (params.document) {
    contenu.push(params.document.mimeType === 'application/pdf'
      ? { type: 'document', source: { type: 'base64', media_type: 'application/pdf', data: params.document.base64 } }
      : { type: 'image', source: { type: 'base64', media_type: params.document.mimeType, data: params.document.base64 } })
  }
  if (params.texte) contenu.push({ type: 'text', text: `DOCUMENT TEXTE À ANALYSER :\n${params.texte}` })
  contenu.push({ type: 'text', text: params.prompt })
  const donnees = await appelAnthropic({
    model: process.env.AI_MODEL_SCAN_ANTHROPIC ?? 'claude-haiku-4-5-20251001',
    max_tokens: 8000,
    messages: [{ role: 'user', content: contenu }],
  })
  const premier = lireTableau(donnees.content)[0]
  return estObjet(premier) ? (lireChaine(premier.text) ?? '') : ''
}

// ---------------------------------------------------------------------------
// Points d'entrée
// ---------------------------------------------------------------------------

export async function chatIA(params: ParamsChat): Promise<ReponseChatIA> {
  return fournisseur() === 'anthropic' ? chatAnthropic(params) : chatGemini(params)
}

export async function scannerAffiche(params: ParamsScan): Promise<string> {
  return fournisseur() === 'anthropic' ? scanAnthropic(params) : scanGemini(params)
}

/** Agent de collecte : extraction d'événements depuis une image, un PDF ou un texte. */
export async function extraireEvenements(params: ParamsExtraction): Promise<string> {
  return fournisseur() === 'anthropic' ? extractionAnthropic(params) : extractionGemini(params)
}

/** Agent de collecte : analyse d'un texte (ex. robots.txt et conditions d'un site), réponse JSON. */
export async function analyserTexteIA(prompt: string, texte: string): Promise<string> {
  return extraireEvenements({ prompt, texte })
}
