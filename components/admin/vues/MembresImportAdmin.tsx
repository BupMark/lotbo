'use client'

// Admin › Import (sources) et Membres › Utilisateurs.
// Repris tels quels de AdminApp (découpage du 30 nov. 2026).

import { useState, type Dispatch, type SetStateAction } from 'react'
import type { UserAdmin, FiltreRole, FiltreStatutUser } from '../typesAdmin'
import { type TextesAdmin, remplir, pluriel } from '../../../lib/textesAdmin'
import { Icone } from '../../IconesEvenement'

export function ImportAdmin({ statsImport, repartitionPays, countApprouves, countEnAttente, loadingImport, setLoadingImport, loadingBelgium, setLoadingBelgium, chargerDonnees, hiAuth, ta, locale }: {
  ta: TextesAdmin
  locale: string
  statsImport: { source: string; nb: number; dernierImport: string | null }[]
  repartitionPays: { pays: string; nb: number }[]
  countApprouves: number
  countEnAttente: number
  loadingImport: boolean
  setLoadingImport: Dispatch<SetStateAction<boolean>>
  loadingBelgium: boolean
  setLoadingBelgium: Dispatch<SetStateAction<boolean>>
  chargerDonnees: () => Promise<void>
  hiAuth: () => Record<string, string>
}) {
  const ti = ta.importVue
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 24 }}>

      {/* Stats globales */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(140px, 1fr))', gap: 12 }}>
        {[
          { label: ti.sourcesActives, valeur: statsImport.length,      couleur: 'var(--lb-texte, #1A1410)' },
          { label: ti.totalApprouves, valeur: countApprouves,          couleur: 'var(--lb-doux, #8C5A40)' },
          { label: ti.enAttente,      valeur: countEnAttente,           couleur: '#D4A820' },
          { label: ti.paysCouverts,   valeur: repartitionPays.length,  couleur: '#C8431A' },
        ].map((c, i) => (
          <div key={i} style={{ background: 'var(--lb-surface, #FFFFFF)', border: '1px solid var(--lb-bord, #E8E0D0)', borderRadius: 'calc(12px * var(--lb-rayon, 1))', padding: '16px 12px', textAlign: 'center' }}>
            <p style={{ fontSize: 'calc(28px * var(--lb-echelle, 1))', fontWeight: 'bold', color: c.couleur, marginBottom: 4 }}>{c.valeur}</p>
            <p style={{ fontSize: 'calc(11px * var(--lb-echelle, 1))', color: 'var(--lb-doux, #8C5A40)', textTransform: 'uppercase', letterSpacing: '0.05em' }}>{c.label}</p>
          </div>
        ))}
      </div>

      {/* Tableau par source */}
      <div style={{ background: 'var(--lb-surface, #FFFFFF)', border: '1px solid var(--lb-bord, #E8E0D0)', borderRadius: 'calc(12px * var(--lb-rayon, 1))', overflow: 'hidden' }}>
        <div style={{ padding: '16px 20px', borderBottom: '1px solid var(--lb-bord, #E8E0D0)' }}>
          <h3 style={{ color: 'var(--lb-texte, #1A1410)', fontSize: 'calc(14px * var(--lb-echelle, 1))', fontWeight: 'bold' }}>{ti.parSource}</h3>
        </div>
        <div style={{ overflowX: 'auto' }}>
          <table style={{ width: '100%', borderCollapse: 'collapse' }}>
            <thead>
              <tr style={{ borderBottom: '1px solid var(--lb-bord, #E8E0D0)' }}>
                {[ti.colSource, ti.colEvenements, ti.colDernier].map(h => (
                  <th key={h} style={{ padding: '10px 16px', textAlign: 'left', fontSize: 'calc(11px * var(--lb-echelle, 1))', color: 'var(--lb-doux, #8C5A40)', textTransform: 'uppercase', letterSpacing: '0.05em', fontWeight: 'bold' }}>{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {statsImport.map((s, i) => {
                const dernierImport = s.dernierImport ? new Date(s.dernierImport) : null
                const heuresDepuis  = dernierImport ? Math.floor((Date.now() - dernierImport.getTime()) / 3600000) : null
                const statut        = heuresDepuis === null ? { c: '#D9CDB8', t: ti.jamais } : heuresDepuis < 6 ? { c: '#8C5A40', t: ti.recent } : heuresDepuis < 24 ? { c: '#D4A820', t: ti.moins24 } : { c: '#C8431A', t: ti.plus24 }
                return (
                  <tr key={i} style={{ borderBottom: '1px solid var(--lb-bord, #F0E8DA)' }}>
                    <td style={{ padding: '12px 16px' }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                        <span title={statut.t} aria-label={statut.t} style={{ width: 9, height: 9, borderRadius: '50%', background: statut.c, flex: 'none' }} />
                        <span style={{ color: 'var(--lb-texte, #1A1410)', fontSize: 'calc(13px * var(--lb-echelle, 1))', fontWeight: 'bold', textTransform: 'capitalize' }}>{s.source}</span>
                      </div>
                    </td>
                    <td style={{ padding: '12px 16px' }}>
                      <span style={{ background: 'color-mix(in srgb, var(--lb-accent, #C8431A) 15%, transparent)', color: 'var(--lb-accent, #C8431A)', padding: '3px 10px', borderRadius: 999, fontSize: 'calc(12px * var(--lb-echelle, 1))', fontWeight: 'bold' }}>{s.nb}</span>
                    </td>
                    <td style={{ padding: '12px 16px', color: 'var(--lb-doux, #8C5A40)', fontSize: 'calc(12px * var(--lb-echelle, 1))' }}>
                      {dernierImport ? dernierImport.toLocaleDateString(locale, { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }) : '—'}
                    </td>
                  </tr>
                )
              })}
              {statsImport.length === 0 && (
                <tr><td colSpan={3} style={{ padding: '24px', textAlign: 'center', color: 'var(--lb-doux, #8C5A40)', fontSize: 'calc(13px * var(--lb-echelle, 1))' }}>{ti.aucuneDonnee}</td></tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Top 10 pays */}
      <div style={{ background: 'var(--lb-surface, #FFFFFF)', border: '1px solid var(--lb-bord, #E8E0D0)', borderRadius: 'calc(12px * var(--lb-rayon, 1))', padding: 20 }}>
        <h3 style={{ color: 'var(--lb-texte, #1A1410)', fontSize: 'calc(14px * var(--lb-echelle, 1))', fontWeight: 'bold', marginBottom: 16 }}><Icone nom="globe" taille={15} />{' '}{ti.topPays}</h3>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
          {repartitionPays.map((p, i) => {
            const total = repartitionPays.reduce((s, x) => s + x.nb, 0)
            const pct   = total > 0 ? Math.round((p.nb / total) * 100) : 0
            return (
              <div key={i} style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                <span style={{ color: 'var(--lb-doux, #8C5A40)', fontSize: 'calc(12px * var(--lb-echelle, 1))', width: 24, textAlign: 'right' }}>#{i + 1}</span>
                <span style={{ color: 'var(--lb-texte, #1A1410)', fontSize: 'calc(13px * var(--lb-echelle, 1))', flex: 1, minWidth: 0, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{p.pays}</span>
                <div style={{ width: 100, background: 'var(--lb-surface, #FFFFFF)', borderRadius: 999, height: 6, overflow: 'hidden' }}>
                  <div style={{ width: `${pct}%`, height: '100%', background: 'var(--lb-accent, #C8431A)', borderRadius: 999 }} />
                </div>
                <span style={{ color: 'var(--lb-accent, #C8431A)', fontSize: 'calc(12px * var(--lb-echelle, 1))', fontWeight: 'bold', width: 36, textAlign: 'right' }}>{p.nb}</span>
                <span style={{ color: 'var(--lb-doux, #8C5A40)', fontSize: 'calc(11px * var(--lb-echelle, 1))', width: 36 }}>{pct}%</span>
              </div>
            )
          })}
          {repartitionPays.length === 0 && <p style={{ color: 'var(--lb-doux, #8C5A40)', fontSize: 'calc(13px * var(--lb-echelle, 1))' }}>{ti.aucuneDonnee}</p>}
        </div>
      </div>

      {/* Actions scrapers */}
      <div style={{ background: 'var(--lb-surface, #FFFFFF)', border: '1px solid var(--lb-bord, #E8E0D0)', borderRadius: 'calc(12px * var(--lb-rayon, 1))', padding: 20 }}>
        <h3 style={{ color: 'var(--lb-texte, #1A1410)', fontSize: 'calc(14px * var(--lb-echelle, 1))', fontWeight: 'bold', marginBottom: 16 }}><Icone nom="progression" taille={15} />{' '}{ti.relancer}</h3>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10 }}>
          {[
            { label: 'Ticketmaster',    route: '/api/scrape-ticketmaster'   },
            { label: 'Ligue Haïtienne', route: '/api/scrape-liguehaitienne' },
            { label: 'Eventbrite',          route: '/api/scrape-eventbrite'           },
          ].map(s => (
            <button
              key={s.route}
              disabled={loadingImport}
              onClick={async () => {
                setLoadingImport(true)
                try {
                  const res  = await fetch(s.route, { headers: hiAuth() })
                  const data = await res.json()
                  // M6 — afficher les erreurs au lieu d'un faux succès
                  const nbErreurs = Array.isArray(data.errors) ? data.errors.length : (Number(data.errors) || 0)
                  if (!res.ok) {
                    alert(`${s.label} : ${data.error || `erreur ${res.status}`}`)
                  } else {
                    alert(remplir(ti.resultat, { source: s.label, importes: data.imported || 0, ignores: data.skipped || 0 }) + (nbErreurs > 0 ? remplir(ti.erreurs, { n: nbErreurs }) : ''))
                  }
                  chargerDonnees()
                } catch {
                  alert(remplir(ti.erreurScraping, { source: s.label }))
                }
                setLoadingImport(false)
              }}
              style={{
                background: loadingImport ? 'var(--lb-surface, #FFFFFF)' : 'color-mix(in srgb, var(--lb-accent, #C8431A) 15%, transparent)',
                color: loadingImport ? 'var(--lb-doux, #8C5A40)' : 'var(--lb-accent, #C8431A)',
                border: '1px solid color-mix(in srgb, var(--lb-accent, #C8431A) 30%, transparent)',
                borderRadius: 'calc(8px * var(--lb-rayon, 1))', padding: '8px 16px',
                fontSize: 'calc(13px * var(--lb-echelle, 1))', fontWeight: 'bold',
                cursor: loadingImport ? 'not-allowed' : 'pointer',
              }}
            >
              {loadingImport ? ti.enCours : '▶ '}{s.label}
            </button>
          ))}
          <button
            disabled={loadingBelgium}
            onClick={async () => {
              setLoadingBelgium(true)
              try {
                const res  = await fetch('/api/import-eventbrite-belgium', { headers: hiAuth() })
                const data = await res.json()
                alert(remplir(ti.resultat, { source: 'Eventbrite Belgique', importes: data.imported || 0, ignores: data.skipped || 0 }))
                chargerDonnees()
              } catch {
                alert(remplir(ti.erreurScraping, { source: 'Eventbrite Belgique' }))
              }
              setLoadingBelgium(false)
            }}
            style={{
              background: loadingBelgium ? 'var(--lb-surface, #FFFFFF)' : 'color-mix(in srgb, var(--lb-accent, #C8431A) 15%, transparent)',
              color: loadingBelgium ? 'var(--lb-doux, #8C5A40)' : 'var(--lb-accent, #C8431A)',
              border: '1px solid color-mix(in srgb, var(--lb-accent, #C8431A) 30%, transparent)',
              borderRadius: 'calc(8px * var(--lb-rayon, 1))', padding: '8px 16px',
              fontSize: 'calc(13px * var(--lb-echelle, 1))', fontWeight: 'bold',
              cursor: loadingBelgium ? 'not-allowed' : 'pointer',
            }}
          >
            {loadingBelgium ? ti.enCours : '▶ '}Eventbrite Belgique
          </button>
        </div>
      </div>

    </div>
  )
}

export function UtilisateursAdmin({ users, loadingUsers, countMembres, parRole, filtreRole, setFiltreRole, filtreStatutUser, setFiltreStatutUser, rechercheUser, setRechercheUser, changingRole, inviteStates, changerRole, toggleSuspendre, basculerVerifie, genererInvitation, ta, locale }: {
  ta: TextesAdmin
  locale: string
  users: UserAdmin[]
  loadingUsers: boolean
  countMembres: number
  parRole: Record<string, number>
  filtreRole: FiltreRole
  setFiltreRole: Dispatch<SetStateAction<FiltreRole>>
  filtreStatutUser: FiltreStatutUser
  setFiltreStatutUser: Dispatch<SetStateAction<FiltreStatutUser>>
  rechercheUser: string
  setRechercheUser: Dispatch<SetStateAction<string>>
  changingRole: string | null
  inviteStates: Record<string, 'idle' | 'loading' | 'copied' | 'error'>
  changerRole: (id: string, role: string) => void
  toggleSuspendre: (user: UserAdmin) => void
  basculerVerifie?: (user: UserAdmin) => void
  genererInvitation: (userId: string, email: string) => void
}) {
  const tu = ta.membresVue
  type CleTri = 'nom' | 'role' | 'inscription' | 'derniere' | 'evenements' | 'statut'
  const [tri, setTri] = useState<{ cle: CleTri; sens: 'asc' | 'desc' }>({ cle: 'inscription', sens: 'desc' })
  const basculerTri = (cle: CleTri) => setTri(t => t.cle === cle ? { cle, sens: t.sens === 'asc' ? 'desc' : 'asc' } : { cle, sens: cle === 'nom' || cle === 'role' || cle === 'statut' ? 'asc' : 'desc' })
  const TRIS: { valeur: string; libelle: string; cle: CleTri; sens: 'asc' | 'desc' }[] = [
    { valeur: 'nom-asc', libelle: tu.triNomAz, cle: 'nom', sens: 'asc' },
    { valeur: 'nom-desc', libelle: tu.triNomZa, cle: 'nom', sens: 'desc' },
    { valeur: 'inscription-desc', libelle: tu.triInscriptionRecente, cle: 'inscription', sens: 'desc' },
    { valeur: 'inscription-asc', libelle: tu.triInscriptionAncienne, cle: 'inscription', sens: 'asc' },
    { valeur: 'derniere-desc', libelle: tu.triDerniereRecente, cle: 'derniere', sens: 'desc' },
    { valeur: 'derniere-asc', libelle: tu.triDerniereAncienne, cle: 'derniere', sens: 'asc' },
    { valeur: 'role-asc', libelle: tu.triRole, cle: 'role', sens: 'asc' },
    { valeur: 'evenements-desc', libelle: tu.triEvenements, cle: 'evenements', sens: 'desc' },
    { valeur: 'statut-asc', libelle: tu.triStatut, cle: 'statut', sens: 'asc' },
  ]
    const ROLES: FiltreRole[] = ['tous', 'membre', 'contributeur', 'contributeur_terrain', 'organisateur', 'ambassadeur', 'admin', 'admin_enqueteur']

    const couleurRole = (r: string): { bg: string; color: string } => {
      if (r === 'admin')                return { bg: 'rgba(229,115,115,0.15)', color: 'var(--lb-accent, #C8431A)' }
      if (r === 'admin_enqueteur')      return { bg: 'rgba(139,69,19,0.15)',   color: 'var(--lb-brun, #8B4513)' }
      if (r === 'ambassadeur')          return { bg: 'rgba(140,90,64,0.15)',  color: 'var(--lb-doux, #8C5A40)' }
      if (r === 'organisateur')         return { bg: 'color-mix(in srgb, var(--lb-accent, #C8431A) 15%, transparent)',   color: 'var(--lb-accent, #C8431A)' }
      if (r === 'contributeur_terrain') return { bg: 'rgba(200,160,32,0.18)',  color: '#C8A020' }
      if (r === 'contributeur')         return { bg: 'rgba(212,168,32,0.15)',  color: '#D4A820' }
      // 'visiteur' traité comme 'membre' (migration en attente)
      return                                   { bg: 'rgba(140,90,64,0.15)',  color: 'var(--lb-doux, #8C5A40)' }
    }

    // Normalise 'visiteur' → 'membre' pour l'affichage tant que la migration SQL n'est pas exécutée
    const normaliserRole = (r: string) => r === 'visiteur' ? 'membre' : r

    const initiales = (u: UserAdmin) => {
      const src = u.nom || u.email
      return src.split(/[\s@]/)[0].slice(0, 2).toUpperCase()
    }

    const isSuspendu = (u: UserAdmin) => !!u.banned_until && new Date(u.banned_until) > new Date()

    const usersFiltresBruts = users.filter(u => {
      const ROLES_CONTRIB = ['contributeur', 'contributeur_terrain', 'organisateur', 'ambassadeur', 'admin']
      if (filtreRole === 'contributeur' && !ROLES_CONTRIB.includes(normaliserRole(u.role))) return false
      if (filtreRole !== 'tous' && filtreRole !== 'membre' && filtreRole !== 'contributeur' && normaliserRole(u.role) !== filtreRole) return false
      if (filtreStatutUser === 'actif'     &&  isSuspendu(u)) return false
      if (filtreStatutUser === 'suspendu'  && !isSuspendu(u)) return false
      if (rechercheUser) {
        const q = rechercheUser.toLowerCase()
        if (!u.email.toLowerCase().includes(q) && !(u.nom || '').toLowerCase().includes(q)) return false
      }
      return true
    })

    // Tri (en-têtes cliquables ou liste « Trier »)
    const ORDRE_ROLES = ['admin', 'admin_enqueteur', 'ambassadeur', 'organisateur', 'contributeur_terrain', 'contributeur', 'membre']
    const valeurTri = (u: UserAdmin): string | number => {
      switch (tri.cle) {
        case 'nom': return (u.nom || u.email).toLocaleLowerCase()
        case 'role': { const i = ORDRE_ROLES.indexOf(normaliserRole(u.role)); return i < 0 ? ORDRE_ROLES.length : i }
        case 'inscription': return u.created_at ? new Date(u.created_at).getTime() : 0
        case 'derniere': return u.last_sign_in_at ? new Date(u.last_sign_in_at).getTime() : 0
        case 'evenements': return u.nb_soumis ?? 0
        case 'statut': return isSuspendu(u) ? 0 : 1
      }
    }
    const usersFiltres = [...usersFiltresBruts].sort((a, b) => {
      const va = valeurTri(a), vb = valeurTri(b)
      const c = typeof va === 'string' && typeof vb === 'string' ? va.localeCompare(vb, locale) : Number(va) - Number(vb)
      return tri.sens === 'asc' ? c : -c
    })

    // Stats — normalise visiteur→membre, fallback sur parRole si users pas encore chargé
    const statsRoles: Record<string, number> = users.length > 0
      ? users.reduce((acc, u) => {
          const r = normaliserRole(u.role)
          acc[r] = (acc[r] || 0) + 1
          return acc
        }, {} as Record<string, number>)
      : Object.entries(parRole).reduce((acc, [r, n]) => {
          const rn = normaliserRole(r)
          acc[rn] = (acc[rn] || 0) + n
          return acc
        }, {} as Record<string, number>)

    return (
      <div style={{ display: 'flex', flexDirection: 'column', gap: 20, marginBottom: 48 }}>

        {/* Stats */}
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(110px, 1fr))', gap: 10 }}>
          {[
            { label: tu.membres,         valeur: users.length > 0 ? users.length : countMembres,                                                                                                                              couleur: 'var(--lb-texte, #1A1410)' },
            { label: tu.contributeurs,   valeur: (statsRoles['contributeur'] || 0) + (statsRoles['contributeur_terrain'] || 0) + (statsRoles['organisateur'] || 0) + (statsRoles['ambassadeur'] || 0) + (statsRoles['admin'] || 0), couleur: '#D4A820' },
            { label: tu.dontTerrain,  valeur: statsRoles['contributeur_terrain'] || 0,                                      couleur: '#C8A020' },
            { label: tu.organisateurs,   valeur: statsRoles['organisateur'] || 0,                                              couleur: '#C8431A' },
            { label: tu.ambassadeurs,    valeur: statsRoles['ambassadeur']  || 0,                                              couleur: 'var(--lb-doux, #8C5A40)' },
            { label: tu.admins,          valeur: statsRoles['admin']        || 0,                                              couleur: '#C8431A' },
            { label: tu.adminEnq,      valeur: statsRoles['admin_enqueteur'] || 0,                                           couleur: 'var(--lb-brun, #8B4513)' },
          ].map((c, i) => (
            <div key={i} style={{ background: 'var(--lb-surface, #FFFFFF)', border: '1px solid var(--lb-bord, #E8E0D0)', borderRadius: 'calc(12px * var(--lb-rayon, 1))', padding: '14px 10px', textAlign: 'center' }}>
              <p style={{ fontSize: 'calc(24px * var(--lb-echelle, 1))', fontWeight: 'bold', color: c.couleur, marginBottom: 3 }}>{c.valeur}</p>
              <p style={{ fontSize: 'calc(10px * var(--lb-echelle, 1))', color: 'var(--lb-doux, #8C5A40)', textTransform: 'uppercase', letterSpacing: '0.05em' }}>{c.label}</p>
            </div>
          ))}
        </div>

        {loadingUsers ? (
          <p style={{ color: 'var(--lb-doux, #8C5A40)', textAlign: 'center', padding: 40, fontStyle: 'italic' }}>{tu.chargement}</p>
        ) : (
          <>
            {/* Filtres */}
            <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
              {/* Filtre rôle */}
              <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', alignItems: 'center' }}>
                <span style={{ color: 'var(--lb-doux, #8C5A40)', fontSize: 'calc(11px * var(--lb-echelle, 1))', textTransform: 'uppercase', letterSpacing: '0.06em' }}>{tu.role}</span>
                {ROLES.map(r => (
                  <button
                    key={r}
                    onClick={() => setFiltreRole(r)}
                    style={{
                      padding: '4px 12px', borderRadius: 999, fontSize: 'calc(11px * var(--lb-echelle, 1))', fontWeight: 'bold',
                      border: 'none', cursor: 'pointer',
                      background: filtreRole === r ? 'var(--lb-accent, #C8431A)' : 'var(--lb-surface, #FFFFFF)',
                      color:      filtreRole === r ? 'white'   : 'var(--lb-doux, #8C5A40)',
                      textTransform: 'capitalize',
                    }}
                  >
                    {r === 'tous' ? tu.tous : r === 'contributeur_terrain' ? tu.terrain : r === 'admin_enqueteur' ? tu.adminEnqCourt : r}
                  </button>
                ))}
              </div>

              {/* Filtre statut + recherche */}
              <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center' }}>
                <span style={{ color: 'var(--lb-doux, #8C5A40)', fontSize: 'calc(11px * var(--lb-echelle, 1))', textTransform: 'uppercase', letterSpacing: '0.06em' }}>{tu.statut}</span>
                {(['tous', 'actif', 'suspendu'] as FiltreStatutUser[]).map(s => (
                  <button
                    key={s}
                    onClick={() => setFiltreStatutUser(s)}
                    style={{
                      padding: '4px 12px', borderRadius: 999, fontSize: 'calc(11px * var(--lb-echelle, 1))', fontWeight: 'bold',
                      border: 'none', cursor: 'pointer',
                      background: filtreStatutUser === s ? 'var(--lb-accent, #C8431A)' : 'var(--lb-surface, #FFFFFF)',
                      color:      filtreStatutUser === s ? 'white'   : 'var(--lb-doux, #8C5A40)',
                      textTransform: 'capitalize',
                    }}
                  >
                    {s === 'tous' ? tu.tous : s === 'actif' ? tu.actif : tu.suspendu}
                  </button>
                ))}
                <input
                  type="text"
                  placeholder={tu.rechercher}
                  value={rechercheUser}
                  onChange={e => setRechercheUser(e.target.value)}
                  style={{
                    flex: 1, minWidth: 180,
                    background: 'var(--lb-surface, #FFFFFF)', border: '1px solid var(--lb-bord, #E8E0D0)',
                    borderRadius: 999, padding: '5px 14px', fontSize: 'calc(12px * var(--lb-echelle, 1))',
                    color: 'var(--lb-texte, #1A1410)', outline: 'none',
                  }}
                />
                <label style={{ display: 'inline-flex', alignItems: 'center', gap: 6, fontSize: 'calc(11px * var(--lb-echelle, 1))', color: 'var(--lb-doux, #8C5A40)', textTransform: 'uppercase', letterSpacing: '0.06em' }}>
                  {tu.trier}
                  <select value={`${tri.cle}-${tri.sens}`} onChange={e => { const t = TRIS.find(x => x.valeur === e.target.value); if (t) setTri({ cle: t.cle, sens: t.sens }) }}
                    style={{ appearance: 'none', background: 'var(--lb-surface, #FFFFFF)', border: '1px solid var(--lb-bord, #E8E0D0)', borderRadius: 999, padding: '5px 14px', fontSize: 'calc(12px * var(--lb-echelle, 1))', color: 'var(--lb-texte, #1A1410)', textTransform: 'none', letterSpacing: 0 }}>
                    {TRIS.map(t => <option key={t.valeur} value={t.valeur}>{t.libelle}</option>)}
                    {!TRIS.some(t => t.cle === tri.cle && t.sens === tri.sens) && <option value={`${tri.cle}-${tri.sens}`}>—</option>}
                  </select>
                </label>
              </div>
              <p style={{ color: 'var(--lb-doux, #8C5A40)', fontSize: 'calc(11px * var(--lb-echelle, 1))' }}>{pluriel(usersFiltres.length, tu.compte, locale)}</p>
            </div>

            {/* Tableau */}
            <div style={{ background: 'var(--lb-surface, #FFFFFF)', border: '1px solid var(--lb-bord, #E8E0D0)', borderRadius: 'calc(12px * var(--lb-rayon, 1))', overflow: 'hidden' }}>
              <div style={{ overflowX: 'auto' }}>
                <table style={{ width: '100%', borderCollapse: 'collapse', minWidth: 680 }}>
                  <thead>
                    <tr style={{ borderBottom: '1px solid var(--lb-bord, #E8E0D0)' }}>
                      {([[tu.colUtilisateur, 'nom'], [tu.colRole, 'role'], [tu.colInscription, 'inscription'], [tu.colEvenements, 'evenements'], [tu.colDerniere, 'derniere'], [tu.colStatut, 'statut'], [tu.colActions, null]] as [string, CleTri | null][]).map(([h, cle]) => (
                        <th key={h} aria-sort={cle && tri.cle === cle ? (tri.sens === 'asc' ? 'ascending' : 'descending') : undefined}
                          style={{ padding: '10px 12px', textAlign: 'left', fontSize: 'calc(10px * var(--lb-echelle, 1))', color: cle && tri.cle === cle ? 'var(--lb-accent, #C8431A)' : 'var(--lb-doux, #8C5A40)', textTransform: 'uppercase', letterSpacing: '0.05em', fontWeight: 'bold', whiteSpace: 'nowrap' }}>
                          {cle ? (
                            <button type="button" onClick={() => basculerTri(cle)} aria-label={remplir(tu.trierPar, { col: h })}
                              style={{ background: 'none', border: 'none', padding: 0, font: 'inherit', color: 'inherit', textTransform: 'inherit', letterSpacing: 'inherit', cursor: 'pointer' }}>
                              {h}{tri.cle === cle ? (tri.sens === 'asc' ? ' ↑' : ' ↓') : ''}
                            </button>
                          ) : h}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {usersFiltres.length === 0 && (
                      <tr><td colSpan={7} style={{ padding: 32, textAlign: 'center', color: 'var(--lb-doux, #8C5A40)', fontSize: 'calc(13px * var(--lb-echelle, 1))' }}>{tu.aucun}</td></tr>
                    )}
                    {usersFiltres.map(u => {
                      const rc    = couleurRole(u.role)
                      const susp  = isSuspendu(u)
                      const busy  = changingRole === u.id
                      return (
                        <tr key={u.id} style={{ borderBottom: '1px solid rgba(42,42,42,0.5)', opacity: susp ? 0.65 : 1 }}>

                          {/* Avatar + nom + email */}
                          <td style={{ padding: '10px 12px' }}>
                            <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                              <div style={{
                                width: 34, height: 34, borderRadius: '50%', flexShrink: 0,
                                background: rc.bg, color: rc.color,
                                display: 'flex', alignItems: 'center', justifyContent: 'center',
                                fontSize: 'calc(12px * var(--lb-echelle, 1))', fontWeight: 'bold',
                              }}>
                                {initiales(u)}
                              </div>
                              <div style={{ minWidth: 0 }} title={u.email}>
                                <p style={{ color: 'var(--lb-texte, #1A1410)', fontSize: 'calc(13px * var(--lb-echelle, 1))', fontWeight: 'bold', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis', maxWidth: 160, display: 'flex', alignItems: 'center', gap: 4 }}>
                                  <span style={{ overflow: 'hidden', textOverflow: 'ellipsis' }}>{u.nom || u.email.split('@')[0]}</span>
                                  {/* eslint-disable-next-line @next/next/no-img-element */}
                                  {u.verifie && <img src="/badge-verifie.svg" alt={tu.verifie} title={tu.verifie} width={14} height={14} style={{ flex: 'none' }} />}
                                </p>
                              </div>
                            </div>
                          </td>

                          {/* Rôle (select) */}
                          <td style={{ padding: '10px 12px' }}>
                            <select
                              value={normaliserRole(u.role)}
                              disabled={busy}
                              onChange={e => changerRole(u.id, e.target.value)}
                              style={{
                                background: rc.bg, color: rc.color,
                                border: 'none', borderRadius: 'calc(6px * var(--lb-rayon, 1))', padding: '3px 8px',
                                fontSize: 'calc(11px * var(--lb-echelle, 1))', fontWeight: 'bold', cursor: 'pointer',
                                textTransform: 'capitalize', outline: 'none',
                              }}
                            >
                              {['membre', 'contributeur', 'contributeur_terrain', 'organisateur', 'ambassadeur', 'admin', 'admin_enqueteur'].map(r => (
                                <option key={r} value={r}>{r === 'contributeur_terrain' ? tu.terrain : r === 'admin_enqueteur' ? tu.adminEnqueteur : r}</option>
                              ))}
                            </select>
                          </td>

                          {/* Date inscription */}
                          <td style={{ padding: '10px 12px', color: 'var(--lb-doux, #8C5A40)', fontSize: 'calc(11px * var(--lb-echelle, 1))', whiteSpace: 'nowrap' }}>
                            {u.created_at ? new Date(u.created_at).toLocaleDateString(locale, { day: 'numeric', month: 'short', year: '2-digit' }) : '—'}
                          </td>

                          {/* Événements soumis / approuvés */}
                          <td style={{ padding: '10px 12px', whiteSpace: 'nowrap' }}>
                            <span style={{ color: 'var(--lb-texte, #1A1410)', fontSize: 'calc(12px * var(--lb-echelle, 1))', fontWeight: 'bold' }}>{u.nb_soumis}</span>
                            <span style={{ color: 'var(--lb-doux, #8C5A40)', fontSize: 'calc(11px * var(--lb-echelle, 1))' }}> / </span>
                            <span style={{ color: 'var(--lb-doux, #8C5A40)', fontSize: 'calc(12px * var(--lb-echelle, 1))', fontWeight: 'bold' }}>{u.nb_approuves}</span>
                          </td>

                          {/* Dernière connexion */}
                          <td style={{ padding: '10px 12px', color: 'var(--lb-doux, #8C5A40)', fontSize: 'calc(11px * var(--lb-echelle, 1))', whiteSpace: 'nowrap' }}>
                            {u.last_sign_in_at
                              ? new Date(u.last_sign_in_at).toLocaleDateString(locale, { day: 'numeric', month: 'short' })
                              : '—'}
                          </td>

                          {/* Statut */}
                          <td style={{ padding: '10px 12px' }}>
                            <span style={{
                              background: susp ? 'rgba(229,115,115,0.15)' : 'rgba(140,90,64,0.12)',
                              color:      susp ? 'var(--lb-accent, #C8431A)'                : 'var(--lb-doux, #8C5A40)',
                              padding: '2px 8px', borderRadius: 'calc(6px * var(--lb-rayon, 1))', fontSize: 'calc(11px * var(--lb-echelle, 1))', fontWeight: 'bold', whiteSpace: 'nowrap',
                            }}>
                              {susp ? tu.suspendu : tu.actif}
                            </span>
                          </td>

                          {/* Actions */}
                          <td style={{ padding: '10px 12px' }}>
                            <div style={{ display: 'flex', gap: 6, flexWrap: 'nowrap' }}>
                              <a
                                href={`/membre/${u.id}`}
                                rel="noopener"
                                target="_blank"
                                style={{ background: 'var(--lb-surface, #FFFFFF)', color: 'var(--lb-texte, #1A1410)', padding: '4px 10px', borderRadius: 'calc(6px * var(--lb-rayon, 1))', fontSize: 'calc(11px * var(--lb-echelle, 1))', textDecoration: 'none', whiteSpace: 'nowrap' }}
                              >
                                {tu.voir}
                              </a>
                              {(() => {
                                const inv = inviteStates[u.id] || 'idle'
                                const invLabel = inv === 'loading' ? '…' : inv === 'copied' ? tu.copie : inv === 'error' ? tu.erreur : `${tu.inviter}`
                                return (
                                  <button
                                    onClick={() => genererInvitation(u.id, u.email)}
                                    disabled={inv === 'loading' || busy}
                                    style={{
                                      background: inv === 'copied' ? 'rgba(140,90,64,0.15)' : inv === 'error' ? 'rgba(229,115,115,0.15)' : 'color-mix(in srgb, var(--lb-accent, #C8431A) 12%, transparent)',
                                      color:      inv === 'copied' ? 'var(--lb-doux, #8C5A40)'                : inv === 'error' ? 'var(--lb-accent, #C8431A)'                : 'var(--lb-accent, #C8431A)',
                                      border: 'none', borderRadius: 'calc(6px * var(--lb-rayon, 1))', padding: '4px 10px',
                                      fontSize: 'calc(11px * var(--lb-echelle, 1))', cursor: (inv === 'loading' || busy) ? 'not-allowed' : 'pointer', whiteSpace: 'nowrap',
                                      transition: 'background 0.2s, color 0.2s',
                                    }}
                                  >
                                    {invLabel}
                                  </button>
                                )
                              })()}
                              {basculerVerifie && (
                                <button type="button" onClick={() => basculerVerifie(u)} disabled={busy}
                                  style={{
                                    background: u.verifie ? 'rgba(140,90,64,0.12)' : 'color-mix(in srgb, var(--lb-accent, #C8431A) 12%, transparent)',
                                    color: u.verifie ? 'var(--lb-doux, #8C5A40)' : 'var(--lb-accent, #C8431A)',
                                    border: 'none', borderRadius: 'calc(6px * var(--lb-rayon, 1))', padding: '4px 10px', display: 'inline-flex', alignItems: 'center', gap: 4,
                                    fontSize: 'calc(11px * var(--lb-echelle, 1))', cursor: busy ? 'not-allowed' : 'pointer', whiteSpace: 'nowrap',
                                  }}>
                                  {/* eslint-disable-next-line @next/next/no-img-element */}
                                  {!u.verifie && <img src="/badge-verifie.svg" alt="" width={12} height={12} />}
                                  {u.verifie ? tu.retirerVerification : tu.verifier}
                                </button>
                              )}
                              <button
                                onClick={() => toggleSuspendre(u)}
                                disabled={busy}
                                style={{
                                  background: susp ? 'rgba(140,90,64,0.12)' : 'rgba(229,115,115,0.15)',
                                  color:      susp ? 'var(--lb-doux, #8C5A40)'               : 'var(--lb-accent, #C8431A)',
                                  border: 'none', borderRadius: 'calc(6px * var(--lb-rayon, 1))', padding: '4px 10px',
                                  fontSize: 'calc(11px * var(--lb-echelle, 1))', cursor: busy ? 'not-allowed' : 'pointer', whiteSpace: 'nowrap',
                                }}
                              >
                                {busy ? '…' : susp ? tu.reactiver : tu.suspendre}
                              </button>
                            </div>
                          </td>
                        </tr>
                      )
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          </>
        )}
      </div>
    )
}
