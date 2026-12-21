// Médaillon du badge « Premier à publier » (19 déc. 2026) : épingle 3D sur fond brique,
// pastille sombre avec le nombre de villes ouvertes par le membre.

import Icone3D from './Icone3D'

export default function MedailleVillesOuvertes({ nb, taille = 62, entoure = false }: { nb: number; taille?: number; entoure?: boolean }) {
  const pastille = Math.max(20, Math.round(taille * 0.38))
  return (
    <span style={{
      position: 'relative', width: taille, height: taille, borderRadius: '50%', flex: 'none',
      display: 'flex', alignItems: 'center', justifyContent: 'center',
      background: 'radial-gradient(circle at 30% 25%,var(--lb-puce, #FFE7C2) 0%,#E8865F 45%,var(--lb-accent, #C8431A) 100%)',
      boxShadow: entoure
        ? '0 0 0 3px #F7F2E8, 0 0 0 6px #C8431A, 0 6px 14px color-mix(in srgb, var(--lb-accent, #C8431A) 32%, transparent)'
        : 'inset 0 2px 0 rgba(255,255,255,.5), 0 6px 14px color-mix(in srgb, var(--lb-accent, #C8431A) 32%, transparent)',
    }}>
      <Icone3D nom="lieu" taille={Math.round(taille * 0.6)} />
      {nb > 0 && (
        <span aria-hidden="true" style={{
          position: 'absolute', right: -4, bottom: -4, minWidth: pastille, height: pastille, borderRadius: pastille / 2,
          background: '#1A1410', color: '#F7F2E8', border: '2px solid var(--lb-bord, #F7F2E8)', padding: '0 5px', boxSizing: 'border-box',
          display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: Math.max(11, Math.round(pastille * 0.5)), fontWeight: 800,
        }}>{nb}</span>
      )}
    </span>
  )
}
