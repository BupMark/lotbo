'use client'

import { useEffect, useState } from 'react'

// Écran de chargement : fond vagues LOTBO, le L se trace (barre verticale puis horizontale),
// le point bicolore du logomark apparaît en haut à droite et pulse, puis « lotbo ».
export default function Preloader() {
  const [visible, setVisible] = useState(true)
  const [fading, setFading]   = useState(false)

  useEffect(() => {
    let fin: ReturnType<typeof setTimeout> | undefined
    const timer = setTimeout(() => {
      setFading(true)
      fin = setTimeout(() => setVisible(false), 500)
    }, 1500)
    return () => { clearTimeout(timer); if (fin) clearTimeout(fin) }
  }, [])

  if (!visible) return null

  return (
    <>
      <style>{`
        .pl-L{position:relative;width:38px;height:50px}
        .pl-bv,.pl-bh{position:absolute;left:0;bottom:0;background:#1A1410;border-radius:calc(2px * var(--lb-rayon, 1))}
        .pl-bv{width:13px;height:50px;transform-origin:bottom;transform:scaleY(0);animation:pl-bv .35s cubic-bezier(.3,.7,.3,1) forwards}
        .pl-bh{width:37px;height:13px;transform-origin:left;transform:scaleX(0);animation:pl-bh .3s cubic-bezier(.3,.7,.3,1) .35s forwards}
        .pl-pt{position:absolute;top:-3px;right:-9px;width:15px;height:15px;border-radius:50%;
          background:radial-gradient(circle,#F2B233 0 38%,#D9481A 41% 100%);transform:scale(0);
          animation:pl-pt-in .3s ease-out .62s forwards, pl-pt-pulse 1.1s ease-out .95s infinite}
        .pl-mot{margin:0;font-family:var(--font-playfair),Georgia,serif;font-style:italic;font-weight:700;font-size:calc(26px * var(--lb-echelle, 1));
          letter-spacing:.03em;user-select:none;opacity:0;animation:pl-mot .35s ease-out .8s forwards}
        @keyframes pl-bv{to{transform:scaleY(1)}}
        @keyframes pl-bh{to{transform:scaleX(1)}}
        @keyframes pl-pt-in{0%{transform:scale(0)}70%{transform:scale(1.25)}100%{transform:scale(1)}}
        @keyframes pl-pt-pulse{0%{box-shadow:0 0 0 0 rgba(217,72,26,.5)}100%{box-shadow:0 0 0 10px rgba(217,72,26,0)}}
        @keyframes pl-mot{from{opacity:0;transform:translateY(4px)}to{opacity:1;transform:none}}
        @media (prefers-reduced-motion:reduce){
          .pl-bv,.pl-bh,.pl-pt,.pl-mot{animation:none;transform:none;opacity:1}
        }
      `}</style>
      <div
        aria-hidden="true"
        className="l-vagues"
        style={{
          position:       'fixed',
          inset:          0,
          zIndex:         9999,
          display:        'flex',
          flexDirection:  'column',
          alignItems:     'center',
          justifyContent: 'center',
          gap:            16,
          opacity:        fading ? 0 : 1,
          transition:     'opacity 0.5s ease',
          pointerEvents:  fading ? 'none' : 'auto',
        }}
      >
        <div className="pl-L">
          <div className="pl-bv" />
          <div className="pl-bh" />
          <div className="pl-pt" />
        </div>
        <p className="pl-mot">
          <span style={{ color: 'var(--lb-texte, #1A1410)' }}>lot</span>
          <span style={{ color: 'var(--lb-accent, #C8431A)' }}>bo</span>
        </p>
      </div>
    </>
  )
}
