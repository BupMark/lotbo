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
  { cle: 'profil', chemin: 'profil', icone: 'modifier', roles: ['owner', 'admin'] },
  { cle: 'badges', chemin: 'badges', icone: 'badge', roles: ['owner', 'admin', 'editeur'] },
  { cle: 'stats', chemin: 'statistiques', icone: 'stats', roles: ['owner', 'admin', 'editeur'] },
  { cle: 'reglages', chemin: 'reglages', icone: 'gerer', roles: ['owner'] },
  { cle: 'facture', chemin: 'facture', icone: 'formulaire', roles: ['owner', 'admin'], bientot: true },
  { cle: 'brand', chemin: 'brand', icone: 'art', roles: ['owner', 'admin', 'editeur'], bientot: true },
  { cle: 'promouvoir', chemin: 'promouvoir', icone: 'cible', roles: ['owner', 'admin', 'editeur'], bientot: true },
]

// Barre du bas sur mobile : 4 entrées fixes + « Plus »
const BAS: CleRail[] = ['evenements', 'membres', 'profil', 'badges']

const CSS = `
.og { min-height: 100dvh; background: #F7F2E8; color: #1A1410; }
.og-rail { display: none; }
.og-haut { background: #1A1410; color: #F7F2E8; display: flex; align-items: center; gap: 10px; padding: 10px 14px; }
.og-haut a { color: #F7F2E8; text-decoration: none; }
.og-logo { width: 32px; height: 32px; border-radius: 8px; object-fit: cover; background: #2A211B; flex: none; }
.og-nom { font-weight: 700; font-size: 15px; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; flex: 1; }
.og-voir { display: inline-flex; align-items: center; gap: 6px; font-size: 12px; color: #C9B79F !important; white-space: nowrap; }
.og-contenu { padding: 16px 16px 96px; max-width: 760px; }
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
@media (min-width: 900px) {
  .og { display: flex; align-items: flex-start; }
  .og-rail { display: flex; flex-direction: column; position: sticky; top: 0; height: 100dvh; width: 232px; flex: none; background: #1A1410; padding: 14px 10px; overflow-y: auto; }
  .og-rail-org { display: flex; align-items: center; gap: 10px; padding: 4px 8px 14px; border-bottom: 1px solid rgba(255,255,255,.08); margin-bottom: 10px; color: #F7F2E8; }
  .og-it { display: flex; align-items: center; gap: 12px; padding: 10px 10px; border-radius: 10px; color: #C9B79F; font-size: 14px; font-weight: 600; text-decoration: none; }
  .og-it:hover { color: #F7F2E8; background: rgba(255,255,255,.05); }
  .og-it.on { color: #F7F2E8; background: rgba(200,67,26,.28); box-shadow: inset 3px 0 #C8431A; }
  .og-it-sous { padding: 7px 10px 7px 42px; font-size: 13px; }
  .og-rail .og-badge-bientot { background: rgba(255,255,255,.08); color: #C9B79F; }
  .og-rail-bas { margin-top: auto; padding-top: 12px; border-top: 1px solid rgba(255,255,255,.08); }
  .og-droite { flex: 1; min-width: 0; }
  .og-haut, .og-bas { display: none; }
  .og-contenu { padding: 28px 32px 48px; }
  .og-sous { display: none; }
}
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
  ))

  return (
    <ContexteDonneesGestion.Provider value={donnees}>
      <ContexteEspaceGestion.Provider value={true}>
        <div className="og">
          <style>{CSS}</style>

          {/* Rail (ordinateur) */}
          <nav className="og-rail" aria-label={tg.titre}>
            <div className="og-rail-org">
              {logo}
              <span className="og-nom">{donnees.org.nom}</span>
            </div>
            {entrees.map(e => (
              <div key={e.cle}>
                <Link href={lien(e)} className={`og-it${actuel === e.chemin ? ' on' : ''}`} aria-current={actuel === e.chemin ? 'page' : undefined}>
                  <Icone nom={e.icone} taille={18} />{tg.rail[e.cle]}{bientot(e)}
                </Link>
                {e.cle === 'evenements' && VUES_URL.map(v => (
                  <Link key={v.url} href={`${base}/evenements/${v.url}`}
                    className={`og-it og-it-sous${actuel === 'evenements' && vueActuelle === v.url ? ' on' : ''}`}>
                    {tg.vues[v.vue]} <span className="og-nb" style={{ marginLeft: 'auto' }}>{donnees.compteurs[v.vue]}</span>
                  </Link>
                ))}
              </div>
            ))}
            <div className="og-rail-bas">
              <Link href={`/organisation/${slug}`} className="og-it"><Icone nom="oeil" taille={18} />{tg.voirPage}</Link>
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

            <div className="og-contenu">
              {actuel === 'evenements' && <nav className="og-sous" aria-label={tg.rail.evenements}>{sousMenu}</nav>}
              {children}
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
