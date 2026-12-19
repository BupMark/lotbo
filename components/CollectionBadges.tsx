'use client'

// Collection de badges (onglet Badges du profil, kit visuel du 30 nov. 2026) :
// carte « Prochain badge » avec progression, médaillons obtenus (le dernier entouré), à venir en gris.

export interface BadgeCollection { id: string; emoji: string; label: string; seuil: number; desc?: string }

export default function CollectionBadges({ badges, nb, labelProchain, texteRestant, onChoisir, textes }: {
  badges: BadgeCollection[]
  nb: number
  labelProchain: string
  texteRestant: (n: number) => string
  onChoisir?: (b: BadgeCollection) => void
  textes: { aide: string; tousObtenus: string }
}) {
  const obtenus = badges.filter(b => nb >= b.seuil)
  const dernier = obtenus[obtenus.length - 1] ?? null
  const prochain = badges.find(b => nb < b.seuil) ?? null
  const seuilAvant = dernier?.seuil ?? 0
  const pct = prochain ? Math.max(4, Math.min(100, ((nb - seuilAvant) / Math.max(1, prochain.seuil - seuilAvant)) * 100)) : 100

  return (
    <div>
      <style>{`
        .cb-grille{display:grid;grid-template-columns:repeat(auto-fill,minmax(84px,1fr));gap:14px 6px}
        .cb-b{display:flex;flex-direction:column;align-items:center;gap:5px;background:none;border:none;padding:0;font:inherit;color:var(--lb-texte, #1A1410);text-align:center}
        .cb-b:disabled{cursor:default}
        .cb-m{width:62px;height:62px;border-radius:50%;display:flex;align-items:center;justify-content:center;font-size:calc(28px * var(--lb-echelle, 1));transition:transform .15s ease}
        .cb-on{background:radial-gradient(circle at 30% 25%,var(--lb-puce, #FFE7C2) 0%,#E8865F 45%,var(--lb-accent, #C8431A) 100%);box-shadow:inset 0 2px 0 rgba(255,255,255,.5),0 6px 14px color-mix(in srgb, var(--lb-accent, #C8431A) 32%, transparent);cursor:pointer}
        .cb-b:not(:disabled):hover .cb-m{transform:translateY(-2px) scale(1.04)}
        .cb-off{background:linear-gradient(180deg,var(--lb-puce, #EFE8DD),#E2D8C9);filter:grayscale(1);opacity:.5}
        .cb-dernier{box-shadow:0 0 0 3px var(--lb-bord, #F7F2E8),0 0 0 6px #C8431A,0 6px 14px color-mix(in srgb, var(--lb-accent, #C8431A) 32%, transparent)}
        @media (prefers-reduced-motion:reduce){.cb-m{transition:none}}
      `}</style>

      {prochain ? (
        <div style={{ display: 'flex', gap: 14, alignItems: 'center', background: 'var(--lb-puce, #FBF1E6)', border: '1px solid var(--lb-bord, #EBD9C3)', borderRadius: 'calc(14px * var(--lb-rayon, 1))', padding: 12, marginBottom: 16 }}>
          <div className="cb-m" style={{ width: 54, height: 54, flex: 'none', background: 'linear-gradient(180deg,var(--lb-puce, #F3E4D2),#E8D3BA)', fontSize: 'calc(26px * var(--lb-echelle, 1))' }}>{prochain.emoji}</div>
          <div style={{ flex: 1, minWidth: 0 }}>
            <p style={{ margin: 0, fontSize: 'calc(11px * var(--lb-echelle, 1))', color: 'var(--lb-accent, #C8431A)', letterSpacing: '.05em', textTransform: 'uppercase', fontWeight: 700 }}>{labelProchain}</p>
            <p style={{ margin: '1px 0 0', fontSize: 'calc(16px * var(--lb-echelle, 1))', fontWeight: 700 }}>{prochain.label}</p>
            <div style={{ height: 7, borderRadius: 'calc(7px * var(--lb-rayon, 1))', background: 'var(--lb-puce, #F0E4D4)', marginTop: 6 }}>
              <i style={{ display: 'block', width: `${pct}%`, height: 7, borderRadius: 'calc(7px * var(--lb-rayon, 1))', background: 'linear-gradient(90deg,#E8865F,var(--lb-accent, #C8431A))' }} />
            </div>
            <p style={{ margin: '4px 0 0', fontSize: 'calc(12px * var(--lb-echelle, 1))', color: 'var(--lb-doux, #8C5A40)' }}>{nb} / {prochain.seuil} · {texteRestant(prochain.seuil - nb)}</p>
          </div>
        </div>
      ) : (
        <p style={{ margin: '0 0 14px', fontSize: 'calc(14px * var(--lb-echelle, 1))', fontWeight: 700, color: 'var(--lb-accent, #C8431A)' }}>{textes.tousObtenus}</p>
      )}

      <div className="cb-grille">
        {badges.map(b => {
          const ok = nb >= b.seuil
          return (
            <button key={b.id} type="button" className="cb-b" disabled={!ok || !onChoisir} onClick={() => ok && onChoisir?.(b)}
              title={b.desc ?? ''} aria-label={`${b.label}${b.desc ? ` · ${b.desc}` : ''}`}>
              <span className={`cb-m ${ok ? 'cb-on' : 'cb-off'}${dernier?.id === b.id ? ' cb-dernier' : ''}`}>{b.emoji}</span>
              <span style={{ fontSize: 'calc(12px * var(--lb-echelle, 1))', fontWeight: ok ? 700 : 400, color: ok ? 'var(--lb-texte, #1A1410)' : '#8C7A6A', lineHeight: 1.25 }}>{b.label}</span>
            </button>
          )
        })}
      </div>
      {obtenus.length > 0 && onChoisir && <p style={{ fontSize: 'calc(12px * var(--lb-echelle, 1))', color: 'var(--lb-doux, #8C5A40)', margin: '12px 0 0' }}>{textes.aide}</p>}
    </div>
  )
}
