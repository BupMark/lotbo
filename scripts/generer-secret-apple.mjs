#!/usr/bin/env node
// Génère le « Secret Key » de Sign in with Apple pour Supabase (connexion web).
// Apple impose une durée de 6 mois maximum : à relancer avant chaque expiration.
//
// Usage (sur le Mac, la clé .p8 ne quitte jamais l'ordinateur) :
//   node scripts/generer-secret-apple.mjs ~/chemin/vers/AuthKey_5U6LA9KF8V.p8 | pbcopy
// Puis : Supabase → Authentication → Sign In / Providers → Apple → Secret Key
//        → coller (Cmd+V) → Save. Ne jamais coller ce secret dans un chat.
//
// Aucune dépendance : uniquement node:crypto (Node 18+).

import { createPrivateKey, sign } from 'node:crypto'
import { readFileSync } from 'node:fs'

const KEY_ID     = '5U6LA9KF8V'       // Apple Developer → Keys
const TEAM_ID    = '275HZH6HF2'       // Apple Developer → Membership
const SERVICE_ID = 'app.lotbo.signin' // Identifiers → Services IDs
const DUREE_S    = 180 * 24 * 3600    // 180 jours (limite Apple : 6 mois)

const chemin = process.argv[2]
if (!chemin) {
  console.error('Usage : node scripts/generer-secret-apple.mjs <fichier AuthKey_XXXX.p8>')
  process.exit(1)
}

const b64url = (donnees) => Buffer.from(donnees).toString('base64url')
const maintenant = Math.floor(Date.now() / 1000)

const entete = { alg: 'ES256', kid: KEY_ID }
const charge = {
  iss: TEAM_ID,
  iat: maintenant,
  exp: maintenant + DUREE_S,
  aud: 'https://appleid.apple.com',
  sub: SERVICE_ID,
}

const aSigner = `${b64url(JSON.stringify(entete))}.${b64url(JSON.stringify(charge))}`
const cle = createPrivateKey(readFileSync(chemin, 'utf8'))
// ES256 au format JWT : signature brute r||s (ieee-p1363), pas DER
const signature = sign('sha256', Buffer.from(aSigner), { key: cle, dsaEncoding: 'ieee-p1363' })

process.stdout.write(`${aSigner}.${b64url(signature)}`)
const expiration = new Date((maintenant + DUREE_S) * 1000).toISOString().slice(0, 10)
console.error(`\n✅ Secret généré, valable jusqu'au ${expiration}. À renouveler avant cette date.`)
