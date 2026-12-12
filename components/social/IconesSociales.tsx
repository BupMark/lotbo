// N° 16 suite : icônes au trait (style des icônes de l'app), à la place des émojis sur la page membre.
// 24 × 24, trait 2 px, couleur héritée (currentColor).

export type NomIconeSociale =
  | 'abonnes' | 'bravo' | 'calendrier' | 'lieu' | 'coche' | 'plus' | 'plusActions' | 'trophee' | 'etoile'
  | 'chevron' | 'drapeau' | 'bloquer' | 'photo' | 'lien' | 'retour' | 'pousse' | 'billet'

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
