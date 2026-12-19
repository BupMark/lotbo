'use client'

// Admin › Organisations : liste, filtres (toutes, vérifiées, sans propriétaire, suspendues),
// recherche, pagination, et actions (voir la vitrine, vérifier, suspendre).

import { useEffect, useMemo, useState } from 'react'
import { Icone } from '../../IconesEvenement'
import { type TextesAdmin, remplir, pluriel } from '../../../lib/textesAdmin'
import TransfertProprietaireAdmin from './TransfertProprietaireAdmin'
import ModaleDecisionModeration, { type ChoixDecision } from '../ModaleDecisionModeration'

export type FiltreOrganisations = 'toutes' | 'verifiees' | 'sans-proprietaire' | 'suspendues'

interface OrgAdmin {
  id: string
  slug: string | null
  nom: string
  ville: string | null
  pays: string | null
  verified: boolean
  suspendue: boolean
  suspendue_raison: string | null
  owner_id: string | null
  logo_url: string | null
  nb_evenements: number
  proprietaire: string | null
}


export function compterOrganisations(orgs: { verified: boolean; suspendue: boolean; owner_id: string | null }[]): Record<FiltreOrganisations, number> {
  return {
    toutes: orgs.length,
    verifiees: orgs.filter(o => o.verified).length,
    'sans-proprietaire': orgs.filter(o => !o.owner_id).length,
    suspendues: orgs.filter(o => o.suspendue).length,
  }
}

export default function OrganisationsAdmin({ filtre, jeton, parPage: PAR_PAGE = 50, ta, locale, onCompteurs }: {
  ta: TextesAdmin
  locale: string
  filtre: FiltreOrganisations
  jeton: string
  parPage?: number
  onCompteurs: (c: Record<FiltreOrganisations, number>) => void
}) {
  const to = ta.organisations
  const [orgs, setOrgs] = useState<OrgAdmin[] | null>(null)
  const [erreur, setErreur] = useState<string | null>(null)
  const [q, setQ] = useState('')
  const [tri, setTri] = useState<'nom' | 'evenements'>('nom')
  const [page, setPage] = useState(0)
  const [menuOuvert, setMenuOuvert] = useState<string | null>(null)
  const [enCours, setEnCours] = useState<string | null>(null)
  const [transfert, setTransfert] = useState<{ id: string; nom: string } | null>(null)
  const [rechargement, setRechargement] = useState(0)

  useEffect(() => {
    let annule = false
    fetch('/api/admin/organisations', { headers: { Authorization: `Bearer ${jeton}` } })
      .then(r => r.json())
      .then((d: { organisations?: OrgAdmin[]; error?: string }) => {
        if (annule) return
        if (d.organisations) { setOrgs(d.organisations); onCompteurs(compterOrganisations(d.organisations)) }
        else setErreur(d.error ?? to.chargementImpossible)
      })
      .catch(() => { if (!annule) setErreur(to.chargementImpossible) })
    return () => { annule = true }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [jeton, onCompteurs, rechargement])

  const filtrees = useMemo(() => {
    if (!orgs) return []
    const terme = q.trim().toLowerCase()
    return orgs
      .filter(o => filtre === 'toutes' || (filtre === 'verifiees' && o.verified) || (filtre === 'sans-proprietaire' && !o.owner_id) || (filtre === 'suspendues' && o.suspendue))
      .filter(o => !terme || [o.nom, o.ville, o.pays, o.proprietaire].some(v => v?.toLowerCase().includes(terme)))
      .sort((a, b) => tri === 'evenements' ? b.nb_evenements - a.nb_evenements : a.nom.localeCompare(b.nom, 'fr'))
  }, [orgs, filtre, q, tri])

  const pageCourante = Math.min(page, Math.max(0, Math.ceil(filtrees.length / PAR_PAGE) - 1))
  const visibles = filtrees.slice(pageCourante * PAR_PAGE, (pageCourante + 1) * PAR_PAGE)
  const nbPages = Math.max(1, Math.ceil(filtrees.length / PAR_PAGE))

  // N° 15 : suspendre passe par la fenêtre de décision (motif) ; le propriétaire est prévenu
  const [aSuspendre, setASuspendre] = useState<OrgAdmin | null>(null)
  const agir = async (o: OrgAdmin, action: 'verifier' | 'retirer_verification' | 'suspendre' | 'reactiver', choix?: ChoixDecision) => {
    if (action === 'suspendre' && !choix) { setMenuOuvert(null); setASuspendre(o); return }
    setASuspendre(null)
    setMenuOuvert(null)
    setEnCours(o.id)
    const res = await fetch('/api/admin/organisations', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${jeton}` },
      body: JSON.stringify({ id: o.id, action, motif: choix?.motif, precision: choix?.precision }),
    })
    setEnCours(null)
    if (!res.ok) { setErreur(to.erreurAction); return }
    setOrgs(prev => {
      if (!prev) return prev
      const suivant = prev.map(x => x.id !== o.id ? x : {
        ...x,
        verified: action === 'verifier' ? true : action === 'retirer_verification' ? false : x.verified,
        suspendue: action === 'suspendre' ? true : action === 'reactiver' ? false : x.suspendue,
        suspendue_raison: action === 'suspendre' ? 'admin' : action === 'reactiver' ? null : x.suspendue_raison,
      })
      onCompteurs(compterOrganisations(suivant))
      return suivant
    })
  }

  const pastille = (texte: string, fort: boolean) => (
    <span style={{ fontSize: 'calc(10.5px * var(--lb-echelle, 1))', fontWeight: 700, borderRadius: 999, padding: '2px 8px', marginLeft: 6, whiteSpace: 'nowrap', background: fort ? 'color-mix(in srgb, var(--lb-accent, #C8431A) 12%, transparent)' : 'var(--lb-puce, #F2EBDD)', color: fort ? 'var(--lb-accent, #C8431A)' : 'var(--lb-doux, #8C5A40)' }}>{texte}</span>
  )
  const itemMenu: React.CSSProperties = { display: 'flex', alignItems: 'center', gap: 8, width: '100%', background: 'none', border: 'none', padding: '9px 12px', fontSize: 'calc(13px * var(--lb-echelle, 1))', color: 'var(--lb-texte, #1A1410)', cursor: 'pointer', textAlign: 'left', textDecoration: 'none' }

  if (erreur && !orgs) return <p style={{ color: 'var(--lb-accent, #C8431A)', fontSize: 'calc(14px * var(--lb-echelle, 1))' }}>{erreur}</p>
  if (!orgs) return <p style={{ color: 'var(--lb-doux, #8C5A40)', fontSize: 'calc(14px * var(--lb-echelle, 1))' }}>{to.chargement}</p>

  return (
    <div>
      <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', alignItems: 'center', marginBottom: 12 }}>
        <label style={{ flex: '1 1 240px', display: 'flex', alignItems: 'center', gap: 8, background: 'var(--lb-surface, #FFFFFF)', border: '1px solid var(--lb-bord, #E8E0D0)', borderRadius: 999, padding: '8px 14px', color: 'var(--lb-doux, #8C5A40)' }}>
          <Icone nom="recherche" taille={16} />
          <input value={q} onChange={e => { setQ(e.target.value); setPage(0) }} placeholder={to.rechercher} aria-label={to.rechercherAria}
            style={{ flex: 1, minWidth: 0, border: 'none', outline: 'none', background: 'transparent', fontSize: 'calc(14px * var(--lb-echelle, 1))', color: 'var(--lb-texte, #1A1410)' }} />
        </label>
        <select value={tri} onChange={e => setTri(e.target.value as 'nom' | 'evenements')} aria-label={to.trierAria}
          style={{ appearance: 'none', background: 'var(--lb-surface, #FFFFFF)', border: '1px solid var(--lb-bord, #E8E0D0)', borderRadius: 999, padding: '8px 14px', fontSize: 'calc(13px * var(--lb-echelle, 1))', color: 'var(--lb-texte, #1A1410)' }}>
          <option value="nom">{to.triNom}</option>
          <option value="evenements">{to.triEvenements}</option>
        </select>
        <span style={{ fontSize: 'calc(12px * var(--lb-echelle, 1))', color: 'var(--lb-doux, #8C5A40)' }}>{pluriel(filtrees.length, to.compte, locale)}</span>
      </div>
      {erreur && <p style={{ color: 'var(--lb-accent, #C8431A)', fontSize: 'calc(13px * var(--lb-echelle, 1))', margin: '0 0 10px' }}>{erreur}</p>}

      <div style={{ background: 'var(--lb-surface, #FFFFFF)', border: '1px solid var(--lb-bord, #E8E0D0)', borderRadius: 'calc(14px * var(--lb-rayon, 1))' }}>
        <div className="orgs-ligne orgs-entete" style={{ color: 'var(--lb-doux, #8C5A40)', fontSize: 'calc(12px * var(--lb-echelle, 1))', fontWeight: 700 }}>
          <span>{to.colNom}</span><span className="orgs-ville">{to.colVille}</span><span className="orgs-proprio">{to.colProprietaire}</span><span style={{ textAlign: 'right' }}>{to.colEvenements}</span><span />
        </div>
        {visibles.length === 0 && <p style={{ padding: 16, margin: 0, fontSize: 'calc(13px * var(--lb-echelle, 1))', color: 'var(--lb-doux, #8C5A40)' }}>{to.vide}</p>}
        {visibles.map(o => (
          <div key={o.id} className="orgs-ligne" style={{ borderTop: '1px solid var(--lb-bord, #F0E8DA)', fontSize: 'calc(13px * var(--lb-echelle, 1))', opacity: enCours === o.id ? 0.5 : 1 }}>
            <span style={{ display: 'flex', alignItems: 'center', gap: 10, minWidth: 0 }}>
              {o.logo_url
                // eslint-disable-next-line @next/next/no-img-element
                ? <img src={o.logo_url} alt="" width={28} height={28} style={{ borderRadius: 'calc(8px * var(--lb-rayon, 1))', objectFit: 'cover', flex: 'none' }} />
                : <span style={{ width: 28, height: 28, borderRadius: 'calc(8px * var(--lb-rayon, 1))', background: 'var(--lb-puce, #F2EBDD)', color: 'var(--lb-doux, #8C5A40)', display: 'grid', placeItems: 'center', fontSize: 'calc(12px * var(--lb-echelle, 1))', fontWeight: 700, flex: 'none' }}>{o.nom.slice(0, 1).toUpperCase()}</span>}
              <span style={{ minWidth: 0 }}>
                <span style={{ fontWeight: 700, color: 'var(--lb-texte, #1A1410)' }}>{o.nom}</span>
                {o.verified && pastille(to.verifiee, false)}
                {o.suspendue && pastille(o.suspendue_raison === 'litige_claim' ? to.suspendueLitige : to.suspendue, true)}
              </span>
            </span>
            <span className="orgs-ville" style={{ color: 'var(--lb-doux, #5C4A3E)' }}>{[o.ville, o.pays].filter(Boolean).join(', ') || '—'}</span>
            <span className="orgs-proprio" style={{ color: o.owner_id ? 'var(--lb-doux, #5C4A3E)' : 'var(--lb-accent, #C8431A)' }}>{o.owner_id ? (o.proprietaire ?? to.membre) : to.aucun}</span>
            <span style={{ textAlign: 'right', fontWeight: 700 }}>{o.nb_evenements}</span>
            <span style={{ position: 'relative', textAlign: 'right' }}>
              <button type="button" onClick={() => setMenuOuvert(m => m === o.id ? null : o.id)} aria-expanded={menuOuvert === o.id}
                style={{ fontSize: 'calc(12px * var(--lb-echelle, 1))', fontWeight: 700, color: 'var(--lb-accent, #C8431A)', background: 'var(--lb-surface, #FFFFFF)', border: '1px solid var(--lb-accent, #C8431A)', borderRadius: 999, padding: '4px 11px', cursor: 'pointer', whiteSpace: 'nowrap' }}>
                {to.gerer}
              </button>
              {menuOuvert === o.id && (
                <span style={{ position: 'absolute', right: 0, top: 'calc(100% + 4px)', zIndex: 5, minWidth: 210, background: 'var(--lb-surface, #FFFFFF)', border: '1px solid var(--lb-bord, #E8E0D0)', borderRadius: 'calc(12px * var(--lb-rayon, 1))', boxShadow: '0 10px 28px rgba(0,0,0,.14)', padding: 4, display: 'block', textAlign: 'left' }}>
                  {o.slug && <a href={`/organisation/${o.slug}`} target="_blank" rel="noreferrer" style={itemMenu}><Icone nom="lien" taille={15} />{to.voirVitrine}</a>}
                  <button type="button" style={itemMenu} onClick={() => agir(o, o.verified ? 'retirer_verification' : 'verifier')}>
                    <Icone nom={o.verified ? 'corriger' : 'badge'} taille={15} />{o.verified ? to.retirerVerification : to.marquerVerifiee}
                  </button>
                  <button type="button" style={itemMenu} onClick={() => { setMenuOuvert(null); setTransfert({ id: o.id, nom: o.nom }) }}>
                    <Icone nom="reclamer" taille={15} />{to.transfert.menu}
                  </button>
                  <button type="button" style={{ ...itemMenu, color: o.suspendue ? 'var(--lb-texte, #1A1410)' : 'var(--lb-accent, #C8431A)' }} onClick={() => agir(o, o.suspendue ? 'reactiver' : 'suspendre')}>
                    <Icone nom={o.suspendue ? 'coche' : 'signaler'} taille={15} />{o.suspendue ? to.reactiver : to.suspendre}
                  </button>
                </span>
              )}
            </span>
          </div>
        ))}
      </div>

      {nbPages > 1 && (
        <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', gap: 12, marginTop: 14, fontSize: 'calc(13px * var(--lb-echelle, 1))' }}>
          <button type="button" disabled={pageCourante === 0} onClick={() => setPage(pageCourante - 1)} style={{ background: 'var(--lb-surface, #FFFFFF)', border: '1px solid var(--lb-bord, #E8E0D0)', borderRadius: 999, padding: '6px 14px', cursor: 'pointer', color: 'var(--lb-texte, #1A1410)' }}>{to.precedent}</button>
          <span style={{ color: 'var(--lb-doux, #8C5A40)' }}>{remplir(to.page, { n: pageCourante + 1, total: nbPages })}</span>
          <button type="button" disabled={pageCourante >= nbPages - 1} onClick={() => setPage(pageCourante + 1)} style={{ background: 'var(--lb-surface, #FFFFFF)', border: '1px solid var(--lb-bord, #E8E0D0)', borderRadius: 999, padding: '6px 14px', cursor: 'pointer', color: 'var(--lb-texte, #1A1410)' }}>{to.suivant}</button>
        </div>
      )}

      {transfert && <TransfertProprietaireAdmin org={transfert} jeton={jeton} tt={to.transfert} onFermer={() => setTransfert(null)} onFini={() => setRechargement(n => n + 1)} />}

      <style>{`
        .orgs-ligne { display: grid; grid-template-columns: minmax(0, 2.2fr) minmax(0, 1.2fr) minmax(0, 1.2fr) 56px 96px; gap: 10px; align-items: center; padding: 10px 14px; }
        @media (max-width: 900px) { .orgs-ligne { grid-template-columns: minmax(0, 2fr) minmax(0, 1fr) 48px 90px; } .orgs-proprio { display: none; } }
        @media (max-width: 600px) { .orgs-ligne { grid-template-columns: minmax(0, 1fr) 40px 86px; } .orgs-ville { display: none; } }
      `}</style>
      {aSuspendre && (
        <ModaleDecisionModeration objet="organisation" ta={ta} libelleAction={ta.decisionModeration.suspendreOrganisation}
          titreObjet={aSuspendre.nom} onConfirmer={choix => agir(aSuspendre, 'suspendre', choix)} onFermer={() => setASuspendre(null)} />
      )}
    </div>
  )
}
