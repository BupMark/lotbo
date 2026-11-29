import { NextRequest, NextResponse } from 'next/server'
import { createServerClient } from '@supabase/ssr'
import { cookies } from 'next/headers'
import type { EmailOtpType } from '@supabase/supabase-js'
import { cheminInterne } from '../../../lib/redirection'

// Phase 2 (28 nov. 2026) — Vérification des liens d'e-mail par token_hash.
// Contrairement au lien PKCE (/auth/callback?code=…), ce lien fonctionne même
// s'il est ouvert sur un autre appareil ou un autre navigateur que celui de la
// demande (cas fréquent : demande sur ordinateur, e-mail lu sur téléphone).
//
// Modèle d'e-mail Supabase (Reset password) :
//   {{ .SiteURL }}/auth/confirm?token_hash={{ .TokenHash }}&type=recovery&next=/nouveau-mot-de-passe

const TYPES_ACCEPTES: EmailOtpType[] = ['recovery', 'signup', 'invite', 'magiclink', 'email', 'email_change']

export async function GET(request: NextRequest) {
  const { searchParams } = new URL(request.url)
  const tokenHash = searchParams.get('token_hash')
  const typeBrut  = searchParams.get('type')
  const type      = TYPES_ACCEPTES.find(t => t === typeBrut)
  const suite     = cheminInterne(searchParams.get('next'), type === 'recovery' ? '/nouveau-mot-de-passe' : '/')

  if (!tokenHash || !type) {
    return NextResponse.redirect(new URL('/login?error=lien', request.url))
  }

  const cookieStore = await cookies()
  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        getAll() { return cookieStore.getAll() },
        setAll(cookiesToSet) {
          try {
            cookiesToSet.forEach(({ name, value, options }) => cookieStore.set(name, value, options))
          } catch (error) {
            console.error('[auth/confirm] cookies :', error)
          }
        },
      },
    }
  )

  const { error } = await supabase.auth.verifyOtp({ type, token_hash: tokenHash })
  if (error) {
    console.error('[auth/confirm] verifyOtp :', error.status, error.message)
    // Lien expiré ou déjà utilisé : la page de réinitialisation sait l'expliquer
    const cible = type === 'recovery' ? '/nouveau-mot-de-passe' : '/login?error=lien'
    return NextResponse.redirect(new URL(cible, request.url))
  }

  return NextResponse.redirect(new URL(suite, request.url))
}
