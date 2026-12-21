'use client'

import Link from 'next/link'
import { useParams } from 'next/navigation'
import { useLangue } from '../../../../../lib/useLangue'
import { getTraductions } from '../../../../../lib/i18n'
import type fr from '../../../../messages/fr.json'
import { useDonneesGestion } from '../../../../../lib/organisation/contexteGestion'

type CleProfil = keyof typeof fr.organisation.gestion.profilItems

function Ligne({ ok, texte }: { ok: boolean; texte: string }) {
  return (
    <li style={{ display: 'flex', alignItems: 'flex-start', gap: 10, padding: '9px 0', borderBottom: '1px solid var(--lb-bord, #F0E8DA)', fontSize: 'calc(14px * var(--lb-echelle, 1))', color: 'var(--lb-texte, #1A1410)' }}>
      <span aria-hidden="true" style={{
        width: 20, height: 20, flex: 'none', borderRadius: '50%', display: 'inline-flex', alignItems: 'center', justifyContent: 'center',
        fontSize: 'calc(12px * var(--lb-echelle, 1))', fontWeight: 700, background: ok ? '#1A1410' : 'var(--lb-puce, #EFE6D6)', color: ok ? '#D4A820' : 'var(--lb-doux, #8C5A40)',
      }}>{ok ? '✓' : '·'}</span>
      <span style={{ color: ok ? 'var(--lb-texte, #1A1410)' : 'var(--lb-doux, #5C4A3E)' }}>{texte}</span>
    </li>
  )
}

export default function BadgesGestion() {
  const params = useParams()
  const slug = params.slug as string
  const donnees = useDonneesGestion()
  const { langue } = useLangue()
  const tg = (getTraductions(langue) as typeof fr).organisation.gestion
  if (!donnees) return null
  const { badges, role } = donnees
  const c = badges.criteres
  const carte = { background: 'var(--lb-surface, #fff)', border: '1px solid var(--lb-bord, #E8E0D0)', borderRadius: 'calc(16px * var(--lb-rayon, 1))', padding: '18px 18px 8px', marginBottom: 16 }

  return (
    <div>
      <h1 style={{ fontFamily: 'serif', fontStyle: 'italic', fontSize: 'calc(24px * var(--lb-echelle, 1))', margin: '0 0 16px' }}>{tg.rail.badges}</h1>

      <div className="og-deux" style={{ maxWidth: 1080 }}>
      <section style={carte}>
        <h2 style={{ fontSize: 'calc(16px * var(--lb-echelle, 1))', margin: '0 0 4px' }}>{tg.badgeVerifie}</h2>
        <p style={{ fontSize: 'calc(13px * var(--lb-echelle, 1))', color: badges.verifie ? 'var(--lb-texte, #1A1410)' : 'var(--lb-doux, #8C5A40)', margin: '0 0 6px' }}>
          {badges.verifie ? tg.verifieObtenu : tg.verifieManque}
        </p>
        <ul style={{ listStyle: 'none', padding: 0, margin: 0 }}>
          <Ligne ok={c.profil_complet} texte={tg.criteres.profil_complet} />
          <Ligne ok={c.evenements.ok} texte={tg.criteres.evenements.replace('{n}', String(c.evenements.n)).replace('{seuil}', String(c.evenements.seuil))} />
          <Ligne ok={c.anciennete} texte={tg.criteres.anciennete} />
          <Ligne ok={c.signalements} texte={tg.criteres.signalements} />
        </ul>
      </section>

      <section style={carte}>
        <h2 style={{ fontSize: 'calc(16px * var(--lb-echelle, 1))', margin: '0 0 6px' }}>{tg.profilTitre}</h2>
        <ul style={{ listStyle: 'none', padding: 0, margin: 0 }}>
          {(Object.keys(tg.profilItems) as CleProfil[]).map(k => (
            <Ligne key={k} ok={badges.profil[k]} texte={tg.profilItems[k]} />
          ))}
        </ul>
        {(role === 'owner' || role === 'admin') && !Object.values(badges.profil).every(Boolean) && (
          <Link href={`/organisation/${slug}/gerer/reglages`}
            style={{ display: 'inline-block', margin: '12px 0 10px', background: 'var(--lb-accent, #C8431A)', color: '#fff', borderRadius: 999, padding: '9px 16px', fontSize: 'calc(14px * var(--lb-echelle, 1))', fontWeight: 700, textDecoration: 'none' }}>
            {tg.completer}
          </Link>
        )}
      </section>
      </div>
    </div>
  )
}
