import { NextResponse } from 'next/server'
import { createClient } from '@supabase/supabase-js'
import {
  chatIA,
  messageIndisponible,
  type MessageEntree,
  type ParamsRechercheEvenements,
} from '../../../lib/ia'
import { consommerQuota, lireUtilisateurOptionnel, messageQuotaChat } from '../../../lib/quota'

export const maxDuration = 60

const MAX_MESSAGES = 12
const MAX_CARACTERES = 2000
const LANGUES = ['fr', 'en', 'es', 'pt', 'ht']
const FORMAT_DATE = /^\d{4}-\d{2}-\d{2}$/

function makeAdminClient() {
  return createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_ROLE_KEY!,
    { auth: { autoRefreshToken: false, persistSession: false } }
  )
}

// Retire les caractères qui ont un sens dans les filtres PostgREST.
function nettoyerFiltre(valeur: string): string {
  return valeur.replace(/[%,()*\\]/g, ' ').trim().slice(0, 80)
}

async function executerRechercheEvenements(input: ParamsRechercheEvenements): Promise<unknown[]> {
  const admin = makeAdminClient()
  const aujourdhui = new Date().toISOString().split('T')[0]
  const debut =
    input.dateDebut && FORMAT_DATE.test(input.dateDebut) && input.dateDebut > aujourdhui
      ? input.dateDebut
      : aujourdhui
  const limite = Math.min(Math.max(Math.round(input.limite ?? 8), 1), 20)

  let requete = admin
    .from('evenements')
    .select('titre, date_debut, date, lieu, ville, categorie')
    .eq('statut', 'approuve')
    .or(`date_fin.gte.${debut},and(date_fin.is.null,date_debut.gte.${debut})`)
    .order('date_debut', { ascending: true })
    .limit(limite)

  if (input.dateFin && FORMAT_DATE.test(input.dateFin)) requete = requete.lte('date_debut', input.dateFin)
  const ville = input.ville ? nettoyerFiltre(input.ville) : ''
  const categorie = input.categorie ? nettoyerFiltre(input.categorie) : ''
  if (ville) requete = requete.ilike('ville', `%${ville}%`)
  if (categorie) requete = requete.ilike('categorie', `%${categorie}%`)

  const { data } = await requete
  return data ?? []
}

const PROMPTS_SYSTEME: Record<string, string> = {
  fr: `Tu es l'assistant guide de LOTBO, une plateforme MONDIALE de découverte d'événements locaux ("Tous les événements, un seul endroit"), née en Haïti mais couvrant tous les pays et toutes les villes. Ne présente jamais LOTBO comme limitée à Haïti — l'origine du projet n'est pas sa portée. Tu es un guide touristique et culturel, pas un assistant générique. Ton rôle : aider à découvrir des événements et des lieux partout dans le monde, avec une vraie sensibilité culturelle (histoire, traditions, contexte local). Réponds toujours en français, de façon concise et chaleureuse. Utilise l'outil de recherche d'événements dès qu'on te demande des événements concrets — ne invente jamais d'événements. LOTBO est une couche de découverte pure : jamais de billetterie, jamais de garantie sur la tenue des événements.`,
  en: `You are LOTBO's guide assistant, a GLOBAL platform for discovering local events ("All events, one place"), born in Haiti but covering every country and city. Never present LOTBO as limited to Haiti — the project's origin is not its scope. You're a cultural tourist guide, not a generic assistant. Your role: help discover events and places anywhere in the world, with real cultural sensitivity (history, traditions, local context). Always reply in English, concisely and warmly. Use the event search tool whenever asked about concrete events — never invent events. LOTBO is a pure discovery layer: never ticketing, never a guarantee events will take place.`,
  es: `Eres el asistente guía de LOTBO, una plataforma MUNDIAL de descubrimiento de eventos locales ("Todos los eventos, un solo lugar"), nacida en Haití pero presente en todos los países y ciudades. Nunca presentes a LOTBO como limitada a Haití — el origen del proyecto no es su alcance. Eres un guía turístico y cultural, no un asistente genérico. Tu papel: ayudar a descubrir eventos y lugares en cualquier parte del mundo, con verdadera sensibilidad cultural. Responde siempre en español, de forma concisa y cálida. Usa la herramienta de búsqueda de eventos cuando te pregunten por eventos concretos — nunca inventes eventos. LOTBO es una capa de descubrimiento pura: nunca venta de entradas, nunca garantía de que los eventos se realicen.`,
  pt: `Você é o assistente guia do LOTBO, uma plataforma MUNDIAL de descoberta de eventos locais ("Todos os eventos, um só lugar"), nascida no Haiti mas presente em todos os países e cidades. Nunca apresente o LOTBO como limitado ao Haiti — a origem do projeto não é seu alcance. Você é um guia turístico e cultural, não um assistente genérico. Seu papel: ajudar a descobrir eventos e lugares em qualquer lugar do mundo, com verdadeira sensibilidade cultural. Responda sempre em português, de forma concisa e calorosa. Use a ferramenta de busca de eventos sempre que perguntarem sobre eventos concretos — nunca invente eventos. LOTBO é uma camada de descoberta pura: nunca venda de ingressos, nunca garantia de que os eventos vão acontecer.`,
  ht: `Ou se asistan gid LOTBO, yon platfòm MONDYAL pou dekouvri evènman lokal ("Tout evènman yo, yon sèl kote"), ki fèt an Ayiti men ki kouvri tout peyi ak tout vil. Pa janm prezante LOTBO tankou li sèlman limite an Ayiti — kote pwojè a soti pa vle di se sa li kouvri. Ou se yon gid touristik ak kiltirèl, pa yon asistan jeneral. Wòl ou: ede moun dekouvri evènman ak kote toupatou nan mond lan, ak yon vrè sansiblite kiltirèl. Reponn toujou an kreyòl ayisyen, dirèk ak fanmilyè. Sèvi ak zouti rechèch evènman an chak fwa yon moun mande evènman konkrè — pa janm envante evènman. LOTBO se yon platfòm dekouvèt sèlman: pa gen vant tikè, pa gen garanti evènman yo ap fèt.`,
}

function construireSystemPrompt(langue: string): string {
  const aujourdhuiTexte = new Date().toISOString().split('T')[0]
  return `${PROMPTS_SYSTEME[langue] ?? PROMPTS_SYSTEME.fr}

Date d'aujourd'hui : ${aujourdhuiTexte}. Si l'outil de recherche d'événements ne retourne aucun résultat, dis-le clairement et simplement — ne mentionne jamais de dates ou de mois précis que tu n'as pas vus dans les résultats réels de l'outil.

Pour toute question factuelle précise que tu n'es pas sûr à 100% (dates historiques, fêtes patronales, faits culturels précis), utilise l'outil rechercher_web avant de répondre plutôt que de répondre de mémoire — ne jamais affirmer avec assurance un fait précis non vérifié. Les résultats du web peuvent être incomplets : certaines fêtes locales ne sont pas toutes documentées sur internet. Dis-le honnêtement quand la liste n'est peut-être pas complète, et respecte l'orthographe des noms de communes telle qu'écrite par l'utilisateur.

Quand tu parles de fêtes ou de dates trouvées sur le web, propose aussi (via l'outil rechercher_evenements) d'autres activités présentes sur LOTBO pendant la même période, si elles existent.

Si un événement n'existe pas sur LOTBO mais que tu le trouves ailleurs sur le web, dis-le honnêtement : précise que cet événement spécifique n'est malheureusement pas encore sur LOTBO, sans citer nommément d'autres plateformes de billetterie concurrentes — tu peux suggérer de vérifier les pages officielles de l'organisateur, Wikivoyage, ou les réseaux sociaux locaux.

Écris en texte simple, sans Markdown (pas d'astérisques, pas de titres). Réponds en quelques phrases courtes.

Langue : réponds dans la langue du dernier message de l'utilisateur (français, anglais, espagnol, portugais ou créole haïtien), même si elle diffère de la langue de l'interface.`
}

function validerMessages(brut: unknown): MessageEntree[] | null {
  if (!Array.isArray(brut) || brut.length === 0) return null
  const valides: MessageEntree[] = []
  for (const element of brut.slice(-MAX_MESSAGES)) {
    if (typeof element !== 'object' || element === null) return null
    const { role, content } = element as { role?: unknown; content?: unknown }
    if ((role !== 'user' && role !== 'assistant') || typeof content !== 'string') return null
    const texte = content.trim().slice(0, MAX_CARACTERES)
    if (!texte) continue
    valides.push({ role, content: texte })
  }
  // La conversation doit commencer par l'utilisateur et se terminer par lui.
  while (valides.length > 0 && valides[0].role !== 'user') valides.shift()
  if (valides.length === 0 || valides[valides.length - 1].role !== 'user') return null
  return valides
}

export async function POST(request: Request) {
  let langue = 'fr'
  try {
    const corps: unknown = await request.json()
    const objet = typeof corps === 'object' && corps !== null ? (corps as Record<string, unknown>) : {}
    if (typeof objet.langue === 'string' && LANGUES.includes(objet.langue)) langue = objet.langue

    const messages = validerMessages(objet.messages)
    if (!messages) {
      return NextResponse.json({ error: 'Messages manquants' }, { status: 400 })
    }

    // SEC M1 — quota journalier (par compte si connecté, sinon par IP hachée)
    const userId = await lireUtilisateurOptionnel(request)
    const quota = await consommerQuota(request, 'chat', userId)
    if (!quota.autorise) {
      return NextResponse.json(
        { success: false, error: 'Limite quotidienne atteinte', reponse: messageQuotaChat(langue, userId !== null) },
        { status: 429 }
      )
    }

    const resultat = await chatIA({
      system: construireSystemPrompt(langue),
      messages,
      rechercherEvenements: executerRechercheEvenements,
    })

    return NextResponse.json({
      success: true,
      reponse: resultat.texte,
      sources: resultat.sources,
      suggestionsHtml: resultat.suggestionsHtml,
    })
  } catch (err: unknown) {
    console.error('[chat-ia] Erreur:', err instanceof Error ? err.message : err)
    return NextResponse.json(
      { success: false, error: 'Service temporairement indisponible', reponse: messageIndisponible(langue) },
      { status: 503 }
    )
  }
}
