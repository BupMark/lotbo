// SEC lot 2 — Quotas d'usage côté serveur (Scan & Publie, Assistant IA LOTBO,
// Google Places, Unsplash). Compteurs journaliers dans public.quotas_api via la
// fonction SQL consommer_quota (supabase/securite/2026-11-28_lot2_quotas.sql).
//
// Vie privée : on ne stocke jamais l'IP ni l'id en clair, seulement un hachage
// SHA-256 salé qui change chaque jour (impossible de suivre quelqu'un d'un jour
// à l'autre). Les lignes sont purgées après 7 jours.
//
// En cas de panne de la base (ou si le SQL n'est pas encore exécuté), le quota
// n'est pas appliqué : le service continue et l'erreur part dans les logs.

import { createHash } from 'node:crypto'
import { createClient } from '@supabase/supabase-js'
import { limiteScanDuJour } from './limiteScan'

export type ServiceQuota = 'scan' | 'chat' | 'places' | 'unsplash' | 'points' | 'email'

// Limites par jour. Modifiables ici (une seule source).
// Scan & Publie : la limite des membres connectés est fixée dans lib/limiteScan.ts
// (hausses temporaires datées), la valeur ci-dessous n'est qu'un repli.
export const LIMITES_QUOTA: Record<ServiceQuota, { anonyme: number; connecte: number }> = {
  scan:     { anonyme: 0,   connecte: 20 },   // Scan & Publie : connexion obligatoire
  chat:     { anonyme: 30,  connecte: 100 },  // Assistant IA LOTBO
  places:   { anonyme: 400, connecte: 400 },  // Google Places (au-delà : repli OSM)
  unsplash: { anonyme: 200, connecte: 200 },  // images de secours
  points:   { anonyme: 0,   connecte: 60 },   // actions qui rapportent des points
  email:    { anonyme: 0,   connecte: 5 },    // e-mails de badge vers soi-même
}

export interface ResultatQuota {
  autorise: boolean
}

function lireIp(request: Request): string {
  // Sur Vercel, x-real-ip et x-forwarded-for sont fixés par la plateforme
  const reelle = request.headers.get('x-real-ip')
  if (reelle) return reelle.trim()
  const transmise = request.headers.get('x-forwarded-for')
  if (transmise) return transmise.split(',')[0]?.trim() || 'inconnue'
  return 'inconnue'
}

function hacher(valeur: string): string {
  const jour = new Date().toISOString().slice(0, 10)
  const sel = process.env.QUOTA_SEL || process.env.INTERNAL_API_SECRET || 'lotbo-quota'
  return createHash('sha256').update(`${sel}:${jour}:${valeur}`).digest('hex')
}

/**
 * Consomme une unité du quota journalier.
 * @param userId id Supabase vérifié côté serveur (jamais lu dans le corps de la requête), ou null
 */
export async function consommerQuota(
  request: Request,
  service: ServiceQuota,
  userId: string | null
): Promise<ResultatQuota> {
  const limites = LIMITES_QUOTA[service]
  const limiteConnecte = service === 'scan' ? limiteScanDuJour() : limites.connecte
  const limite = userId ? limiteConnecte : limites.anonyme
  if (limite <= 0) return { autorise: false }

  const identite = userId ? `u:${userId}` : `ip:${lireIp(request)}`
  const cle = `${service}:${hacher(identite)}`

  try {
    const admin = createClient(
      process.env.NEXT_PUBLIC_SUPABASE_URL!,
      process.env.SUPABASE_SERVICE_ROLE_KEY!,
      { auth: { autoRefreshToken: false, persistSession: false } }
    )
    const { data, error } = await admin.rpc('consommer_quota', { p_cle: cle, p_limite: limite })
    if (error) {
      console.error(`[quota] ${service} : ${error.message}`)
      return { autorise: true }
    }
    return { autorise: data === true }
  } catch (err: unknown) {
    console.error(`[quota] ${service} :`, err instanceof Error ? err.message : err)
    return { autorise: true }
  }
}

/** Lit l'utilisateur depuis Authorization: Bearer (vérifié par Supabase), sinon null. */
export async function lireUtilisateurOptionnel(request: Request): Promise<string | null> {
  const entete = request.headers.get('authorization') ?? ''
  const jeton = entete.startsWith('Bearer ') ? entete.slice(7) : ''
  if (!jeton) return null
  try {
    const admin = createClient(
      process.env.NEXT_PUBLIC_SUPABASE_URL!,
      process.env.SUPABASE_SERVICE_ROLE_KEY!,
      { auth: { autoRefreshToken: false, persistSession: false } }
    )
    const { data: { user }, error } = await admin.auth.getUser(jeton)
    if (error || !user) return null
    return user.id
  } catch {
    return null
  }
}

const MESSAGES_QUOTA_CHAT: Record<string, string> = {
  fr: "Tu as atteint la limite de messages pour aujourd'hui. Reviens demain, ou connecte-toi pour continuer.",
  en: "You've reached today's message limit. Come back tomorrow, or sign in to keep going.",
  es: 'Has alcanzado el límite de mensajes de hoy. Vuelve mañana o inicia sesión para continuar.',
  pt: 'Você atingiu o limite de mensagens de hoje. Volte amanhã ou entre na sua conta para continuar.',
  // HT à valider (Gaetchens) avant publication
  ht: 'Ou rive nan limit mesaj pou jodi a. Tounen demen, oswa konekte pou w kontinye.',
}

const MESSAGES_QUOTA_CHAT_CONNECTE: Record<string, string> = {
  fr: "Tu as atteint la limite de messages pour aujourd'hui. Reviens demain !",
  en: "You've reached today's message limit. Come back tomorrow!",
  es: 'Has alcanzado el límite de mensajes de hoy. ¡Vuelve mañana!',
  pt: 'Você atingiu o limite de mensagens de hoje. Volte amanhã!',
  // HT à valider (Gaetchens) avant publication
  ht: 'Ou rive nan limit mesaj pou jodi a. Tounen demen!',
}

export function messageQuotaChat(langue: string | undefined, connecte: boolean): string {
  const table = connecte ? MESSAGES_QUOTA_CHAT_CONNECTE : MESSAGES_QUOTA_CHAT
  return table[langue ?? 'fr'] ?? table.fr
}
