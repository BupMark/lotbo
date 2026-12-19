'use client'

// Carte d'annonce du fil Ansanm (29 nov. 2026) : « 3 nouveaux événements ajoutés »,
// photo de la ville (fiche villes_infos, Commons) à gauche, affiches en éventail
// à droite (point focal respecté). Animation une seule fois, coupée si l'appareil
// demande de réduire les animations.

import { cssUrl } from '../lib/cssUrl'
import { getEventImage } from '../lib/fallbackImages'
import { type CreditPhoto, texteCredit } from '../lib/creditCommons'
import type { AuteurAnnonce } from '../lib/filAnsanm'
import { AvatarMembre } from './social/OutilsSociaux'
import CocheVerifie from './social/CocheVerifie'

export interface ApercuEvenementAnnonce {
  id: string
  image_url: string | null
  categorie: string | null
  image_focus_x: number | null
  image_focus_y: number | null
}

interface Props {
  href: string | null
  ville: string | null
  nombre: number
  evenements: ApercuEvenementAnnonce[]
  photoVille: string | null
  creditPhoto?: CreditPhoto | null
  libellePhoto?: string
  /** Libellé de la coche « compte vérifié » (interrupteur compte_verifie) */
  libelleVerifie?: string
  textes: { annonceUn: string, annoncePlusieurs: string, voirEvenements: string, voirEvenement: string,
    personnelUn?: string, personnelPlusieurs?: string, tuLeSuis?: string }
  /** Fil du 12 déc. 2026 : « il y a 12 min » */
  quand?: string | null
  /** Personne que je suis : carte personnalisée « John a publié 3 événements à Jacmel » */
  auteur?: AuteurAnnonce | null
}

const IcLieu = () => (
  <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="#C8431A" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" style={{ flex: 'none' }}>
    <path d="M12 21s-6.5-5.6-6.5-11a6.5 6.5 0 0 1 13 0c0 5.4-6.5 11-6.5 11z" /><circle cx="12" cy="10" r="2.4" />
  </svg>
)

export default function CarteAnnonceAnsanm({ href, ville, nombre, evenements, photoVille, creditPhoto, libellePhoto, textes, quand, auteur, libelleVerifie }: Props) {
  const titre = nombre > 1 ? textes.annoncePlusieurs.replace('{n}', String(nombre)) : textes.annonceUn
  const [chiffre, ...reste] = titre.split(' ')
  const categories = Array.from(new Set(evenements.map(e => e.categorie).filter((c): c is string => !!c))).slice(0, 3)
  const affiches = evenements.slice(0, 3)
  const Conteneur = href ? 'a' : 'div'

  const modele = nombre > 1 ? textes.personnelPlusieurs : textes.personnelUn
  const phrase = (modele ?? '{nom} · {n} · {ville}').replace('{n}', String(nombre)).replace('{ville}', ville ?? '')
  const [avantNom, apresNom] = phrase.split('{nom}')
  const carte = (
    <Conteneur {...(href ? { href } : {})} className="caa" style={{ textDecoration: 'none', color: 'var(--lb-texte, #1A1410)' }}>
      <style>{`
        .caa{display:block;container-type:inline-size}
        .caa-c{position:relative;display:grid;grid-template-columns:1fr;background:var(--lb-puce, #FBF1E6);border:1px solid var(--lb-bord, #EBD9C3);border-radius:calc(16px * var(--lb-rayon, 1));overflow:hidden;animation:caa-in .5s ease-out both}
        .caa-v{position:relative;height:104px;background:var(--lb-accent, #C8431A) center/cover no-repeat}
        .caa-cr{position:absolute;left:0;right:0;bottom:0;z-index:1;background:rgba(26,20,16,.65);color:#F1E6D6;font-size:calc(10px * var(--lb-echelle, 1));line-height:1.3;padding:2px 6px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
        .caa-v.sans{background:linear-gradient(135deg,var(--lb-accent, #C8431A),#8C3A18)}
        .caa-b{position:absolute;top:10px;left:10px;z-index:2;background:var(--lb-accent, #C8431A);color:#fff;border:2px solid var(--lb-bord, #FBF1E6);border-radius:calc(12px * var(--lb-rayon, 1));padding:4px 9px;font-size:calc(15px * var(--lb-echelle, 1));font-weight:bold;animation:caa-pop .6s .15s ease-out both}
        .caa-e{position:absolute;right:12px;top:54px;width:150px;height:84px;z-index:2}
        .caa-a{position:absolute;top:0;width:58px;height:74px;border-radius:calc(9px * var(--lb-rayon, 1));border:3px solid var(--lb-bord, #fff);box-shadow:0 6px 14px rgba(26,20,16,.2);overflow:hidden;background:var(--lb-puce, #E9E1D2);animation:caa-fan .6s ease-out both}
        .caa-a img{width:100%;height:100%;object-fit:cover;display:block}
        .caa-t{padding:30px 14px 14px}
        .caa-h{font-size:calc(16px * var(--lb-echelle, 1));font-weight:bold;margin:0;line-height:1.25}
        .caa-h b{color:var(--lb-accent, #C8431A)}
        .caa-l{font-size:calc(13px * var(--lb-echelle, 1));font-weight:bold;margin:4px 0 0;display:flex;align-items:center;gap:4px}
        .caa-q{font-size:calc(12px * var(--lb-echelle, 1));color:var(--lb-doux, #8C5A40);margin:2px 0 0}
        .caa-k{display:flex;flex-wrap:wrap;gap:4px 12px;font-size:calc(12px * var(--lb-echelle, 1));color:var(--lb-doux, #8C5A40);margin:6px 0 0}
        .caa-btn{display:inline-block;background:var(--lb-accent, #C8431A);color:#fff;border-radius:calc(18px * var(--lb-rayon, 1));padding:7px 14px;font-size:calc(12px * var(--lb-echelle, 1));font-weight:bold;margin-top:10px}
        @container (min-width:520px){
          .caa-c{grid-template-columns:150px minmax(0,1fr) 190px;align-items:center;min-height:148px}
          .caa-v{height:100%;min-height:148px}
          .caa-v::after{content:"";position:absolute;inset:0;background:linear-gradient(90deg,rgba(251,241,230,0) 55%,var(--lb-puce, #FBF1E6) 100%)}
          .caa-e{position:relative;right:auto;top:auto;width:190px;height:120px}
          .caa-a{width:82px;height:104px;top:8px}
          .caa-t{padding:14px 8px}
          .caa-h{font-size:calc(19px * var(--lb-echelle, 1))}
        }
        @keyframes caa-in{from{opacity:0;transform:translateY(10px)}to{opacity:1;transform:none}}
        @keyframes caa-pop{0%{transform:scale(.4);opacity:0}70%{transform:scale(1.12)}100%{transform:scale(1);opacity:1}}
        @keyframes caa-fan{from{opacity:0;translate:0 14px}to{opacity:1;translate:0 0}}
        @media (prefers-reduced-motion:reduce){.caa-c,.caa-b,.caa-a{animation:none}}
      `}</style>
      <div className="caa-c">
        <div className={photoVille ? 'caa-v' : 'caa-v sans'} style={photoVille ? { backgroundImage: `${cssUrl(photoVille)}` } : undefined}>
          <span className="caa-b">+{nombre}</span>
          {photoVille && creditPhoto && (
            <span className="caa-cr" title={`${libellePhoto ?? 'Photo'} : ${texteCredit(creditPhoto)} · Wikimedia Commons`}>
              {libellePhoto ?? 'Photo'} : {texteCredit(creditPhoto) || 'Wikimedia Commons'}
            </span>
          )}
        </div>
        <div className="caa-t">
          {!auteur && <p className="caa-h"><b>{chiffre}</b> {reste.join(' ')}</p>}
          {!auteur && quand && <p className="caa-q">{quand}</p>}
          {ville && <p className="caa-l"><IcLieu /> {ville}</p>}
          {categories.length > 0 && <div className="caa-k">{categories.map(c => <span key={c}>{c}</span>)}</div>}
          <span className="caa-btn">{nombre > 1 ? textes.voirEvenements : textes.voirEvenement} →</span>
        </div>
        {affiches.length > 0 && (
          <div className="caa-e" aria-hidden="true">
            {affiches.map((e, i) => {
              const decal = affiches.length === 1 ? 1 : i
              const rot = [-9, -1, 8][decal] ?? 0
              return (
                <div key={e.id} className="caa-a" style={{ left: `${decal * 27}%`, rotate: `${rot}deg`, animationDelay: `${0.1 + i * 0.1}s` }}>
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={getEventImage(e.image_url, e.categorie || 'Autre')} alt="" loading="lazy"
                    style={e.image_url ? { objectPosition: `${e.image_focus_x ?? 50}% ${e.image_focus_y ?? 50}%` } : undefined} />
                </div>
              )
            })}
          </div>
        )}
      </div>
    </Conteneur>
  )
  if (!auteur) return carte

  return (
    <div className="caa-p">
      <style>{`
        .caa-p{background:var(--lb-surface, #fff);border:1px solid color-mix(in srgb, var(--lb-accent, #C8431A) 35%, transparent);box-shadow:0 0 0 3px color-mix(in srgb, var(--lb-accent, #C8431A) 6%, transparent);border-radius:calc(18px * var(--lb-rayon, 1));padding:12px;display:flex;flex-direction:column;gap:10px;animation:caa-in .5s ease-out both}
        .caa-p-t{display:flex;gap:10px;align-items:center;min-width:0}
        .caa-p-t p{margin:0;font-size:calc(13.5px * var(--lb-echelle, 1));line-height:1.35;color:var(--lb-texte, #1A1410)}
        .caa-p-t a{color:inherit;text-decoration:none;font-weight:700}
        .caa-p-q{font-size:calc(11.5px * var(--lb-echelle, 1));color:var(--lb-doux, #8C5A40);margin:2px 0 0 !important;display:flex;gap:6px;align-items:center;flex-wrap:wrap}
        .caa-p-s{display:inline-flex;gap:3px;align-items:center;color:var(--lb-accent, #C8431A);font-weight:700}
        @media (prefers-reduced-motion:reduce){.caa-p{animation:none}}
      `}</style>
      <div className="caa-p-t">
        <a href={`/membre/${auteur.id}`} aria-label={auteur.nom}><AvatarMembre nom={auteur.nom || '?'} photo={auteur.photo_url} taille={38} userId={auteur.id} /></a>
        <div style={{ minWidth: 0, flex: 1 }}>
          <p>{avantNom}<a href={`/membre/${auteur.id}`}>{auteur.nom}</a>{auteur.verifie && libelleVerifie && <CocheVerifie libelle={libelleVerifie} taille={15} />}{apresNom}</p>
          <p className="caa-p-q">
            {quand}
            {textes.tuLeSuis && (
              <span className="caa-p-s">
                <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="m5 12.5 4.5 4.5L19 7.5" /></svg>
                {textes.tuLeSuis}
              </span>
            )}
          </p>
        </div>
      </div>
      {carte}
    </div>
  )
}
