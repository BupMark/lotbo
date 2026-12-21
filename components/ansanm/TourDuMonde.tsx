'use client'

// Bandeau « Aujourd'hui dans le monde » — variante B « Tour du monde » (maquette validée le 19 déc. 2026).
// Fond sombre semé de petites lumières qui clignotent, titre avec le nombre d'événements du jour,
// ruban qui défile doucement : l'heure locale de chaque ville active et son nombre d'événements.
// Animations coupées si le membre ou l'appareil demande moins de mouvement (le ruban devient alors
// une rangée qu'on fait glisser au doigt). Toute la carte mène à la carte de l'accueil.
import Link from 'next/link'
import { useEffect, useState } from 'react'

export type VilleEnCours = { ville: string; nb: number; fuseau: string | null }

export type TextesTourDuMonde = {
  enCeMoment: string
  titre: string
  evenementsUn: string
  evenementsPlusieurs: string
  villesPays: string
  heureLocale: string
  voirCarte: string
  moments: { nuit: string; matin: string; apresMidi: string; soir: string }
}

type Props = {
  evenements: number
  villes: number
  pays: number
  topVilles: VilleEnCours[]
  textes: TextesTourDuMonde
  locale: string
}

const CSS = `
.tdm{position:relative;display:block;overflow:hidden;border-radius:calc(16px * var(--lb-rayon, 1));background:radial-gradient(120% 100% at 85% 0%,#2C1810 0%,#1A1410 65%);color:#F7F2E8;text-decoration:none;container-type:inline-size}
.tdm:focus-visible{outline:3px solid #E8620A;outline-offset:2px}
.tdm-lum{position:absolute;inset:0;pointer-events:none}
.tdm-lum i{position:absolute;display:block;border-radius:50%;background:#F2B48F;box-shadow:0 0 8px 2px rgba(232,98,10,.75);opacity:.15;animation:tdm-clignote 3.2s ease-in-out infinite}
@keyframes tdm-clignote{0%,100%{opacity:.12;transform:scale(.7)}50%{opacity:.95;transform:scale(1.15)}}
.tdm-tete,.tdm-ruban,.tdm-pied{position:relative}
.tdm-tete{padding:16px 16px 10px}
.tdm-haut{display:flex;align-items:center;gap:8px;font-size:calc(12px * var(--lb-echelle, 1));font-weight:700;letter-spacing:.06em;text-transform:uppercase;color:#F2B48F;margin:0}
.tdm-direct{position:relative;flex:none;width:8px;height:8px;border-radius:50%;background:#E8620A}
.tdm-direct:after{content:'';position:absolute;inset:-4px;border-radius:50%;border:2px solid #E8620A;animation:tdm-onde 1.8s ease-out infinite}
@keyframes tdm-onde{from{transform:scale(.5);opacity:.9}to{transform:scale(1.8);opacity:0}}
.tdm-titre{margin:8px 0 0;font-size:calc(19px * var(--lb-echelle, 1));line-height:1.3;font-weight:700;color:#F7F2E8}
.tdm-titre em{font-style:normal;color:#F08A4B}
.tdm-ruban{display:flex;padding:4px 0 14px;overflow:hidden;-webkit-mask:linear-gradient(90deg,transparent,#000 6%,#000 94%,transparent);mask:linear-gradient(90deg,transparent,#000 6%,#000 94%,transparent)}
.tdm-piste{display:flex;gap:10px;padding-right:10px;flex:none;animation:tdm-defile var(--tdm-duree,40s) linear infinite}
.tdm:hover .tdm-piste{animation-play-state:paused}
@keyframes tdm-defile{to{transform:translateX(-100%)}}
.tdm-v{flex:none;width:146px;border-radius:calc(12px * var(--lb-rayon, 1));background:rgba(42,31,24,.85);border:1px solid #3A2C22;padding:10px 12px}
.tdm-h{display:flex;align-items:center;gap:6px;font-size:calc(20px * var(--lb-echelle, 1));font-weight:800;font-variant-numeric:tabular-nums;color:#fff;line-height:1.2}
.tdm-h small{font-size:calc(11px * var(--lb-echelle, 1));font-weight:700;color:#B9A797;white-space:nowrap}
.tdm-n{font-size:calc(13px * var(--lb-echelle, 1));font-weight:700;margin-top:2px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.tdm-e{font-size:calc(12px * var(--lb-echelle, 1));color:#F08A4B;margin-top:4px;font-weight:700}
.tdm-pied{display:flex;align-items:center;justify-content:space-between;gap:12px;padding:12px 16px;border-top:1px solid #2E231B;font-size:calc(13px * var(--lb-echelle, 1));color:#CDBFB2}
.tdm-pied b{color:#fff}
.tdm-lien{color:#F08A4B;font-weight:700;white-space:nowrap}
.tdm-plus{display:none}
@container (min-width:560px){
  .tdm-tete{padding:18px 20px 12px}
  .tdm-titre{font-size:calc(22px * var(--lb-echelle, 1))}
  .tdm-v{width:150px}
  .tdm-pied{padding:12px 20px}
  .tdm-plus{display:inline}
}
html.lb-sans-anim .tdm-ruban{overflow-x:auto;-webkit-mask:none;mask:none;padding-left:16px}
html.lb-sans-anim .tdm-copie,html.lb-sans-anim .tdm-lum{display:none}
@media (prefers-reduced-motion:reduce){
  .tdm-ruban{overflow-x:auto;-webkit-mask:none;mask:none;padding-left:16px}
  .tdm-copie,.tdm-lum{display:none}
  .tdm-piste,.tdm-lum i,.tdm-direct:after{animation:none}
}
`

// Petites lumières du fond : positions fixes (pas de hasard au rendu, pas d'écart serveur/client)
const LUMIERES: { x: number; y: number; t: number; d: number }[] = [
  { x: 6, y: 18, t: 3, d: 0 }, { x: 14, y: 62, t: 2, d: 1.1 }, { x: 22, y: 30, t: 2, d: 2.3 }, { x: 31, y: 78, t: 3, d: .6 },
  { x: 38, y: 12, t: 2, d: 1.8 }, { x: 46, y: 52, t: 2, d: 2.9 }, { x: 53, y: 22, t: 3, d: .3 }, { x: 60, y: 70, t: 2, d: 1.5 },
  { x: 67, y: 40, t: 2, d: 2.6 }, { x: 73, y: 14, t: 3, d: .9 }, { x: 79, y: 84, t: 2, d: 2.1 }, { x: 85, y: 32, t: 2, d: 1.3 },
  { x: 90, y: 58, t: 3, d: .2 }, { x: 95, y: 20, t: 2, d: 2.4 }, { x: 10, y: 90, t: 2, d: 1.7 }, { x: 58, y: 92, t: 2, d: .5 },
  { x: 42, y: 36, t: 2, d: 3 }, { x: 97, y: 76, t: 2, d: 1 }, { x: 3, y: 48, t: 3, d: 2.7 }, { x: 18, y: 8, t: 2, d: .8 },
  { x: 35, y: 55, t: 3, d: 1.9 }, { x: 50, y: 6, t: 2, d: 2.2 }, { x: 64, y: 88, t: 3, d: .4 }, { x: 76, y: 50, t: 2, d: 1.6 },
  { x: 88, y: 8, t: 3, d: 2.8 }, { x: 27, y: 94, t: 2, d: 1.2 },
]

function heureEtMoment(fuseau: string, maintenant: Date, locale: string): { heure: string; h: number } | null {
  try {
    const parts = new Intl.DateTimeFormat(locale, { hour: '2-digit', minute: '2-digit', hourCycle: 'h23', timeZone: fuseau }).formatToParts(maintenant)
    const h = Number(parts.find(p => p.type === 'hour')?.value)
    const m = parts.find(p => p.type === 'minute')?.value ?? '00'
    if (!Number.isFinite(h)) return null
    return { heure: `${String(h).padStart(2, '0')}:${m}`, h }
  } catch {
    return null
  }
}

function moment(h: number, t: TextesTourDuMonde['moments']): string {
  if (h < 5) return t.nuit
  if (h < 12) return t.matin
  if (h < 18) return t.apresMidi
  if (h < 22) return t.soir
  return t.nuit
}

export default function TourDuMonde({ evenements, villes, pays, topVilles, textes, locale }: Props) {
  // Heure qui avance : rafraîchie chaque minute (pas de rendu côté serveur de l'heure)
  const [maintenant, setMaintenant] = useState<Date | null>(null)
  useEffect(() => {
    const tic = () => setMaintenant(new Date())
    const premier = window.setTimeout(tic, 0)
    const id = window.setInterval(tic, 30_000)
    return () => { window.clearTimeout(premier); window.clearInterval(id) }
  }, [])

  const nf = new Intl.NumberFormat(locale)
  const cartes = topVilles
    .map(v => ({ ...v, temps: v.fuseau && maintenant ? heureEtMoment(v.fuseau, maintenant, locale) : null }))
    .filter(v => v.temps !== null || !maintenant)

  const [avant, apres] = textes.titre.split('{n}')
  const nbEv = (n: number) => (n > 1 ? textes.evenementsPlusieurs : textes.evenementsUn).replace('{n}', nf.format(n))

  const piste = (copie: boolean) => (
    <div className={copie ? 'tdm-piste tdm-copie' : 'tdm-piste'} aria-hidden={copie || undefined}>
      {cartes.map(v => (
        <div key={v.ville} className="tdm-v">
          <div className="tdm-h">
            {v.temps ? v.temps.heure : '--:--'}
            {v.temps && <small>{moment(v.temps.h, textes.moments)}</small>}
          </div>
          <div className="tdm-n">{v.ville}</div>
          <div className="tdm-e">{nbEv(v.nb)}</div>
        </div>
      ))}
    </div>
  )

  const villesPays = textes.villesPays.split(/(\{v\}|\{p\})/).map((morceau, i) =>
    morceau === '{v}' ? <b key={i}>{nf.format(villes)}</b> : morceau === '{p}' ? <b key={i}>{nf.format(pays)}</b> : morceau
  )

  return (
    <Link href="/" id="ansanm-autour-de-moi" className="tdm">
      <style>{CSS}</style>
      <div className="tdm-lum" aria-hidden="true">
        {LUMIERES.map((l, i) => (
          <i key={i} style={{ left: `${l.x}%`, top: `${l.y}%`, width: l.t + 1, height: l.t + 1, animationDelay: `${l.d}s` }} />
        ))}
      </div>
      <div className="tdm-tete">
        <p className="tdm-haut"><span className="tdm-direct" aria-hidden="true" />{textes.enCeMoment}</p>
        <h2 className="tdm-titre">{avant}<em>{nbEv(evenements)}</em>{apres}</h2>
      </div>
      {cartes.length > 0 && (
        <div className="tdm-ruban" style={{ ['--tdm-duree' as string]: `${Math.max(20, cartes.length * 4)}s` }}>
          {piste(false)}
          {piste(true)}
        </div>
      )}
      <div className="tdm-pied">
        <span>{villesPays}<span className="tdm-plus"> · {textes.heureLocale}</span></span>
        <span className="tdm-lien">{textes.voirCarte}</span>
      </div>
    </Link>
  )
}
