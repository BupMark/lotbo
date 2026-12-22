// Styles de l'espace partenaire. Mobile d'abord (375 px), tableau à partir de 760 px.
// Fond, surfaces et textes suivent les réglages de l'app (variables --lb-*).

const e = (px: number) => `calc(${px}px * var(--lb-echelle, 1))`
const r = (px: number) => `calc(${px}px * var(--lb-rayon, 1))`

export const STYLES_PARTENAIRE = `
body:has(.pt-page) { padding-bottom: 0; background: var(--lb-fond, #F7F2E8); }
.pt-page { min-height: 100dvh; background: var(--lb-fond, #F7F2E8); color: var(--lb-texte, #1A1410); font-size: ${e(15)}; line-height: 1.5; }
.pt-page h1, .pt-page h2, .pt-page h3, .pt-page p { margin: 0; }
.pt-page h1:focus, .pt-page h2:focus, .pt-page h3:focus { outline: none; }
:where(.pt-page) button, :where(.pt-page) input, :where(.pt-page) select { font: inherit; }
.pt-page button { cursor: pointer; }
.pt-page button:disabled { opacity: .55; cursor: default; }
.pt-page a { color: var(--lb-accent, #C8431A); }
.pt-large { max-width: 1160px; margin: 0 auto; padding-left: 16px; padding-right: 16px; }
.pt-page main { padding-top: 24px; padding-bottom: 48px; display: flex; flex-direction: column; gap: 24px; }
.pt-doux { color: var(--lb-doux, #8C5A40); }
.pt-erreur { color: var(--lb-erreur, #B3261E); font-weight: 700; }

.pt-entete { background: #1A1410; }
.pt-entete-in { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 8px 20px; padding-top: 12px; padding-bottom: 12px; }
.pt-page .pt-marque { display: flex; align-items: baseline; gap: 10px; min-height: 32px; color: #D9CDBA; text-decoration: none; font-size: ${e(14)}; }
.pt-logo { font-family: Georgia, serif; font-style: italic; font-weight: 700; font-size: ${e(24)}; color: #F7F2E8; }
.pt-logo span { color: #F0764C; }
.pt-entete-d { display: flex; align-items: center; gap: 12px; color: #D9CDBA; font-size: ${e(14)}; }
.pt-page .pt-choix { min-height: 44px; padding: 0 8px; border: 1px solid #4A3B31; border-radius: ${r(10)}; background: #1A1410; color: #F7F2E8; font-size: ${e(14)}; }
.pt-equipe { display: none; }

.pt-apercu { display: flex; align-items: center; gap: 8px; padding: 10px 14px; border-radius: ${r(12)}; background: #F6EDD6; color: #735000; font-weight: 700; font-size: ${e(14)}; }
.pt-titre { display: flex; flex-wrap: wrap; align-items: flex-end; justify-content: space-between; gap: 16px; }
.pt-titre h1 { font-size: ${e(28)}; line-height: 1.12; font-weight: 800; letter-spacing: -.02em; text-wrap: balance; }
.pt-titre p { margin-top: 6px; }
.pt-periodes, .pt-filtres { display: flex; flex-wrap: wrap; gap: 8px; }
.pt-periodes button { min-height: 44px; padding: 0 15px; border-radius: 999px; border: 1px solid var(--lb-bord, #D9CDBA); background: var(--lb-surface, #FFFFFF); color: var(--lb-texte, #1A1410); font-size: ${e(14)}; font-weight: 700; }
.pt-periodes button[aria-pressed="true"] { background: var(--lb-texte, #1A1410); border-color: var(--lb-texte, #1A1410); color: var(--lb-fond, #F7F2E8); }

.pt-contenu { display: flex; flex-direction: column; gap: 28px; }
.pt-attente { opacity: .55; }
.pt-carte { background: var(--lb-surface, #FFFFFF); border: 1px solid var(--lb-bord, #E8E0D0); border-radius: ${r(16)}; padding: 18px 16px; }

.pt-chiffres { display: grid; grid-template-columns: 1fr 1fr; background: var(--lb-surface, #FFFFFF); border: 1px solid var(--lb-bord, #E8E0D0); border-radius: ${r(16)}; overflow: hidden; }
.pt-chiffres > div { padding: 16px; display: flex; flex-direction: column; }
.pt-chiffres h2 { font-size: ${e(14)}; font-weight: 400; color: var(--lb-doux, #8C5A40); }
.pt-chiffres strong { font-size: ${e(30)}; font-weight: 800; line-height: 1.3; font-variant-numeric: tabular-nums; }
.pt-chiffres span { font-size: ${e(13)}; color: var(--lb-doux, #8C5A40); }
.pt-chiffres > .pt-clics { grid-column: 1 / -1; background: #C8431A; padding: 20px; }
.pt-chiffres > .pt-clics h2 { font-size: ${e(15)}; font-weight: 700; color: #FFFFFF; overflow-wrap: anywhere; }
.pt-chiffres > .pt-clics strong { font-size: ${e(50)}; line-height: 1.1; letter-spacing: -.03em; color: #FFFFFF; }
.pt-chiffres > .pt-clics span { font-size: ${e(14)}; font-weight: 500; color: #FFFFFF; }

.pt-section { display: flex; flex-direction: column; gap: 12px; }
.pt-section-t { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 8px 20px; }
.pt-section-t h2 { font-size: ${e(20)}; font-weight: 800; }
.pt-legende { display: flex; gap: 16px; font-size: ${e(14)}; color: var(--lb-doux, #8C5A40); }
.pt-legende span { display: flex; align-items: center; gap: 7px; }
.pt-legende i { width: 12px; height: 12px; border-radius: 3px; }
.pt-c-vues { background: #E3BFA9; }
.pt-c-clics { background: #C8431A; }
.pt-graphe { display: flex; align-items: flex-end; gap: 4px; overflow-x: auto; padding: 16px 12px 12px; }
.pt-barre { flex: 1 0 40px; display: flex; flex-direction: column; align-items: center; gap: 5px; }
.pt-barre b { font-size: ${e(13)}; font-variant-numeric: tabular-nums; }
.pt-barre > span { font-size: ${e(12)}; color: var(--lb-doux, #8C5A40); white-space: nowrap; }
.pt-barre > div { width: 100%; max-width: 72px; border-radius: 5px 5px 0 0; display: flex; align-items: flex-end; overflow: hidden; }
.pt-barre > div > div { width: 100%; }

.pt-btn { display: inline-flex; align-items: center; justify-content: center; min-height: 44px; padding: 0 18px; border-radius: ${r(12)}; border: 1px solid var(--lb-doux, #8C5A40); background: transparent; color: var(--lb-texte, #1A1410); font-size: ${e(14)}; font-weight: 700; text-decoration: none; }
.pt-btn-sombre { background: var(--lb-texte, #1A1410); border-color: var(--lb-texte, #1A1410); color: var(--lb-fond, #F7F2E8); }
.pt-page .pt-btn-plein { background: var(--lb-accent, #C8431A); border-color: var(--lb-accent, #C8431A); color: #FFFFFF; }
.pt-suite { align-self: center; }
.pt-filtres button { min-height: 44px; padding: 0 13px; border-radius: ${r(10)}; border: 1px solid var(--lb-bord, #E8E0D0); background: var(--lb-surface, #FFFFFF); color: var(--lb-texte, #1A1410); font-size: ${e(14)}; }
.pt-filtres button[aria-pressed="true"] { border-color: var(--lb-accent, #C8431A); box-shadow: inset 0 0 0 1px var(--lb-accent, #C8431A); }

.pt-confirmer { display: flex; flex-direction: column; gap: 12px; padding: 18px; background: var(--lb-surface, #FFFFFF); border: 2px solid var(--lb-accent, #C8431A); border-radius: ${r(16)}; }
.pt-confirmer h3 { font-size: ${e(17)}; font-weight: 800; }
.pt-confirmer p { margin-top: 4px; max-width: 68ch; }
.pt-confirmer label { font-size: ${e(14)}; font-weight: 700; }
.pt-confirmer input { width: 100%; max-width: 520px; min-height: 44px; padding: 0 12px; border: 1px solid #B9A48C; border-radius: ${r(10)}; font-size: 16px; background: var(--lb-surface, #FFFFFF); color: var(--lb-texte, #1A1410); }
.pt-actions { display: flex; flex-wrap: wrap; gap: 10px; }

.pt-liste, .pt-liste tbody { display: block; }
.pt-liste thead { position: absolute; width: 1px; height: 1px; overflow: hidden; clip-path: inset(50%); }
.pt-liste tbody { display: flex; flex-direction: column; gap: 10px; }
.pt-liste tr { display: flex; flex-wrap: wrap; align-items: center; gap: 2px 18px; padding: 14px 16px 6px; background: var(--lb-surface, #FFFFFF); border: 1px solid var(--lb-bord, #E8E0D0); border-radius: ${r(14)}; }
.pt-liste tbody th { flex: 1 1 60%; min-width: 0; text-align: left; font-size: ${e(16)}; line-height: 1.3; font-weight: 700; overflow-wrap: anywhere; }
.pt-page .pt-liste th a { color: inherit; text-decoration-color: var(--lb-bord, #D9CDBA); text-underline-offset: 3px; }
.pt-liste tbody th > span { display: block; margin-top: 2px; font-size: ${e(14)}; font-weight: 400; color: var(--lb-doux, #8C5A40); }
.pt-liste .pt-l-statut { align-self: flex-start; }
.pt-liste td.pt-n { font-size: ${e(17)}; font-weight: 700; font-variant-numeric: tabular-nums; min-height: 44px; display: flex; align-items: center; gap: 5px; }
.pt-mot { font-size: ${e(14)}; font-weight: 400; }
.pt-liste td.pt-d { margin-left: auto; font-size: ${e(14)}; }
.pt-etat { display: inline-block; padding: 3px 10px; border-radius: 999px; font-size: ${e(13)}; font-weight: 700; white-space: nowrap; background: #F0E8DA; color: #5E3E2C; }
.pt-etat-en_ligne { background: #E7EEF6; color: #27527F; }
.pt-etat-annule { background: #F6EDD6; color: #735000; }
.pt-etat-retire { background: #ECE6DC; color: #4F3527; }
.pt-lien { min-height: 44px; padding: 0; border: 0; background: transparent; color: var(--lb-accent, #C8431A); font-size: ${e(14)}; font-weight: 700; text-decoration: underline; text-underline-offset: 3px; }

.pt-notes { display: flex; flex-wrap: wrap; gap: 14px 40px; padding-top: 20px; border-top: 1px solid var(--lb-bord, #D9CDBA); font-size: ${e(14)}; color: var(--lb-doux, #8C5A40); }
.pt-notes p { flex: 1 1 260px; }
.pt-notes b { color: var(--lb-texte, #1A1410); }
.pt-refus { max-width: 560px; margin: 24px auto; display: flex; flex-direction: column; align-items: flex-start; gap: 14px; }
.pt-refus h1 { font-size: ${e(26)}; line-height: 1.15; font-weight: 800; }
.pt-equipe-carte { display: flex; flex-direction: column; gap: 16px; }
.pt-equipe-carte ul { list-style: none; margin: 0; padding: 0; }
.pt-equipe-carte li { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 0 20px; padding: 10px 0; border-bottom: 1px solid var(--lb-bord, #E8E0D0); }
.pt-equipe-carte li:first-child { padding-top: 0; }
.pt-equipe-qui { display: flex; flex-direction: column; min-width: 0; }
.pt-equipe-qui b { overflow-wrap: anywhere; }
.pt-equipe-qui span { font-size: ${e(14)}; color: var(--lb-doux, #8C5A40); }
.pt-equipe-actions { display: flex; flex-wrap: wrap; gap: 0 20px; }
.pt-equipe-carte label { font-size: ${e(14)}; font-weight: 700; }
.pt-equipe-carte form > div { display: flex; flex-wrap: wrap; gap: 10px; margin-top: 6px; }
.pt-equipe-carte input { flex: 1 1 220px; min-width: 0; max-width: 420px; min-height: 44px; padding: 0 12px; border: 1px solid #B9A48C; border-radius: ${r(10)}; font-size: 16px; background: var(--lb-surface, #FFFFFF); color: var(--lb-texte, #1A1410); }
.pt-info { font-weight: 700; }
.pt-lecteur { position: absolute; width: 1px; height: 1px; overflow: hidden; clip-path: inset(50%); white-space: nowrap; }

@media (min-width: 760px) {
  .pt-large { padding-left: 20px; padding-right: 20px; }
  .pt-equipe { display: inline; }
  .pt-titre h1 { font-size: ${e(34)}; }
  .pt-chiffres { grid-template-columns: 1.6fr 1fr 1fr 1fr; }
  .pt-chiffres > .pt-clics { grid-column: auto; padding: 22px 24px; }
  .pt-graphe { padding: 20px 16px 14px; }
  .pt-confirmer input { font-size: ${e(16)}; }
  .pt-liste { display: table; width: 100%; border-collapse: separate; border-spacing: 0; background: var(--lb-surface, #FFFFFF); border: 1px solid var(--lb-bord, #E8E0D0); border-radius: ${r(16)}; overflow: hidden; }
  .pt-liste thead { position: static; width: auto; height: auto; clip-path: none; display: table-header-group; }
  .pt-liste tbody { display: table-row-group; }
  .pt-liste tr { display: table-row; }
  .pt-liste thead th { padding: 14px 12px; text-align: left; font-size: ${e(13)}; color: var(--lb-doux, #8C5A40); border-bottom: 1px solid var(--lb-bord, #E8E0D0); }
  .pt-liste tbody th, .pt-liste td, .pt-liste td.pt-n { display: table-cell; vertical-align: middle; padding: 12px; font-size: ${e(15)}; border-bottom: 1px solid var(--lb-puce, #F0E8DA); }
  .pt-liste tbody tr:last-child > * { border-bottom: 0; }
  .pt-liste tr > :first-child { padding-left: 20px; }
  .pt-liste tr > :last-child { padding-right: 20px; }
  .pt-liste tbody th { width: 42%; }
  .pt-liste .pt-l-statut { width: 17%; }
  .pt-liste tr > .pt-n { text-align: right; width: 10%; font-weight: 400; }
  .pt-liste tr > .pt-n.pt-fort { font-weight: 800; }
  .pt-liste thead th.pt-n { font-weight: 700; }
  .pt-liste tr > .pt-d { text-align: right; padding-top: 4px; padding-bottom: 4px; }
  .pt-mot { display: none; }
}
`
