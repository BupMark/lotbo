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
import Icone3D from '../../components/Icone3D'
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

type Tri = 'recommande' | 'evenements' | 'az' | 'recentes'
type RoleMembre = 'owner' | 'admin' | 'editeur' | 'membre'
const RANG_ROLE: Record<RoleMembre, number> = { owner: 0, admin: 1, editeur: 2, membre: 3 }
// Organisation officielle LOTBO : toujours en tête du tri recommandé
const estLotbo = (o: { slug: string; nom: string }) => o.slug.toLowerCase() === 'lotbo' || o.nom.trim().toLowerCase() === 'lotbo'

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
  const [tri, setTri] = useState<Tri>('recommande')
  const [mesRoles, setMesRoles] = useState<Map<string, RoleMembre>>(new Map())   // rôles qui donnent des droits (pas les abonnés)
  const [villesSuivies, setVillesSuivies] = useState<string[]>([])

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
    supabase.from('organisation_membres').select('org_id, role').eq('user_id', userId).limit(2000)
      .then(({ data }) => {
        const lignes = (data ?? []) as { org_id: string; role: string }[]
        setSuivisIds(new Set(lignes.map(r => r.org_id)))
        setMesRoles(new Map(lignes.filter(r => r.role in RANG_ROLE).map(r => [r.org_id, r.role as RoleMembre])))
      })
    // « Près de toi » : villes suivies (le profil n'a pas de ville ; aucune demande de géolocalisation)
    supabase.from('villes_suivies').select('ville').eq('user_id', userId).limit(50)
      .then(({ data }) => setVillesSuivies(((data ?? []) as { ville: string }[]).map(r => r.ville)))
  }, [userId])

  /** Rôle de la personne dans l'organisation (propriétaire déduit de owner_id) ; null si simple abonné ou rien. */
  const roleDe = (o: OrgListe): RoleMembre | null => (userId && o.owner_id === userId ? 'owner' : mesRoles.get(o.id) ?? null)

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
        : tri === 'evenements' ? b.nbEvenements - a.nbEvenements || b.nbFollowers - a.nbFollowers
        : b.nbFollowers - a.nbFollowers || b.nbEvenements - a.nbEvenements)
  }, [orgs, q, filtre, tri, langue])

  // Mes organisations (propriétaire, admin, éditeur, membre), par droits, et les autres plus bas
  const villesCles = useMemo(() => new Set(villesSuivies.map(v => v.trim().toLowerCase())), [villesSuivies])
  const mesOrgs = useMemo(() => visibles.filter(o => roleDe(o) !== null)
    .sort((a, b) => RANG_ROLE[roleDe(a) as RoleMembre] - RANG_ROLE[roleDe(b) as RoleMembre] || a.nom.localeCompare(b.nom, langue)),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [visibles, mesRoles, userId, langue])
  const autres = useMemo(() => visibles.filter(o => roleDe(o) === null),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [visibles, mesRoles, userId])
  const groupes = useMemo(() => {
    if (tri !== 'recommande') return [{ cle: 'toutes', titre: null as string | null, liste: autres }]
    const lotbo = autres.filter(estLotbo)
    const reste = autres.filter(o => !estLotbo(o))
    const proches = reste.filter(o => o.ville && villesCles.has(o.ville.trim().toLowerCase()))
    const loin = reste.filter(o => !proches.includes(o))
    return [
      { cle: 'lotbo', titre: null as string | null, liste: lotbo },
      { cle: 'proches', titre: t.presDeToi.replace('{villes}', villesSuivies.slice(0, 3).join(', ')), liste: proches },
      { cle: 'populaires', titre: proches.length || lotbo.length ? t.plusSuivies : null, liste: loin },
    ].filter(g => g.liste.length > 0)
  }, [tri, autres, villesCles, villesSuivies, t.presDeToi, t.plusSuivies])

  const totalAVenir = orgs.reduce((s, o) => s + o.nbEvenements, 0)
  const totalAbonnes = orgs.reduce((s, o) => s + o.nbFollowers, 0)


  return (
    <main style={{ minHeight: '100dvh', background: 'var(--lb-fond, #F7F2E8)', color: 'var(--lb-texte, #1A1410)', paddingBottom: 96 }}>
      <style>{`
        .og-pad{padding-left:12px;padding-right:12px}
        .og-grille{display:grid;grid-template-columns:1fr;gap:12px}
        .og-carte{overflow:hidden;display:flex;flex-direction:column;transition:transform .15s}
        .og-carte:hover{transform:translateY(-2px)}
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
          <p style={{ fontSize: 'calc(12px * var(--lb-echelle, 1))', letterSpacing: '.08em', color: '#E8B49A', margin: 0 }}>{t.surtitre}</p>
          <h1 style={{ fontSize: 'calc(30px * var(--lb-echelle, 1))', fontWeight: 700, margin: '4px 0 14px' }}>{t.titre}</h1>
          <div style={{ display: 'flex', gap: 10, alignItems: 'center', flexWrap: 'wrap' }}>
            <label style={{ flex: '1 1 260px', maxWidth: 640, display: 'flex', alignItems: 'center', gap: 8, background: 'var(--lb-surface, #fff)', borderRadius: 999, padding: '10px 16px', color: 'var(--lb-doux, #8C5A40)' }}>
              <Icone nom="recherche" taille={18} />
              <input value={q} onChange={e => setQ(e.target.value)} placeholder={t.rechercher} aria-label={t.rechercher}
                style={{ flex: 1, minWidth: 0, border: 'none', outline: 'none', background: 'transparent', fontSize: 'calc(15px * var(--lb-echelle, 1))', color: 'var(--lb-texte, #1A1410)' }} />
            </label>
            <Link href="/organisation/creer" className="l-btn" style={{ padding: '10px 18px' }}>+ {t.creer}</Link>
          </div>
          {!loading && (
            <div style={{ display: 'flex', gap: 28, marginTop: 16, flexWrap: 'wrap' }}>
              {[[orgs.length, t.nbOrgs], [totalAVenir, t.nbAVenir], [totalAbonnes, t.nbAbonnes]].map(([n, f]) => (
                <div key={(f as string[])[1]}>
                  <b style={{ display: 'block', fontSize: 'calc(26px * var(--lb-echelle, 1))', color: '#F7F2E8' }}>{(n as number).toLocaleString(locale)}</b>
                  <span style={{ fontSize: 'calc(12px * var(--lb-echelle, 1))', color: '#C9B79F' }}>{(n as number) > 1 ? (f as string[])[1] : (f as string[])[0]}</span>
                </div>
              ))}
            </div>
          )}
        </div>
      </header>

      <div className="og-pad" style={{ paddingTop: 16 }}>
        {/* Filtres et tri */}
        <div style={{ display: 'flex', gap: 10, alignItems: 'center', marginBottom: 14, flexWrap: 'wrap' }}>
          <div className="og-filtres" style={{ flex: '1 1 260px', minWidth: 0, padding: '4px 2px 8px' }}>
            <button type="button" className={filtre === 'toutes' ? 'l-pastille on' : 'l-pastille'} style={{ paddingLeft: 13 }} onClick={() => setFiltre('toutes')}>{t.toutes}</button>
            <button type="button" className={filtre === 'verifiees' ? 'l-pastille on' : 'l-pastille'} style={{ paddingLeft: 13 }} onClick={() => setFiltre('verifiees')}>{t.verifiees}</button>
            {pays.map(p => <button key={p} type="button" className={filtre === `pays:${p}` ? 'l-pastille on' : 'l-pastille'} style={{ paddingLeft: 13 }} onClick={() => setFiltre(`pays:${p}`)}>{p}</button>)}
          </div>
          <label style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 'calc(13px * var(--lb-echelle, 1))', color: 'var(--lb-doux, #8C5A40)' }}>
            {t.trier}
            <select value={tri} onChange={e => setTri(e.target.value as Tri)}
              style={{ border: '1px solid var(--lb-bord, #D9C9B0)', borderRadius: 999, padding: '6px 10px', background: 'var(--lb-surface, #fff)', color: 'var(--lb-texte, #1A1410)', fontSize: 'calc(13px * var(--lb-echelle, 1))' }}>
              <option value="recommande">{t.triRecommande}</option>
              <option value="evenements">{t.triEvenements}</option>
              <option value="az">{t.triAZ}</option>
              <option value="recentes">{t.triRecentes}</option>
            </select>
          </label>
        </div>

        {loading ? (
          <p style={{ color: 'var(--lb-doux, #8C5A40)', fontSize: 'calc(14px * var(--lb-echelle, 1))' }}>{t.chargement}</p>
        ) : visibles.length === 0 ? (
          <div className="l-carte" style={{ padding: '32px 20px', textAlign: 'center', color: 'var(--lb-doux, #8C5A40)', fontSize: 'calc(15px * var(--lb-echelle, 1))' }}>
            <div style={{ display: 'flex', justifyContent: 'center', marginBottom: 8 }}><Icone3D nom={orgs.length === 0 ? 'organisation' : 'recherche'} taille={56} anime /></div>
            {orgs.length === 0 ? t.aucune : t.aucunResultat}
          </div>
        ) : (
          <>
            {/* Mes organisations, ou invitation si la personne n'est membre d'aucune */}
            {userId && (mesOrgs.length > 0 ? (
              <section id="mes-organisations" style={{ marginBottom: 22, scrollMarginTop: 16 }}>
                <h2 style={{ fontSize: 'calc(18px * var(--lb-echelle, 1))', fontWeight: 700, margin: '0 0 10px' }}>{t.mesOrganisations}</h2>
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(260px, 1fr))', gap: 8 }}>
                  {mesOrgs.map(org => {
                    const role = roleDe(org) as RoleMembre
                    return (
                      <Link key={org.id} href={`/organisation/${org.slug}`} className="l-carte"
                        style={{ display: 'flex', gap: 10, alignItems: 'center', padding: '10px 12px', textDecoration: 'none', color: 'inherit', minHeight: 56 }}>
                        {org.logo_url
                          // eslint-disable-next-line @next/next/no-img-element
                          ? <img src={org.logo_url} alt="" style={{ width: 40, height: 40, borderRadius: 'calc(10px * var(--lb-rayon, 1))', objectFit: 'cover', flex: 'none' }} />
                          : <span style={{ width: 40, height: 40, borderRadius: 'calc(10px * var(--lb-rayon, 1))', background: 'var(--lb-accent, #C8431A)', color: '#fff', display: 'grid', placeItems: 'center', fontWeight: 700, flex: 'none' }}>{getInitiales(org.nom)}</span>}
                        <span style={{ flex: 1, minWidth: 0 }}>
                          <b style={{ display: 'flex', alignItems: 'center', gap: 5, fontSize: 'calc(14px * var(--lb-echelle, 1))', minWidth: 0 }}>
                            <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{org.nom}</span>
                            {/* eslint-disable-next-line @next/next/no-img-element */}
                            {org.verified && <img src="/badge-verifie.svg" width={16} height={16} alt={t.verifieeAlt} style={{ flex: 'none' }} />}
                          </b>
                          <span style={{ fontSize: 'calc(12px * var(--lb-echelle, 1))', color: 'var(--lb-doux, #8C5A40)' }}>{[org.ville, t.aVenir.replace('{n}', org.nbEvenements.toLocaleString(locale))].filter(Boolean).join(' · ')}</span>
                        </span>
                        <span style={{ fontSize: 'calc(11px * var(--lb-echelle, 1))', fontWeight: 700, borderRadius: 999, padding: '3px 9px', flex: 'none',
                          ...(role === 'owner' ? { background: 'var(--lb-accent, #C8431A)', color: '#fff' } : role === 'admin' ? { background: 'var(--lb-puce, #FBE3D6)', color: 'var(--lb-alerte, #9A3412)' } : { background: 'var(--lb-puce, #EFE6D8)', color: 'var(--lb-doux, #5C4A3E)' }) }}>
                          {t.roles[role]}
                        </span>
                      </Link>
                    )
                  })}
                </div>
              </section>
            ) : filtre === 'toutes' && !q.trim() && (
              <section id="mes-organisations" className="l-carte" style={{ marginBottom: 22, padding: '18px 16px', textAlign: 'center', border: '1px dashed var(--lb-bord, #D8C8B2)', scrollMarginTop: 16 }}>
                <p style={{ margin: '0 0 4px', fontWeight: 700, fontSize: 'calc(15px * var(--lb-echelle, 1))' }}>{t.aucuneMembre}</p>
                <p style={{ margin: '0 0 12px', color: 'var(--lb-doux, #8C5A40)', fontSize: 'calc(13px * var(--lb-echelle, 1))' }}>{t.aucuneMembreTexte}</p>
                <div style={{ display: 'flex', gap: 8, justifyContent: 'center', flexWrap: 'wrap' }}>
                  <a href="#toutes-organisations" className="l-btn-clair" style={{ padding: '10px 16px', fontSize: 'calc(13px * var(--lb-echelle, 1))' }}>{t.suivreDes}</a>
                  <Link href="/organisation/creer" className="l-btn" style={{ padding: '10px 16px', fontSize: 'calc(13px * var(--lb-echelle, 1))' }}>{t.creer}</Link>
                </div>
              </section>
            ))}

            <div id="toutes-organisations" style={{ scrollMarginTop: 16 }}>
              {userId && mesOrgs.length > 0 && <h2 style={{ fontSize: 'calc(18px * var(--lb-echelle, 1))', fontWeight: 700, margin: '0 0 10px' }}>{t.toutesOrganisations}</h2>}
              {groupes.map(g => (
                <div key={g.cle} style={{ marginBottom: 16 }}>
                  {g.titre && <p style={{ margin: '0 0 8px', fontSize: 'calc(13px * var(--lb-echelle, 1))', color: 'var(--lb-doux, #8C5A40)', fontWeight: 600 }}>{g.titre}</p>}
                  <div className="og-grille">
                    {g.liste.map(org => {
              const estOwner = userId === org.owner_id
              const suivi = suivisIds.has(org.id)
              return (
                <article key={org.id} className="og-carte l-carte">
                  <Link href={`/organisation/${org.slug}`} style={{ textDecoration: 'none', color: 'inherit', flex: 1, display: 'flex', flexDirection: 'column' }}>
                    <div style={{ height: 84, background: org.cover_url ? `#8C6A55 ${cssUrl(org.cover_url)} center/cover no-repeat` : 'linear-gradient(135deg, #C8431A 0%, #8C3A18 55%, #1A1410 100%)' }} />
                    <div style={{ padding: '0 14px', flex: 1 }}>
                      {org.logo_url
                        // eslint-disable-next-line @next/next/no-img-element
                        ? <img src={org.logo_url} alt="" style={{ width: 56, height: 56, borderRadius: '50%', objectFit: 'cover', border: '3px solid var(--lb-bord, #fff)', marginTop: -28, background: 'var(--lb-surface, #fff)', display: 'block' }} />
                        : <div style={{ width: 56, height: 56, borderRadius: '50%', border: '3px solid var(--lb-bord, #fff)', marginTop: -28, background: 'var(--lb-accent, #C8431A)', color: '#fff', display: 'flex', alignItems: 'center', justifyContent: 'center', fontWeight: 700, fontSize: 'calc(18px * var(--lb-echelle, 1))' }}>{getInitiales(org.nom)}</div>}
                      <p style={{ margin: '8px 0 0', fontSize: 'calc(16px * var(--lb-echelle, 1))', fontWeight: 700, display: 'flex', alignItems: 'center', gap: 6 }}>
                        <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{org.nom}</span>
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        {org.verified && <img src="/badge-verifie.svg" width={18} height={18} alt={t.verifieeAlt} style={{ flex: 'none' }} />}
                      </p>
                      {(org.ville || org.pays) && <p style={{ margin: '2px 0 0', fontSize: 'calc(13px * var(--lb-echelle, 1))', color: 'var(--lb-doux, #8C5A40)' }}>{[org.ville, org.pays].filter(Boolean).join(', ')}</p>}
                      {org.slogan && <p style={{ margin: '6px 0 0', fontSize: 'calc(13px * var(--lb-echelle, 1))', color: 'var(--lb-doux, #5C4A3E)', overflow: 'hidden', display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical' }}>{org.slogan}</p>}
                      <p style={{ margin: '8px 0 0', fontSize: 'calc(12px * var(--lb-echelle, 1))', color: 'var(--lb-doux, #5C4A3E)' }}>
                        {t.aVenir.replace('{n}', org.nbEvenements.toLocaleString(locale))} · {accorder(org.nbFollowers, t.nbAbonnes)}
                      </p>
                    </div>
                  </Link>
                  <div style={{ display: 'flex', gap: 6, padding: '12px 14px 14px' }}>
                    {!estOwner && (
                      <button type="button" onClick={() => toggleSuivi(org)} disabled={suiviLoading === org.id}
                        className={suivi ? 'l-btn-clair' : 'l-btn'} style={{ flex: 1, padding: '8px 12px', fontSize: 'calc(13px * var(--lb-echelle, 1))', opacity: suiviLoading === org.id ? 0.6 : 1, ...(suivi ? { color: 'var(--lb-accent, #C8431A)' } : {}) }}>
                        {suivi ? to.suivi : to.suivre}
                      </button>
                    )}
                    <button type="button" onClick={() => partager(org)} aria-label={t.partager}
                      style={{ flex: estOwner ? 1 : 'none', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 6, borderRadius: 999, padding: '8px 12px', fontSize: 'calc(13px * var(--lb-echelle, 1))', cursor: 'pointer', border: '1px solid var(--lb-bord, #D9C9B0)', background: 'var(--lb-surface, #fff)', color: 'var(--lb-texte, #1A1410)' }}>
                      <Icone nom="partager" taille={15} />{(estOwner || lienCopie === org.id) && <span>{lienCopie === org.id ? t.lienCopie : t.partager}</span>}
                    </button>
                  </div>
                </article>
              )
                    })}
                  </div>
                </div>
              ))}
            </div>
          </>
        )}
      </div>
    </main>
  )
}
