// Fenêtres de la Comptabilité (formulaire, historique d'un fournisseur) : style et clavier communs.
// Sur téléphone, elles montent du bas de l'écran.

import { useEffect, type RefObject } from 'react'

export const CSS_FENETRE = `
.cpt-voile { position: fixed; inset: 0; z-index: 10000; background: rgba(26,20,16,.5); display: grid; place-items: center; padding: 16px; }
.cpt-fenetre { background: var(--lb-surface, #FFFFFF); color: var(--lb-texte, #1A1410); width: 100%; max-width: 480px; max-height: calc(100dvh - 32px); overflow-y: auto; border-radius: calc(16px * var(--lb-rayon, 1)); padding: 20px; box-sizing: border-box; font-size: calc(14px * var(--lb-echelle, 1)); }
.cpt-fenetre h2 { font-size: calc(19px * var(--lb-echelle, 1)); margin: 0 0 14px; }
.cpt-form { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 12px; }
.cpt-form > * { grid-column: 1 / -1; min-width: 0; }
.cpt-form > .demi { grid-column: auto; }
.cpt-form label > span { display: block; font-weight: 700; font-size: calc(12.5px * var(--lb-echelle, 1)); margin-bottom: 5px; }
.cpt-form label.case { display: flex; align-items: center; gap: 10px; min-height: 44px; }
.cpt-form label.case > span { margin: 0; }
.cpt-form label.case input { width: 20px; height: 20px; accent-color: var(--lb-accent, #C8431A); }
.cpt-form textarea { min-height: 76px; resize: vertical; }
.cpt-depot { border: 1.5px dashed var(--lb-accent, #C8431A); border-radius: calc(12px * var(--lb-rayon, 1)); padding: 12px; }
.cpt-doublon { margin-top: 14px; padding: 12px; border-radius: calc(12px * var(--lb-rayon, 1)); background: color-mix(in srgb, var(--lb-accent, #C8431A) 10%, transparent); }
.cpt-doublon p { margin: 4px 0 0; }
.cpt-doublon .cpt-btn { margin-top: 10px; width: 100%; }
.cpt-actions { display: flex; flex-wrap: wrap; gap: 10px; margin-top: 18px; }
.cpt-actions .fort { flex: 1 1 100%; }
.cpt-actions .cpt-btn { flex: 1; }
@media (max-width: 767px) {
  .cpt-voile { place-items: end stretch; padding: 0; }
  .cpt-fenetre { max-width: none; max-height: 92dvh; border-radius: calc(18px * var(--lb-rayon, 1)) calc(18px * var(--lb-rayon, 1)) 0 0; padding-bottom: calc(20px + env(safe-area-inset-bottom)); }
}
`

/** Échap ferme ; Tab reste dans la fenêtre ; le focus revient où il était. */
export function useFenetre(fenetreRef: RefObject<HTMLDivElement | null>, onFermer: () => void, premierChamp: boolean) {
  useEffect(() => {
    const avant = document.activeElement as HTMLElement | null
    const champ = premierChamp ? fenetreRef.current?.querySelector<HTMLElement>('input:not([type=file]), select') : null
    ;(champ ?? fenetreRef.current)?.focus()
    const surTouche = (e: KeyboardEvent) => {
      if (e.key === 'Escape') { onFermer(); return }
      if (e.key !== 'Tab' || !fenetreRef.current) return
      const cibles = [...fenetreRef.current.querySelectorAll<HTMLElement>('button:not(:disabled), input, select, textarea')]
      const premier = cibles[0]
      const dernier = cibles[cibles.length - 1]
      if (e.shiftKey && (document.activeElement === premier || document.activeElement === fenetreRef.current)) { e.preventDefault(); dernier.focus() }
      else if (!e.shiftKey && document.activeElement === dernier) { e.preventDefault(); premier.focus() }
    }
    document.addEventListener('keydown', surTouche)
    return () => { document.removeEventListener('keydown', surTouche); avant?.focus() }
  // Seulement à l'ouverture : sinon le focus sauterait à chaque rendu du parent.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])
}
