// Sauvegarde des fichiers Supabase Storage (tous les buckets) vers un dossier local.
// À lancer sur le Mac de Handgod, depuis le dépôt :
//   SUPABASE_URL=… SUPABASE_SERVICE_ROLE_KEY=… node scripts/sauvegarde/telecharger-storage.mjs ./sauvegarde-storage
// La clé service ne doit jamais être écrite dans un fichier ni collée dans un chat :
// la saisir seulement dans le terminal (variable d'environnement), puis fermer le terminal.

import { createClient } from '@supabase/supabase-js'
import { mkdir, writeFile, stat } from 'node:fs/promises'
import { dirname, join } from 'node:path'

const url = process.env.SUPABASE_URL
const cle = process.env.SUPABASE_SERVICE_ROLE_KEY
const destination = process.argv[2] || './sauvegarde-storage'
if (!url || !cle) {
  console.error('SUPABASE_URL et SUPABASE_SERVICE_ROLE_KEY sont requis (variables d\'environnement).')
  process.exit(1)
}
const supabase = createClient(url, cle, { auth: { persistSession: false } })

/** Liste récursive d'un bucket (les dossiers n'ont pas d'id). */
async function lister(bucket, prefixe = '') {
  const fichiers = []
  for (let offset = 0; ; offset += 1000) {
    const { data, error } = await supabase.storage.from(bucket).list(prefixe, { limit: 1000, offset })
    if (error) throw new Error(`${bucket}/${prefixe} : ${error.message}`)
    for (const e of data) {
      const chemin = prefixe ? `${prefixe}/${e.name}` : e.name
      if (e.id === null) fichiers.push(...await lister(bucket, chemin))
      else fichiers.push(chemin)
    }
    if (data.length < 1000) break
  }
  return fichiers
}

async function existe(p) { try { await stat(p); return true } catch { return false } }

const { data: buckets, error } = await supabase.storage.listBuckets()
if (error) { console.error(error.message); process.exit(1) }

let total = 0, echecs = 0
for (const b of buckets) {
  const fichiers = await lister(b.id)
  console.log(`${b.id} : ${fichiers.length} fichiers`)
  for (const chemin of fichiers) {
    const cible = join(destination, b.id, chemin)
    if (await existe(cible)) { total++; continue } // reprise après coupure
    const { data, error: e } = await supabase.storage.from(b.id).download(chemin)
    if (e || !data) { echecs++; console.error(`  échec : ${b.id}/${chemin}`); continue }
    await mkdir(dirname(cible), { recursive: true })
    await writeFile(cible, Buffer.from(await data.arrayBuffer()))
    total++
  }
}
console.log(`Terminé : ${total} fichiers enregistrés dans ${destination}, ${echecs} échec(s).`)
process.exit(echecs > 0 ? 2 : 0)
