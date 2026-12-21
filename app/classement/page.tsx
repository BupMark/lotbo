'use client'

// Classement (refonte du 30 nov. 2026, kit visuel) : en-tête sombre, onglets Membres / Villes,
// carte « Ma position » avec l'écart au rang suivant, podium en marches dégradées, liste avec barre
// de points. Marges alignées sur la liste des événements : 12 px · 32 px (≥ 768) · 48 px (≥ 1280).

export const dynamic = 'force-dynamic'

import { useEffect, useMemo, useState } from 'react'
import Link from 'next/link'
import { supabase } from '../../lib/supabase'
import { calculerNiveau } from '../../lib/points'
import { NIVEAUX, getInitiales } from '../../lib/classementUtils'
import { useLangue } from '../../lib/useLangue'
import { getTraductions } from '../../lib/i18n'
import { cssUrl } from '../../lib/cssUrl'
import Icone3D from '../../components/Icone3D'
import type fr from '../messages/fr.json'
import CreditPhotosCommons from '../../components/CreditPhotosCommons'
import type { CreditPhoto } from '../../lib/creditCommons'
import { useSocialVisible } from '../../components/social/useSocialVisible'

interface Membre { id: string; nom: string | null; photo_url: string | null; points_total: number; niveau: string }
interface Ville { ville: string; pays: string | null; evenements: number; photo: string | null; credit: CreditPhoto | null }
interface Marche { cle: string; nom: string; photo: string | null; valeur: string; lien?: string }

const LOCALES = { fr: 'fr-FR', en: 'en-GB', es: 'es-ES', pt: 'pt-BR', ht: 'fr-HT' } as const

function Avatar({ nom, photo, taille, bord }: { nom: string; photo: string | null; taille: number; bord?: string }) {
  const style: React.CSSProperties = { width: taille, height: taille, borderRadius: '50%', flex: 'none', border: bord ?? 'none', boxSizing: 'border-box' }
  return photo
    // eslint-disable-next-line @next/next/no-img-element
    ? <img src={photo} alt="" style={{ ...style, objectFit: 'cover', background: 'var(--lb-puce, #E9E1D2)' }} />
    : <div style={{ ...style, background: 'var(--lb-accent, #C8431A)', color: '#fff', display: 'flex', alignItems: 'center', justifyContent: 'center', fontWeight: 700, fontSize: Math.round(taille * 0.36) }}>{getInitiales(nom)}</div>
}

function Podium({ marches, pied }: { marches: Marche[]; pied?: React.ReactNode }) {
  const [premier, deuxieme, troisieme] = marches
  const ordre = [
    { m: deuxieme, rang: 2, haut: 64, degrade: 'linear-gradient(180deg,#C9C3B8,#8A8478)', av: 50 },
    { m: premier, rang: 1, haut: 92, degrade: 'linear-gradient(180deg,#EED06A,#B8901C)', av: 62 },
    { m: troisieme, rang: 3, haut: 48, degrade: 'linear-gradient(180deg,#DDA372,#9A6036)', av: 50 },
  ]
  return (
    <div className="l-carte-sombre" style={{ padding: '18px 12px 14px' }}>
      <div style={{ display: 'flex', alignItems: 'flex-end', justifyContent: 'center', gap: 8 }}>
        {ordre.map(({ m, rang, haut, degrade, av }) => !m ? <div key={rang} style={{ width: 96 }} /> : (
          <Link key={m.cle} href={m.lien ?? '#'} style={{ width: 96, textAlign: 'center', textDecoration: 'none', color: '#F7F2E8', pointerEvents: m.lien ? 'auto' : 'none' }}>
            {rang === 1 && <div style={{ display: 'flex', justifyContent: 'center', marginBottom: -4 }}><Icone3D nom="couronne" taille={32} anime /></div>}
            <div style={{ display: 'flex', justifyContent: 'center' }}>
              <Avatar nom={m.nom} photo={m.photo} taille={av} bord={rang === 1 ? '3px solid #E9C85A' : '2px solid #F7F2E8'} />
            </div>
            <p style={{ margin: '6px 0 0', fontSize: 'calc(13px * var(--lb-echelle, 1))', fontWeight: 700, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{m.nom}</p>
            <p style={{ margin: '1px 0 6px', fontSize: 'calc(11px * var(--lb-echelle, 1))', color: '#C9B79F', lineHeight: 1.3, minHeight: 28 }}>{m.valeur}</p>
            <div style={{ height: haut, borderRadius: '10px 10px 0 0', background: degrade, boxShadow: 'inset 0 1px 0 rgba(255,255,255,.45)', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 'calc(22px * var(--lb-echelle, 1))', fontWeight: 700, color: 'var(--lb-texte, #1A1410)' }}>{rang}</div>
          </Link>
        ))}
      </div>
      {pied}
    </div>
  )
}

export default function Classement() {
  const { langue } = useLangue()
  const tr = getTraductions(langue) as typeof fr
  const t = tr.classement
  const locale = LOCALES[langue]
  const nb = (n: number) => n.toLocaleString(locale)
  const accorder = (n: number, f: string[]) => `${nb(n)} ${n > 1 ? f[1] : f[0]}`

  const [onglet, setOnglet] = useState<'membres' | 'villes'>('membres')
  // Lien direct vers l'onglet Villes (/classement?onglet=villes, depuis la page d'une ville)
  useEffect(() => {
    const minuterie = setTimeout(() => { if (new URLSearchParams(window.location.search).get('onglet') === 'villes') setOnglet('villes') }, 0)
    return () => clearTimeout(minuterie)
  }, [])
  const socialVisible = useSocialVisible()
  const [membres, setMembres] = useState<Membre[]>([])
  const [chargement, setChargement] = useState(true)
  const [villes, setVilles] = useState<Ville[] | null>(null)
  const [totalVilles, setTotalVilles] = useState<number | null>(null)
  const [userId, setUserId] = useState<string | null>(null)
  const [horsTop, setHorsTop] = useState<{ membre: Membre; position: number } | null>(null)

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => setUserId(data.session?.user?.id || null))
    fetch('/api/classement').then(r => r.ok ? r.json() : { membres: [] })
      .then((j: { membres?: Membre[] }) => setMembres(j.membres ?? [])).catch(() => setMembres([]))
      .finally(() => setChargement(false))
    fetch('/api/classement/villes').then(r => r.ok ? r.json() : null)
      .then((j: { villes?: Ville[]; total?: number } | null) => { setVilles(j?.villes ?? []); setTotalVilles(j?.total ?? null) })
      .catch(() => setVilles([]))
  }, [])

  // Membre connecté hors du top 100 : position calculée à partir de ses points
  const indexMoi = userId ? membres.findIndex(m => m.id === userId) : -1
  useEffect(() => {
    if (!userId || chargement || indexMoi !== -1) return
    supabase.from('profiles').select('id, nom, photo_url, points_total').eq('id', userId).maybeSingle()
      .then(({ data }) => {
        const p = data as { id: string; nom: string | null; photo_url: string | null; points_total: number | null } | null
        if (!p || !(p.points_total ?? 0)) return
        const pts = p.points_total ?? 0
        setHorsTop({ membre: { id: p.id, nom: p.nom, photo_url: p.photo_url, points_total: pts, niveau: calculerNiveau(pts) }, position: membres.filter(m => m.points_total > pts).length + 1 })
      })
  }, [userId, chargement, indexMoi, membres])

  const moi = indexMoi !== -1 ? { membre: membres[indexMoi], position: indexMoi + 1 } : horsTop
  const ecart = useMemo(() => {
    if (!moi || moi.position <= 1) return null
    const devant = membres[moi.position - 2]
    return devant ? { points: Math.max(1, devant.points_total - moi.membre.points_total + 1), rang: moi.position - 1, base: devant.points_total } : null
  }, [moi, membres])

  const leader = membres[0]?.points_total || 1
  const totalPoints = membres.reduce((s, m) => s + (m.points_total || 0), 0)
  const libelleNiveau = (m: Membre) => { const n = NIVEAUX[calculerNiveau(m.points_total)] ?? NIVEAUX.decouvreur; return n.label }

  // N° 16 : noms cliquables vers la page publique du membre quand le social léger est ouvert
  const lienMembre = (mid: string) => socialVisible ? `/membre/${mid}` : undefined
  const marchesMembres: Marche[] = membres.slice(0, 3).map(m => ({ cle: m.id, nom: m.nom || t.membreParDefaut, photo: m.photo_url, valeur: `${nb(m.points_total)} ${t.pts}`, lien: lienMembre(m.id) }))
  const marchesVilles: Marche[] = (villes ?? []).slice(0, 3).map(v => ({ cle: v.ville, nom: v.ville, photo: v.photo, valeur: accorder(v.evenements, t.avenir), lien: `/ville/${encodeURIComponent(v.ville)}` }))
  const maxVille = villes?.[0]?.evenements || 1

  const ligne = (contenu: React.ReactNode, estMoi = false, cle?: string, lien?: string) => {
    const style: React.CSSProperties = { display: 'flex', alignItems: 'center', gap: 10, padding: '10px 12px', textDecoration: 'none', color: 'inherit', ...(estMoi ? { background: 'linear-gradient(160deg,var(--lb-puce, #FBE7DC),#F6D6C4)', borderColor: '#E8B49A' } : {}) }
    return lien
      ? <Link key={cle} href={lien} className="l-carte" style={style}>{contenu}</Link>
      : <div key={cle} className="l-carte" style={style}>{contenu}</div>
  }
  const barre = (pct: number) => (
    <div style={{ height: 5, borderRadius: 'calc(5px * var(--lb-rayon, 1))', background: 'var(--lb-puce, #F0E4D4)', marginTop: 5 }}>
      <i style={{ display: 'block', width: `${Math.max(3, Math.min(100, pct))}%`, height: 5, borderRadius: 'calc(5px * var(--lb-rayon, 1))', background: 'linear-gradient(90deg,#E8865F,var(--lb-accent, #C8431A))' }} />
    </div>
  )

  return (
    <main style={{ minHeight: '100dvh', background: 'var(--lb-fond, #F7F2E8)', color: 'var(--lb-texte, #1A1410)', paddingBottom: 96 }}>
      <style>{`
        .cl-pad{padding-left:12px;padding-right:12px}
        .cl-corps{display:flex;flex-direction:column;gap:16px}
        @media (min-width:768px){.cl-pad{padding-left:32px;padding-right:32px}}
        @media (min-width:1024px){.cl-corps{display:grid;grid-template-columns:320px minmax(0,1fr);gap:24px;align-items:start}.cl-aside{position:sticky;top:16px}}
        @media (min-width:1280px){.cl-pad{padding-left:48px;padding-right:48px}}
      `}</style>

      <header style={{ background: '#1A1410', color: '#F7F2E8' }}>
        <div className="cl-pad" style={{ paddingTop: 24, paddingBottom: 22, display: 'flex', alignItems: 'center', gap: 16, flexWrap: 'wrap' }}>
          <Icone3D nom="trophee" taille={64} anime />
          <div style={{ flex: '1 1 240px', minWidth: 0 }}>
            <p style={{ margin: 0, fontSize: 'calc(12px * var(--lb-echelle, 1))', letterSpacing: '.08em', color: '#E8B49A', textTransform: 'uppercase' }}>{t.communaute}</p>
            <h1 style={{ margin: '2px 0 4px', fontSize: 'calc(28px * var(--lb-echelle, 1))', fontWeight: 700 }}>{t.titreAnsanm}</h1>
            <p style={{ margin: 0, fontSize: 'calc(14px * var(--lb-echelle, 1))', color: '#C9B79F' }}>{onglet === 'villes' ? t.villesSousTitre : t.sousTitre2}</p>
          </div>
          <div style={{ display: 'flex', gap: 26, flexWrap: 'wrap' }}>
            {[[membres.length, accorder(membres.length, t.nbMembres)], [totalPoints, t.nbPoints], ...(totalVilles !== null ? [[totalVilles, accorder(totalVilles, t.nbVilles)]] : [])].map(([n, l]) => (
              <div key={String(l)}>
                <b style={{ display: 'block', fontSize: 'calc(24px * var(--lb-echelle, 1))' }}>{nb(n as number)}</b>
                <span style={{ fontSize: 'calc(12px * var(--lb-echelle, 1))', color: '#C9B79F' }}>{String(l).replace(/^[\d\s., ]+/, '')}</span>
              </div>
            ))}
          </div>
        </div>
      </header>

      <div className="cl-pad" style={{ paddingTop: 14 }}>
        <div role="tablist" style={{ display: 'flex', gap: 20, borderBottom: '1px solid var(--lb-bord, #E8E0D0)', marginBottom: 16 }}>
          {(['membres', 'villes'] as const).map(o => (
            <button key={o} type="button" role="tab" aria-selected={onglet === o} onClick={() => setOnglet(o)}
              style={{ background: 'none', border: 'none', borderBottom: onglet === o ? '2px solid var(--lb-accent, #C8431A)' : '2px solid transparent', padding: '0 0 8px', fontSize: 'calc(15px * var(--lb-echelle, 1))', fontWeight: onglet === o ? 700 : 400, color: onglet === o ? 'var(--lb-texte, #1A1410)' : 'var(--lb-doux, #8C5A40)', cursor: 'pointer' }}>
              {o === 'membres' ? t.ongletMembres : t.ongletVilles}
            </button>
          ))}
        </div>

        {onglet === 'membres' ? (
          chargement ? <p style={{ color: 'var(--lb-doux, #8C5A40)' }}>{t.chargement}</p>
          : membres.length === 0 ? (
            <div className="l-carte" style={{ padding: '32px 20px', textAlign: 'center' }}>
              <div style={{ display: 'flex', justifyContent: 'center', marginBottom: 8 }}><Icone3D nom="trophee" taille={56} anime /></div>
              <p style={{ margin: 0, fontWeight: 700 }}>{t.aucunMembre}</p>
              <p style={{ margin: '4px 0 0', color: 'var(--lb-doux, #8C5A40)', fontSize: 'calc(14px * var(--lb-echelle, 1))' }}>{t.premierContribuer}</p>
            </div>
          ) : (
            <div className="cl-corps">
              <aside className="cl-aside" style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
                {moi ? (
                  <div className="l-carte-celeb" style={{ padding: 16 }}>
                    <p style={{ margin: 0, fontSize: 'calc(11px * var(--lb-echelle, 1))', letterSpacing: '.06em', opacity: 0.85, textTransform: 'uppercase' }}>{t.maPosition}</p>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 12, margin: '8px 0' }}>
                      <Avatar nom={moi.membre.nom || t.membreParDefaut} photo={moi.membre.photo_url} taille={48} bord="2px solid #F7F2E8" />
                      <div>
                        <b style={{ fontSize: 'calc(26px * var(--lb-echelle, 1))', display: 'block', lineHeight: 1.1 }}>n° {nb(moi.position)}</b>
                        <span style={{ fontSize: 'calc(13px * var(--lb-echelle, 1))', opacity: 0.85 }}>{nb(moi.membre.points_total)} {t.pts} · {libelleNiveau(moi.membre)}</span>
                      </div>
                    </div>
                    {ecart ? (
                      <>
                        <p style={{ margin: 0, fontSize: 'calc(13px * var(--lb-echelle, 1))' }}>{t.plusQue.replace('{n}', nb(ecart.points)).replace('{r}', nb(ecart.rang))}</p>
                        <div style={{ height: 6, borderRadius: 'calc(6px * var(--lb-rayon, 1))', background: 'rgba(247,242,232,.25)', marginTop: 6 }}>
                          <i style={{ display: 'block', height: 6, borderRadius: 'calc(6px * var(--lb-rayon, 1))', background: 'var(--lb-fond, #F7F2E8)', width: `${Math.max(4, Math.min(100, (moi.membre.points_total / ecart.base) * 100))}%` }} />
                        </div>
                      </>
                    ) : moi.position === 1 ? <p style={{ margin: 0, fontSize: 'calc(13px * var(--lb-echelle, 1))', fontWeight: 700 }}>{t.premierPlace}</p> : null}
                  </div>
                ) : !userId ? (
                  <div className="l-carte" style={{ padding: 16, fontSize: 'calc(14px * var(--lb-echelle, 1))', color: 'var(--lb-doux, #5C4A3E)' }}>
                    <p style={{ margin: '0 0 10px' }}>{t.connecte}</p>
                    <Link href="/login?redirect=/classement" className="l-btn" style={{ padding: '9px 18px', fontSize: 'calc(13px * var(--lb-echelle, 1))' }}>{t.seConnecter}</Link>
                  </div>
                ) : null}
                <Podium marches={marchesMembres} />
              </aside>

              <section style={{ display: 'flex', flexDirection: 'column', gap: 8, minWidth: 0 }}>
                {membres.slice(3).map((m, i) => {
                  const estMoi = m.id === userId
                  return ligne(<>
                    <b style={{ width: 28, textAlign: 'right', color: estMoi ? 'var(--lb-accent, #C8431A)' : 'var(--lb-doux, #8C5A40)', flex: 'none' }}>{nb(i + 4)}</b>
                    <Avatar nom={m.nom || t.membreParDefaut} photo={m.photo_url} taille={38} />
                    <div style={{ flex: 1, minWidth: 0 }}>
                      <p style={{ margin: 0, fontSize: 'calc(14px * var(--lb-echelle, 1))', fontWeight: 700, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                        {m.nom || t.membreParDefaut}{estMoi && <span style={{ color: 'var(--lb-accent, #C8431A)', fontSize: 'calc(12px * var(--lb-echelle, 1))', fontWeight: 400 }}> {t.toi}</span>}
                      </p>
                      <p style={{ margin: 0, fontSize: 'calc(12px * var(--lb-echelle, 1))', color: 'var(--lb-doux, #8C5A40)' }}>{libelleNiveau(m)}</p>
                      {barre((m.points_total / leader) * 100)}
                    </div>
                    <b style={{ color: 'var(--lb-accent, #C8431A)', fontSize: 'calc(14px * var(--lb-echelle, 1))', flex: 'none' }}>{nb(m.points_total)}</b>
                  </>, estMoi, m.id, lienMembre(m.id))
                })}
              </section>
            </div>
          )
        ) : (
          villes === null ? <p style={{ color: 'var(--lb-doux, #8C5A40)' }}>{t.chargement}</p>
          : villes.length === 0 ? (
            <div className="l-carte" style={{ padding: '32px 20px', textAlign: 'center', color: 'var(--lb-doux, #8C5A40)' }}>
              <div style={{ display: 'flex', justifyContent: 'center', marginBottom: 8 }}><Icone3D nom="lieu" taille={56} anime /></div>
              {t.aucuneVille}
            </div>
          ) : (
            <div className="cl-corps">
              <aside className="cl-aside"><Podium marches={marchesVilles} pied={
                <CreditPhotosCommons
                  credits={(villes ?? []).slice(0, 3).filter(v => v.photo && v.credit).map(v => v.credit as CreditPhoto)}
                  libelle={tr.villePage.creditPhotos} couleur="#C9B79F" lien="#F1E6D6"
                  style={{ marginTop: 10, paddingTop: 8, borderTop: '1px solid rgba(255,255,255,.1)' }} />
              } /></aside>
              <section style={{ display: 'flex', flexDirection: 'column', gap: 8, minWidth: 0 }}>
                {villes.slice(3).map((v, i) => ligne(<>
                  <b style={{ width: 28, textAlign: 'right', color: 'var(--lb-doux, #8C5A40)', flex: 'none' }}>{nb(i + 4)}</b>
                  <span style={{ width: 38, height: 38, borderRadius: '50%', flex: 'none', background: v.photo ? `var(--lb-puce, #E9E1D2) ${cssUrl(v.photo)} center/cover no-repeat` : 'linear-gradient(135deg,#C8431A,#8C3A18)' }} />
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <p style={{ margin: 0, fontSize: 'calc(14px * var(--lb-echelle, 1))', fontWeight: 700, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{v.ville}</p>
                    <p style={{ margin: 0, fontSize: 'calc(12px * var(--lb-echelle, 1))', color: 'var(--lb-doux, #8C5A40)' }}>{v.pays ?? ''}</p>
                    {barre((v.evenements / maxVille) * 100)}
                  </div>
                  <span style={{ textAlign: 'right', flex: 'none' }}>
                    <b style={{ color: 'var(--lb-accent, #C8431A)', fontSize: 'calc(14px * var(--lb-echelle, 1))', display: 'block' }}>{nb(v.evenements)}</b>
                    <span style={{ fontSize: 'calc(11px * var(--lb-echelle, 1))', color: 'var(--lb-doux, #8C5A40)' }}>{(v.evenements > 1 ? t.avenir[1] : t.avenir[0])}</span>
                  </span>
                </>, false, v.ville, `/ville/${encodeURIComponent(v.ville)}`))}
              </section>
            </div>
          )
        )}
      </div>
    </main>
  )
}
