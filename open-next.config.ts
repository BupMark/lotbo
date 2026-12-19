import { defineCloudflareConfig } from "@opennextjs/cloudflare";
import staticAssetsIncrementalCache from "@opennextjs/cloudflare/overrides/incremental-cache/static-assets-incremental-cache";

// Pages statiques (rendues au build) servies telles quelles depuis les fichiers statiques
// du Worker, sans relancer le rendu Next.js à chaque visite : c'est ce rendu qui dépassait
// la limite de CPU du plan gratuit (erreur 1102, 18 déc. 2026).
// Cache en lecture seule : aucune page ne doit compter sur la revalidation (ISR).
export default defineCloudflareConfig({
  incrementalCache: staticAssetsIncrementalCache,
  enableCacheInterception: true,
});
