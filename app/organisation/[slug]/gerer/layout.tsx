'use client'

import { useEffect, useState } from 'react'
import Link from 'next/link'
import { useParams, usePathname, useRouter } from 'next/navigation'
import { supabase } from '../../../../lib/supabase'
import { useLangue } from '../../../../lib/useLangue'
import { getTraductions } from '../../../../lib/i18n'
import type fr from '../../../messages/fr.json'
import { Icone } from '../../../../components/IconesEvenement'
import {
  ContexteDonneesGestion, ContexteEspaceGestion, type DonneesGestion, type RoleGestion, VUES_URL,
} from '../../../../lib/organisation/contexteGestion'

type NomIcone = Parameters<typeof Icone>[0]['nom']
type CleRail = keyof typeof fr.organisation.gestion.rail

interface Entree { cle: CleRail; chemin: string; icone: NomIcone; roles: RoleGestion[]; bientot?: boolean }

const ENTREES: Entree[] = [
  { cle: 'evenements', chemin: 'evenements', icone: 'date', roles: ['owner', 'admin', 'editeur'] },
  { cle: 'membres', chemin: 'membres', icone: 'equipe', roles: ['owner', 'admin'] },
  { cle: 'badges', chemin: 'badges', icone: 'badge', roles: ['owner', 'admin', 'editeur'] },
  { cle: 'stats', chemin: 'statistiques', icone: 'stats', roles: ['owner', 'admin', 'editeur'] },
  { cle: 'reglages', chemin: 'reglages', icone: 'gerer', roles: ['owner', 'admin'] },
  { cle: 'facture', chemin: 'facture', icone: 'formulaire', roles: ['owner', 'admin'], bientot: true },
  { cle: 'brand', chemin: 'brand', icone: 'art', roles: ['owner', 'admin', 'editeur'], bientot: true },
  { cle: 'promouvoir', chemin: 'promouvoir', icone: 'cible', roles: ['owner', 'admin', 'editeur'], bientot: true },
]

// Barre du bas sur mobile : 4 entrées fixes + « Plus »
const BAS: CleRail[] = ['evenements', 'membres', 'reglages', 'badges']

const CSS = `
.og { min-height: 100dvh; background: #F7F2E8; color: #1A1410; }
.og-rail, .og-panneau, .og-entete { display: none; }
.og-haut { position: sticky; top: 0; z-index: 40; height: 52px; background: #1A1410; color: #F7F2E8; display: flex; align-items: center; gap: 10px; padding: 0 14px; }
.og-haut a { color: #F7F2E8; text-decoration: none; }
.og-logo { width: 30px; height: 30px; border-radius: 8px; object-fit: cover; background: #C8431A; flex: none; display: inline-block; }
.og-nom { font-weight: 700; font-size: 15px; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; flex: 1; }
.og-voir { display: inline-flex; align-items: center; gap: 6px; font-size: 12px; color: #C9B79F !important; white-space: nowrap; }
.og-contenu { padding: 16px 16px 96px; min-width: 0; flex: 1; }
.og-sous { display: flex; gap: 6px; overflow-x: auto; margin-bottom: 16px; }
.og-sous a { flex: none; display: inline-flex; align-items: center; gap: 6px; padding: 7px 14px; border-radius: 999px; background: #fff; border: 1px solid #E8E0D0; color: #5C4A3E; font-size: 13px; font-weight: 600; text-decoration: none; }
.og-sous a.on { background: #1A1410; border-color: #1A1410; color: #F7F2E8; }
.og-nb { font-size: 11px; opacity: .75; }
.og-bas { position: fixed; left: 0; right: 0; bottom: 0; z-index: 50; background: #1A1410; display: flex; padding: 6px 4px calc(6px + env(safe-area-inset-bottom)); }
.og-bas a, .og-bas button { flex: 1; display: flex; flex-direction: column; align-items: center; gap: 3px; background: none; border: none; color: #C9B79F; font-size: 11px; font-weight: 600; text-decoration: none; padding: 4px 0; cursor: pointer; }
.og-bas .on { color: #F7F2E8; }
.og-bas .on svg { color: #C8431A; }
.og-plus-fond { position: fixed; inset: 0; z-index: 55; background: rgba(0,0,0,.5); }
.og-plus { position: fixed; left: 0; right: 0; bottom: 0; z-index: 56; background: #F7F2E8; border-radius: 20px 20px 0 0; padding: 14px 12px calc(20px + env(safe-area-inset-bottom)); }
.og-plus a { display: flex; align-items: center; gap: 12px; padding: 12px; border-radius: 10px; color: #1A1410; text-decoration: none; font-size: 15px; font-weight: 600; }
.og-plus a.on { background: #fff; }
.og-badge-bientot { margin-left: auto; font-size: 10px; font-weight: 700; text-transform: uppercase; letter-spacing: .04em; background: #EFE6D6; color: #8C5A40; border-radius: 999px; padding: 2px 8px; }
.og-deux > * { min-width: 0; }
.og-table { background: #fff; border: 1px solid #E8E0D0; border-radius: 14px; overflow: hidden; }
.og-ev { display: grid; grid-template-columns: 56px minmax(0, 1fr) auto; grid-template-areas: "img txt mod" "img st mod"; column-gap: 12px; row-gap: 4px; align-items: center; padding: 10px 12px; border-bottom: 1px solid #F0E8DA; }
.og-table li:last-child .og-ev, .og-table li.og-ev:last-child { border-bottom: none; }
.og-ev > :nth-child(1) { grid-area: img; } .og-ev > :nth-child(2) { grid-area: txt; } .og-ev-statut { grid-area: st; } .og-ev-modifier { grid-area: mod; }
.og-ev-tete, .og-ev-date { display: none; }
.og-ev-img { width: 56px; height: 56px; border-radius: 10px; object-fit: cover; background: #EFE6D6; display: block; }
.og-ev-titre { color: #1A1410; font-weight: 700; font-size: 15px; text-decoration: none; display: block; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.og-ev-lieu, .og-ev-date-mobile { margin: 2px 0 0; font-size: 12px; color: #5C4A3E; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.og-ev-modifier { display: inline-flex; align-items: center; gap: 6px; color: #1A1410; border: 1px solid #E8E0D0; border-radius: 999px; padding: 7px 12px; font-size: 13px; font-weight: 600; text-decoration: none; white-space: nowrap; }
@media (max-width: 599px) { .og-ev-modifier span { display: none; } }
.og-ev > .og-ev-confirm { grid-column: 1 / -1 !important; grid-row: auto !important; }
@media (min-width: 900px) {
  .og-haut, .og-bas, .og-sous { display: none; }
  .og-rail { display: flex; flex-direction: column; position: fixed; top: 0; bottom: 0; left: 0; z-index: 60; width: 56px; background: #1A1410; overflow: hidden; transition: width .18s ease, box-shadow .18s ease; }
  .og-rail:hover, .og-rail:focus-within { width: 212px; box-shadow: 8px 0 24px rgba(0,0,0,.25); }
  .og-rail-org { height: 56px; flex: none; display: flex; align-items: center; gap: 12px; padding: 0 13px; color: #F7F2E8; white-space: nowrap; border-bottom: 1px solid rgba(255,255,255,.08); margin-bottom: 6px; }
  .og-it { display: flex; align-items: center; gap: 14px; height: 42px; flex: none; padding: 0 18px; color: #C9B79F; font-size: 13px; font-weight: 600; white-space: nowrap; text-decoration: none; }
  .og-it:hover { color: #F7F2E8; background: rgba(255,255,255,.05); }
  .og-it.on { color: #F7F2E8; background: rgba(200,67,26,.28); box-shadow: inset 3px 0 #C8431A; }
  .og-it svg { flex: none; }
  .og-lb { opacity: 0; transition: opacity .12s; display: flex; align-items: center; gap: 8px; flex: 1; min-width: 0; }
  .og-rail:hover .og-lb, .og-rail:focus-within .og-lb { opacity: 1; }
  .og-rail .og-badge-bientot { background: rgba(255,255,255,.08); color: #C9B79F; }
  .og-rail-bas { margin-top: auto; border-top: 1px solid rgba(255,255,255,.08); padding: 6px 0; }
  .og-droite { margin-left: 56px; }
  .og-entete { position: sticky; top: 0; z-index: 40; height: 52px; background: #1A1410; color: #F7F2E8; display: flex; align-items: center; gap: 10px; padding: 0 24px; }
  .og-entete a { color: #C9B79F; text-decoration: none; display: inline-flex; align-items: center; gap: 6px; font-size: 13px; margin-left: auto; white-space: nowrap; }
  .og-entete a:hover { color: #F7F2E8; }
  .og-corps { display: flex; align-items: flex-start; }
  .og-panneau { display: block; position: sticky; top: 52px; width: 216px; flex: none; height: calc(100dvh - 52px); overflow-y: auto; background: #F2EBDD; border-right: 1px solid #E8E0D0; padding: 16px 10px; }
  .og-panneau-t { margin: 0 0 10px 8px; font-size: 11px; font-weight: 700; text-transform: uppercase; letter-spacing: .06em; color: #8C5A40; }
  .og-panneau a { display: flex; align-items: center; justify-content: space-between; padding: 8px 10px; border-radius: 8px; color: #3D2F25; font-size: 14px; text-decoration: none; margin-bottom: 2px; }
  .og-panneau a:hover { background: rgba(255,255,255,.6); }
  .og-panneau a.og-sep { margin-top: 12px; position: relative; }
  .og-panneau a.og-sep::before { content: ''; position: absolute; left: 6px; right: 6px; top: -7px; border-top: 1px solid #E8E0D0; }
  .og-panneau a.on { background: #fff; color: #1A1410; font-weight: 700; box-shadow: inset 3px 0 #C8431A; }
  .og-contenu { padding: 28px 40px 56px; }
  .og-deux { display: grid; grid-template-columns: minmax(0, 1fr) minmax(0, 1fr); gap: 24px; align-items: start; }
  .og-form { display: grid !important; grid-template-columns: minmax(0, 1fr) minmax(0, 1fr); column-gap: 24px; row-gap: 20px; }
  .og-form > .og-plein { grid-column: 1 / -1; }
  .og-ev { grid-template-columns: 56px minmax(0, 1fr) 190px 120px auto; grid-template-areas: none; }
  .og-ev > * { grid-area: auto !important; }
  .og-ev-tete { display: grid; padding: 8px 12px; font-size: 11px; font-weight: 700; text-transform: uppercase; letter-spacing: .05em; color: #8C5A40; background: #FBF7EF; border-bottom: 1px solid #E8E0D0; }
  .og-ev-date { display: block; font-size: 13px; color: #3D2F25; }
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
  const [plusOuvert, setPlusOuvert] = useState(false)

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
        <p style={{ padding: 40, color: '#8C5A40', textAlign: 'center', width: '100%' }}>{tg.chargement}</p>
      </div>
    )
  }

  const entrees = ENTREES.filter(e => e.roles.includes(donnees.role))
  const bas = entrees.filter(e => BAS.includes(e.cle))
  const autres = entrees.filter(e => !BAS.includes(e.cle))
  const plusActif = autres.some(e => e.chemin === actuel)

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
              <Link href={`/organisation/${slug}`} aria-label={tg.voirPage} style={{ display: 'inline-flex' }}><Icone nom="retour" taille={20} /></Link>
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

          {/* Barre du bas (mobile) */}
          <nav className="og-bas" aria-label={tg.titre}>
            {bas.map(e => (
              <Link key={e.cle} href={lien(e)} className={actuel === e.chemin ? 'on' : ''} aria-current={actuel === e.chemin ? 'page' : undefined}>
                <Icone nom={e.icone} taille={20} />{tg.rail[e.cle]}
              </Link>
            ))}
            {autres.length > 0 && (
              <button type="button" className={plusActif ? 'on' : ''} onClick={() => setPlusOuvert(true)} aria-expanded={plusOuvert}>
                <Icone nom="filtres" taille={20} />{tg.plus}
              </button>
            )}
          </nav>

          {plusOuvert && (
            <>
              <div className="og-plus-fond" onClick={() => setPlusOuvert(false)} />
              <div className="og-plus" role="dialog" aria-label={tg.plus}>
                {autres.map(e => (
                  <Link key={e.cle} href={lien(e)} className={actuel === e.chemin ? 'on' : ''} onClick={() => setPlusOuvert(false)}>
                    <Icone nom={e.icone} taille={20} />{tg.rail[e.cle]}{bientot(e)}
                  </Link>
                ))}
              </div>
            </>
          )}
        </div>
      </ContexteEspaceGestion.Provider>
    </ContexteDonneesGestion.Provider>
  )
}
