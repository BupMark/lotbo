'use client'

import { useEffect, useState } from 'react'
import type { ReponseMeteo } from '../app/api/meteo/route'

// En-tête de la page ville : météo (MET Norway) et heure locale.
// Mobile : deux pilules. Ordinateur (≥ 900 px) : encadré vitré avec les prévisions.

type Ciel = 'degage' | 'beau' | 'partiel' | 'couvert' | 'brouillard' | 'pluieLegere' | 'pluie' | 'pluieForte' | 'averses' | 'neige' | 'neigeFondue' | 'orage'

export interface TextesMeteo {
  heureLocale: string
  memeHeure: string
  avance: string
  retard: string
  dureeH: string
  dureeHM: string
  ressenti: string
  meteoSource: string
  joursSemaine: string[]
  ciel: Record<Ciel, string>
}

// Codes de symbole MET Norway (ex. « partlycloudy_day », « lightrainshowers_night »)
function lireSymbole(code: string | null): { ciel: Ciel, emoji: string } | null {
  if (!code) return null
  const [base, moment] = code.split('_')
  const nuit = moment === 'night' || moment === 'polartwilight'
  if (base.includes('thunder')) return { ciel: 'orage', emoji: '⛈️' }
  if (base.includes('sleet')) return { ciel: 'neigeFondue', emoji: '🌨️' }
  if (base.includes('snow')) return { ciel: 'neige', emoji: '❄️' }
  if (base.includes('showers')) return { ciel: 'averses', emoji: nuit ? '🌧️' : '🌦️' }
  if (base === 'lightrain') return { ciel: 'pluieLegere', emoji: '🌦️' }
  if (base === 'heavyrain') return { ciel: 'pluieForte', emoji: '🌧️' }
  if (base === 'rain') return { ciel: 'pluie', emoji: '🌧️' }
  if (base === 'fog') return { ciel: 'brouillard', emoji: '🌫️' }
  if (base === 'cloudy') return { ciel: 'couvert', emoji: '☁️' }
  if (base === 'partlycloudy') return { ciel: 'partiel', emoji: nuit ? '☁️' : '⛅' }
  if (base === 'fair') return { ciel: 'beau', emoji: nuit ? '🌙' : '🌤️' }
  if (base === 'clearsky') return { ciel: 'degage', emoji: nuit ? '🌙' : '☀️' }
  return null
}

// Décalage d'un fuseau par rapport à UTC, en minutes, à l'instant donné
function decalage(fuseau: string, quand: Date): number {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone: fuseau, hourCycle: 'h23', year: 'numeric', month: 'numeric', day: 'numeric', hour: 'numeric', minute: 'numeric',
  }).formatToParts(quand)
  const v = (t: string) => Number(parts.find(p => p.type === t)?.value)
  const local = Date.UTC(v('year'), v('month') - 1, v('day'), v('hour'), v('minute'))
  return Math.round((local - Math.floor(quand.getTime() / 60000) * 60000) / 60000)
}

const deuxChiffres = (n: number) => String(n).padStart(2, '0')

function partiesLocales(fuseau: string, quand: Date) {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone: fuseau, hourCycle: 'h23', weekday: 'short', hour: 'numeric', minute: 'numeric',
  }).formatToParts(quand)
  const v = (t: string) => parts.find(p => p.type === t)?.value ?? ''
  const jour = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].indexOf(v('weekday'))
  return { heure: Number(v('hour')), minute: Number(v('minute')), jour }
}

function libelleUtc(min: number): string {
  if (min === 0) return 'UTC'
  const s = min > 0 ? '+' : '−'
  const a = Math.abs(min)
  return `UTC${s}${Math.floor(a / 60)}${a % 60 ? `:${deuxChiffres(a % 60)}` : ''}`
}

export default function MeteoVille({ lat, lng, t }: { lat: number, lng: number, t: TextesMeteo }) {
  const [donnees, setDonnees] = useState<ReponseMeteo | null>(null)
  // Rien n'est rendu avant la réponse de /api/meteo (côté client) : pas d'écart d'hydratation
  const [maintenant, setMaintenant] = useState<Date>(() => new Date())

  useEffect(() => {
    let annule = false
    fetch(`/api/meteo?lat=${lat.toFixed(2)}&lng=${lng.toFixed(2)}`)
      .then(r => (r.ok ? r.json() : null))
      .then((d: ReponseMeteo | null) => { if (!annule && d) setDonnees(d) })
      .catch(() => {})
    return () => { annule = true }
  }, [lat, lng])

  // L'horloge avance toutes les 20 s (assez pour une minute juste)
  useEffect(() => {
    const id = setInterval(() => setMaintenant(new Date()), 20000)
    return () => clearInterval(id)
  }, [])

  if (!donnees) return null
  const { fuseau, meteo } = donnees

  let heure: { texte: string, jour: string, ecart: string, utc: string } | null = null
  if (fuseau) {
    try {
      const p = partiesLocales(fuseau, maintenant)
      const ici = -maintenant.getTimezoneOffset()
      const la = decalage(fuseau, maintenant)
      const diff = la - ici
      const a = Math.abs(diff)
      const duree = a % 60 ? t.dureeHM.replace('{h}', String(Math.floor(a / 60))).replace('{m}', deuxChiffres(a % 60)) : t.dureeH.replace('{h}', String(a / 60))
      heure = {
        texte: `${deuxChiffres(p.heure)}:${deuxChiffres(p.minute)}`,
        jour: t.joursSemaine[p.jour] ?? '',
        ecart: diff === 0 ? t.memeHeure : (diff > 0 ? t.avance : t.retard).replace('{d}', duree),
        utc: libelleUtc(la),
      }
    } catch {
      heure = null
    }
  }

  const ciel = lireSymbole(meteo?.symbole ?? null)
  const aMeteo = meteo && typeof meteo.temperature === 'number'
  if (!heure && !aMeteo) return null

  const heurePrevision = (iso: string) => {
    if (!fuseau) return ''
    try { return `${partiesLocales(fuseau, new Date(iso)).heure} h` } catch { return '' }
  }

  return (
    <div className="mv">
      <style>{`
        .mv{grid-area:meteo;min-width:0}
        .mv-pils{display:flex;gap:8px;flex-wrap:wrap}
        .mv-pil{display:inline-flex;align-items:center;gap:8px;background:rgba(247,242,232,.12);border:1px solid rgba(247,242,232,.22);
          -webkit-backdrop-filter:blur(6px);backdrop-filter:blur(6px);border-radius:999px;padding:5px 12px 5px 6px;font-size:12.5px;color:#F7F2E8}
        .mv-pil b{font-size:15px}
        .mv-ic{width:26px;height:26px;border-radius:50%;display:inline-flex;align-items:center;justify-content:center;font-size:15px;background:rgba(247,242,232,.14);flex:none}
        .mv-sub{color:#E8C9A8;font-size:11.5px}
        .mv-src{margin:6px 0 0;font-size:10px;color:#BFAF9C}
        .mv-carte{display:none}
        @media (min-width:900px){
          .mv-pils{display:none}
          .mv-carte{display:block;background:rgba(247,242,232,.1);border:1px solid rgba(247,242,232,.2);-webkit-backdrop-filter:blur(8px);backdrop-filter:blur(8px);
            border-radius:16px;padding:12px 14px;min-width:220px;color:#F7F2E8}
          .mv-l{display:flex;align-items:center;gap:10px}
          .mv-t{font-size:30px;font-weight:700;line-height:1}
          .mv-s{font-size:12px;color:#E8DCCB}
          .mv-h{font-size:20px;font-weight:700}
          .mv-h small{font-size:12px;font-weight:400;color:#E8DCCB;margin-left:4px}
          .mv-prev{display:flex;gap:10px;margin-top:8px;font-size:11px;color:#E8DCCB;text-align:center}
          .mv-prev div{flex:1}
          .mv-sep{border:0;border-top:1px solid rgba(247,242,232,.18);margin:10px 0}
        }
      `}</style>

      {/* Mobile : pilules */}
      <div className="mv-pils">
        {aMeteo && (
          <span className="mv-pil"><span className="mv-ic" aria-hidden="true">{ciel?.emoji ?? '🌡️'}</span><b>{meteo.temperature}°</b>{ciel ? ` ${t.ciel[ciel.ciel]}` : ''}</span>
        )}
        {heure && (
          <span className="mv-pil" title={`${t.heureLocale} · ${heure.utc}`}><span className="mv-ic" aria-hidden="true">🕐</span><b>{heure.texte}</b> <span className="mv-sub">{heure.ecart}</span></span>
        )}
      </div>

      {/* Ordinateur : encadré */}
      <div className="mv-carte">
        {aMeteo && (
          <>
            <div className="mv-l">
              <span className="mv-ic" style={{ width: 40, height: 40, fontSize: 24 }} aria-hidden="true">{ciel?.emoji ?? '🌡️'}</span>
              <div>
                <div className="mv-t">{meteo.temperature}°</div>
                <div className="mv-s">
                  {ciel ? t.ciel[ciel.ciel] : ''}
                  {typeof meteo.ressenti === 'number' && meteo.ressenti !== meteo.temperature ? `${ciel ? ' · ' : ''}${t.ressenti.replace('{t}', String(meteo.ressenti))}` : ''}
                </div>
              </div>
            </div>
            {meteo.previsions.length > 0 && (
              <div className="mv-prev">
                {meteo.previsions.map(p => (
                  <div key={p.heure}>{heurePrevision(p.heure)}<br /><span aria-hidden="true">{lireSymbole(p.symbole)?.emoji ?? ''}</span> {p.temperature ?? ''}°</div>
                ))}
              </div>
            )}
          </>
        )}
        {aMeteo && heure && <hr className="mv-sep" />}
        {heure && (
          <div className="mv-l">
            <span className="mv-ic" aria-hidden="true">🕐</span>
            <div>
              <div className="mv-h">{heure.texte}<small>{heure.jour}</small></div>
              <div className="mv-s">{heure.ecart} · {heure.utc}</div>
            </div>
          </div>
        )}
      </div>
      {aMeteo && <p className="mv-src">{t.meteoSource}</p>}
    </div>
  )
}
