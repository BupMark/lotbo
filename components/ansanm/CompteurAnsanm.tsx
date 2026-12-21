'use client'

// Compteur Ansanm (maquette validée le 12 déc. 2026, d'après l'image du fondateur) :
// carte crème posée sur l'en-tête, rebord doré, pastilles dorées avec icônes, éclats qui scintillent.
// Chiffres en noir LOTBO (le violet de l'image n'est pas dans la palette).
import type { ReactNode } from 'react'
import CompteurAnime from '../CompteurAnime'

const CSS = `
.ca-zone{position:relative;z-index:2;max-width:760px;margin:-46px auto 20px}
.ca{position:relative;background:linear-gradient(180deg,var(--lb-puce, #FFFDF8),var(--lb-fond, #F7F2E8));border-radius:calc(22px * var(--lb-rayon, 1));padding:16px 10px 14px;display:grid;grid-template-columns:repeat(3,1fr);
  box-shadow:0 7px 0 #D4A820,0 9px 0 #B98C14,0 18px 30px rgba(26,20,16,.28);border:1px solid var(--lb-bord, #F0E3C6)}
.ca-it{display:flex;flex-direction:column;align-items:center;gap:6px;text-align:center;position:relative;min-width:0;animation:ca-monte .6s ease-out both}
.ca-it:nth-child(2){animation-delay:.12s}.ca-it:nth-child(3){animation-delay:.24s}
.ca-it+.ca-it:before{content:'';position:absolute;left:0;top:10%;bottom:10%;width:1px;background:linear-gradient(transparent,#E2CFA5,transparent)}
.ca-rond{flex:none;width:42px;height:42px;border-radius:50%;background:radial-gradient(circle at 35% 30%,#F2D36E,#D4A820 55%,#B98C14);color:#fff;display:flex;align-items:center;justify-content:center;box-shadow:0 3px 8px rgba(185,140,20,.4),inset 0 1px 0 rgba(255,255,255,.5)}
.ca-rond svg{width:22px;height:22px}
.ca-n{font-size:calc(22px * var(--lb-echelle, 1));font-weight:800;letter-spacing:-.02em;line-height:1;color:var(--lb-texte, #1A1410);margin:0}
.ca-l{font-size:calc(12px * var(--lb-echelle, 1));color:var(--lb-doux, #5C4A3E);line-height:1.1;margin:0}
.ca-msg{grid-column:1/-1;text-align:center;color:var(--lb-doux, #8C5A40);font-size:calc(13px * var(--lb-echelle, 1));margin:6px 0}
.ca-eclat{position:absolute;top:50%;width:26px;height:40px;transform:translateY(-50%);pointer-events:none}
.ca-eclat.g{left:-16px}.ca-eclat.d{right:-16px;transform:translateY(-50%) scaleX(-1)}
.ca-eclat i{position:absolute;left:0;height:4px;border-radius:calc(4px * var(--lb-rayon, 1));background:#E9C85A;transform-origin:right center;animation:ca-brille 2.4s ease-in-out infinite}
.ca-eclat i:nth-child(1){top:4px;width:14px;transform:rotate(30deg)}.ca-eclat i:nth-child(2){top:18px;width:18px}.ca-eclat i:nth-child(3){top:32px;width:14px;transform:rotate(-30deg)}
@keyframes ca-monte{from{opacity:0;transform:translateY(8px)}to{opacity:1;transform:none}}
@keyframes ca-brille{0%,100%{opacity:.55}50%{opacity:1}}
@media (min-width:768px){
  .ca-zone{margin:-62px auto 28px}
  .ca{padding:22px 26px;border-radius:calc(28px * var(--lb-rayon, 1))}
  .ca-it{flex-direction:row;justify-content:center;gap:14px;text-align:left}
  .ca-rond{width:60px;height:60px}.ca-rond svg{width:30px;height:30px}
  .ca-n{font-size:calc(36px * var(--lb-echelle, 1))}.ca-l{font-size:calc(15px * var(--lb-echelle, 1));margin-top:4px}
  .ca-eclat.g{left:-34px;transform:translateY(-50%) scale(1.3)}.ca-eclat.d{right:-34px;transform:translateY(-50%) scale(-1.3,1.3)}
}
@media (prefers-reduced-motion:reduce){.ca-it,.ca-eclat i{animation:none}}
`

const trait = { fill: 'none', stroke: 'currentColor', strokeWidth: 2, strokeLinecap: 'round' as const, strokeLinejoin: 'round' as const }
const ICONES: Record<'evenements' | 'villes' | 'pays', ReactNode> = {
  evenements: <svg viewBox="0 0 24 24" {...trait} aria-hidden="true"><rect x="3" y="5" width="18" height="16" rx="2" /><path d="M3 10h18M8 3v4M16 3v4M8 14h2M14 14h2M8 18h2M14 18h2" /></svg>,
  villes: <svg viewBox="0 0 24 24" {...trait} aria-hidden="true"><path d="M3 21h18M5 21V9l5-3v15M10 21V4h9v17M13 8h3M13 12h3M13 16h3M7 12h1M7 16h1" /></svg>,
  pays: <svg viewBox="0 0 24 24" {...trait} aria-hidden="true"><circle cx="12" cy="8" r="3" /><circle cx="5" cy="10" r="2.2" /><circle cx="19" cy="10" r="2.2" /><path d="M6.5 19a5.5 5.5 0 0 1 11 0M1.5 19a3.6 3.6 0 0 1 5-3.3M22.5 19a3.6 3.6 0 0 0-5-3.3" /></svg>,
}

export default function CompteurAnsanm({ stats, chargement, textes }: {
  stats: { total: number; villes: number; pays: number } | null
  chargement: boolean
  textes: { evenements: string; villes: string; pays: string; chargementStats: string; statsIndisponibles: string }
}) {
  const lignes = stats ? ([['evenements', stats.total], ['villes', stats.villes], ['pays', stats.pays]] as const) : []
  return (
    <div id="ansanm-stats" className="ca-zone">
      <style>{CSS}</style>
      <span className="ca-eclat g" aria-hidden="true"><i /><i /><i /></span>
      <span className="ca-eclat d" aria-hidden="true"><i /><i /><i /></span>
      <div className="ca">
        {chargement ? <p className="ca-msg">{textes.chargementStats}</p>
          : !stats ? <p className="ca-msg">{textes.statsIndisponibles}</p>
          : lignes.map(([cle, n]) => (
            <div key={cle} className="ca-it">
              <span className="ca-rond">{ICONES[cle]}</span>
              <div>
                <p className="ca-n"><CompteurAnime valeur={n} /></p>
                <p className="ca-l">{textes[cle]}</p>
              </div>
            </div>
          ))}
      </div>
    </div>
  )
}
