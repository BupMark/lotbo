'use client'

// Écran Réglages (maquette validée le 19 déc. 2026) : Profil › Paramètres.
// Accueil en liste (mode sombre, Personnalisation, Alertes, Confidentialité et sécurité, Sur cet appareil, Compte),
// une page par rangée. Sur grand écran : la liste à gauche, la page à droite.
// Apparence, langue, Assistant IA, Accessibilité et notifications ne s'enregistrent pas tout de suite :
// la barre du bas compte les changements, « Vérifier » montre avant → après, « Enregistrer » garde tout.
// L'apparence s'applique pourtant à l'écran dès qu'on la touche, pour qu'on la voie ; « Annuler » remet tout.

import { useCallback, useEffect, useMemo, useState, useSyncExternalStore, type ReactNode } from 'react'
import { type Langue } from '../../lib/i18n'
import {
  ACCENTS, STYLES, TAILLES, appliquerApparence, enregistrerApparence, estSombre, lireApparence,
  type AccentId, type Apparence, type StyleInterface, type TailleTexte,
} from '../../lib/apparence'
import {
  enregistrerPreferencesAppareil, lirePreferencesAppareil, type PreferencesAppareil,
} from '../../lib/preferencesAppareil'
import ReglagesAppareil, { type TexteReglagesAppareil } from '../profil/ReglagesAppareil'

export type TexteReglages = {
  titre: string; sousTitre: string
  modeSombre: string; modeSombreOff: string; modeSombreOn: string
  sectionPerso: string; apparence: string; langue: string
  sectionAlertes: string; notifications: string; notificationsResume: string; notificationsAide: string
  sectionConfSecu: string; confidentialite: string; confidentialiteResume: string; securite: string; securiteResume: string; connexionTitre: string
  sectionAppareil: string; assistant: string; accessibilite: string
  messagesSpontanesOn: string; messagesSpontanesOff: string; sonOn: string; sonOff: string; animNormales: string; animReduites: string
  sectionCompte: string; compte: string; compteResume: string
  retour: string
  couleurAccent: string; tailleTexte: string; styleInterface: string
  accents: Record<AccentId, string>; tailles: Record<TailleTexte, string>; styles: Record<StyleInterface, string>
  apercuTitre: string; apercuInfo: string; apercuBouton: string; apparenceAide: string
  langueAide: string; nomsLangues: Record<Langue, string>
  modification: string; modifications: string
  annuler: string; verifier: string; verifierTitre: string; verifierTitrePluriel: string; rienEnregistre: string
  active: string; desactive: string; enregistrer: string; enregistrement: string; enregistres: string; erreur: string
}

export type NotifReglage = { cle: string; libelle: string; desc: string }
export type PatchReglages = { langue?: Langue; notifs?: Record<string, boolean>; apparence?: Apparence }

type PageId = 'apparence' | 'langue' | 'notifications' | 'confidentialite' | 'securite' | 'assistant' | 'accessibilite' | 'compte'

function abonnerLarge(rappel: () => void) {
  const mq = window.matchMedia('(min-width: 900px)')
  mq.addEventListener('change', rappel)
  return () => mq.removeEventListener('change', rappel)
}

const NOMS_NATIFS: Record<Langue, string> = { fr: 'Français', en: 'English', es: 'Español', pt: 'Português', ht: 'Kreyòl ayisyen' }
const ORDRE_LANGUES: Langue[] = ['fr', 'en', 'es', 'pt', 'ht']

// ── Icônes (traits, comme le reste de l'app) ──
const TRACES: Record<string, ReactNode> = {
  lune: <path d="M20 14.5A8 8 0 0 1 9.5 4a8 8 0 1 0 10.5 10.5z" />,
  soleil: <><circle cx="12" cy="12" r="4" /><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4" /></>,
  palette: <><path d="M12 3a9 9 0 1 0 0 18c1.1 0 1.6-.9 1.2-1.8-.5-1-.1-2.2 1.2-2.2H17a4 4 0 0 0 4-4c0-5.5-4-10-9-10z" /><circle cx="7.5" cy="11" r="1" /><circle cx="10" cy="7" r="1" /><circle cx="15" cy="7.5" r="1" /></>,
  globe: <><circle cx="12" cy="12" r="9" /><path d="M3 12h18M12 3a14 14 0 0 1 0 18M12 3a14 14 0 0 0 0 18" /></>,
  cloche: <><path d="M6 16V11a6 6 0 1 1 12 0v5l1.5 2h-15z" /><path d="M10 20a2 2 0 0 0 4 0" /></>,
  cadenas: <><rect x="5" y="11" width="14" height="9" rx="2" /><path d="M8 11V8a4 4 0 0 1 8 0v3" /></>,
  bouclier: <path d="M12 3l7 3v6c0 4.5-3 7.7-7 9-4-1.3-7-4.5-7-9V6z" />,
  etoile: <path d="M12 3l1.8 4.6L18.5 9l-4.7 1.4L12 15l-1.8-4.6L5.5 9l4.7-1.4z" />,
  access: <><circle cx="12" cy="4.5" r="1.8" /><path d="M5 8.5l7 1.5 7-1.5M12 10v5l-3 6M12 15l3 6" /></>,
  horloge: <><circle cx="12" cy="12" r="9" /><path d="M12 7v5l3 2" /></>,
  user: <><circle cx="12" cy="8" r="4" /><path d="M4 21a8 8 0 0 1 16 0" /></>,
  chev: <path d="M9 6l6 6-6 6" />,
  retour: <path d="M15 6l-6 6 6 6" />,
  coche: <path d="M5 12.5l4.5 4.5L19 7.5" />,
}
function Ic({ n, taille = 18, epaisseur = 1.9 }: { n: string; taille?: number; epaisseur?: number }) {
  return (
    <svg width={taille} height={taille} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={epaisseur}
      strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" style={{ flex: 'none' }}>{TRACES[n]}</svg>
  )
}

const CSS = `
.rg{position:relative}
.rg-titre{font-size:calc(28px * var(--lb-echelle,1));font-weight:800;letter-spacing:-.02em;margin:0;color:var(--lb-texte)}
.rg-sous{color:var(--lb-doux);font-size:calc(13px * var(--lb-echelle,1));margin:2px 0 16px}
.rg-section{font-size:calc(11px * var(--lb-echelle,1));font-weight:800;letter-spacing:.09em;text-transform:uppercase;color:var(--lb-doux);margin:18px 6px 8px;display:flex;justify-content:space-between;gap:8px}
.rg-section em{font-style:normal;color:var(--lb-accent);letter-spacing:0;text-transform:none;font-size:calc(12px * var(--lb-echelle,1))}
.rg-groupe{background:var(--lb-surface);border-radius:calc(16px * var(--lb-rayon,1));box-shadow:0 0 0 1px var(--lb-bord);overflow:hidden}
.rg-rang{display:flex;align-items:center;gap:12px;padding:13px 14px;border:none;border-top:1px solid var(--lb-bord);background:none;width:100%;text-align:left;color:var(--lb-texte);font:inherit;cursor:pointer;min-height:56px}
.rg-groupe>.rg-rang:first-child{border-top:none}
.rg-rang:hover{background:color-mix(in srgb,var(--lb-accent) 5%,transparent)}
.rg-rang.actif{background:color-mix(in srgb,var(--lb-accent) 12%,transparent)}
.rg-rang:focus-visible{outline:2px solid var(--lb-accent);outline-offset:-2px}
.rg-ic{width:34px;height:34px;border-radius:calc(9px * var(--lb-rayon,1));background:color-mix(in srgb,var(--lb-accent) 13%,var(--lb-surface));color:var(--lb-accent);display:grid;place-items:center;flex:none}
.rg-txt{flex:1;min-width:0}
.rg-txt b{display:block;font-weight:650;font-size:calc(14.5px * var(--lb-echelle,1))}
.rg-txt span{display:block;font-size:calc(12px * var(--lb-echelle,1));color:var(--lb-doux);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.rg-chev{color:var(--lb-doux);flex:none}
.rg-inter{width:50px;height:30px;border-radius:calc(15px * var(--lb-rayon, 1));background:#D8CDBD;position:relative;flex:none;border:none;cursor:pointer;padding:0;transition:background-color var(--mvt-rapide) var(--mvt-courbe)}
html.lb-sombre .rg-inter{background:#4A3D33}
.rg-inter::after{content:"";position:absolute;top:3px;left:3px;width:24px;height:24px;border-radius:50%;background:var(--lb-surface, #fff);box-shadow:0 1px 3px rgba(0,0,0,.25);transition:left var(--mvt-rapide) var(--mvt-courbe)}
.rg-inter[aria-checked="true"],html.lb-sombre .rg-inter[aria-checked="true"]{background:var(--lb-accent)}
.rg-inter[aria-checked="true"]::after{left:23px}
.rg-entete{display:flex;align-items:center;gap:10px;margin:0 0 14px;min-height:40px}
.rg-entete h2{font-size:calc(19px * var(--lb-echelle,1));font-weight:800;margin:0;flex:1;color:var(--lb-texte)}
.rg-retour{width:40px;height:40px;border-radius:50%;border:none;background:var(--lb-surface);color:var(--lb-texte);display:grid;place-items:center;cursor:pointer;box-shadow:0 0 0 1px var(--lb-bord);flex:none}
.rg-apercu{background:var(--lb-surface);border-radius:calc(16px * var(--lb-rayon,1));box-shadow:0 0 0 1px var(--lb-bord);padding:14px;display:flex;gap:12px;align-items:center}
.rg-apercu-img{width:58px;height:58px;border-radius:calc(11px * var(--lb-rayon,1));background:linear-gradient(135deg,#d9a77a,#8C5A40);flex:none}
.rg-apercu b{display:block;font-size:calc(15px * var(--lb-echelle,1))}
.rg-apercu span{display:block;font-size:calc(12px * var(--lb-echelle,1));color:var(--lb-doux)}
.rg-apercu i{font-style:normal;margin-top:8px;display:inline-block;background:var(--lb-accent);color:#fff;font-weight:700;font-size:calc(12px * var(--lb-echelle,1));border-radius:calc(10px * var(--lb-rayon,1));padding:6px 12px}
.rg-pastilles{display:flex;justify-content:space-between;gap:8px;padding:14px}
.rg-pas{width:46px;height:46px;border-radius:50%;border:none;cursor:pointer;position:relative;flex:none}
.rg-pas[aria-checked="true"]{box-shadow:0 0 0 3px var(--lb-surface),0 0 0 5px var(--c)}
.rg-pas[aria-checked="true"]::after{content:"";position:absolute;left:50%;top:50%;width:12px;height:12px;margin:-6px;border-radius:50%;background:var(--lb-surface, #fff)}
.rg-choix{display:grid;gap:8px;padding:10px}
.rg-choix button{border:1px solid var(--lb-bord);background:var(--lb-fond);color:var(--lb-texte);border-radius:calc(11px * var(--lb-rayon,1));cursor:pointer;font-weight:700;padding:12px 0;font-family:inherit;min-height:48px}
.rg-choix button[aria-checked="true"]{border-color:var(--lb-accent);background:color-mix(in srgb,var(--lb-accent) 12%,var(--lb-surface));color:var(--lb-accent);box-shadow:0 0 0 1px var(--lb-accent)}
.rg-styles button{display:flex;flex-direction:column;align-items:center;gap:8px;font-size:calc(13px * var(--lb-echelle,1));padding:14px 0 10px}
.rg-styles i{display:block;width:58px;height:26px;background:var(--lb-accent)}
.rg-aide{font-size:calc(12px * var(--lb-echelle,1));color:var(--lb-doux);margin:8px 6px 0;line-height:1.45}
.rg-code{width:38px;height:38px;border-radius:50%;background:var(--lb-fond);box-shadow:0 0 0 1px var(--lb-bord);display:grid;place-items:center;font-size:calc(11px * var(--lb-echelle,1));font-weight:800;color:var(--lb-doux);flex:none}
.rg-rang[aria-checked="true"] .rg-code{background:color-mix(in srgb,var(--lb-accent) 13%,var(--lb-surface));color:var(--lb-accent);box-shadow:0 0 0 1px var(--lb-accent)}
.rg-coche{width:24px;height:24px;border-radius:50%;background:var(--lb-accent);color:#fff;display:grid;place-items:center;flex:none}
.rg-page{display:flex;flex-direction:column;gap:16px}
.rg-barre{position:fixed;left:12px;right:12px;bottom:calc(72px + env(safe-area-inset-bottom));z-index:997;max-width:520px;margin:0 auto;background:var(--lb-texte);color:var(--lb-fond);border-radius:calc(14px * var(--lb-rayon,1));padding:8px 8px 8px 16px;display:flex;align-items:center;gap:8px;box-shadow:0 10px 30px rgba(26,20,16,.28)}
.rg-barre .pt{width:8px;height:8px;border-radius:50%;background:var(--lb-accent);flex:none}
.rg-barre .n{flex:1;font-weight:700;white-space:nowrap;font-size:calc(14px * var(--lb-echelle,1))}
.rg-barre button{border:none;cursor:pointer;font:inherit;font-weight:700;white-space:nowrap;border-radius:calc(10px * var(--lb-rayon,1));padding:10px 14px;min-height:44px;font-size:calc(13px * var(--lb-echelle,1))}
.rg-barre .ann{background:none;color:inherit;opacity:.8}
.rg-barre .ver{background:var(--lb-accent);color:#fff}
.rg-voile{position:fixed;inset:0;z-index:1000;background:rgba(26,20,16,.45);display:flex;align-items:flex-end;justify-content:center}
.rg-feuille{width:100%;max-width:520px;background:var(--lb-surface);color:var(--lb-texte);border-radius:calc(20px * var(--lb-rayon,1)) calc(20px * var(--lb-rayon,1)) 0 0;padding:10px 18px calc(22px + env(safe-area-inset-bottom))}
.rg-poignee{width:40px;height:5px;border-radius:calc(3px * var(--lb-rayon, 1));background:var(--lb-bord);margin:0 auto 14px}
.rg-feuille h3{font-size:calc(18px * var(--lb-echelle,1));margin:0 0 4px}
.rg-feuille p{color:var(--lb-doux);font-size:calc(13px * var(--lb-echelle,1));margin:0 0 12px}
.rg-chg{display:flex;align-items:center;gap:8px;padding:10px 0;border-top:1px solid var(--lb-bord);font-size:calc(13.5px * var(--lb-echelle,1))}
.rg-chg .lib{flex:1;color:var(--lb-doux);min-width:0}
.rg-chg .av{text-decoration:line-through;color:var(--lb-doux)}
.rg-chg .ap{font-weight:800}
.rg-act{display:flex;gap:10px;margin-top:14px}
.rg-act button{flex:1;border:none;border-radius:calc(12px * var(--lb-rayon,1));padding:13px;font:inherit;font-weight:800;cursor:pointer;min-height:48px}
.rg-act .ret{background:var(--lb-fond);color:var(--lb-texte);box-shadow:0 0 0 1px var(--lb-bord)}
.rg-act .enr{background:var(--lb-accent);color:#fff}
.rg-toast{position:fixed;left:50%;bottom:calc(84px + env(safe-area-inset-bottom));transform:translateX(-50%);z-index:997;background:var(--lb-texte);color:var(--lb-fond);padding:10px 16px;border-radius:999px;font-weight:700;font-size:calc(13px * var(--lb-echelle,1));white-space:nowrap}
.rg-liste{max-width:560px}
.rg .pf-reglages{display:flex;flex-direction:column;gap:16px}
@media (min-width:900px){
  .rg{display:grid;grid-template-columns:330px minmax(0,1fr);gap:32px;align-items:start}
  .rg-liste{position:sticky;top:76px}
  .rg-entete .rg-retour{display:none}
  .rg-entete h2{font-size:calc(24px * var(--lb-echelle,1))}
  .rg-barre{left:auto;right:28px;margin:0;width:440px}
  .rg-voile{align-items:center}
  .rg-feuille{border-radius:calc(20px * var(--lb-rayon,1))}
}
`

export default function EcranReglages({ t, tAppareil, langue, notifs, notifsBase, pages, enregistrerServeur }: {
  t: TexteReglages
  tAppareil: TexteReglagesAppareil
  langue: Langue
  notifs: NotifReglage[]
  notifsBase: Record<string, boolean>
  pages: { compte: ReactNode; securite: ReactNode; confidentialite: ReactNode; notificationsSuite: ReactNode }
  enregistrerServeur: (patch: PatchReglages) => Promise<boolean>
}) {
  // Une notification sociale ou les compteurs du profil (#social) mènent droit au bloc social de Confidentialité
  const [versSocial] = useState(() => window.location.hash === '#social')
  const [page, setPage] = useState<PageId | null>(versSocial ? 'confidentialite' : null)
  useEffect(() => {
    if (!versSocial) return
    const attente = setTimeout(() => document.getElementById('profil-social')?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 350)
    return () => clearTimeout(attente)
  }, [versSocial])
  const large = useSyncExternalStore(abonnerLarge, () => window.matchMedia('(min-width: 900px)').matches, () => false)
  // Valeurs enregistrées (base) et valeurs à l'écran (courantes). L'écran ne s'affiche que dans le navigateur.
  const [apparenceBase, setApparenceBase] = useState<Apparence>(lireApparence)
  const [apparence, setApparence] = useState<Apparence>(apparenceBase)
  const [appareilBase, setAppareilBase] = useState<PreferencesAppareil>(lirePreferencesAppareil)
  const [appareil, setAppareil] = useState<PreferencesAppareil>(appareilBase)
  const [langueModif, setLangueModif] = useState<Langue | null>(null)
  const langueChoisie = langueModif ?? langue
  const [notifsModif, setNotifsModif] = useState<Record<string, boolean>>({})
  const [verif, setVerif] = useState(false)
  const [etat, setEtat] = useState<'' | 'enregistrement' | 'ok' | 'erreur'>('')

  // Aperçu en direct ; en quittant l'écran sans enregistrer, l'aperçu est retiré
  useEffect(() => { appliquerApparence(apparence) }, [apparence])
  useEffect(() => () => appliquerApparence(lireApparence()), [])

  const pageAffichee: PageId | null = page ?? (large ? 'apparence' : null)

  const montre = useCallback((cle: string, v: Apparence | Langue | boolean | string): string => {
    if (cle === 'sombre' || cle.startsWith('appareil.') || cle.startsWith('notif.')) return v ? t.active : t.desactive
    if (cle === 'accent') return t.accents[v as AccentId]
    if (cle === 'taille') return t.tailles[v as TailleTexte]
    if (cle === 'style') return t.styles[v as StyleInterface]
    if (cle === 'langue') return NOMS_NATIFS[v as Langue]
    return String(v)
  }, [t])

  // Liste des changements : clé, libellé, avant, après
  const changements = useMemo(() => {
    const l: { cle: string; libelle: string; avant: string; apres: string }[] = []
    {
      if (estSombre(apparence) !== estSombre(apparenceBase)) l.push({ cle: 'sombre', libelle: t.modeSombre, avant: montre('sombre', estSombre(apparenceBase)), apres: montre('sombre', estSombre(apparence)) })
      if (apparence.accent !== apparenceBase.accent) l.push({ cle: 'accent', libelle: t.couleurAccent, avant: montre('accent', apparenceBase.accent), apres: montre('accent', apparence.accent) })
      if (apparence.taille !== apparenceBase.taille) l.push({ cle: 'taille', libelle: t.tailleTexte, avant: montre('taille', apparenceBase.taille), apres: montre('taille', apparence.taille) })
      if (apparence.style !== apparenceBase.style) l.push({ cle: 'style', libelle: t.styleInterface, avant: montre('style', apparenceBase.style), apres: montre('style', apparence.style) })
    }
    if (langueChoisie !== langue) l.push({ cle: 'langue', libelle: t.langue, avant: montre('langue', langue), apres: montre('langue', langueChoisie) })
    {
      const libs: Record<keyof PreferencesAppareil, string> = { messagesSpontanes: tAppareil.messagesSpontanes, sonMessages: tAppareil.sonMessages, reduireAnimations: tAppareil.reduireAnimations, horloge: tAppareil.horloge }
      ;(Object.keys(libs) as (keyof PreferencesAppareil)[]).forEach(k => {
        if (appareil[k] !== appareilBase[k]) l.push({ cle: `appareil.${k}`, libelle: libs[k], avant: montre('appareil.', appareilBase[k]), apres: montre('appareil.', appareil[k]) })
      })
    }
    notifs.forEach(n => {
      if (n.cle in notifsModif && notifsModif[n.cle] !== notifsBase[n.cle]) l.push({ cle: `notif.${n.cle}`, libelle: n.libelle, avant: montre('notif.', notifsBase[n.cle]), apres: montre('notif.', notifsModif[n.cle]) })
    })
    return l
  }, [apparence, apparenceBase, langueChoisie, langue, appareil, appareilBase, notifs, notifsModif, notifsBase, t, tAppareil, montre])

  // Tant que la barre est visible, le bouton flottant du guide se retire (il la couvrirait)
  const enAttente = changements.length > 0
  useEffect(() => {
    document.documentElement.classList.toggle('lb-modifs-en-attente', enAttente)
    return () => document.documentElement.classList.remove('lb-modifs-en-attente')
  }, [enAttente])

  const n = changements.length
  const nTexte = (n > 1 ? t.modifications : t.modification).replace('{n}', String(n))
  const sombre = estSombre(apparence)
  const notifValeur = (cle: string) => (cle in notifsModif ? notifsModif[cle] : !!notifsBase[cle])

  const annuler = () => {
    setApparence(apparenceBase); setAppareil(appareilBase); setLangueModif(null); setNotifsModif({}); setVerif(false); setEtat('')
  }

  const enregistrer = async () => {
    setEtat('enregistrement')
    const cles = new Set(changements.map(c => c.cle))
    // Le mode sombre devient un choix explicite dès qu'il a été changé ; sinon il continue de suivre le téléphone
    const aGarder: Apparence = { ...apparence, sombre: cles.has('sombre') ? sombre : apparenceBase.sombre }
    const apparenceChangee = ['sombre', 'accent', 'taille', 'style'].some(k => cles.has(k))
    const notifsChangees = Object.fromEntries(notifs.filter(x => cles.has(`notif.${x.cle}`)).map(x => [x.cle, notifsModif[x.cle]]))
    if (apparenceChangee) { enregistrerApparence(aGarder); setApparenceBase(aGarder); setApparence(aGarder) }
    if ([...cles].some(c => c.startsWith('appareil.'))) setAppareilBase(enregistrerPreferencesAppareil(appareil))
    const ok = await enregistrerServeur({
      ...(cles.has('langue') ? { langue: langueChoisie } : {}),
      ...(Object.keys(notifsChangees).length ? { notifs: notifsChangees } : {}),
      ...(apparenceChangee ? { apparence: aGarder } : {}),
    })
    if (ok) { setNotifsModif({}); setLangueModif(null); setVerif(false); setEtat('ok'); setTimeout(() => setEtat(e => (e === 'ok' ? '' : e)), 2200) }
    else setEtat('erreur')
  }

  const rang = (id: PageId, ic: string, titre: string, resume: string) => (
    <button type="button" className={`rg-rang${large && pageAffichee === id ? ' actif' : ''}`} aria-current={large && pageAffichee === id ? 'page' : undefined}
      onClick={() => { setPage(id); if (!large) window.scrollTo({ top: 0 }) }}>
      <span className="rg-ic"><Ic n={ic} /></span>
      <span className="rg-txt"><b>{titre}</b><span>{resume}</span></span>
      <span className="rg-chev"><Ic n="chev" /></span>
    </button>
  )

  const accueil = (
    <div className="rg-liste">
      <h1 className="rg-titre">{t.titre}</h1>
      <p className="rg-sous">{t.sousTitre}</p>
      <div className="rg-groupe">
        <div className="rg-rang" style={{ cursor: 'default' }}>
          <span className="rg-ic"><Ic n={sombre ? 'lune' : 'soleil'} /></span>
          <span className="rg-txt"><b id="rg-sombre">{t.modeSombre}</b><span>{sombre ? t.modeSombreOn : t.modeSombreOff}</span></span>
          <button type="button" role="switch" className="rg-inter" aria-checked={sombre} aria-labelledby="rg-sombre"
            onClick={() => setApparence({ ...apparence, sombre: !sombre })} />
        </div>
      </div>
      <div className="rg-section">{t.sectionPerso}</div>
      <div className="rg-groupe">
        {rang('apparence', 'palette', t.apparence, `${t.accents[apparence.accent]} · ${t.tailles[apparence.taille]} · ${t.styles[apparence.style]}`)}
        {rang('langue', 'globe', t.langue, NOMS_NATIFS[langueChoisie])}
      </div>
      <div className="rg-section">{t.sectionAlertes}</div>
      <div className="rg-groupe">{rang('notifications', 'cloche', t.notifications, t.notificationsResume)}</div>
      <div className="rg-section">{t.sectionConfSecu}</div>
      <div className="rg-groupe">
        {rang('confidentialite', 'cadenas', t.confidentialite, t.confidentialiteResume)}
        {rang('securite', 'bouclier', t.securite, t.securiteResume)}
      </div>
      <div className="rg-section">{t.sectionAppareil}</div>
      <div className="rg-groupe">
        {rang('assistant', 'etoile', t.assistant, `${appareil.messagesSpontanes ? t.messagesSpontanesOn : t.messagesSpontanesOff} · ${appareil.sonMessages ? t.sonOn : t.sonOff}`)}
        {rang('accessibilite', 'access', t.accessibilite, appareil.reduireAnimations ? t.animReduites : t.animNormales)}
        <div className="rg-rang" style={{ cursor: 'default' }}>
          <span className="rg-ic"><Ic n="horloge" /></span>
          <span className="rg-txt"><b id="rg-horloge">{tAppareil.horloge}</b><span>{tAppareil.horlogeTexte}</span></span>
          <button type="button" role="switch" className="rg-inter" aria-checked={appareil.horloge} aria-labelledby="rg-horloge"
            onClick={() => setAppareil({ ...appareil, horloge: !appareil.horloge })} />
        </div>
      </div>
      <div className="rg-section">{t.sectionCompte}</div>
      <div className="rg-groupe">{rang('compte', 'user', t.compte, t.compteResume)}</div>
    </div>
  )

  const titres: Record<PageId, string> = {
    apparence: t.apparence, langue: t.langue, notifications: t.notifications, confidentialite: t.confidentialite,
    securite: t.securite, assistant: t.assistant, accessibilite: t.accessibilite, compte: t.compte,
  }

  const contenuPage = (id: PageId): ReactNode => {
    switch (id) {
      case 'apparence': return (
        <>
          <div className="rg-apercu" aria-hidden="true">
            <div className="rg-apercu-img" />
            <div><b>{t.apercuTitre}</b><span>{t.apercuInfo}</span><i>{t.apercuBouton}</i></div>
          </div>
          <div>
            <div className="rg-section" id="rg-accent">{t.couleurAccent}<em>{t.accents[apparence.accent]}</em></div>
            <div className="rg-groupe"><div className="rg-pastilles" role="radiogroup" aria-labelledby="rg-accent">
              {ACCENTS.map(a => (
                <button key={a.id} type="button" role="radio" aria-checked={apparence.accent === a.id} aria-label={t.accents[a.id]} title={t.accents[a.id]}
                  className="rg-pas" style={{ background: a.couleur, ['--c' as string]: a.couleur } as React.CSSProperties}
                  onClick={() => setApparence({ ...apparence, accent: a.id })} />
              ))}
            </div></div>
          </div>
          <div>
            <div className="rg-section" id="rg-taille">{t.tailleTexte}<em>{t.tailles[apparence.taille]}</em></div>
            <div className="rg-groupe"><div className="rg-choix" role="radiogroup" aria-labelledby="rg-taille" style={{ gridTemplateColumns: 'repeat(4,1fr)' }}>
              {TAILLES.map(x => (
                <button key={x.id} type="button" role="radio" aria-checked={apparence.taille === x.id} aria-label={t.tailles[x.id]}
                  style={{ fontSize: x.apercu }} onClick={() => setApparence({ ...apparence, taille: x.id })}>Aa</button>
              ))}
            </div></div>
          </div>
          <div>
            <div className="rg-section" id="rg-style">{t.styleInterface}<em>{t.styles[apparence.style]}</em></div>
            <div className="rg-groupe"><div className="rg-choix rg-styles" role="radiogroup" aria-labelledby="rg-style" style={{ gridTemplateColumns: 'repeat(3,1fr)' }}>
              {STYLES.map(x => (
                <button key={x.id} type="button" role="radio" aria-checked={apparence.style === x.id} onClick={() => setApparence({ ...apparence, style: x.id })}>
                  <i style={{ borderRadius: x.apercu }} />{t.styles[x.id]}
                </button>
              ))}
            </div></div>
            <p className="rg-aide">{t.apparenceAide}</p>
          </div>
        </>
      )
      case 'langue': return (
        <div>
          <div className="rg-groupe" role="radiogroup" aria-label={t.langue}>
            {ORDRE_LANGUES.map(l => (
              <button key={l} type="button" role="radio" aria-checked={langueChoisie === l} className="rg-rang" lang={l}
                onClick={() => setLangueModif(l === langue ? null : l)}>
                <span className="rg-code">{l.toUpperCase()}</span>
                <span className="rg-txt"><b>{NOMS_NATIFS[l]}</b><span>{t.nomsLangues[l]}</span></span>
                {langueChoisie === l && <span className="rg-coche"><Ic n="coche" taille={14} epaisseur={2.6} /></span>}
              </button>
            ))}
          </div>
          <p className="rg-aide">{t.langueAide}</p>
        </div>
      )
      case 'notifications': return (
        <>
          <div>
            <p className="rg-aide" style={{ margin: '0 6px 10px' }}>{t.notificationsAide}</p>
            <div className="rg-groupe">
              {notifs.map(x => (
                <div key={x.cle} className="rg-rang" style={{ cursor: 'default', alignItems: 'flex-start' }}>
                  <span className="rg-txt"><b id={`rg-n-${x.cle}`}>{x.libelle}</b><span style={{ whiteSpace: 'normal' }}>{x.desc}</span></span>
                  <button type="button" role="switch" className="rg-inter" aria-checked={notifValeur(x.cle)} aria-labelledby={`rg-n-${x.cle}`}
                    onClick={() => setNotifsModif(m => ({ ...m, [x.cle]: !notifValeur(x.cle) }))} />
                </div>
              ))}
            </div>
          </div>
          {pages.notificationsSuite}
        </>
      )
      case 'assistant':
      case 'accessibilite': return (
        <ReglagesAppareil t={tAppareil} section={id} valeurs={appareil} onChange={(cle, v) => setAppareil({ ...appareil, [cle]: v })} />
      )
      case 'confidentialite': return pages.confidentialite
      case 'securite': return pages.securite
      case 'compte': return pages.compte
    }
  }

  return (
    <div className="rg">
      <style>{CSS}</style>
      {(large || pageAffichee === null) && accueil}
      {pageAffichee !== null && (
        <section className="rg-page" aria-labelledby="rg-page-titre">
          <div className="rg-entete">
            <button type="button" className="rg-retour" aria-label={t.retour} onClick={() => setPage(null)}><Ic n="retour" /></button>
            <h2 id="rg-page-titre">{titres[pageAffichee]}</h2>
          </div>
          {contenuPage(pageAffichee)}
        </section>
      )}

      {n > 0 && !verif && (
        <div className="rg-barre" role="status">
          <span className="pt" aria-hidden="true" />
          <span className="n">{nTexte}</span>
          <button type="button" className="ann" onClick={annuler}>{t.annuler}</button>
          <button type="button" className="ver" onClick={() => { setVerif(true); setEtat('') }}>{t.verifier}</button>
        </div>
      )}

      {verif && n > 0 && (
        <div className="rg-voile" onClick={e => { if (e.target === e.currentTarget) setVerif(false) }}>
          <div className="rg-feuille" role="dialog" aria-modal="true" aria-labelledby="rg-verif-titre">
            <div className="rg-poignee" aria-hidden="true" />
            <h3 id="rg-verif-titre">{(n > 1 ? t.verifierTitrePluriel : t.verifierTitre).replace('{n}', String(n))}</h3>
            <p>{etat === 'erreur' ? t.erreur : t.rienEnregistre}</p>
            {changements.map(c => (
              <div key={c.cle} className="rg-chg">
                <span className="lib">{c.libelle}</span>
                <span className="av">{c.avant}</span>
                <span aria-hidden="true" style={{ color: 'var(--lb-doux)' }}><Ic n="chev" taille={14} /></span>
                <span className="ap">{c.apres}</span>
              </div>
            ))}
            <div className="rg-act">
              <button type="button" className="ret" onClick={() => setVerif(false)}>{t.retour}</button>
              <button type="button" className="enr" onClick={enregistrer} disabled={etat === 'enregistrement'}>
                {etat === 'enregistrement' ? t.enregistrement : t.enregistrer}
              </button>
            </div>
          </div>
        </div>
      )}

      {etat === 'ok' && <div className="rg-toast" role="status">{t.enregistres}</div>}
    </div>
  )
}
