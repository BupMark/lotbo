// Simulation du Pilier 1 (7 déc. 2026) : ancienne et nouvelle règle de choix du contexte de l'Assistant IA LOTBO,
// sur un an (4 créneaux par jour) avec les 24 contextes actifs relevés le 7 déc. 2026.
// Lancer : npx tsx scripts/ansanm/simulation-pilier1.ts
import { readFileSync } from 'node:fs'
import { candidatsContexte, type ContextePayload } from '../../lib/contexteAnsanm'
const brut = JSON.parse(readFileSync(new URL('./contextes-7dec2026.json', import.meta.url), 'utf8')) as (string | number | null)[][]
const mk = (prioMoment?: number): ContextePayload[] => brut.map(r => ({ type: r[0] as string, nom: r[1] as string, date_debut: r[2] as string | null, date_fin: r[3] as string | null, heure_debut: r[4] as string | null, heure_fin: r[5] as string | null, mois_debut: r[6] as number | null, mois_fin: r[7] as number | null, priorite: (r[0] === 'moment_journee' && prioMoment) ? prioMoment : r[8] as number, illustrations: null, messages: { fr: 'x' } }))

// Ancienne règle : premier événement, première saison, premier moment, tirage 1/3
function ancien(cs: ContextePayload[], d: Date): Map<string, number> {
  const auj = d.toISOString().slice(0, 10); const m = d.getMonth() + 1
  const h = `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}:00`
  const ev = cs.filter(c => c.type === 'evenement').find(c => auj >= c.date_debut! && auj <= c.date_fin!)
  const sa = cs.filter(c => c.type === 'saison').find(c => c.mois_debut! <= c.mois_fin! ? m >= c.mois_debut! && m <= c.mois_fin! : m >= c.mois_debut! || m <= c.mois_fin!)
  const mo = cs.filter(c => c.type === 'moment_journee').find(c => c.heure_debut! <= c.heure_fin! ? h >= c.heure_debut! && h <= c.heure_fin! : h >= c.heure_debut! || h <= c.heure_fin!)
  const cand = [ev, mo, sa].filter((c): c is ContextePayload => !!c)
  const res = new Map<string, number>()
  if (cand.length === 0) { res.set('defaut', 1); return res }
  for (const c of cand) res.set(`${c.type}:${c.nom}`, 1 / cand.length)
  return res
}
function nouveau(cs: ContextePayload[], d: Date): Map<string, number> {
  const cand = candidatsContexte(cs, d); const res = new Map<string, number>()
  for (const c of cand) res.set(`${c.type}:${c.nom}`, 1 / cand.length); return res
}
function bilan(nomRegle: string, f: (d: Date) => Map<string, number>) {
  let creneauxEvt = 0, pEvt = 0, creneauxSans = 0
  const parType = new Map<string, number>(); const evtVus = new Set<string>()
  for (let j = 0; j < 365; j++) for (const heure of [2, 8, 14, 20]) {
    const d = new Date(2026, 11, 7 + j, heure, 0, 0)
    const auj = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
    const actifEvt = brut.some(r => r[0] === 'evenement' && auj >= (r[2] as string) && auj <= (r[3] as string))
    const p = f(d)
    if (actifEvt) { creneauxEvt++; for (const [k, v] of p) if (k.startsWith('evenement:')) { pEvt += v; evtVus.add(k) } }
    else { creneauxSans++; for (const [k, v] of p) { const t = k.split(':')[0]; parType.set(t, (parType.get(t) ?? 0) + v) } }
  }
  const pct = (x: number, n: number) => `${Math.round(100 * x / n)} %`
  console.log(`\n${nomRegle}`)
  console.log(`  Créneaux avec un événement actif : ${creneauxEvt} ; l'événement est montré ${pct(pEvt, creneauxEvt)} du temps`)
  console.log(`  Événements pouvant apparaître : ${evtVus.size} sur 15`)
  console.log(`  Hors événements (${creneauxSans} créneaux) : ` + [...parType].map(([t, v]) => `${t} ${pct(v, creneauxSans)}`).join(' · '))
}
// Chevauchements
console.log('Chevauchements entre événements :')
for (let j = 0; j < 365; j++) { const d = new Date(2026, 11, 7 + j, 12); const a = candidatsContexte(mk(), d).filter(c => c.type === 'evenement'); if (a.length > 1) console.log(`  ${d.toISOString().slice(0, 10)} : ${a.map(c => c.nom).join(' + ')}`) }
bilan('ANCIENNE règle (en production)', d => ancien(mk(), d))
bilan('NOUVELLE règle, priorités actuelles (saison 2, moment 3)', d => nouveau(mk(), d))
bilan('NOUVELLE règle, si moments passés en priorité 2', d => nouveau(mk(2), d))
