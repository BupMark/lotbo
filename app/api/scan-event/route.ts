import { NextResponse } from 'next/server'
import { IaIndisponibleError, scannerAffiche } from '../../../lib/ia'
import { consommerQuota, lireUtilisateurOptionnel } from '../../../lib/quota'

export const maxDuration = 60

const TYPES_MIME_ACCEPTES = ['image/jpeg', 'image/png', 'image/webp', 'image/heic', 'image/heif']
// ~12 Mo d'image en base64
const TAILLE_MAX_BASE64 = 16_000_000

type Evenement = Record<string, unknown>

function construirePrompt(aujourdhui: string): string {
  return `Tu es un assistant qui extrait les informations d'événements depuis des affiches, flyers ou calendriers.

RÈGLE RGPD OBLIGATOIRE — Protection des données personnelles :
Après extraction du texte de l'image, analyse le contenu extrait et :

1. Détecte les données personnelles de contact potentielles :
   - Numéros de téléphone (formats internationaux variés : +509, 09, 07, etc.)
   - Adresses email personnelles (ex: jean.dupont@gmail.com)
   - Adresses postales personnelles

2. Pour chaque donnée détectée :
   - Masque-la dans les champs texte avec [CONTACT MASQUÉ]
   - Signale-la dans le champ "donnees_masquees"

3. Distingue :
   - Email/téléphone personnel → MASQUER
   - Site web officiel d'un événement ou organisation → CONSERVER dans lien_officiel
   - Page réseau social officielle (Facebook, Instagram) → CONSERVER dans lien_officiel
   - Numéro de téléphone d'un lieu public (restaurant, salle de spectacle) → CONSERVER
   - Email institutionnel d'une organisation → CONSERVER

4. En cas de doute → MASQUER. Principe : protection par défaut.

Analyse cette image et détermine si elle contient UN ou PLUSIEURS événements DISTINCTS.

RÈGLE CRITIQUE — Distinguer event multi-jours vs events distincts :
- Un événement qui dure plusieurs jours consécutifs (ex: "du 10 au 15 juin") = UN SEUL événement avec date_debut + date_fin → mode "single"
- Un événement récurrent (ex: "tous les dimanches", "chaque semaine") = UN SEUL événement avec est_recurrent: true → mode "single"
- Plusieurs événements avec des TITRES DIFFÉRENTS = mode "multi"
- Un programme/calendrier avec des activités DIFFÉRENTES à des dates différentes = mode "multi"
- Si tu hésites entre single et multi → choisis TOUJOURS single

Retourne UNIQUEMENT ce JSON :
{
  "mode": "single" | "multi",
  "alerte_rgpd": boolean,
  "donnees_masquees": [
    {
      "type": "telephone" | "email" | "adresse",
      "position": string
    }
  ],
  "events": [
    {
      "titre": string | null,
      "organisateur": string | null,
      "date_debut": string | null,
      "date_fin": string | null,
      "heure_debut": string | null,
      "heure_fin": string | null,
      "lieu": string | null,
      "adresse": string | null,
      "ville": string | null,
      "pays": string | null,
      "description": string | null,
      "categorie": string | null,
      "prix": "gratuit" | "payant" | null,
      "lien_officiel": string | null,
      "est_recurrent": boolean,
      "type_recurrence": "quotidien" | "hebdomadaire" | "mensuel" | "annuel" | null,
      "jours_semaine": string[] | null
    }
  ]
}

Instructions :
- Nous sommes aujourd'hui le ${aujourdhui}.
- Pour les dates, utilise le format YYYY-MM-DD.
- Si l'année n'est pas explicitement visible sur l'affiche, déduis l'année la PLUS PROCHE dans le futur par rapport à aujourd'hui (jamais une date déjà passée), sauf si le contexte de l'affiche indique clairement une date passée (ex: compte-rendu d'un événement déjà tenu).
- Si le jour de la semaine et la date du mois semblent incohérents entre eux, privilégie la date explicite du mois plutôt que le jour de la semaine.
- Pour les heures, utilise le format HH:MM
- Pour "categorie" : Concert, Festival, Conférence, Exposition, Formation, Tournoi, Culte, Assemblée, Inauguration, Célébration
- Pour "lieu" : nom exact du bâtiment ou espace
- Si plusieurs événements partagent le même lieu/organisateur, répète l'info dans chaque événement
- Maximum 20 événements par document
- alerte_rgpd: true si au moins une donnée a été masquée, false sinon
- Réponds UNIQUEMENT avec le JSON — aucun texte autour`
}

// Corrige une année manquante sur l'affiche : une date passée est décalée à l'année suivante.
function corrigerDatePassee(valeur: unknown, aujourdhui: string): unknown {
  if (typeof valeur !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(valeur)) return valeur
  let d = valeur
  let garde = 0
  while (d < aujourdhui && garde < 5) {
    const [annee, mois, jour] = d.split('-')
    d = `${parseInt(annee, 10) + 1}-${mois}-${jour}`
    garde++
  }
  return d
}

function estObjet(valeur: unknown): valeur is Record<string, unknown> {
  return typeof valeur === 'object' && valeur !== null && !Array.isArray(valeur)
}

export async function POST(request: Request) {
  // SEC C2 — Scan & Publie réservé aux membres connectés, avec quota journalier
  const userId = await lireUtilisateurOptionnel(request)
  if (!userId) {
    return NextResponse.json({ error: 'Connexion requise', code: 'connexion' }, { status: 401 })
  }
  const quota = await consommerQuota(request, 'scan', userId)
  if (!quota.autorise) {
    return NextResponse.json({ error: 'Limite quotidienne atteinte', code: 'quota' }, { status: 429 })
  }

  try {
    const corps: unknown = await request.json()
    const objet = estObjet(corps) ? corps : {}
    const imageBase64 = typeof objet.imageBase64 === 'string' ? objet.imageBase64 : ''
    const mimeType = typeof objet.mimeType === 'string' ? objet.mimeType : ''

    if (!imageBase64 || !mimeType) {
      return NextResponse.json({ error: 'Image manquante' }, { status: 400 })
    }
    if (!TYPES_MIME_ACCEPTES.includes(mimeType) || imageBase64.length > TAILLE_MAX_BASE64) {
      return NextResponse.json({ error: 'Image non supportée' }, { status: 400 })
    }

    const aujourdhui = new Date().toISOString().slice(0, 10)

    let texte: string
    try {
      texte = await scannerAffiche({ imageBase64, mimeType, prompt: construirePrompt(aujourdhui) })
    } catch (err: unknown) {
      if (err instanceof IaIndisponibleError) {
        console.error('[scan-event] IA indisponible:', err.message)
        return NextResponse.json({ error: 'Service temporairement indisponible' }, { status: 503 })
      }
      throw err
    }

    try {
      const propre = texte.replace(/```json|```/g, '').trim()
      const parse: unknown = JSON.parse(propre)
      const parsed = estObjet(parse) ? parse : {}
      const events: Evenement[] = Array.isArray(parsed.events) ? parsed.events.filter(estObjet) : []

      for (const ev of events) {
        ev.date_debut = corrigerDatePassee(ev.date_debut, aujourdhui)
        ev.date_fin = corrigerDatePassee(ev.date_fin, aujourdhui)
      }

      const premier: Evenement | undefined = events[0]
      return NextResponse.json({
        success: true,
        mode: parsed.mode || 'single',
        alerte_rgpd: parsed.alerte_rgpd ?? false,
        donnees_masquees: parsed.donnees_masquees ?? [],
        data: premier || parsed,
        events,
        occurrences_max: premier && premier.est_recurrent && !premier.date_fin ? 5 : null,
      })
    } catch {
      console.error('[scan-event] JSON parse error:', texte.slice(0, 500))
      return NextResponse.json({ success: true, mode: 'single', alerte_rgpd: false, donnees_masquees: [], data: {}, events: [], occurrences_max: null })
    }
  } catch (err: unknown) {
    console.error('[scan-event] Erreur:', err instanceof Error ? err.message : err)
    return NextResponse.json({ error: 'Erreur lors de l\'analyse' }, { status: 500 })
  }
}
