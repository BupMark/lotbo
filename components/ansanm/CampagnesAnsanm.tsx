'use client'

import { useCallback, useEffect, useRef, useState } from 'react'
import { supabase } from '../../lib/supabase'
import { cssUrl } from '../../lib/cssUrl'
import { CHAMPS_PUBLICS, destinationBouton, enLangue, visiblePour, type Campagne, type TypeCampagne } from '../../lib/campagnesAnsanm'
import { TitreAnime } from '../mouvement/Couverture'
import { animationsReduites } from '../../lib/preferencesAppareil'

// Campagnes visuelles d'Ansanm (n° 13, maquette validée le 7 déc. 2026) : grande carte photo sous les statistiques.
// Plusieurs campagnes : glissement (points) sur mobile, flèches et défilement toutes les 9 s sur ordinateur
// (coupé si l'appareil demande moins d'animations). Rien en cours : rien n'est affiché.

export interface TextesCampagnes {
  region: string; photo: string; precedente: string; suivante: string; boutonDefaut: string; sponsorise: string; decouvrirVille: string
  types: Record<TypeCampagne, string>
}

type CampagnePublique = Pick<Campagne, 'id' | 'type' | 'titre' | 'description' | 'bouton' | 'image_url_wikimedia' | 'lien_source' | 'credit_auteur' | 'licence' | 'lien' | 'filtre_ville' | 'filtre_categorie' | 'filtre_mot_cle' | 'ciblage' | 'ciblage_pays' | 'ciblage_villes' | 'sponsorise' | 'sponsor_nom' | 'date_debut' | 'date_fin' | 'ordre'>

/** Carte d'une campagne (réutilisée par l'aperçu de l'admin). */
export function CarteCampagne({ c, langue, t, large, anime = true }: { c: CampagnePublique; langue: string; t: TextesCampagnes; large: boolean; anime?: boolean }) {
  const titre = enLangue(c.titre, langue)
  const texte = enLangue(c.description, langue)
  const bouton = enLangue(c.bouton, langue) || t.boutonDefaut
  const href = destinationBouton(c)
  const externe = !!href && /^https:\/\//.test(href)
  const credit = [c.credit_auteur, c.licence].filter(Boolean).join(' · ')
  const fond = c.image_url_wikimedia
    ? `#5C4A3E ${cssUrl(c.image_url_wikimedia)} center/cover no-repeat`
    : 'linear-gradient(135deg, #C8431A 0%, #8C3A18 55%, #1A1410 100%)'
  return (
    <div style={{ position: 'relative', height: large ? 280 : 330, borderRadius: 'calc(16px * var(--lb-rayon, 1))', overflow: 'hidden', background: fond, color: '#F7F2E8', display: 'flex', alignItems: 'flex-end', boxShadow: '0 10px 24px rgba(26,20,16,0.18)' }}>
      <div aria-hidden="true" style={{ position: 'absolute', inset: 0, background: [
        // Voile bas toujours présent : le texte reste lisible quelle que soit la photo (ciel clair, mur blanc…)
        'linear-gradient(180deg, rgba(26,20,16,.35) 0%, rgba(26,20,16,.15) 22%, rgba(26,20,16,.55) 52%, rgba(26,20,16,.92) 100%)',
        ...(large ? ['linear-gradient(90deg, rgba(26,20,16,.6) 0%, rgba(26,20,16,.2) 60%, rgba(26,20,16,0) 100%)'] : []),
      ].join(', ') }} />
      {c.image_url_wikimedia && credit && (
        <a href={c.lien_source ?? 'https://commons.wikimedia.org'} target="_blank" rel="noopener noreferrer"
          style={{ position: 'absolute', right: 10, top: 8, zIndex: 2, fontSize: 'calc(10px * var(--lb-echelle, 1))', color: 'rgba(247,242,232,.85)', background: 'rgba(26,20,16,.62)', borderRadius: 'calc(6px * var(--lb-rayon, 1))', padding: '2px 6px', textDecoration: 'none', maxWidth: '70%', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
          {t.photo} : {credit} · Commons
        </a>
      )}
      <div style={{ position: 'relative', padding: large ? '24px 28px 24px 64px' : 16, maxWidth: large ? 600 : undefined }}>
        <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5, background: 'rgba(26,20,16,.45)', border: '1px solid rgba(247,242,232,.45)', borderRadius: 999, padding: '3px 10px', fontSize: 'calc(11px * var(--lb-echelle, 1))', fontWeight: 700, letterSpacing: '.03em' }}>
          ★ {t.types[c.type]}
        </span>
        {c.sponsorise && c.sponsor_nom && (
          <span style={{ display: 'inline-flex', marginLeft: 6, background: 'var(--lb-fond, #F7F2E8)', color: 'var(--lb-texte, #1A1410)', borderRadius: 999, padding: '3px 10px', fontSize: 'calc(11px * var(--lb-echelle, 1))', fontWeight: 700 }}>
            {t.sponsorise} · {c.sponsor_nom}
          </span>
        )}
        <h3 style={{ fontFamily: 'Georgia, serif', fontStyle: 'italic', fontSize: large ? 32 : 24, margin: '8px 0 4px', lineHeight: 1.15, color: '#F7F2E8', textShadow: '0 1px 3px rgba(26,20,16,.75)' }}>{anime ? <TitreAnime key={c.id} texte={titre} delai={100} /> : titre}</h3>
        {texte && <p style={{ margin: 0, fontSize: large ? 15 : 13.5, lineHeight: 1.45, color: '#F7F2E8', textShadow: '0 1px 2px rgba(26,20,16,.8)' }}>{texte}</p>}
        {(href || c.filtre_ville) && (
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, marginTop: 12 }}>
            {href && (
              <a href={href} {...(externe ? { target: '_blank', rel: 'noopener noreferrer' } : {})}
                style={{ display: 'inline-flex', alignItems: 'center', gap: 6, background: 'var(--lb-accent, #C8431A)', color: '#fff', borderRadius: 999, padding: '9px 16px', fontSize: 'calc(13px * var(--lb-echelle, 1))', fontWeight: 700, textDecoration: 'none' }}>
                {bouton} →
              </a>
            )}
            {/* Deuxième bouton (8 déc. 2026) : la page de la ville, quand la campagne vise une ville */}
            {c.filtre_ville && (
              <a href={`/ville/${encodeURIComponent(c.filtre_ville)}`}
                style={{ display: 'inline-flex', alignItems: 'center', gap: 6, background: 'rgba(26,20,16,.45)', color: '#F7F2E8', border: '1px solid rgba(247,242,232,.55)', borderRadius: 999, padding: '8px 15px', fontSize: 'calc(13px * var(--lb-echelle, 1))', fontWeight: 700, textDecoration: 'none' }}>
                {t.decouvrirVille.replace('{ville}', c.filtre_ville)}
              </a>
            )}
          </div>
        )}
      </div>
    </div>
  )
}

export default function CampagnesAnsanm({ langue, t, large, villeVisiteur, userId }: {
  langue: string; t: TextesCampagnes; large: boolean
  villeVisiteur: string | null   // ville déjà partagée dans Ansanm (« Autour de moi »)
  userId: string | null          // pour les villes suivies
}) {
  const [toutes, setToutes] = useState<CampagnePublique[]>([])
  const [paysVisiteur, setPaysVisiteur] = useState<string | null>(null)
  const [villesSuivies, setVillesSuivies] = useState<string[]>([])
  const [index, setIndex] = useState(0)
  const departTouche = useRef<number | null>(null)

  useEffect(() => {
    let actif = true
    supabase.from('ansanm_campagnes').select(CHAMPS_PUBLICS).order('ordre', { ascending: true }).order('date_debut', { ascending: false }).limit(10)
      .then(({ data }) => { if (actif) setToutes((data ?? []) as unknown as CampagnePublique[]) })
    // Pays d'après l'adresse IP (Vercel), rien n'est enregistré
    fetch('/api/geo').then(r => r.json()).then((d: { pays: string | null }) => { if (actif) setPaysVisiteur(d.pays) }).catch(() => {})
    return () => { actif = false }
  }, [])

  useEffect(() => {
    if (!userId) return
    let actif = true
    supabase.from('villes_suivies').select('ville').eq('user_id', userId).limit(50)
      .then(({ data }) => { if (actif) setVillesSuivies(((data ?? []) as { ville: string }[]).map(v => v.ville)) })
    return () => { actif = false }
  }, [userId])

  const campagnes = toutes.filter(c => visiblePour(c, { pays: paysVisiteur, villes: [villeVisiteur, ...villesSuivies].filter((v): v is string => !!v) }))

  const n = campagnes.length
  const aller = useCallback((pas: number) => setIndex(i => (i + pas + n) % Math.max(n, 1)), [n])

  // Défilement automatique (ordinateur), coupé si l'appareil demande moins d'animations
  useEffect(() => {
    if (!large || n < 2) return
    if (animationsReduites()) return
    const minuterie = window.setInterval(() => aller(1), 9000)
    return () => window.clearInterval(minuterie)
  }, [large, n, aller])

  if (n === 0) return null
  const c = campagnes[Math.min(index, n - 1)]
  const fleche = (cote: 'left' | 'right'): React.CSSProperties => ({ position: 'absolute', top: '50%', transform: 'translateY(-50%)', [cote]: 12, zIndex: 3, width: 36, height: 36, borderRadius: '50%', border: 'none', background: 'rgba(247,242,232,.92)', color: 'var(--lb-texte, #1A1410)', fontSize: 'calc(18px * var(--lb-echelle, 1))', fontWeight: 700, cursor: 'pointer' })

  return (
    <section aria-label={t.region} aria-roledescription="carousel" style={{ margin: '16px 0 4px' }}
      onTouchStart={e => { departTouche.current = e.touches[0].clientX }}
      onTouchEnd={e => {
        if (departTouche.current === null) return
        const dx = e.changedTouches[0].clientX - departTouche.current
        if (Math.abs(dx) > 40) aller(dx < 0 ? 1 : -1)
        departTouche.current = null
      }}>
      <div style={{ position: 'relative' }}>
        <CarteCampagne c={c} langue={langue} t={t} large={large} />
        {large && n > 1 && (
          <>
            <button type="button" aria-label={t.precedente} onClick={() => aller(-1)} style={fleche('left')}>‹</button>
            <button type="button" aria-label={t.suivante} onClick={() => aller(1)} style={fleche('right')}>›</button>
          </>
        )}
      </div>
      {n > 1 && (
        <div style={{ display: 'flex', gap: 5, justifyContent: 'center', marginTop: 8 }}>
          {campagnes.map((x, i) => (
            <button key={x.id} type="button" aria-label={`${i + 1} / ${n}`} aria-current={i === index} onClick={() => setIndex(i)}
              style={{ width: i === index ? 18 : 7, height: 7, borderRadius: 'calc(9px * var(--lb-rayon, 1))', border: 'none', padding: 0, background: i === index ? 'var(--lb-accent, #C8431A)' : '#D9C9B0', cursor: 'pointer' }} />
          ))}
        </div>
      )}
    </section>
  )
}
