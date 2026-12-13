'use client'

/**
 * AmplitudeInit.tsx — FEAT-ONBOARDING-CONSENT-4
 *
 * Modifications vs version précédente :
 * - initAmplitude() et track('page_view') conditionnés au consentement analytics
 * - Écoute l'événement custom 'lotbo:analytics_consent' pour activer Amplitude
 *   sans rechargement de page quand l'utilisateur accepte depuis le bandeau
 * - localStorage key : 'lotbo_analytics_consent' = 'true' | 'false'
 */

import { useEffect } from 'react'
import { usePathname } from 'next/navigation'
import { initAmplitude, track, resetAmplitudeUser } from '../lib/amplitude'
import { lireChoixCookies } from '../lib/consentementCookies'

function getAnalyticsConsent(): boolean {
  if (typeof window === 'undefined') return false
  // N° 17 : lireChoixCookies() reprend l'ancien choix et oublie un choix de plus de 13 mois
  return !!lireChoixCookies()?.audience
}

export default function AmplitudeInit() {
  const pathname = usePathname()

  // Initialisation au montage — uniquement si consentement explicite
  useEffect(() => {
    if (getAnalyticsConsent()) {
      initAmplitude()
    }
  }, [])

  // Page view — uniquement si consentement
  useEffect(() => {
    if (getAnalyticsConsent()) {
      track('page_view', { path: pathname })
    }
  }, [pathname])

  // Écouter l'événement custom émis par BandeauCookies quand l'utilisateur accepte
  useEffect(() => {
    const handleConsentGranted = () => {
      initAmplitude()
      track('page_view', { path: pathname })
      track('analytics_consent_granted')
    }

    const handleConsentRefused = () => {
      resetAmplitudeUser()
    }

    window.addEventListener('lotbo:analytics_consent_granted', handleConsentGranted)
    window.addEventListener('lotbo:analytics_consent_refused', handleConsentRefused)

    return () => {
      window.removeEventListener('lotbo:analytics_consent_granted', handleConsentGranted)
      window.removeEventListener('lotbo:analytics_consent_refused', handleConsentRefused)
    }
  }, [pathname])

  return null
}
