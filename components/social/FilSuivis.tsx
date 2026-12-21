'use client'

// Fil Ansanm « Les personnes que tu suis » (n° 16) : événements publiés et badges obtenus.
// Invisible tant que l'interrupteur « social_leger » est fermé (sauf admin), et pour un visiteur non connecté.

import { useEffect, useState } from 'react'
import Link from 'next/link'
import type { getTraductions } from '../../lib/i18n'
import type { ElementFil } from '../../lib/social'
import { segmentEvenement } from '../../lib/lienEvenement'
import { BADGES_CONTRIBUTEUR, BADGES_ORGANISATEUR } from '../../lib/badges'
import { AvatarMembre, entetesSociaux, remplirTexte } from './OutilsSociaux'

type Textes = ReturnType<typeof getTraductions>

export default function FilSuivis({ t, locale, userId }: { t: Textes; locale: string; userId: string | null | undefined }) {
  const [donnees, setDonnees] = useState<{ fil: ElementFil[]; suit: number } | null>(null)
  const [maintenant, setMaintenant] = useState(0) // instant du chargement (rendu pur)
  const tf = t.social.fil

  useEffect(() => {
    if (!userId) return
    let actif = true
    void (async () => {
      const r = await fetch('/api/social/fil', { headers: await entetesSociaux() }).catch(() => null)
      const d = r?.ok ? await r.json() as { fil: ElementFil[]; suit: number } : null
      if (actif) { setMaintenant(Date.now()); setDonnees(d) }
    })()
    return () => { actif = false }
  }, [userId])

  if (!userId || !donnees) return null

  const quand = (iso: string) => {
    const h = Math.floor((maintenant - new Date(iso).getTime()) / 3600000)
    return h < 24 ? `${Math.max(1, h)} h` : new Date(iso).toLocaleDateString(locale, { day: 'numeric', month: 'short' })
  }
  const nomBadge = (e: ElementFil) => {
    const type = e.badge_type === 'organisateur' ? 'organisateur' : 'contributeur'
    const def = (type === 'organisateur' ? BADGES_ORGANISATEUR : BADGES_CONTRIBUTEUR).find(b => b.id === e.badge)
    return (t.profil.badges[type] as Record<string, { label?: string }>)[e.badge ?? '']?.label ?? def?.label ?? e.badge ?? ''
  }

  return (
    <section style={{ background: 'var(--lb-surface, #FFFFFF)', border: '1px solid var(--lb-bord, #E8E0D0)', borderRadius: 'calc(16px * var(--lb-rayon, 1))', padding: 20, margin: '16px 0' }}>
      <h2 style={{ fontSize: 'calc(16px * var(--lb-echelle, 1))', fontWeight: 'bold', color: 'var(--lb-texte, #1A1410)', margin: '0 0 8px' }}>{tf.titre}</h2>
      {donnees.fil.length === 0
        ? <p style={{ fontSize: 'calc(13px * var(--lb-echelle, 1))', color: 'var(--lb-doux, #8C5A40)', margin: 0 }}>{donnees.suit ? tf.rien : tf.vide}</p>
        : donnees.fil.map((e, i) => (
          <div key={`${e.type}-${e.personne.id}-${e.date}-${i}`} style={{ display: 'flex', gap: 10, alignItems: 'center', padding: '8px 0', borderTop: i ? '1px solid var(--lb-bord, #F0E8DA)' : 'none' }}>
            <Link href={`/membre/${e.personne.id}`} aria-label={e.personne.nom}><AvatarMembre nom={e.personne.nom || '?'} photo={e.personne.photo_url} taille={34} userId={e.personne.id} /></Link>
            <p style={{ flex: 1, minWidth: 0, margin: 0, fontSize: 'calc(13px * var(--lb-echelle, 1))', color: 'var(--lb-doux, #3D2F25)', lineHeight: 1.4 }}>
              <Link href={`/membre/${e.personne.id}`} style={{ fontWeight: 700, color: 'var(--lb-texte, #1A1410)', textDecoration: 'none' }}>{e.personne.nom || '—'}</Link>{' '}
              {e.type === 'publie' && e.evenement
                ? <Link href={`/evenement/${segmentEvenement(e.evenement.id, e.evenement.titre)}`} style={{ color: 'inherit' }}>
                    {remplirTexte(tf.aPublie, { titre: e.evenement.titre })}{e.evenement.ville ? remplirTexte(tf.aVille, { ville: e.evenement.ville }) : ''}
                  </Link>
                : remplirTexte(tf.aObtenuBadge, { badge: nomBadge(e) })}
            </p>
            <span style={{ fontSize: 'calc(11px * var(--lb-echelle, 1))', color: 'var(--lb-doux, #8C5A40)', flex: 'none' }}>{quand(e.date)}</span>
          </div>
        ))}
    </section>
  )
}
