import type { MetadataRoute } from 'next'

// 1er déc. 2026 — Règles pour les robots : tout le contenu public est indexable,
// l'administration, l'API et les pages personnelles ne le sont pas.
export default function robots(): MetadataRoute.Robots {
  return {
    rules: [{
      userAgent: '*',
      allow: '/',
      disallow: [
        '/admin', '/api/', '/profil', '/notifications', '/enquete/', '/enqueteur/',
        '/consent', '/desinscription', '/nouveau-mot-de-passe', '/mot-de-passe-oublie',
        '/organisation/creer', '/organisation/reclamation/', '/b/', '/u/',
      ],
    }],
    sitemap: ['https://app.lotbo.app/sitemap.xml', 'https://app.lotbo.app/sitemap-villes.xml'],
    host: 'https://app.lotbo.app',
  }
}
