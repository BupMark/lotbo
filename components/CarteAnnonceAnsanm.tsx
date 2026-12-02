'use client'

// Carte d'annonce du fil Ansanm (29 nov. 2026) : « 3 nouveaux événements ajoutés »,
// photo de la ville (fiche villes_infos, Commons) à gauche, affiches en éventail
// à droite (point focal respecté). Animation une seule fois, coupée si l'appareil
// demande de réduire les animations.

import { cssUrl } from '../lib/cssUrl'
import { getEventImage } from '../lib/fallbackImages'
import { type CreditPhoto, texteCredit } from '../lib/creditCommons'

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
  textes: { annonceUn: string, annoncePlusieurs: string, voirEvenements: string, voirEvenement: string }
}

export default function CarteAnnonceAnsanm({ href, ville, nombre, evenements, photoVille, creditPhoto, libellePhoto, textes }: Props) {
  const titre = nombre > 1 ? textes.annoncePlusieurs.replace('{n}', String(nombre)) : textes.annonceUn
  const [chiffre, ...reste] = titre.split(' ')
  const categories = Array.from(new Set(evenements.map(e => e.categorie).filter((c): c is string => !!c))).slice(0, 3)
  const affiches = evenements.slice(0, 3)
  const Conteneur = href ? 'a' : 'div'

  return (
    <Conteneur {...(href ? { href } : {})} className="caa" style={{ textDecoration: 'none', color: '#1A1410' }}>
      <style>{`
        .caa{display:block;container-type:inline-size}
        .caa-c{position:relative;display:grid;grid-template-columns:1fr;background:#FBF1E6;border:1px solid #EBD9C3;border-radius:16px;overflow:hidden;animation:caa-in .5s ease-out both}
        .caa-v{position:relative;height:104px;background:#C8431A center/cover no-repeat}
        .caa-cr{position:absolute;left:0;right:0;bottom:0;z-index:1;background:rgba(26,20,16,.65);color:#F1E6D6;font-size:10px;line-height:1.3;padding:2px 6px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
        .caa-v.sans{background:linear-gradient(135deg,#C8431A,#8C3A18)}
        .caa-b{position:absolute;top:10px;left:10px;z-index:2;background:#C8431A;color:#fff;border:2px solid #FBF1E6;border-radius:12px;padding:4px 9px;font-size:15px;font-weight:bold;animation:caa-pop .6s .15s ease-out both}
        .caa-e{position:absolute;right:12px;top:54px;width:150px;height:84px;z-index:2}
        .caa-a{position:absolute;top:0;width:58px;height:74px;border-radius:9px;border:3px solid #fff;box-shadow:0 6px 14px rgba(26,20,16,.2);overflow:hidden;background:#E9E1D2;animation:caa-fan .6s ease-out both}
        .caa-a img{width:100%;height:100%;object-fit:cover;display:block}
        .caa-t{padding:30px 14px 14px}
        .caa-h{font-size:16px;font-weight:bold;margin:0;line-height:1.25}
        .caa-h b{color:#C8431A}
        .caa-l{font-size:13px;font-weight:bold;margin:4px 0 0}
        .caa-k{display:flex;flex-wrap:wrap;gap:4px 12px;font-size:12px;color:#8C5A40;margin:6px 0 0}
        .caa-btn{display:inline-block;background:#C8431A;color:#fff;border-radius:18px;padding:7px 14px;font-size:12px;font-weight:bold;margin-top:10px}
        @container (min-width:520px){
          .caa-c{grid-template-columns:150px minmax(0,1fr) 190px;align-items:center;min-height:148px}
          .caa-v{height:100%;min-height:148px}
          .caa-v::after{content:"";position:absolute;inset:0;background:linear-gradient(90deg,rgba(251,241,230,0) 55%,#FBF1E6 100%)}
          .caa-e{position:relative;right:auto;top:auto;width:190px;height:120px}
          .caa-a{width:82px;height:104px;top:8px}
          .caa-t{padding:14px 8px}
          .caa-h{font-size:19px}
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
          <p className="caa-h"><b>{chiffre}</b> {reste.join(' ')}</p>
          {ville && <p className="caa-l">📍 {ville}</p>}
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
}
