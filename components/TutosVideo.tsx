'use client'

import { useState } from 'react'

// Tutoriels vidéo LOTBO (Shorts YouTube, format 9:16).
// Un tuto sans youtubeId n'est pas affiché ; la section entière disparaît s'il n'y en a aucun.
export type Tuto = {
  numero: number
  titre: string
  duree: string
  youtubeId: string
}

export const TUTOS: Tuto[] = [
  { numero: 1, titre: 'Trouver un événement', duree: '0:45', youtubeId: '' },
  { numero: 2, titre: 'Chercher une ville et filtrer', duree: '0:44', youtubeId: '' },
  { numero: 3, titre: 'Publier avec Scan & Publie', duree: '0:25', youtubeId: '' },
  { numero: 4, titre: '« Je serai là » et calendrier', duree: '0:24', youtubeId: '' },
  { numero: 5, titre: 'Kreyòl et mode sombre', duree: '0:31', youtubeId: '' },
  { numero: 6, titre: 'Ansanm et le classement', duree: '0:30', youtubeId: '' },
]

export const TUTOS_EN_LIGNE: Tuto[] = TUTOS.filter(t => t.youtubeId !== '')

function Lecteur({ tuto }: { tuto: Tuto }) {
  const [actif, setActif] = useState(false)

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
      <div style={{
        position: 'relative', width: '100%', aspectRatio: '9 / 16',
        borderRadius: 'calc(14px * var(--lb-rayon, 1))', overflow: 'hidden',
        background: '#1A1410', border: '1px solid #2a2a2a',
      }}>
        {actif ? (
          <iframe
            src={`https://www.youtube-nocookie.com/embed/${tuto.youtubeId}?autoplay=1&rel=0&playsinline=1`}
            title={`Tuto ${tuto.numero} : ${tuto.titre}`}
            allow="autoplay; encrypted-media; picture-in-picture; fullscreen"
            allowFullScreen
            style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', border: 0 }}
          />
        ) : (
          <button
            type="button"
            onClick={() => setActif(true)}
            aria-label={`Lire le tuto ${tuto.numero} : ${tuto.titre}`}
            style={{
              position: 'absolute', inset: 0, width: '100%', height: '100%',
              padding: 0, border: 0, cursor: 'pointer', background: '#1A1410',
            }}
          >
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={`https://i.ytimg.com/vi/${tuto.youtubeId}/oar2.jpg`}
              onError={e => { e.currentTarget.src = `https://i.ytimg.com/vi/${tuto.youtubeId}/hqdefault.jpg` }}
              alt=""
              loading="lazy"
              style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', objectFit: 'cover' }}
            />
            <span aria-hidden="true" style={{
              position: 'absolute', left: '50%', top: '50%', transform: 'translate(-50%, -50%)',
              width: 56, height: 56, borderRadius: 999, background: 'var(--lb-accent, #C8431A)',
              display: 'flex', alignItems: 'center', justifyContent: 'center',
              boxShadow: '0 6px 20px rgba(0,0,0,0.35)',
            }}>
              <svg width="22" height="22" viewBox="0 0 24 24" fill="#F7F2E8"><path d="M8 5v14l11-7z" /></svg>
            </span>
            <span style={{
              position: 'absolute', right: 8, bottom: 8, background: 'rgba(26,20,16,0.85)',
              color: '#F7F2E8', borderRadius: 6, padding: '2px 6px',
              fontSize: 'calc(11px * var(--lb-echelle, 1))', fontWeight: 600,
            }}>
              {tuto.duree}
            </span>
          </button>
        )}
      </div>
      <p style={{ color: '#E8E0D0', fontSize: 'calc(13px * var(--lb-echelle, 1))', fontWeight: 600, lineHeight: 1.35, margin: 0 }}>
        <span style={{ color: 'var(--lb-accent, #C8431A)' }}>Tuto {tuto.numero}</span> · {tuto.titre}
      </p>
    </div>
  )
}

export default function TutosVideo() {
  if (TUTOS_EN_LIGNE.length === 0) return null

  return (
    <div style={{
      display: 'grid', gap: 16,
      gridTemplateColumns: 'repeat(auto-fill, minmax(150px, 1fr))',
    }}>
      {TUTOS_EN_LIGNE.map(t => <Lecteur key={t.numero} tuto={t} />)}
    </div>
  )
}
