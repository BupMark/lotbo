'use client'
import { cssUrl } from '../lib/cssUrl'
import { useEffect, useState } from 'react'
import { supabase } from '../lib/supabase'
import { NIVEAUX, getInitiales } from '../lib/classementUtils'
import { calculerNiveau } from '../lib/points'
import { getTraductions, type Langue } from '../lib/i18n'
import { CHAMPS_CREDIT, creditDepuisFiche, type CreditPhoto, type FicheCredit } from '../lib/creditCommons'
import CreditPhotosCommons from './CreditPhotosCommons'
import { Icone } from './IconesEvenement'

// Podium du classement (29 nov. 2026) : fond sombre, photo du n° 1 en filigrane,
// largeur contenue (plus d'étirement sur grand écran), marches proportionnées.

interface PodiumTop3Props {
  top3: { id: string; nom: string | null; photo_url: string | null; points_total: number; niveau: string }[]
  isDesktop: boolean
  langue?: Langue
  /** N° 16 : lien vers la page du membre (seulement quand le social est ouvert) */
  lienMembre?: (id: string) => string | undefined
}

export default function PodiumTop3({ top3, isDesktop, langue = 'fr', lienMembre }: PodiumTop3Props) {
  const t = getTraductions(langue)
  // Filigrane : photo du n° 1, sinon photo de la ville n° 1 du moment (fiche de ville)
  const [photoVilleTop, setPhotoVilleTop] = useState<string | null>(null)
  const [creditVilleTop, setCreditVilleTop] = useState<CreditPhoto | null>(null)
  const photoMembre = top3[0]?.photo_url || null
  useEffect(() => {
    if (photoMembre) return
    let annule = false
    supabase.from('classement_villes_historique').select('ville').order('devenue_top_le', { ascending: false }).limit(1).maybeSingle()
      .then(async ({ data }) => {
        const ville = (data as { ville?: string } | null)?.ville
        if (!ville) return
        const { data: fiche } = await supabase.from('villes_infos').select(`image_url, ${CHAMPS_CREDIT}`).eq('ville', ville).not('image_url', 'is', null).limit(1).maybeSingle()
        const f = fiche as ({ image_url?: string } & FicheCredit) | null
        if (annule) return
        setPhotoVilleTop(f?.image_url ?? null)
        setCreditVilleTop(f ? creditDepuisFiche(ville, f) : null)
      })
    return () => { annule = true }
  }, [photoMembre])
  if (top3.length === 0) return null
  const fond = photoMembre || photoVilleTop

  return (
    <div className="pod3" style={{ marginBottom: isDesktop ? 0 : 24 }}>
      <style>{`
        .pod3{position:relative;max-width:520px;margin-left:auto;margin-right:auto;background:#1A1410;border-radius:calc(18px * var(--lb-rayon, 1));overflow:hidden;color:#F7F2E8}
        .pod3-fond{position:absolute;inset:-20px;background-size:cover;background-position:center;filter:blur(6px) saturate(.8);opacity:.45}
        .pod3-voile{position:absolute;inset:0;background:linear-gradient(180deg,rgba(26,20,16,.45),rgba(26,20,16,.88))}
        .pod3-in{position:relative;padding:16px 16px 0}
        .pod3-t{font-size:calc(13px * var(--lb-echelle, 1));font-weight:bold;letter-spacing:.06em;text-transform:uppercase;color:#E8865F;margin:0 0 6px}
        .pod3-m{display:flex;align-items:flex-end;justify-content:center;gap:8px}
        .pod3-c{display:flex;flex-direction:column;align-items:center;flex:1;max-width:130px;animation:pod3-up .5s ease-out both}
        .pod3-av{border-radius:50%;object-fit:cover;border:3px solid var(--lb-bord, #F7F2E8);display:flex;align-items:center;justify-content:center;font-weight:bold;color:#fff}
        .pod3-n{font-size:calc(13px * var(--lb-echelle, 1));font-weight:bold;margin:6px 0 1px;max-width:110px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;text-align:center}
        .pod3-p{font-size:calc(11px * var(--lb-echelle, 1));color:#C9B79F;margin:0 0 6px}
        .pod3-b{width:100%;border-radius:10px 10px 0 0;display:flex;flex-direction:column;align-items:center;justify-content:flex-start;padding-top:6px;gap:2px;font-weight:bold}
        @keyframes pod3-up{from{opacity:0;transform:translateY(24px)}to{opacity:1;transform:none}}
        @media (prefers-reduced-motion:reduce){.pod3-c{animation:none}}
      `}</style>
      {fond && <div className="pod3-fond" style={{ backgroundImage: `${cssUrl(fond)}` }} />}
      <div className="pod3-voile" />
      <div className="pod3-in">
        <p className="pod3-t"><Icone nom="trophee" taille={15} />{' '}{t.podium.top3}</p>
        <div className="pod3-m">
          {[top3[1], top3[0], top3[2]].map((membre, i) => {
            if (!membre) return <div key={i} style={{ flex: 1 }} />
            const pos = i === 0 ? 2 : i === 1 ? 1 : 3
            const taille = pos === 1 ? 58 : 46
            const hauteur = pos === 1 ? 74 : pos === 2 ? 52 : 40
            const marche = pos === 1 ? '#C8431A' : pos === 2 ? '#3A2E26' : '#2A211B'
            const delai = pos === 1 ? '0.5s' : pos === 2 ? '0.25s' : '0.05s'
            return (
              <div key={membre.id} className="pod3-c" style={{ animationDelay: delai }}>
                {pos === 1 && <span style={{ fontSize: 'calc(18px * var(--lb-echelle, 1))', lineHeight: 1, marginBottom: 2 }}><Icone nom="trophee" taille={15} /></span>}
                {membre.photo_url ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={membre.photo_url} alt={membre.nom || ''} className="pod3-av" style={{ width: taille, height: taille }} />
                ) : (
                  <div className="pod3-av" style={{ width: taille, height: taille, background: pos === 1 ? 'var(--lb-accent, #C8431A)' : '#8C5A40', fontSize: pos === 1 ? 20 : 16 }}>
                    {getInitiales(membre.nom)}
                  </div>
                )}
                {lienMembre?.(membre.id)
                  ? <a className="pod3-n" href={lienMembre(membre.id)} style={{ color: 'inherit', textDecoration: 'none', display: 'block' }}>{membre.nom || t.podium.membreParDefaut}</a>
                  : <p className="pod3-n">{membre.nom || t.podium.membreParDefaut}</p>}
                <p className="pod3-p">{membre.points_total} {t.podium.points}</p>
                <div className="pod3-b" style={{ height: hauteur, background: marche, color: pos === 1 ? '#fff' : '#D9C9B0' }}>
                  <span style={{ fontSize: pos === 1 ? 20 : 16 }}>{pos}</span>
                  <span style={{ fontSize: 'calc(14px * var(--lb-echelle, 1))', opacity: .85 }}>{NIVEAUX[calculerNiveau(membre.points_total)]?.emoji || '🌱'}</span>
                </div>
              </div>
            )
          })}
        </div>
        {/* Crédit Commons quand le filigrane est la photo de la ville n° 1 */}
        {!photoMembre && photoVilleTop && creditVilleTop && (
          <CreditPhotosCommons credits={[creditVilleTop]} libelle={t.villePage.creditPhoto} couleur="#C9B79F" lien="#F1E6D6"
            style={{ justifyContent: 'flex-end', padding: '6px 0 8px' }} />
        )}
      </div>
    </div>
  )
}
