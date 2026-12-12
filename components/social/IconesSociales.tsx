// N° 16 suite : icônes au trait (style des icônes de l'app), à la place des émojis sur la page membre.
// 24 × 24, trait 2 px, couleur héritée (currentColor).

export type NomIconeSociale =
  | 'abonnes' | 'bravo' | 'calendrier' | 'lieu' | 'coche' | 'plus' | 'plusActions' | 'trophee' | 'etoile'
  | 'chevron' | 'drapeau' | 'bloquer' | 'photo' | 'lien' | 'retour' | 'pousse' | 'billet'
  | 'crayon' | 'camera' | 'oeil' | 'partager' | 'whatsapp' | 'qr' | 'mail' | 'cadenas' | 'cloche' | 'cle'
  | 'gateau' | 'utilisateur' | 'reglages' | 'alerte' | 'horloge' | 'fermer' | 'envoyer' | 'grille' | 'cible' | 'orga' | 'loupe'

const TRACES: Record<NomIconeSociale, React.ReactNode> = {
  abonnes: <><circle cx="9" cy="8" r="3.5" /><path d="M2.5 20c.6-3.6 3.3-5.5 6.5-5.5s5.9 1.9 6.5 5.5" /><circle cx="17" cy="9" r="2.8" /><path d="M16.5 14.6c2.6.2 4.5 1.9 5 4.9" /></>,
  bravo: <><path d="M7 11.5V6.8a1.6 1.6 0 0 1 3.2 0V11" /><path d="M10.2 10V4.6a1.6 1.6 0 0 1 3.2 0V10" /><path d="M13.4 10V5.8a1.6 1.6 0 0 1 3.2 0v6.7" /><path d="M16.6 9.6a1.6 1.6 0 0 1 3.2 0v4.2a7 7 0 0 1-7 7h-.6a6 6 0 0 1-4.6-2.2L4.3 15a1.7 1.7 0 0 1 2.6-2.2L8 14" /><path d="M4 4.5 5.2 6M2.5 8.5h1.8M7 2.5l.3 1.8" /></>,
  calendrier: <><rect x="3.5" y="5" width="17" height="15.5" rx="2.5" /><path d="M3.5 10h17M8 3v4M16 3v4" /><path d="M8 14h.01M12 14h.01M16 14h.01M8 17.2h.01M12 17.2h.01" /></>,
  lieu: <><path d="M12 21s-6.5-5.6-6.5-11a6.5 6.5 0 0 1 13 0c0 5.4-6.5 11-6.5 11z" /><circle cx="12" cy="10" r="2.4" /></>,
  coche: <path d="m5 12.5 4.5 4.5L19 7.5" />,
  plus: <path d="M12 5v14M5 12h14" />,
  plusActions: <><circle cx="5.5" cy="12" r="1.2" /><circle cx="12" cy="12" r="1.2" /><circle cx="18.5" cy="12" r="1.2" /></>,
  trophee: <><path d="M8 4h8v5a4 4 0 0 1-8 0V4z" /><path d="M8 6H5a3 3 0 0 0 3 4M16 6h3a3 3 0 0 1-3 4" /><path d="M12 13v3.5M8.5 20h7M10 16.5h4l.5 3.5h-5z" /></>,
  etoile: <path d="m12 3.5 2.6 5.3 5.9.9-4.3 4.1 1 5.8L12 16.9l-5.2 2.7 1-5.8L3.5 9.7l5.9-.9z" />,
  chevron: <path d="m9.5 6 6 6-6 6" />,
  drapeau: <><path d="M5 21V4" /><path d="M5 4.5c4-2 7 2 11 0v8.5c-4 2-7-2-11 0" /></>,
  bloquer: <><circle cx="12" cy="12" r="8.5" /><path d="m6 6 12 12" /></>,
  photo: <><rect x="3" y="5" width="18" height="14" rx="2.5" /><circle cx="9" cy="10" r="1.8" /><path d="m21 15.5-4.5-4.5L7 20" /></>,
  lien: <><path d="M10 14a4.5 4.5 0 0 0 6.4 0l3-3a4.5 4.5 0 0 0-6.4-6.4l-1.2 1.2" /><path d="M14 10a4.5 4.5 0 0 0-6.4 0l-3 3a4.5 4.5 0 0 0 6.4 6.4l1.2-1.2" /></>,
  retour: <path d="m14.5 6-6 6 6 6" />,
  pousse: <><path d="M12 21v-8" /><path d="M12 13c0-4 2.5-7 7-7 0 4.5-3 7-7 7z" /><path d="M12 15.5c0-3-2-5.5-6-5.5 0 3.5 2.5 5.5 6 5.5z" /></>,
  crayon: <><path d="M4 20h4L19 9a2.8 2.8 0 0 0-4-4L4 16v4z" /><path d="m13.5 6.5 4 4" /></>,
  camera: <><path d="M4 8.5A1.5 1.5 0 0 1 5.5 7h2l1.5-2h6l1.5 2h2A1.5 1.5 0 0 1 20 8.5v9a1.5 1.5 0 0 1-1.5 1.5h-13A1.5 1.5 0 0 1 4 17.5z" /><circle cx="12" cy="12.5" r="3.3" /></>,
  oeil: <><path d="M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12z" /><circle cx="12" cy="12" r="2.8" /></>,
  partager: <><circle cx="18" cy="5.5" r="2.5" /><circle cx="6" cy="12" r="2.5" /><circle cx="18" cy="18.5" r="2.5" /><path d="m8.2 10.8 7.6-4.1M8.2 13.2l7.6 4.1" /></>,
  whatsapp: <><path d="M4 20l1.2-4A8 8 0 1 1 8 18.8z" /><path d="M9 9.2c0 3 2.6 5.8 5.8 5.8l1-1.3-1.8-1-.9.8a4 4 0 0 1-2.6-2.6l.8-.9-1-1.8z" /></>,
  qr: <><rect x="4" y="4" width="6" height="6" rx="1" /><rect x="14" y="4" width="6" height="6" rx="1" /><rect x="4" y="14" width="6" height="6" rx="1" /><path d="M14 14h2v2M20 14v.01M14 20h.01M17 17h3v3h-3z" /></>,
  mail: <><rect x="3" y="5.5" width="18" height="13" rx="2" /><path d="m3.5 7 8.5 6 8.5-6" /></>,
  cadenas: <><rect x="5" y="10.5" width="14" height="10" rx="2" /><path d="M8 10.5V8a4 4 0 0 1 8 0v2.5" /></>,
  cloche: <><path d="M6 16.5V11a6 6 0 0 1 12 0v5.5l1.5 1.5h-15z" /><path d="M10 20.5a2 2 0 0 0 4 0" /></>,
  cle: <><circle cx="8" cy="15" r="4" /><path d="m11 12 8.5-8.5M16.5 6.5l2 2M14.5 8.5l1.5 1.5" /></>,
  gateau: <><path d="M4 20.5h16v-7a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2z" /><path d="M4 15.5c1.3 1 2.7 1 4 0s2.7-1 4 0 2.7 1 4 0 2.7-1 4 0" /><path d="M12 11.5V8M12 5.5v.01" /></>,
  utilisateur: <><circle cx="12" cy="8" r="4" /><path d="M4.5 20.5c.8-4 3.8-6 7.5-6s6.7 2 7.5 6" /></>,
  reglages: <><path d="M4 7h9M17 7h3M4 17h3M11 17h9" /><circle cx="15" cy="7" r="2" /><circle cx="9" cy="17" r="2" /></>,
  alerte: <><path d="M12 4 2.8 19.5h18.4z" /><path d="M12 10v4.5M12 17.2v.01" /></>,
  horloge: <><circle cx="12" cy="12" r="8.5" /><path d="M12 7.5V12l3 2" /></>,
  fermer: <path d="M6 6l12 12M18 6 6 18" />,
  envoyer: <><path d="M20.5 3.5 10 14" /><path d="m20.5 3.5-6.5 17-4-6.5-6.5-4z" /></>,
  grille: <><rect x="4" y="4" width="7" height="7" rx="1.5" /><rect x="13" y="4" width="7" height="7" rx="1.5" /><rect x="4" y="13" width="7" height="7" rx="1.5" /><rect x="13" y="13" width="7" height="7" rx="1.5" /></>,
  cible: <><circle cx="12" cy="12" r="8.5" /><circle cx="12" cy="12" r="4.5" /><circle cx="12" cy="12" r="1" /></>,
  orga: <><path d="M4 20.5V9l8-5 8 5v11.5" /><path d="M9.5 20.5v-6h5v6" /></>,
  loupe: <><circle cx="11" cy="11" r="6.5" /><path d="m20 20-4.2-4.2" /></>,
  billet: <><path d="M3.5 8a2 2 0 0 0 0 4v4.5a1.5 1.5 0 0 0 1.5 1.5h14a1.5 1.5 0 0 0 1.5-1.5V12a2 2 0 0 1 0-4V5.5A1.5 1.5 0 0 0 19 4H5a1.5 1.5 0 0 0-1.5 1.5z" transform="translate(0 1)" /><path d="M14 5v14" strokeDasharray="2 2.2" /></>,
}

export function IconeSociale({ nom, taille = 20, epaisseur = 2, style }: { nom: NomIconeSociale; taille?: number; epaisseur?: number; style?: React.CSSProperties }) {
  return (
    <svg width={taille} height={taille} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={epaisseur}
      strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false" style={{ flex: 'none', ...style }}>
      {TRACES[nom]}
    </svg>
  )
}
