'use client'

// Organisations (refonte du 30 nov. 2026) : en-tête sombre avec recherche et compteurs,
// filtres (toutes, vérifiées, pays), tri, grille de cartes (couverture + logo), 5 langues.
// Marges alignées sur la liste des événements : 12 px · 32 px (≥ 768) · 48 px (≥ 1280).

export const dynamic = 'force-dynamic'

import { useEffect, useMemo, useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { supabase } from '../../lib/supabase'
import { useLangue } from '../../lib/useLangue'
import { getTraductions } from '../../lib/i18n'
import { cssUrl } from '../../lib/cssUrl'
import { Icone } from '../../components/IconesEvenement'
import type fr from '../messages/fr.json'

interface OrgListe {
  id: string
  slug: string
  nom: string
  slogan: string | null
  ville: string | null
  pays: string | null
  verified: boolean
  logo_url: string | null
  cover_url: string | null
  owner_id: string
  created_at: string | null
  nbFollowers: number
  nbEvenements: number
}

type Tri = 'evenements' | 'az' | 'recentes'

function getInitiales(nom: string): string {
  return nom.trim().split(/\s+/).map(n => n[0]).join('').toUpperCase().slice(0, 2) || 'OR'
}

export default function PageOrganisations() {
  const { langue } = useLangue()
  const router = useRouter()
  const tr = getTraductions(langue) as typeof fr
  const t = tr.organisations
  const to = tr.organisation
  const locale = { fr: 'fr-FR', en: 'en-GB', es: 'es-ES', pt: 'pt-BR', ht: 'fr-HT' }[langue]
  const accorder = (n: number, f: string[]) => `${n.toLocaleString(locale)} ${n > 1 ? f[1] : f[0]}`

  const [orgs, setOrgs] = useState<OrgListe[]>([])
  const [loading, setLoading] = useState(true)
  const [userId, setUserId] = useState<string | null>(null)
  const [suivisIds, setSuivisIds] = useState<Set<string>>(new Set())
  const [suiviLoading, setSuiviLoading] = useState<string | null>(null)
  const [lienCopie, setLienCopie] = useState<string | null>(null)
  const [q, setQ] = useState('')
  const [filtre, setFiltre] = useState<string>('toutes')        // 'toutes' | 'verifiees' | 'pays:<nom>'
  const [tri, setTri] = useState<Tri>('evenements')

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => setUserId(data.session?.user?.id ?? null))
    const { data: { subscription } } = supabase.auth.onAuthStateChange((_e, session) => setUserId(session?.user?.id ?? null))
    return () => subscription.unsubscribe()
  }, [])

  useEffect(() => {
    let annule = false
    const charger = async () => {
      const { data: orgData } = await supabase
        .from('organisations')
        .select('id, slug, nom, slogan, ville, pays, verified, logo_url, cover_url, owner_id, created_at')
        .limit(2000)
      const base = (orgData ?? []) as Omit<OrgListe, 'nbFollowers' | 'nbEvenements'>[]
      if (base.length === 0) { if (!annule) { setOrgs([]); setLoading(false) } return }
      const ids = base.map(o => o.id)
      const aujourdhui = new Date().toISOString().split('T')[0]
      const [{ data: membres }, { data: evs }] = await Promise.all([
        supabase.from('organisation_membres').select('org_id').neq('role', 'owner').in('org_id', ids).limit(2000),
        supabase.from('evenements').select('organisation_id').in('organisation_id', ids).gte('date_debut', aujourdhui).eq('statut', 'approuve').limit(2000),
      ])
      const suiveurs = new Map<string, number>()
      for (const r of (membres ?? []) as { org_id: string }[]) suiveurs.set(r.org_id, (suiveurs.get(r.org_id) ?? 0) + 1)
      const aVenir = new Map<string, number>()
      for (const r of (evs ?? []) as { organisation_id: string }[]) aVenir.set(r.organisation_id, (aVenir.get(r.organisation_id) ?? 0) + 1)
      if (annule) return
      setOrgs(base.map(o => ({ ...o, verified: !!o.verified, nbFollowers: suiveurs.get(o.id) ?? 0, nbEvenements: aVenir.get(o.id) ?? 0 })))
      setLoading(false)
    }
    void charger()
    return () => { annule = true }
  }, [])

  useEffect(() => {
    if (!userId) return
    supabase.from('organisation_membres').select('org_id').eq('user_id', userId)
      .then(({ data }) => setSuivisIds(new Set((data ?? []).map((r: { org_id: string }) => r.org_id))))
  }, [userId])

  const toggleSuivi = async (org: OrgListe) => {
    if (!userId) { router.push('/login?redirect=/organisations'); return }
    setSuiviLoading(org.id)
    if (suivisIds.has(org.id)) {
      await supabase.from('organisation_membres').delete().eq('org_id', org.id).eq('user_id', userId)
      setSuivisIds(prev => { const s = new Set(prev); s.delete(org.id); return s })
      setOrgs(prev => prev.map(o => o.id === org.id ? { ...o, nbFollowers: Math.max(0, o.nbFollowers - 1) } : o))
    } else {
      await supabase.from('organisation_membres').insert({ org_id: org.id, user_id: userId, role: 'lecteur' })
      setSuivisIds(prev => new Set([...prev, org.id]))
      setOrgs(prev => prev.map(o => o.id === org.id ? { ...o, nbFollowers: o.nbFollowers + 1 } : o))
    }
    setSuiviLoading(null)
  }

  const partager = async (org: OrgListe) => {
    const url = `https://app.lotbo.app/organisation/${org.slug}`
    if (typeof navigator.share === 'function') {
      try { await navigator.share({ title: org.nom, url }) } catch { /* annulé */ }
      return
    }
    try { await navigator.clipboard.writeText(url); setLienCopie(org.id); setTimeout(() => setLienCopie(null), 2000) } catch { /* ignoré */ }
  }

  const pays = useMemo(() => {
    const n = new Map<string, number>()
    for (const o of orgs) if (o.pays) n.set(o.pays, (n.get(o.pays) ?? 0) + 1)
    return [...n.entries()].sort((a, b) => b[1] - a[1]).slice(0, 6).map(([p]) => p)
  }, [orgs])

  const visibles = useMemo(() => {
    const terme = q.trim().toLowerCase()
    return orgs
      .filter(o => filtre === 'toutes' || (filtre === 'verifiees' && o.verified) || (filtre.startsWith('pays:') && o.pays === filtre.slice(5)))
      .filter(o => !terme || [o.nom, o.ville, o.pays, o.slogan].some(v => v?.toLowerCase().includes(terme)))
      .sort((a, b) =>
        tri === 'az' ? a.nom.localeCompare(b.nom, langue)
        : tri === 'recentes' ? (b.created_at ?? '').localeCompare(a.created_at ?? '')
        : b.nbEvenements - a.nbEvenements || b.nbFollowers - a.nbFollowers)
  }, [orgs, q, filtre, tri, langue])

  const totalAVenir = orgs.reduce((s, o) => s + o.nbEvenements, 0)
  const totalAbonnes = orgs.reduce((s, o) => s + o.nbFollowers, 0)

  const pastille = (actif: boolean): React.CSSProperties => ({
    flex: 'none', borderRadius: 999, padding: '6px 13px', fontSize: 13, cursor: 'pointer', whiteSpace: 'nowrap',
    border: actif ? '1px solid #1A1410' : '1px solid #D9C9B0', background: actif ? '#1A1410' : 'transparent', color: actif ? '#F7F2E8' : '#1A1410',
  })

  return (
    <main style={{ minHeight: '100dvh', background: '#F7F2E8', color: '#1A1410', paddingBottom: 96 }}>
      <style>{`
        .og-pad{padding-left:12px;padding-right:12px}
        .og-grille{display:grid;grid-template-columns:1fr;gap:12px}
        .og-carte{background:#fff;border:1px solid #E8E0D0;border-radius:14px;overflow:hidden;display:flex;flex-direction:column;transition:box-shadow .15s,transform .15s}
        .og-carte:hover{box-shadow:0 8px 22px rgba(26,20,16,.10);transform:translateY(-1px)}
        .og-filtres{display:flex;gap:6px;overflow-x:auto;scrollbar-width:none;padding-bottom:2px}
        .og-filtres::-webkit-scrollbar{display:none}
        @media (min-width:640px){.og-grille{grid-template-columns:repeat(2,minmax(0,1fr))}}
        @media (min-width:768px){.og-pad{padding-left:32px;padding-right:32px}}
        @media (min-width:1024px){.og-grille{grid-template-columns:repeat(3,minmax(0,1fr));gap:16px}}
        @media (min-width:1280px){.og-pad{padding-left:48px;padding-right:48px}.og-grille{grid-template-columns:repeat(4,minmax(0,1fr))}}
      `}</style>

      {/* En-tête */}
      <header style={{ background: '#1A1410', color: '#F7F2E8' }}>
        <div className="og-pad" style={{ paddingTop: 28, paddingBottom: 22 }}>
          <p style={{ fontSize: 12, letterSpacing: '.08em', color: '#E8B49A', margin: 0 }}>{t.surtitre}</p>
          <h1 style={{ fontSize: 30, fontWeight: 700, margin: '4px 0 14px' }}>{t.titre}</h1>
          <div style={{ display: 'flex', gap: 10, alignItems: 'center', flexWrap: 'wrap' }}>
            <label style={{ flex: '1 1 260px', maxWidth: 640, display: 'flex', alignItems: 'center', gap: 8, background: '#fff', borderRadius: 999, padding: '10px 16px', color: '#8C5A40' }}>
              <Icone nom="recherche" taille={18} />
              <input value={q} onChange={e => setQ(e.target.value)} placeholder={t.rechercher} aria-label={t.rechercher}
                style={{ flex: 1, minWidth: 0, border: 'none', outline: 'none', background: 'transparent', fontSize: 15, color: '#1A1410' }} />
            </label>
            <Link href="/organisation/creer" style={{ background: '#C8431A', color: '#fff', borderRadius: 999, padding: '10px 18px', fontSize: 14, fontWeight: 700, textDecoration: 'none', whiteSpace: 'nowrap' }}>+ {t.creer}</Link>
          </div>
          {!loading && (
            <div style={{ display: 'flex', gap: 28, marginTop: 16, flexWrap: 'wrap' }}>
              {[[orgs.length, t.nbOrgs], [totalAVenir, t.nbAVenir], [totalAbonnes, t.nbAbonnes]].map(([n, f]) => (
                <div key={(f as string[])[1]}>
                  <b style={{ display: 'block', fontSize: 26, color: '#F7F2E8' }}>{(n as number).toLocaleString(locale)}</b>
                  <span style={{ fontSize: 12, color: '#C9B79F' }}>{(n as number) > 1 ? (f as string[])[1] : (f as string[])[0]}</span>
                </div>
              ))}
            </div>
          )}
        </div>
      </header>

      <div className="og-pad" style={{ paddingTop: 16 }}>
        {/* Filtres et tri */}
        <div style={{ display: 'flex', gap: 10, alignItems: 'center', marginBottom: 14, flexWrap: 'wrap' }}>
          <div className="og-filtres" style={{ flex: '1 1 260px', minWidth: 0 }}>
            <button type="button" style={pastille(filtre === 'toutes')} onClick={() => setFiltre('toutes')}>{t.toutes}</button>
            <button type="button" style={pastille(filtre === 'verifiees')} onClick={() => setFiltre('verifiees')}>{t.verifiees}</button>
            {pays.map(p => <button key={p} type="button" style={pastille(filtre === `pays:${p}`)} onClick={() => setFiltre(`pays:${p}`)}>{p}</button>)}
          </div>
          <label style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 13, color: '#8C5A40' }}>
            {t.trier}
            <select value={tri} onChange={e => setTri(e.target.value as Tri)}
              style={{ border: '1px solid #D9C9B0', borderRadius: 999, padding: '6px 10px', background: '#fff', color: '#1A1410', fontSize: 13 }}>
              <option value="evenements">{t.triEvenements}</option>
              <option value="az">{t.triAZ}</option>
              <option value="recentes">{t.triRecentes}</option>
            </select>
          </label>
        </div>

        {loading ? (
          <p style={{ color: '#8C5A40', fontSize: 14 }}>{t.chargement}</p>
        ) : visibles.length === 0 ? (
          <div style={{ background: '#fff', border: '1px solid #E8E0D0', borderRadius: 14, padding: '40px 20px', textAlign: 'center', color: '#8C5A40', fontSize: 15 }}>
            {orgs.length === 0 ? t.aucune : t.aucunResultat}
          </div>
        ) : (
          <div className="og-grille">
            {visibles.map(org => {
              const estOwner = userId === org.owner_id
              const suivi = suivisIds.has(org.id)
              return (
                <article key={org.id} className="og-carte">
                  <Link href={`/organisation/${org.slug}`} style={{ textDecoration: 'none', color: 'inherit', flex: 1, display: 'flex', flexDirection: 'column' }}>
                    <div style={{ height: 84, background: org.cover_url ? `#8C6A55 ${cssUrl(org.cover_url)} center/cover no-repeat` : 'linear-gradient(135deg, #C8431A 0%, #8C3A18 55%, #1A1410 100%)' }} />
                    <div style={{ padding: '0 14px', flex: 1 }}>
                      {org.logo_url
                        // eslint-disable-next-line @next/next/no-img-element
                        ? <img src={org.logo_url} alt="" style={{ width: 56, height: 56, borderRadius: '50%', objectFit: 'cover', border: '3px solid #fff', marginTop: -28, background: '#fff', display: 'block' }} />
                        : <div style={{ width: 56, height: 56, borderRadius: '50%', border: '3px solid #fff', marginTop: -28, background: '#C8431A', color: '#fff', display: 'flex', alignItems: 'center', justifyContent: 'center', fontWeight: 700, fontSize: 18 }}>{getInitiales(org.nom)}</div>}
                      <p style={{ margin: '8px 0 0', fontSize: 16, fontWeight: 700, display: 'flex', alignItems: 'center', gap: 6 }}>
                        <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{org.nom}</span>
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        {org.verified && <img src="/badge-verifie.svg" width={16} height={16} alt={t.verifieeAlt} style={{ flex: 'none' }} />}
                      </p>
                      {(org.ville || org.pays) && <p style={{ margin: '2px 0 0', fontSize: 13, color: '#8C5A40' }}>{[org.ville, org.pays].filter(Boolean).join(', ')}</p>}
                      {org.slogan && <p style={{ margin: '6px 0 0', fontSize: 13, color: '#5C4A3E', overflow: 'hidden', display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical' }}>{org.slogan}</p>}
                      <p style={{ margin: '8px 0 0', fontSize: 12, color: '#5C4A3E' }}>
                        {t.aVenir.replace('{n}', org.nbEvenements.toLocaleString(locale))} · {accorder(org.nbFollowers, t.nbAbonnes)}
                      </p>
                    </div>
                  </Link>
                  <div style={{ display: 'flex', gap: 6, padding: '12px 14px 14px' }}>
                    {!estOwner && (
                      <button type="button" onClick={() => toggleSuivi(org)} disabled={suiviLoading === org.id}
                        style={{ flex: 1, borderRadius: 999, padding: '8px 12px', fontSize: 13, fontWeight: 700, cursor: 'pointer', opacity: suiviLoading === org.id ? 0.6 : 1, border: '1px solid #C8431A', background: suivi ? '#fff' : '#C8431A', color: suivi ? '#C8431A' : '#fff' }}>
                        {suivi ? to.suivi : to.suivre}
                      </button>
                    )}
                    <button type="button" onClick={() => partager(org)} aria-label={t.partager}
                      style={{ flex: estOwner ? 1 : 'none', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 6, borderRadius: 999, padding: '8px 12px', fontSize: 13, cursor: 'pointer', border: '1px solid #D9C9B0', background: '#fff', color: '#1A1410' }}>
                      <Icone nom="partager" taille={15} />{(estOwner || lienCopie === org.id) && <span>{lienCopie === org.id ? t.lienCopie : t.partager}</span>}
                    </button>
                  </div>
                </article>
              )
            })}
          </div>
        )}
      </div>
    </main>
  )
}
