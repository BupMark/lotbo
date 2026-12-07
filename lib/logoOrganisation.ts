import { supabase } from './supabase'

/** Envoie le logo d'une organisation par le serveur (droits, type et taille vérifiés). Renvoie l'adresse publique. */
export async function envoyerLogoOrganisation(orgId: string, fichier: File): Promise<string> {
  const { data: { session } } = await supabase.auth.getSession()
  const corps = new FormData()
  corps.append('fichier', fichier)
  const res = await fetch(`/api/organisation/${orgId}/logo`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${session?.access_token ?? ''}` },
    body: corps,
  })
  const d = (await res.json().catch(() => ({}))) as { logo_url?: string; error?: string }
  if (!res.ok || !d.logo_url) throw new Error(d.error ?? 'ENVOI')
  return d.logo_url
}
