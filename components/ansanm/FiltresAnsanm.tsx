'use client'

// Filtres du fil Ansanm (« Mon fil », maquette validée le 12 déc. 2026) :
// liste à gauche sur grand écran, pastilles au-dessus du fil ailleurs.

import { FILTRES_ANSANM, type FiltreAnsanm } from '../../lib/filAnsanm'
import { IconeSociale, type NomIconeSociale } from '../social/IconesSociales'

const ICONES: Record<FiltreAnsanm, NomIconeSociale> = {
  tout: 'grille', evenements: 'calendrier', suivis: 'abonnes', badges: 'trophee', anniversaires: 'gateau', enqueteurs: 'cible',
}

export type TextesFiltres = Record<FiltreAnsanm, string>

export default function FiltresAnsanm({ actif, onChoisir, comptes, textes, forme, avecSuivis }: {
  actif: FiltreAnsanm
  onChoisir: (f: FiltreAnsanm) => void
  comptes: Record<FiltreAnsanm, number>
  textes: TextesFiltres
  forme: 'liste' | 'pastilles'
  avecSuivis: boolean
}) {
  const filtres = FILTRES_ANSANM.filter(f => f !== 'suivis' || avecSuivis)
  if (forme === 'pastilles') {
    return (
      <div className="fa-chips" role="tablist">
        <style>{`
          .fa-chips{display:flex;gap:6px;overflow-x:auto;scrollbar-width:none;margin:0 -12px;padding:0 12px 2px}
          .fa-chips::-webkit-scrollbar{display:none}
          .fa-chip{display:inline-flex;gap:5px;align-items:center;flex:none;font:inherit;font-size:12.5px;font-weight:700;border:1px solid #E1D3BF;background:#fff;border-radius:999px;padding:8px 12px;color:#3A2E26;cursor:pointer}
          .fa-chip svg{color:#C8431A}
          .fa-chip.on{background:#1A1410;color:#F7F2E8;border-color:#1A1410}
          .fa-chip.on svg{color:#E9C85A}
        `}</style>
        {filtres.map(f => (
          <button key={f} type="button" role="tab" aria-selected={actif === f} className={`fa-chip${actif === f ? ' on' : ''}`} onClick={() => onChoisir(f)}>
            <IconeSociale nom={ICONES[f]} taille={15} />{textes[f]}
          </button>
        ))}
      </div>
    )
  }
  return (
    <ul className="fa-liste" role="tablist">
      <style>{`
        .fa-liste{list-style:none;margin:0;padding:0;display:flex;flex-direction:column;gap:2px}
        .fa-it{display:flex;align-items:center;gap:12px;width:100%;padding:10px 12px;border-radius:12px;border:none;background:none;font:inherit;font-size:14px;font-weight:600;color:#3A2E26;cursor:pointer;text-align:left;transition:background var(--mvt-rapide,.15s) ease}
        .fa-it:hover{background:rgba(26,20,16,.05)}
        .fa-it svg{color:#C8431A}
        .fa-it em{margin-left:auto;font-style:normal;font-size:11px;color:#8C5A40;font-weight:600}
        .fa-it.on{background:#1A1410;color:#F7F2E8}
        .fa-it.on svg{color:#E9C85A}
        .fa-it.on em{color:#C9B79F}
      `}</style>
      {filtres.map(f => (
        <li key={f}>
          <button type="button" role="tab" aria-selected={actif === f} className={`fa-it${actif === f ? ' on' : ''}`} onClick={() => onChoisir(f)}>
            <IconeSociale nom={ICONES[f]} taille={19} /><span>{textes[f]}</span>{f !== 'tout' && comptes[f] > 0 && <em>{comptes[f]}</em>}
          </button>
        </li>
      ))}
    </ul>
  )
}
