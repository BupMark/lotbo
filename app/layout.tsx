import type { Metadata } from "next";
import { Suspense } from "react";
import { DM_Sans, Playfair_Display } from "next/font/google";
import Script from "next/script";
import { SCRIPT_PREFERENCES_APPAREIL } from "@/lib/preferencesAppareil";
import { SCRIPT_APPARENCE } from "@/lib/apparence";
import { SCRIPT_VERSION_PERIMEE } from "@/lib/versionPerimee";
import "./globals.css";
import BandeauCookies from "../components/BandeauCookies";
import StoreBanner from "../components/StoreBanner";
import SuiviErreurs from "../components/SuiviErreurs";
import Preloader from "../components/Preloader";
import TabBarGlobal from "../components/TabBarGlobal";
import CelebrationVilleGlobal from "../components/CelebrationVilleGlobal";
import AnniversaireLotboGlobal from "../components/AnniversaireLotboGlobal";
import GuideLotboGlobal from "../components/GuideLotboGlobal";
import { LoyitaEtatVideProvider } from "../lib/contexteLoyitaEtatVide";
import AmplitudeInit from "../components/AmplitudeInit";

const dmSans = DM_Sans({
  variable: "--font-dm-sans",
  subsets: ["latin"],
  weight: ["300", "400", "500"],
});

const playfairDisplay = Playfair_Display({
  variable: "--font-playfair",
  subsets: ["latin"],
  weight: ["700"],
  style: ["italic"],
});

export const metadata: Metadata = {
  metadataBase: new URL("https://app.lotbo.app"),
  // Titre de l'accueil ; les autres pages donnent le leur, mis en forme « <titre> | Lotbo »
  title: { default: "Lotbo · Tous les événements, un seul endroit", template: "%s | Lotbo" },
  description: "Découvre les événements autour de toi et partout dans le monde : concerts, festivals, expos, marchés, conférences. Gratuit, en 5 langues.",
  applicationName: "Lotbo",
  // Canonique de l'accueil ; chaque page publique déclare la sienne, les pages privées l'annulent
  alternates: { canonical: "/" },
  openGraph: {
    title: "Lotbo · Tous les événements, un seul endroit",
    description: "Découvre les événements autour de toi et partout dans le monde : concerts, festivals, expos, marchés, conférences.",
    siteName: "Lotbo",
    type: "website",
    locale: "fr_FR",
    images: [{ url: "/og-lotbo.jpg", width: 1200, height: 630, alt: "Lotbo · Tous les événements, un seul endroit." }],
  },
  twitter: { card: "summary_large_image", site: "@Lotboapp", images: ["/og-lotbo.jpg"] },
  manifest: "/manifest.json",
  appleWebApp: {
    capable: true,
    statusBarStyle: "black-translucent",
    title: "Lotbo",
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="fr" suppressHydrationWarning>
      <head>
        {/* Page ouverte pendant une mise en ligne : recharge si un fichier de l'ancienne version manque */}
        <script dangerouslySetInnerHTML={{ __html: SCRIPT_VERSION_PERIMEE }} />
        {/* N° 18 : « Réduire les animations » posé avant le premier rendu */}
        <script dangerouslySetInnerHTML={{ __html: SCRIPT_PREFERENCES_APPAREIL }} />
        {/* Écran Réglages : mode sombre, couleur, taille du texte et style posés avant le premier rendu */}
        <script dangerouslySetInnerHTML={{ __html: SCRIPT_APPARENCE }} />
        <meta name="google-site-verification" content="8wSKUg7KlocohGadZaoocuZIJiMhGtwWUtf8UNwzais" />
        <link rel="manifest" href="/manifest.json" />
        <meta name="theme-color" content="#C8431A" />
        <meta name="apple-mobile-web-app-capable" content="yes" />
        <meta name="apple-mobile-web-app-status-bar-style" content="black-translucent" />
        <meta name="apple-mobile-web-app-title" content="Lotbo" />
        <link rel="apple-touch-icon" href="/icon-192.png" />
        <link rel="icon" href="/Logomark.png" />
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
      </head>
      <body className={`${dmSans.variable} ${playfairDisplay.variable} antialiased`}>
        <Preloader />
        <LoyitaEtatVideProvider>
          {children}
          <Suspense fallback={null}>
            <CelebrationVilleGlobal />
          </Suspense>
          <Suspense fallback={null}>
            <GuideLotboGlobal />
          </Suspense>
          <AnniversaireLotboGlobal />
        </LoyitaEtatVideProvider>
        <TabBarGlobal />
        <StoreBanner />
        <BandeauCookies />
        <SuiviErreurs />
        <AmplitudeInit />
        {/* ── Pixel Meta — chargé uniquement si la case « Publicité » est acceptée ── */}
        <Script id="meta-pixel" strategy="afterInteractive">
          {`
            (function() {
              function chargerPixel() {
                if (window.fbq) { window.fbq('consent', 'grant'); return; }
                !function(f,b,e,v,n,t,s)
                {if(f.fbq)return;n=f.fbq=function(){n.callMethod?
                n.callMethod.apply(n,arguments):n.queue.push(arguments)};
                if(!f._fbq)f._fbq=n;n.push=n;n.loaded=!0;n.version='2.0';
                n.queue=[];t=b.createElement(e);t.async=!0;
                t.src=v;s=b.getElementsByTagName(e)[0];
                s.parentNode.insertBefore(t,s)}(window, document,'script',
                'https://connect.facebook.net/en_US/fbevents.js');
                window.fbq('init', '1062568303390588');
                window.fbq('track', 'PageView');
              }
              // N° 17 : le Pixel suit la case « Publicité » (lib/consentementCookies.ts), 13 mois au plus
              function verifierConsentement() {
                try {
                  var brut = localStorage.getItem('lotbo_cookies_choix');
                  var ok = false;
                  if (brut) {
                    var c = JSON.parse(brut);
                    ok = !!(c && c.publicite === true && c.version === 1 && (Date.now() - new Date(c.le).getTime()) < 395 * 86400000);
                  } else {
                    ok = localStorage.getItem('lotbo_analytics_consent') === 'true';
                  }
                  if (ok) chargerPixel();
                } catch (e) {}
              }
              verifierConsentement();
              window.addEventListener('lotbo:publicite_consent_granted', verifierConsentement);
            })();
          `}
        </Script>
        {/* ── Enregistrement Service Worker PWA ─────────────────────────── */}
        <script
          dangerouslySetInnerHTML={{
            __html: `
              if ('serviceWorker' in navigator) {
                window.addEventListener('load', function() {
                  navigator.serviceWorker.register('/sw.js')
                    .then(function(reg) {
                      console.log('SW enregistré:', reg.scope);
                    })
                    .catch(function(err) {
                      console.log('SW erreur:', err);
                    });

                  // Recharge automatiquement une seule fois quand un nouveau
                  // Service Worker prend le contrôle (déploiement pendant que
                  // l'onglet était déjà ouvert) — évite qu'un utilisateur reste
                  // bloqué sur un ancien SW jusqu'à un rechargement manuel.
                  var refreshing = false;
                  navigator.serviceWorker.addEventListener('controllerchange', function() {
                    if (refreshing) return;
                    refreshing = true;
                    window.location.reload();
                  });
                });
              }
            `,
          }}
        />
      </body>
    </html>
  );
}
