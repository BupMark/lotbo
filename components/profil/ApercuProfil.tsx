'use client'

import { useEffect, useState } from 'react'
import type fr from '../../app/messages/fr.json'
import CompteurAnime from '../CompteurAnime'
import { Icone } from '../IconesEvenement'
import { jouerBipLoyita } from '../../lib/sonLoyita'
import { animationsReduites } from '../../lib/preferencesAppareil'

// Profil › Aperçu (5 déc. 2026) : bienvenue animée, chiffres clés, prochain badge, dernières activités
// et un message de l'Assistant IA LOTBO, choisi par des règles sur les vraies données (jamais inventé,
// jamais d'appel IA). Le nom « Loyita » n'est jamais affiché. Animations coupées si l'appareil
// demande de réduire les mouvements.

type TextesApercu = typeof fr.profil.apercu
type Statuts = typeof fr.organisation.gestion.statuts

interface Activite { id: string; titre: string | null; statut: string }
export interface BadgeApercu { id: string; emoji: string; label: string; or?: boolean }

const CLE_BIENVENUE = 'lotbo_profil_bienvenue_vu'
const CLE_SON = 'lotbo_apercu_son_session'

const CSS = `
.ap-bv span{display:inline-block;opacity:0;transform:translateY(8px);transition:opacity .35s ease,transform .35s ease}
.ap-bv span.v{opacity:1;transform:none}
.ap-k{background:var(--lb-surface, #fff);border:1px solid var(--lb-bord, #E8E0D0);border-radius:calc(14px * var(--lb-rayon, 1));padding:14px}
.ap-k b{display:block;font-size:calc(24px * var(--lb-echelle, 1));line-height:1.1}
.ap-k small{color:var(--lb-doux, #8C5A40);font-size:calc(12px * var(--lb-echelle, 1))}
.ap-g4{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:10px;margin-bottom:12px}
.ap-g2{display:grid;grid-template-columns:minmax(0,1fr);gap:12px}
.ap-prog{height:10px;border-radius:99px;background:var(--lb-puce, #EFE6D6);overflow:hidden}
.ap-prog div{height:100%;width:0;background:linear-gradient(90deg,var(--lb-accent, #C8431A),#D4A820);border-radius:99px;transition:width 1.4s cubic-bezier(.2,.8,.2,1)}
.ap-bulle{display:flex;flex-direction:column;gap:10px;background:#1A1410;color:#F7F2E8;border-radius:calc(14px * var(--lb-rayon, 1));padding:16px;
  opacity:0;transform:translateY(12px);transition:opacity .6s ease .8s,transform .6s ease .8s}
.ap-bulle.v{opacity:1;transform:none}
.ap-blob{width:40px;height:40px;flex:none;border-radius:46% 54% 50% 50%;background:radial-gradient(circle at 35% 35%,#F2B38E,var(--lb-accent, #C8431A));animation:ap-respire 3s ease-in-out infinite}
@keyframes ap-respire{0%,100%{transform:scale(1)}50%{transform:scale(1.06)}}
.ap-li{display:flex;gap:8px;align-items:center;padding:8px 0;border-top:1px solid var(--lb-bord, #F0E8DA);font-size:calc(13px * var(--lb-echelle, 1));color:var(--lb-texte, #1A1410)}
.ap-li:first-of-type{border-top:none}
.ap-bdg{display:flex;gap:10px;overflow-x:auto;scrollbar-width:none;padding:4px 2px 8px}
.ap-b{flex:none;display:flex;flex-direction:column;align-items:center;gap:4px;width:72px;font-size:calc(11px * var(--lb-echelle, 1));color:var(--lb-doux, #5C4A3E);text-align:center;opacity:0;transform:scale(.6)}
.ap-b.v{animation:ap-pop .5s cubic-bezier(.2,1.4,.4,1) forwards}
.ap-b i{font-style:normal;width:46px;height:46px;border-radius:50%;display:flex;align-items:center;justify-content:center;font-size:calc(22px * var(--lb-echelle, 1));background:radial-gradient(circle at 30% 25%,var(--lb-puce, #F3E9DF),var(--lb-puce, #E8DCCB) 60%,#CDB9A0)}
.ap-b.or i{background:radial-gradient(circle at 30% 25%,var(--lb-puce, #FFF3C4),#E9C85A 50%,#B8901C);animation:ap-brille 2.6s ease-in-out 1s infinite}
@keyframes ap-pop{to{opacity:1;transform:none}}
@keyframes ap-brille{0%,100%{box-shadow:0 0 0 rgba(212,168,32,0)}50%{box-shadow:0 0 12px rgba(212,168,32,.75)}}
@media (min-width:700px){.ap-g4{grid-template-columns:repeat(4,minmax(0,1fr))}.ap-g2{grid-template-columns:minmax(0,1.2fr) minmax(0,1fr)}}
@media (prefers-reduced-motion:reduce){.ap-bv span,.ap-bulle,.ap-prog div{transition:none}.ap-blob,.ap-b.or i{animation:none}.ap-b{opacity:1;transform:none}.ap-b.v{animation:none}}
`

const remplir = (s: string, v: Record<string, string | number>) => s.replace(/\{(\w+)\}/g, (_, k: string) => String(v[k] ?? ''))

export default function ApercuProfil({ t, statuts, locale, nom, publies, enAttente, points, favoris, rang, nbContrib, prochain, activites, badges, onVoirBadges, entete }: {
  t: TextesApercu
  statuts: Statuts
  locale: string
  nom: string
  publies: number
  enAttente: number
  points: number
  favoris: number
  rang: number | null
  nbContrib: number
  prochain: { label: string; seuil: number; seuilPrecedent: number } | null
  activites: Activite[]
  badges: BadgeApercu[]
  onVoirBadges: () => void
  entete?: React.ReactNode
}) {
  // Première visite de l'Aperçu sur cet appareil : « Bienvenue », sinon « Bon retour »
  const [premiere] = useState(() => {
    try { return typeof window !== 'undefined' && !localStorage.getItem(CLE_BIENVENUE) } catch { return false }
  })
  const [mots, setMots] = useState(0)
  const [visible, setVisible] = useState(false)
  const [ferme, setFerme] = useState(false)

  const titre = remplir(premiere ? t.bienvenue : t.bonRetour, { nom }).split(' ')

  useEffect(() => {
    try { localStorage.setItem(CLE_BIENVENUE, '1') } catch { /* stockage indisponible */ }
    const reduit = animationsReduites()
    const minuteries: ReturnType<typeof setTimeout>[] = []
    if (reduit) {
      minuteries.push(setTimeout(() => { setMots(titre.length); setVisible(true) }, 0))
    } else {
      titre.forEach((_, i) => minuteries.push(setTimeout(() => setMots(i + 1), 120 * i)))
      minuteries.push(setTimeout(() => setVisible(true), 60))
    }
    // Le son de l'Assistant, une fois par visite, quand sa carte apparaît
    minuteries.push(setTimeout(() => {
      try {
        if (!sessionStorage.getItem(CLE_SON)) { sessionStorage.setItem(CLE_SON, '1'); jouerBipLoyita() }
      } catch { /* stockage indisponible */ }
    }, reduit ? 0 : 900))
    return () => minuteries.forEach(clearTimeout)
    // Animation jouée une fois à l'ouverture de l'Aperçu
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const restant = prochain ? prochain.seuil - nbContrib : 0
  const pct = prochain
    ? Math.max(0, Math.min(100, Math.round(((nbContrib - prochain.seuilPrecedent) / Math.max(1, prochain.seuil - prochain.seuilPrecedent)) * 100)))
    : 100

  // Message de l'Assistant : une seule règle, la plus utile
  const message = publies + enAttente === 0 && nbContrib === 0 ? t.msgPremier
    : enAttente > 0 ? remplir(t.msgEnAttente, { n: enAttente })
    : !prochain ? t.msgTous
    : restant <= 5 ? remplir(restant === 1 ? t.msgProche1 : t.msgProcheN, { n: restant, badge: prochain.label })
    : remplir(restant === 1 ? t.msgProgression1 : t.msgProgressionN, { n: restant, badge: prochain.label })

  const cles = Object.keys(statuts) as (keyof Statuts)[]
  const statut = (s: string) => (cles.includes(s as keyof Statuts) ? statuts[s as keyof Statuts] : s)

  return (
    <section>
      <style>{CSS}</style>
      <h1 className="ap-bv" aria-label={titre.join(' ')} style={{ fontFamily: 'serif', fontStyle: 'italic', fontSize: 'calc(26px * var(--lb-echelle, 1))', margin: 0, minHeight: 32 }}>
        {titre.map((m, i) => <span key={i} aria-hidden="true" className={i < mots ? 'v' : ''}>{m}&nbsp;</span>)}
      </h1>
      <p style={{ color: 'var(--lb-doux, #8C5A40)', margin: '4px 0 16px', fontSize: 'calc(14px * var(--lb-echelle, 1))' }}>{premiere ? t.sousBienvenue : t.sousBonRetour}</p>

      {entete}

      {badges.length > 0 && (
        <div className="ap-k" style={{ marginBottom: 12 }}>
          <div style={{ display: 'flex', alignItems: 'baseline', justifyContent: 'space-between', marginBottom: 6 }}>
            <p style={{ fontWeight: 700, margin: 0, fontSize: 'calc(14px * var(--lb-echelle, 1))' }}>{t.tesBadges} · {badges.length}</p>
            <button type="button" onClick={onVoirBadges} style={{ background: 'none', border: 'none', color: 'var(--lb-accent, #C8431A)', fontWeight: 700, fontSize: 'calc(13px * var(--lb-echelle, 1))', cursor: 'pointer' }}>{t.voirTous}</button>
          </div>
          <div className="ap-bdg">
            {badges.map((b, i) => (
              <span key={b.id} className={`ap-b${b.or ? ' or' : ''}${visible ? ' v' : ''}`} style={{ animationDelay: `${0.15 + i * 0.09}s` }}>
                <i aria-hidden="true">{b.emoji}</i>{b.label}
              </span>
            ))}
          </div>
        </div>
      )}

      <div className="ap-g4">
        <div className="ap-k"><b><CompteurAnime valeur={publies} locale={locale} /></b><small>{t.publies}</small></div>
        <div className="ap-k"><b><CompteurAnime valeur={points} locale={locale} /></b><small>{t.points}</small></div>
        <div className="ap-k"><b><CompteurAnime valeur={favoris} locale={locale} /></b><small>{t.favoris}</small></div>
        <div className="ap-k"><b>{rang !== null ? <>n° <CompteurAnime valeur={rang} locale={locale} /></> : '—'}</b><small>{t.rang}</small></div>
      </div>

      <div className="ap-g2" style={ferme ? { gridTemplateColumns: 'minmax(0,1fr)' } : undefined}>
        <div className="ap-k">
          {prochain ? (
            <>
              <p style={{ fontWeight: 700, margin: '0 0 8px', fontSize: 'calc(14px * var(--lb-echelle, 1))' }}>{remplir(t.prochainBadge, { badge: prochain.label })}</p>
              <div className="ap-prog" role="progressbar" aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100}>
                <div style={{ width: visible ? `${pct}%` : 0 }} />
              </div>
              <p style={{ color: 'var(--lb-doux, #8C5A40)', fontSize: 'calc(12px * var(--lb-echelle, 1))', margin: '6px 0 12px' }}>{remplir(restant === 1 ? t.restant1 : t.restantN, { pct, n: restant })}</p>
            </>
          ) : (
            <p style={{ fontWeight: 700, margin: '0 0 12px', fontSize: 'calc(14px * var(--lb-echelle, 1))' }}>{t.tousObtenus}</p>
          )}
          <p style={{ fontWeight: 700, margin: '0 0 2px', fontSize: 'calc(14px * var(--lb-echelle, 1))' }}>{t.activites}</p>
          {activites.length === 0 ? (
            <p style={{ color: 'var(--lb-doux, #8C5A40)', fontSize: 'calc(13px * var(--lb-echelle, 1))', margin: '6px 0 0' }}>{t.aucuneActivite}</p>
          ) : activites.slice(0, 3).map(a => (
            <a key={a.id} href={`/evenement/${a.id}`} className="ap-li" style={{ textDecoration: 'none' }}>
              <span style={{ color: a.statut === 'approuve' ? 'var(--lb-accent, #C8431A)' : 'var(--lb-doux, #8C5A40)', display: 'inline-flex' }}><Icone nom={a.statut === 'approuve' ? 'coche' : 'heure'} taille={16} /></span>
              <span style={{ flex: 1, minWidth: 0, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{a.titre || '—'}</span>
              <span style={{ color: 'var(--lb-doux, #8C5A40)', fontSize: 'calc(12px * var(--lb-echelle, 1))', flex: 'none' }}>{statut(a.statut)}</span>
            </a>
          ))}
        </div>

        {!ferme && <div className={`ap-bulle${visible ? ' v' : ''}`} role="status">
          <div style={{ display: 'flex', gap: 10, alignItems: 'center' }}>
            <span className="ap-blob" aria-hidden="true" />
            <b style={{ fontSize: 'calc(13px * var(--lb-echelle, 1))' }}>{t.assistant}</b>
          </div>
          <p style={{ margin: 0, fontSize: 'calc(14px * var(--lb-echelle, 1))', lineHeight: 1.55 }}>{message}</p>
          <div style={{ display: 'flex', gap: 8, marginTop: 'auto', flexWrap: 'wrap' }}>
            <a href="/ajouter" style={{ background: 'var(--lb-accent, #C8431A)', color: '#fff', borderRadius: 999, padding: '8px 14px', fontSize: 'calc(13px * var(--lb-echelle, 1))', fontWeight: 700, textDecoration: 'none' }}>+ {t.ajouter}</a>
            <button type="button" onClick={() => setFerme(true)} style={{ background: 'none', border: '1px solid #5C4A3E', color: '#C9B79F', borderRadius: 999, padding: '8px 14px', fontSize: 'calc(13px * var(--lb-echelle, 1))', cursor: 'pointer' }}>{t.plusTard}</button>
          </div>
        </div>}
      </div>
    </section>
  )
}
