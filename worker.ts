// Point d'entrée du Worker Cloudflare : enveloppe le Worker généré par OpenNext.
//
// Sur Vercel, les réponses d'API marquées « s-maxage » étaient gardées par le CDN :
// la base n'était lue qu'une fois par période. Sur Cloudflare, le Worker passe AVANT
// le cache, donc chaque visite relançait la requête et le calcul (erreur 1102, limite
// de CPU du plan gratuit). Ici, une réponse GET réussie qui porte « s-maxage » est
// gardée dans le cache Cloudflare pour cette durée, puis resservie sans exécuter Next.js.
// Seules les routes qui ont choisi « s-maxage » (données publiques) sont concernées.

// Généré par « opennextjs-cloudflare build » (fichier hors tsconfig : regroupé par wrangler).
import { default as handler } from "./.open-next/worker.js";

interface CacheEdge {
  match(request: Request): Promise<Response | undefined>;
  put(request: Request, response: Response): Promise<void>;
}

interface ContexteExecution {
  waitUntil(promesse: Promise<unknown>): void;
  passThroughOnException(): void;
}

interface GestionnaireWorker {
  fetch(request: Request, env: unknown, ctx: ContexteExecution): Promise<Response>;
}

const gestionnaire = handler as GestionnaireWorker;

const ENTETE_ORIGINE = "x-lotbo-cache-control";

function cacheEdge(): CacheEdge | null {
  const stockage = (globalThis as { caches?: { default?: CacheEdge } }).caches;
  return stockage?.default ?? null;
}

function dureeCache(reponse: Response): number {
  if (reponse.status !== 200 || reponse.headers.has("Set-Cookie")) return 0;
  const directive = /(?:^|[,\s])s-maxage=(\d+)/i.exec(reponse.headers.get("Cache-Control") ?? "");
  return directive ? Number(directive[1]) : 0;
}

export default {
  async fetch(request: Request, env: unknown, ctx: ContexteExecution): Promise<Response> {
    const cache = request.method === "GET" ? cacheEdge() : null;
    if (!cache) return gestionnaire.fetch(request, env, ctx);

    // Clé : l'adresse seule (sans cookies ni en-têtes de la requête).
    const cle = new Request(request.url, { method: "GET" });
    const enCache = await cache.match(cle);
    if (enCache) {
      // Rend au navigateur l'en-tête d'origine (s-maxage) : sinon le réglage
      // « Browser Cache TTL » de la zone le remplace par max-age=14400 (4 h).
      const origine = enCache.headers.get(ENTETE_ORIGINE);
      if (!origine) return enCache;
      const reponse = new Response(enCache.body, enCache);
      reponse.headers.set("Cache-Control", origine);
      reponse.headers.delete(ENTETE_ORIGINE);
      return reponse;
    }

    const reponse = await gestionnaire.fetch(request, env, ctx);
    const duree = dureeCache(reponse);
    if (duree > 0) {
      const copie = new Response(reponse.clone().body, reponse);
      copie.headers.set(ENTETE_ORIGINE, reponse.headers.get("Cache-Control") ?? "");
      copie.headers.set("Cache-Control", `public, max-age=${duree}`);
      ctx.waitUntil(cache.put(cle, copie));
    }
    return reponse;
  },
};

// Classes Durable Objects éventuellement exportées par OpenNext.
// Généré par « opennextjs-cloudflare build » (fichier hors tsconfig : regroupé par wrangler).
export { DOQueueHandler, DOShardedTagCache, BucketCachePurge } from "./.open-next/worker.js";
