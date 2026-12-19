'use client'

import { useCallback, useEffect, useState } from 'react'
import Link from 'next/link'
import { useParams, usePathname, useRouter } from 'next/navigation'
import { supabase } from '../../../../lib/supabase'
import { useLangue } from '../../../../lib/useLangue'
import { getTraductions } from '../../../../lib/i18n'
import type fr from '../../../messages/fr.json'
import { Icone } from '../../../../components/IconesEvenement'
import TiroirMobile from '../../../../components/TiroirMobile'
import {
  ContexteDonneesGestion, ContexteEspaceGestion, type DonneesGestion, type RoleGestion, VUES_URL,
} from '../../../../lib/organisation/contexteGestion'

type NomIcone = Parameters<typeof Icone>[0]['nom']
type CleRail = keyof typeof fr.organisation.gestion.rail

interface Entree { cle: CleRail; chemin: string; icone: NomIcone; roles: RoleGestion[]; bientot?: boolean; fonctionnalite?: 'avis' }

const ENTREES: Entree[] = [
  { cle: 'evenements', chemin: 'evenements', icone: 'date', roles: ['owner', 'admin', 'editeur'] },
  { cle: 'membres', chemin: 'membres', icone: 'equipe', roles: ['owner', 'admin'] },
  { cle: 'badges', chemin: 'badges', icone: 'badge', roles: ['owner', 'admin', 'editeur'] },
  { cle: 'avis', chemin: 'avis', icone: 'favori', roles: ['owner', 'admin'], fonctionnalite: 'avis' },
  { cle: 'stats', chemin: 'statistiques', icone: 'stats', roles: ['owner', 'admin', 'editeur'] },
  { cle: 'reglages', chemin: 'reglages', icone: 'gerer', roles: ['owner', 'admin'] },
  { cle: 'facture', chemin: 'facture', icone: 'formulaire', roles: ['owner', 'admin'], bientot: true },
  { cle: 'brand', chemin: 'brand', icone: 'art', roles: ['owner', 'admin', 'editeur'], bientot: true },
  { cle: 'promouvoir', chemin: 'promouvoir', icone: 'cible', roles: ['owner', 'admin', 'editeur'], bientot: true },
]

const CSS = `
.og { min-height: 100dvh; background: var(--lb-fond, #F7F2E8); color: var(--lb-texte, #1A1410); }
.og-rail, .og-panneau, .og-entete { display: none; }
.og-haut { position: sticky; top: 0; z-index: 40; height: 52px; background: #1A1410; color: #F7F2E8; display: flex; align-items: center; gap: 10px; padding: 0 14px; }
.og-haut a { color: #F7F2E8; text-decoration: none; }
.og-logo { width: 30px; height: 30px; border-radius: calc(8px * var(--lb-rayon, 1)); object-fit: cover; background: var(--lb-accent, #C8431A); flex: none; display: inline-block; }
.og-nom { font-weight: 700; font-size: calc(15px * var(--lb-echelle, 1)); min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; flex: 1; }
.og-voir { display: inline-flex; align-items: center; gap: 6px; font-size: calc(12px * var(--lb-echelle, 1)); color: #C9B79F !important; white-space: nowrap; }
.og-contenu { padding: 16px 16px 96px; min-width: 0; flex: 1; }
.og-sous { display: flex; gap: 6px; overflow-x: auto; margin-bottom: 16px; }
.og-sous a { flex: none; display: inline-flex; align-items: center; gap: 6px; padding: 7px 14px; border-radius: 999px; background: var(--lb-surface, #fff); border: 1px solid var(--lb-bord, #E8E0D0); color: var(--lb-doux, #5C4A3E); font-size: calc(13px * var(--lb-echelle, 1)); font-weight: 600; text-decoration: none; }
.og-sous a.on { background: #1A1410; border-color: #1A1410; color: #F7F2E8; }
.og-nb { font-size: calc(11px * var(--lb-echelle, 1)); opacity: .75; }
.og-menu { display: inline-flex; align-items: center; justify-content: center; width: 44px; height: 44px; margin-left: -10px; background: none; border: none; color: #F7F2E8; cursor: pointer; }
.og-tm-org { display: flex; align-items: center; gap: 12px; padding: 4px 10px 14px; color: #F7F2E8; border-bottom: 1px solid rgba(255,255,255,.08); margin-bottom: 8px; }
.og-badge-bientot { margin-left: auto; font-size: calc(10px * var(--lb-echelle, 1)); font-weight: 700; text-transform: uppercase; letter-spacing: .04em; background: var(--lb-puce, #EFE6D6); color: var(--lb-doux, #8C5A40); border-radius: 999px; padding: 2px 8px; }
.og-deux > * { min-width: 0; }
.og-table { background: var(--lb-surface, #fff); border: 1px solid var(--lb-bord, #E8E0D0); border-radius: calc(14px * var(--lb-rayon, 1)); overflow: hidden; }
.og-ev { display: grid; grid-template-columns: 56px minmax(0, 1fr) auto; grid-template-areas: "img txt mod" "img st mod"; column-gap: 12px; row-gap: 4px; align-items: center; padding: 10px 12px; border-bottom: 1px solid var(--lb-bord, #F0E8DA); }
.og-table li:last-child .og-ev, .og-table li.og-ev:last-child { border-bottom: none; }
.og-ev > :nth-child(1) { grid-area: img; } .og-ev > :nth-child(2) { grid-area: txt; } .og-ev-statut { grid-area: st; } .og-ev-modifier { grid-area: mod; }
.og-ev-tete, .og-ev-date { display: none; }
.og-ev-img { width: 56px; height: 56px; border-radius: calc(10px * var(--lb-rayon, 1)); object-fit: cover; background: var(--lb-puce, #EFE6D6); display: block; }
.og-ev-titre { color: var(--lb-texte, #1A1410); font-weight: 700; font-size: calc(15px * var(--lb-echelle, 1)); text-decoration: none; display: block; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.og-ev-lieu, .og-ev-date-mobile { margin: 2px 0 0; font-size: calc(12px * var(--lb-echelle, 1)); color: var(--lb-doux, #5C4A3E); overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.og-ev-modifier { display: inline-flex; align-items: center; gap: 6px; color: var(--lb-texte, #1A1410); border: 1px solid var(--lb-bord, #E8E0D0); border-radius: 999px; padding: 7px 12px; font-size: calc(13px * var(--lb-echelle, 1)); font-weight: 600; text-decoration: none; white-space: nowrap; }
@media (max-width: 599px) { .og-ev-modifier span { display: none; } }
.og-ev > .og-ev-confirm { grid-column: 1 / -1 !important; grid-row: auto !important; }
@media (min-width: 900px) {
  .og-haut, .og-sous { display: none; }
  .og-rail { display: flex; flex-direction: column; position: fixed; top: 0; bottom: 0; left: 0; z-index: 60; width: 56px; background: #1A1410; overflow: hidden; transition: width .18s ease, box-shadow .18s ease; }
  .og-rail:hover, .og-rail:focus-within { width: 212px; box-shadow: 8px 0 24px rgba(0,0,0,.25); }
  .og-rail-org { height: 56px; flex: none; display: flex; align-items: center; gap: 12px; padding: 0 13px; color: #F7F2E8; white-space: nowrap; border-bottom: 1px solid rgba(255,255,255,.08); margin-bottom: 6px; }
  .og-it { display: flex; align-items: center; gap: 14px; height: 42px; flex: none; padding: 0 18px; color: #C9B79F; font-size: calc(13px * var(--lb-echelle, 1)); font-weight: 600; white-space: nowrap; text-decoration: none; }
  .og-it:hover { color: #F7F2E8; background: color-mix(in srgb, var(--lb-surface, #FFFFFF) 5%, transparent); }
  .og-it.on { color: #F7F2E8; background: color-mix(in srgb, var(--lb-accent, #C8431A) 28%, transparent); box-shadow: inset 3px 0 var(--lb-accent, #C8431A); }
  .og-it svg { flex: none; }
  .og-lb { opacity: 0; transition: opacity .12s; display: flex; align-items: center; gap: 8px; flex: 1; min-width: 0; }
  .og-rail:hover .og-lb, .og-rail:focus-within .og-lb { opacity: 1; }
  .og-rail .og-badge-bientot { background: color-mix(in srgb, var(--lb-surface, #FFFFFF) 8%, transparent); color: #C9B79F; }
  .og-rail-bas { margin-top: auto; border-top: 1px solid rgba(255,255,255,.08); padding: 6px 0; }
  .og-droite { margin-left: 56px; }
  .og-entete { position: sticky; top: 0; z-index: 40; height: 52px; background: #1A1410; color: #F7F2E8; display: flex; align-items: center; gap: 10px; padding: 0 24px; }
  .og-entete a { color: #C9B79F; text-decoration: none; display: inline-flex; align-items: center; gap: 6px; font-size: calc(13px * var(--lb-echelle, 1)); margin-left: auto; white-space: nowrap; }
  .og-entete a:hover { color: #F7F2E8; }
  .og-corps { display: flex; align-items: flex-start; }
  .og-panneau { display: block; position: sticky; top: 52px; width: 216px; flex: none; height: calc(100dvh - 52px); overflow-y: auto; background: var(--lb-puce, #F2EBDD); border-right: 1px solid var(--lb-bord, #E8E0D0); padding: 16px 10px; }
  .og-panneau-t { margin: 0 0 10px 8px; font-size: calc(11px * var(--lb-echelle, 1)); font-weight: 700; text-transform: uppercase; letter-spacing: .06em; color: var(--lb-doux, #8C5A40); }
  .og-panneau a { display: flex; align-items: center; justify-content: space-between; padding: 8px 10px; border-radius: calc(8px * var(--lb-rayon, 1)); color: var(--lb-doux, #3D2F25); font-size: calc(14px * var(--lb-echelle, 1)); text-decoration: none; margin-bottom: 2px; }
  .og-panneau a:hover { background: color-mix(in srgb, var(--lb-surface, #FFFFFF) 60%, transparent); }
  .og-panneau a.og-sep { margin-top: 12px; position: relative; }
  .og-panneau a.og-sep::before { content: ''; position: absolute; left: 6px; right: 6px; top: -7px; border-top: 1px solid var(--lb-bord, #E8E0D0); }
  .og-panneau a.on { background: var(--lb-surface, #fff); color: var(--lb-texte, #1A1410); font-weight: 700; box-shadow: inset 3px 0 var(--lb-accent, #C8431A); }
  .og-contenu { padding: 28px 40px 56px; }
  .og-deux { display: grid; grid-template-columns: minmax(0, 1fr) minmax(0, 1fr); gap: 24px; align-items: start; }
  .og-form { display: grid !important; grid-template-columns: minmax(0, 1fr) minmax(0, 1fr); column-gap: 24px; row-gap: 20px; }
  .og-form > .og-plein { grid-column: 1 / -1; }
  .og-ev { grid-template-columns: 56px minmax(0, 1fr) 190px 120px auto; grid-template-areas: none; }
  .og-ev > * { grid-area: auto !important; }
  .og-ev-tete { display: grid; padding: 8px 12px; font-size: calc(11px * var(--lb-echelle, 1)); font-weight: 700; text-transform: uppercase; letter-spacing: .05em; color: var(--lb-doux, #8C5A40); background: var(--lb-puce, #FBF7EF); border-bottom: 1px solid var(--lb-bord, #E8E0D0); }
  .og-ev-date { display: block; font-size: calc(13px * var(--lb-echelle, 1)); color: var(--lb-doux, #3D2F25); }
  .og-ev-date-mobile { display: none; }
}
@media (prefers-reduced-motion: reduce) { .og-rail, .og-lb { transition: none; } }
`

export default function LayoutGestionOrganisation({ children }: { children: React.ReactNode }) {
  const params = useParams()
  const slug = params.slug as string
  const pathname = usePathname() ?? ''
  const router = useRouter()
  const { langue } = useLangue()
  const tr = getTraductions(langue) as typeof fr
  const tg = tr.organisation.gestion
  const [donnees, setDonnees] = useState<DonneesGestion | null>(null)
  const [tiroir, setTiroir] = useState(false)
  const fermerTiroir = useCallback(() => setTiroir(false), [])

  useEffect(() => {
    let actif = true
    const charger = async () => {
      const { data: s } = await supabase.auth.getSession()
      if (!s.session) { router.replace(`/login?redirect=${encodeURIComponent(pathname)}`); return }
      const { data: org } = await supabase.from('organisations').select('id').eq('slug', slug).maybeSingle()
      if (!org) { router.replace('/organisations'); return }
      const res = await fetch(`/api/organisation/${org.id as string}/gestion`, { headers: { Authorization: `Bearer ${s.session.access_token}` } })
      if (!res.ok) { router.replace(`/organisation/${slug}`); return }
      const json = await res.json() as DonneesGestion
      if (actif) setDonnees(json)
    }
    const minuterie = setTimeout(charger, 0)
    return () => { actif = false; clearTimeout(minuterie) }
    // Rechargé seulement quand l'organisation change, pas à chaque navigation interne
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [slug])

  const base = `/organisation/${slug}/gerer`
  const segment = pathname.slice(base.length + 1).split('/')
  const actuel = segment[0] || 'evenements'
  const vueActuelle = segment[1] ?? 'a-venir'

  if (!donnees) {
    return (
      <div className="og">
        <style>{CSS}</style>
        <p style={{ padding: 40, color: 'var(--lb-doux, #8C5A40)', textAlign: 'center', width: '100%' }}>{tg.chargement}</p>
      </div>
    )
  }

  const entrees = ENTREES.filter(e => e.roles.includes(donnees.role) && (e.fonctionnalite !== 'avis' || !!donnees.avisVisible))

  const lien = (e: Entree) => `${base}/${e.chemin}${e.cle === 'evenements' ? '/a-venir' : ''}`
  const bientot = (e: Entree) => e.bientot ? <span className="og-badge-bientot">{tg.bientot}</span> : null
  const logo = donnees.org.logo_url
    ? <img src={donnees.org.logo_url} alt="" className="og-logo" />
    : <span className="og-logo" aria-hidden="true" />

  const sousMenu = VUES_URL.map(v => (
    <Link key={v.url} href={`${base}/evenements/${v.url}`} className={actuel === 'evenements' && vueActuelle === v.url ? 'on' : ''}
      aria-current={actuel === 'evenements' && vueActuelle === v.url ? 'page' : undefined}>
      {tg.vues[v.vue]} <span className="og-nb">{donnees.compteurs[v.vue]}</span>
    </Link>
  )).concat(
    <Link key="brouillons" href={`${base}/evenements/brouillons`} className={`og-sep${actuel === 'evenements' && vueActuelle === 'brouillons' ? ' on' : ''}`}
      aria-current={actuel === 'evenements' && vueActuelle === 'brouillons' ? 'page' : undefined}>
      {tg.brouillons} <span className="og-nb">{donnees.compteurs.brouillons}</span>
    </Link>
  )

  return (
    <ContexteDonneesGestion.Provider value={donnees}>
      <ContexteEspaceGestion.Provider value={true}>
        <div className="og">
          <style>{CSS}</style>

          {/* Rail (ordinateur) : icônes, déployé au survol comme l'admin */}
          <nav className="og-rail" aria-label={tg.titre}>
            <div className="og-rail-org">
              {logo}
              <span className="og-lb og-nom">{donnees.org.nom}</span>
            </div>
            {entrees.map(e => (
              <Link key={e.cle} href={lien(e)} className={`og-it${actuel === e.chemin ? ' on' : ''}`} aria-current={actuel === e.chemin ? 'page' : undefined} aria-label={tg.rail[e.cle]}>
                <Icone nom={e.icone} taille={20} />
                <span className="og-lb">{tg.rail[e.cle]}{bientot(e)}</span>
              </Link>
            ))}
            <div className="og-rail-bas">
              <Link href={`/organisation/${slug}`} className="og-it" aria-label={tg.voirPage}>
                <Icone nom="oeil" taille={20} /><span className="og-lb">{tg.voirPage}</span>
              </Link>
            </div>
          </nav>

          <div className="og-droite">
            {/* Barre du haut (mobile) */}
            <header className="og-haut">
              <button type="button" className="og-menu" onClick={() => setTiroir(true)} aria-label={tg.menu} aria-expanded={tiroir}>
                <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true"><path d="M4 6h16M4 12h16M4 18h16" /></svg>
              </button>
              {logo}
              <span className="og-nom">{donnees.org.nom}</span>
              <Link href={`/organisation/${slug}`} className="og-voir"><Icone nom="oeil" taille={15} />{tg.voirPage}</Link>
            </header>

            {/* Barre du haut (ordinateur) */}
            <header className="og-entete">
              <span className="og-nom">{donnees.org.nom}</span>
              <Link href={`/organisation/${slug}`}><Icone nom="oeil" taille={15} />{tg.voirPage}</Link>
            </header>

            <div className="og-corps">
              {/* Sous-menu (ordinateur) : seulement pour les rubriques qui en ont un */}
              {actuel === 'evenements' && (
                <nav className="og-panneau" aria-label={tg.rail.evenements}>
                  <p className="og-panneau-t">{tg.rail.evenements}</p>
                  {sousMenu}
                </nav>
              )}
              <div className="og-contenu">
                {actuel === 'evenements' && <nav className="og-sous" aria-label={tg.rail.evenements}>{sousMenu}</nav>}
                {children}
              </div>
            </div>
          </div>

          {/* Tiroir (mobile), comme Gmail ; la barre du bas LOTBO reste */}
          <TiroirMobile ouvert={tiroir} onFermer={fermerTiroir} titre={tg.titre}
            entete={<div className="og-tm-org">{logo}<span className="og-nom">{donnees.org.nom}</span></div>}>
            {entrees.map(e => (
              <div key={e.cle}>
                <Link href={lien(e)} className={actuel === e.chemin && e.cle !== 'evenements' ? 'on' : ''} aria-current={actuel === e.chemin ? 'page' : undefined} onClick={fermerTiroir}>
                  <Icone nom={e.icone} taille={20} />{tg.rail[e.cle]}{bientot(e)}
                </Link>
                {e.cle === 'evenements' && [...VUES_URL.map(v => ({ url: v.url, libelle: tg.vues[v.vue], nb: donnees.compteurs[v.vue] })), { url: 'brouillons', libelle: tg.brouillons, nb: donnees.compteurs.brouillons }].map(v => (
                  <Link key={v.url} href={`${base}/evenements/${v.url}`} onClick={fermerTiroir}
                    className={`tm-sous${actuel === 'evenements' && vueActuelle === v.url ? ' on' : ''}`}
                    aria-current={actuel === 'evenements' && vueActuelle === v.url ? 'page' : undefined}>
                    {v.libelle}<span className="tm-nb">{v.nb}</span>
                  </Link>
                ))}
              </div>
            ))}
            <div className="tm-sep" />
            <Link href={`/organisation/${slug}`} onClick={fermerTiroir}><Icone nom="oeil" taille={20} />{tg.voirPage}</Link>
          </TiroirMobile>
        </div>
      </ContexteEspaceGestion.Provider>
    </ContexteDonneesGestion.Provider>
  )
}
