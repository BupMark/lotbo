'use client'

// Admin › Candidatures enquêteurs, Propositions de modification, Révision géo.
// Repris tels quels de AdminApp (découpage du 30 nov. 2026).

import type { Dispatch, SetStateAction } from 'react'
import type { EnqueteurCandidature, PropositionModification, BadgeEnAttente, EntreeRevisionGeo } from '../typesAdmin'
import { type TextesAdmin, remplir } from '../../../lib/textesAdmin'
import { Icone } from '../../IconesEvenement'

export function CandidaturesAdmin({ candidatures, loadingCandidatures, badgesEnAttente, loadingBadges, fichesInitiales, setFichesInitiales, traitementId, validerCandidature, rejeterCandidature, marquerBadgeEnvoye, ta, locale }: {
  ta: TextesAdmin
  locale: string
  candidatures: EnqueteurCandidature[]
  loadingCandidatures: boolean
  badgesEnAttente: BadgeEnAttente[]
  loadingBadges: boolean
  fichesInitiales: Record<string, number>
  setFichesInitiales: Dispatch<SetStateAction<Record<string, number>>>
  traitementId: string | null
  validerCandidature: (c: EnqueteurCandidature) => void
  rejeterCandidature: (c: EnqueteurCandidature) => void
  marquerBadgeEnvoye: (id: string) => void
}) {
  const tq = ta.qualiteVue
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 32, marginBottom: 48 }}>
      <div>
        <h3 style={{ color: 'var(--lb-texte, #1A1410)', fontSize: 'calc(15px * var(--lb-echelle, 1))', fontWeight: 'bold', marginBottom: 12 }}>
          {tq.candidaturesEnAttente} {candidatures.length > 0 && `(${candidatures.length})`}
        </h3>
        {loadingCandidatures ? (
          <p style={{ color: 'var(--lb-doux, #8C5A40)', textAlign: 'center', padding: 40, fontStyle: 'italic' }}>{tq.chargement}</p>
        ) : candidatures.length === 0 ? (
          <p style={{ color: 'var(--lb-doux, #8C5A40)', textAlign: 'center', padding: 40 }}>{tq.aucuneCandidature}</p>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
            {candidatures.map(c => {
              const busy = traitementId === c.id
              const tousConsentements = c.consent_publication && c.consent_volontariat && c.consent_age
              return (
                <div key={c.id} style={{ background: 'var(--lb-surface, #FFFFFF)', border: '1px solid var(--lb-bord, #E8E0D0)', borderRadius: 'calc(14px * var(--lb-rayon, 1))', padding: 16, display: 'flex', flexWrap: 'wrap', gap: 12 }}>
                  {c.photo_url && (
                    <img src={c.photo_url} alt={c.nom_complet} style={{ width: 64, height: 64, objectFit: 'cover', borderRadius: 'calc(8px * var(--lb-rayon, 1))', flexShrink: 0 }} />
                  )}
                  <div style={{ flex: 1, minWidth: 200 }}>
                    <h4 style={{ color: 'var(--lb-texte, #1A1410)', fontSize: 'calc(14px * var(--lb-echelle, 1))', fontWeight: 'bold', marginBottom: 4 }}>{c.nom_complet}</h4>
                    <p style={{ color: 'var(--lb-doux, #8C5A40)', fontSize: 'calc(12px * var(--lb-echelle, 1))' }}>{c.ville}</p>
                    <p style={{ color: 'var(--lb-doux, #8C5A40)', fontSize: 'calc(12px * var(--lb-echelle, 1))' }}><Icone nom="email" taille={15} />{' '}{c.email}{c.whatsapp ? ` · ${c.whatsapp}` : ''}</p>
                    <p style={{ color: 'var(--lb-doux, #8C5A40)', fontSize: 'calc(11px * var(--lb-echelle, 1))', marginTop: 4 }}>
                      {tq.affichage} {c.nom_affichage_type === 'vrai_nom' ? tq.vraiNom : c.nom_affichage_type === 'username' ? `${tq.pseudo} — ${c.nom_affichage_valeur || tq.vide}` : `${tq.prenomInitiale}${c.nom_affichage_valeur ? ` — ${c.nom_affichage_valeur}` : tq.calcule}`}
                    </p>
                    <div style={{ display: 'flex', gap: 6, marginTop: 8, flexWrap: 'wrap' }}>
                      <span style={{ fontSize: 'calc(10px * var(--lb-echelle, 1))', padding: '2px 7px', borderRadius: 'calc(6px * var(--lb-rayon, 1))', background: c.consent_publication ? 'rgba(140,90,64,0.15)' : 'rgba(180,40,40,0.15)', color: c.consent_publication ? 'var(--lb-doux, #8C5A40)' : 'var(--lb-accent, #C8431A)' }}>
                        {c.consent_publication ? '✓' : '✗'} {tq.publication}
                      </span>
                      <span style={{ fontSize: 'calc(10px * var(--lb-echelle, 1))', padding: '2px 7px', borderRadius: 'calc(6px * var(--lb-rayon, 1))', background: c.consent_volontariat ? 'rgba(140,90,64,0.15)' : 'rgba(180,40,40,0.15)', color: c.consent_volontariat ? 'var(--lb-doux, #8C5A40)' : 'var(--lb-accent, #C8431A)' }}>
                        {c.consent_volontariat ? '✓' : '✗'} {tq.volontariat}
                      </span>
                      <span style={{ fontSize: 'calc(10px * var(--lb-echelle, 1))', padding: '2px 7px', borderRadius: 'calc(6px * var(--lb-rayon, 1))', background: c.consent_age ? 'rgba(140,90,64,0.15)' : 'rgba(180,40,40,0.15)', color: c.consent_age ? 'var(--lb-doux, #8C5A40)' : 'var(--lb-accent, #C8431A)' }}>
                        {c.consent_age ? '✓' : '✗'} {tq.age}
                      </span>
                      <span style={{ fontSize: 'calc(10px * var(--lb-echelle, 1))', padding: '2px 7px', borderRadius: 'calc(6px * var(--lb-rayon, 1))', background: c.consent_photo ? 'rgba(140,90,64,0.15)' : 'var(--lb-surface, #FFFFFF)', color: c.consent_photo ? 'var(--lb-doux, #8C5A40)' : 'var(--lb-doux, #8C5A40)' }}>
                        {c.consent_photo ? '✓' : '—'} {tq.photo}
                      </span>
                    </div>
                    <p style={{ color: 'var(--lb-doux, #8C5A40)', fontSize: 'calc(10px * var(--lb-echelle, 1))', marginTop: 6 }}>
                      {remplir(tq.soumisLe, { date: new Date(c.signature_at).toLocaleDateString(locale, { day: '2-digit', month: '2-digit', year: 'numeric' }), langue: c.langue.toUpperCase() })}
                    </p>
                  </div>
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 6, flexShrink: 0, justifyContent: 'center' }}>
                    <label style={{ fontSize: 'calc(9px * var(--lb-echelle, 1))', color: 'var(--lb-doux, #8C5A40)' }}>{tq.fichesDeja}</label>
                    <input
                      type="number"
                      min={0}
                      value={fichesInitiales[c.id] ?? ''}
                      onChange={e => setFichesInitiales(prev => ({ ...prev, [c.id]: e.target.value === '' ? 0 : parseInt(e.target.value, 10) }))}
                      style={{ width: 90, padding: '5px 8px', borderRadius: 'calc(6px * var(--lb-rayon, 1))', border: '1px solid var(--lb-bord, #E8E0D0)', fontSize: 'calc(12px * var(--lb-echelle, 1))', color: 'var(--lb-texte, #1A1410)' }}
                    />
                    <button
                      onClick={() => validerCandidature(c)}
                      disabled={busy || !tousConsentements}
                      title={!tousConsentements ? tq.consentementsManquants : ''}
                      style={{ background: tousConsentements ? 'rgba(140,90,64,0.15)' : 'var(--lb-surface, #FFFFFF)', color: tousConsentements ? 'var(--lb-doux, #8C5A40)' : 'var(--lb-doux, #8C5A40)', padding: '7px 16px', borderRadius: 'calc(8px * var(--lb-rayon, 1))', fontSize: 'calc(12px * var(--lb-echelle, 1))', fontWeight: 'bold', border: 'none', cursor: busy || !tousConsentements ? 'not-allowed' : 'pointer' }}
                    >
                      {busy ? '…' : tq.valider}
                    </button>
                    <button
                      onClick={() => rejeterCandidature(c)}
                      disabled={busy}
                      style={{ background: 'rgba(180,40,40,0.15)', color: 'var(--lb-accent, #C8431A)', padding: '7px 16px', borderRadius: 'calc(8px * var(--lb-rayon, 1))', fontSize: 'calc(12px * var(--lb-echelle, 1))', fontWeight: 'bold', border: 'none', cursor: busy ? 'not-allowed' : 'pointer' }}
                    >
                      {busy ? '…' : tq.rejeter}
                    </button>
                  </div>
                </div>
              )
            })}
          </div>
        )}
      </div>

      <div>
        <h3 style={{ color: 'var(--lb-texte, #1A1410)', fontSize: 'calc(15px * var(--lb-echelle, 1))', fontWeight: 'bold', marginBottom: 12 }}>
          {tq.badges} {badgesEnAttente.length > 0 && `(${badgesEnAttente.length})`}
        </h3>
        {loadingBadges ? (
          <p style={{ color: 'var(--lb-doux, #8C5A40)', textAlign: 'center', padding: 40, fontStyle: 'italic' }}>{tq.chargement}</p>
        ) : badgesEnAttente.length === 0 ? (
          <p style={{ color: 'var(--lb-doux, #8C5A40)', textAlign: 'center', padding: 40 }}>{tq.aucunBadge}</p>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
            {badgesEnAttente.map(b => {
              const busy = traitementId === b.id
              return (
                <div key={b.id} style={{ background: 'var(--lb-surface, #FFFFFF)', border: '1px solid var(--lb-bord, #E8E0D0)', borderRadius: 'calc(10px * var(--lb-rayon, 1))', padding: '10px 14px', display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
                  <div>
                    <p style={{ color: 'var(--lb-texte, #1A1410)', fontSize: 'calc(13px * var(--lb-echelle, 1))', fontWeight: 'bold' }}>{b.nom_affichage}</p>
                    <p style={{ color: 'var(--lb-doux, #8C5A40)', fontSize: 'calc(11px * var(--lb-echelle, 1))' }}>{b.ville}</p>
                  </div>
                  <button
                    onClick={() => marquerBadgeEnvoye(b.id)}
                    disabled={busy}
                    style={{ background: 'color-mix(in srgb, var(--lb-accent, #C8431A) 15%, transparent)', color: 'var(--lb-accent, #C8431A)', padding: '6px 14px', borderRadius: 'calc(8px * var(--lb-rayon, 1))', fontSize: 'calc(12px * var(--lb-echelle, 1))', fontWeight: 'bold', border: 'none', cursor: busy ? 'not-allowed' : 'pointer' }}
                  >
                    {busy ? '…' : tq.marquerEnvoye}
                  </button>
                </div>
              )
            })}
          </div>
        )}
      </div>
    </div>
  )
}

export function PropositionsAdmin({ propositions, loadingPropositions, evenements, traitementPropositionId, traiterProposition, ta, locale }: {
  ta: TextesAdmin
  locale: string
  propositions: PropositionModification[]
  loadingPropositions: boolean
  evenements: { id: string; titre: string }[]
  traitementPropositionId: string | null
  traiterProposition: (id: string, action: 'appliquer' | 'rejeter') => void
}) {
  const tq = ta.qualiteVue
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 12, marginBottom: 48 }}>
      <h3 style={{ color: 'var(--lb-texte, #1A1410)', fontSize: 'calc(15px * var(--lb-echelle, 1))', fontWeight: 'bold', marginBottom: 4 }}>
        {tq.corrections} {propositions.length > 0 && `(${propositions.length})`}
      </h3>
      {loadingPropositions ? (
        <p style={{ color: 'var(--lb-doux, #8C5A40)', textAlign: 'center', padding: 40, fontStyle: 'italic' }}>{tq.chargement}</p>
      ) : propositions.length === 0 ? (
        <p style={{ color: 'var(--lb-doux, #8C5A40)', textAlign: 'center', padding: 40 }}>{tq.aucuneCorrection}</p>
      ) : (
        propositions.map(p => {
          const busy = traitementPropositionId === p.id
          const labelChamp: Record<string, string> = {
            titre: tq.champTitre, lieu: tq.champLieu, date: tq.champDate, date_fin: tq.champDateFin, description: tq.champDescription,
            lien: tq.champLien, emplacement_pin: tq.champPin, image: tq.champImage,
            categorie: tq.champCategorie, heure: tq.champHeure, prix_acces: tq.champPrix,
          }
          return (
            <div key={p.id} style={{ background: 'var(--lb-surface, #FFFFFF)', border: '1px solid var(--lb-bord, #E8E0D0)', borderRadius: 'calc(14px * var(--lb-rayon, 1))', padding: 16 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 12, marginBottom: 8, flexWrap: 'wrap' }}>
                <div style={{ flex: 1, minWidth: 200 }}>
                  <a href={`/evenement/${p.evenement_id}`} target="_blank" style={{ color: 'var(--lb-accent, #C8431A)', fontSize: 'calc(14px * var(--lb-echelle, 1))', fontWeight: 'bold', textDecoration: 'none', display: 'block', marginBottom: 4 }}>
                    {p.evenements?.titre ?? tq.evenementInconnu} ↗
                  </a>
                  <p style={{ color: 'var(--lb-doux, #8C5A40)', fontSize: 'calc(12px * var(--lb-echelle, 1))', marginBottom: 6 }}>
                    {remplir(tq.proposePar, { nom: p.proposant_nom ?? tq.utilisateur, date: new Date(p.created_at).toLocaleDateString(locale, { day: '2-digit', month: '2-digit', year: 'numeric' }) })}
                  </p>
                  <p style={{ color: 'var(--lb-texte, #1A1410)', fontSize: 'calc(12px * var(--lb-echelle, 1))', fontWeight: 'bold', marginBottom: 4 }}>
                    {tq.champ} {labelChamp[p.champ_modifie] ?? p.champ_modifie}
                  </p>
                  <div style={{ display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap' }}>
                    <span style={{ fontSize: 'calc(12px * var(--lb-echelle, 1))', color: 'var(--lb-accent, #C8431A)', textDecoration: 'line-through' }}>{p.ancienne_valeur || '(vide)'}</span>
                    <span style={{ color: 'var(--lb-doux, #8C5A40)' }}>→</span>
                    <span style={{ fontSize: 'calc(12px * var(--lb-echelle, 1))', color: 'var(--lb-doux, #8C5A40)', fontWeight: 'bold' }}>{p.nouvelle_valeur}</span>
                  </div>
                </div>
                <div style={{ display: 'flex', gap: 6, flexShrink: 0 }}>
                  <button
                    onClick={() => traiterProposition(p.id, 'appliquer')}
                    disabled={busy}
                    style={{ background: 'rgba(140,90,64,0.15)', color: 'var(--lb-doux, #8C5A40)', padding: '7px 14px', borderRadius: 'calc(8px * var(--lb-rayon, 1))', fontSize: 'calc(12px * var(--lb-echelle, 1))', fontWeight: 'bold', border: 'none', cursor: busy ? 'not-allowed' : 'pointer' }}
                  >
                    {busy ? '…' : tq.appliquer}
                  </button>
                  <button
                    onClick={() => traiterProposition(p.id, 'rejeter')}
                    disabled={busy}
                    style={{ background: 'rgba(180,40,40,0.15)', color: 'var(--lb-accent, #C8431A)', padding: '7px 14px', borderRadius: 'calc(8px * var(--lb-rayon, 1))', fontSize: 'calc(12px * var(--lb-echelle, 1))', fontWeight: 'bold', border: 'none', cursor: busy ? 'not-allowed' : 'pointer' }}
                  >
                    {busy ? '…' : tq.rejeter}
                  </button>
                </div>
              </div>
            </div>
          )
        })
      )}
    </div>
  )
}

export function RevisionGeoAdmin({ entreesRevisionGeo, loadingRevisionGeo, traitementRevisionId, modeSaisie, setModeSaisie, saisieAdresse, setSaisieAdresse, saisieVille, setSaisieVille, saisieLatLon, setSaisieLatLon, ajouterLieuxConnus, setAjouterLieuxConnus, skipperEntreeRevisionGeo, publierEntreeRevisionGeo, ta, locale }: {
  ta: TextesAdmin
  locale: string
  entreesRevisionGeo: EntreeRevisionGeo[]
  loadingRevisionGeo: boolean
  traitementRevisionId: string | null
  modeSaisie: Record<string, 'adresse' | 'coordonnees'>
  setModeSaisie: Dispatch<SetStateAction<Record<string, 'adresse' | 'coordonnees'>>>
  saisieAdresse: Record<string, string>
  setSaisieAdresse: Dispatch<SetStateAction<Record<string, string>>>
  saisieVille: Record<string, string>
  setSaisieVille: Dispatch<SetStateAction<Record<string, string>>>
  saisieLatLon: Record<string, string>
  setSaisieLatLon: Dispatch<SetStateAction<Record<string, string>>>
  ajouterLieuxConnus: Record<string, boolean>
  setAjouterLieuxConnus: Dispatch<SetStateAction<Record<string, boolean>>>
  skipperEntreeRevisionGeo: (id: string) => void
  publierEntreeRevisionGeo: (entree: EntreeRevisionGeo) => void
}) {
  const tq = ta.qualiteVue
  return (
    <div style={{ marginBottom: 48 }}>
      <h3 style={{ color: 'var(--lb-texte, #1A1410)', fontSize: 'calc(15px * var(--lb-echelle, 1))', fontWeight: 'bold', marginBottom: 12 }}>
        {tq.geoTitre} {entreesRevisionGeo.length > 0 && `(${entreesRevisionGeo.length})`}
      </h3>
      {loadingRevisionGeo ? (
        <p style={{ color: 'var(--lb-doux, #8C5A40)', textAlign: 'center', padding: 40, fontStyle: 'italic' }}>{tq.chargement}</p>
      ) : entreesRevisionGeo.length === 0 ? (
        <p style={{ color: 'var(--lb-doux, #8C5A40)', textAlign: 'center', padding: 40 }}>{tq.aucunGeo}</p>
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          {entreesRevisionGeo.map(entree => {
            const busy = traitementRevisionId === entree.id
            const mode = modeSaisie[entree.id] || 'adresse'
            return (
              <div key={entree.id} style={{ background: 'var(--lb-surface, #FFFFFF)', border: '1px solid var(--lb-bord, #E8E0D0)', borderRadius: 'calc(14px * var(--lb-rayon, 1))', padding: 16 }}>
                <div style={{ marginBottom: 10 }}>
                  <h4 style={{ color: 'var(--lb-texte, #1A1410)', fontSize: 'calc(14px * var(--lb-echelle, 1))', fontWeight: 'bold', marginBottom: 4 }}>{entree.titre}</h4>
                  <p style={{ color: 'var(--lb-doux, #8C5A40)', fontSize: 'calc(12px * var(--lb-echelle, 1))' }}>
                    {tq.source} {entree.source} · {tq.villeBrute} {entree.ville_brute || '—'} · {tq.pays} {entree.pays_brut || '—'}
                  </p>
                  {entree.adresse_brute && (
                    <p style={{ color: 'var(--lb-doux, #8C5A40)', fontSize: 'calc(12px * var(--lb-echelle, 1))' }}>{tq.adresseBrute} {entree.adresse_brute}</p>
                  )}
                  {entree.lien_source && (
                    <a href={entree.lien_source} target="_blank" rel="noopener noreferrer" style={{ color: 'var(--lb-accent, #C8431A)', fontSize: 'calc(12px * var(--lb-echelle, 1))' }}>
                      <Icone nom="lien" taille={15} />{' '}{tq.voirFiche}
                    </a>
                  )}
                </div>

                <div style={{ display: 'flex', gap: 8, marginBottom: 10 }}>
                  <button
                    onClick={() => setModeSaisie(prev => ({ ...prev, [entree.id]: 'adresse' }))}
                    style={{ padding: '6px 12px', borderRadius: 'calc(8px * var(--lb-rayon, 1))', fontSize: 'calc(11px * var(--lb-echelle, 1))', fontWeight: 'bold', border: 'none', cursor: 'pointer', background: mode === 'adresse' ? 'var(--lb-accent, #C8431A)' : 'var(--lb-surface, #FFFFFF)', color: mode === 'adresse' ? 'white' : 'var(--lb-doux, #8C5A40)' }}
                  >
                    {tq.collerAdresse}
                  </button>
                  <button
                    onClick={() => setModeSaisie(prev => ({ ...prev, [entree.id]: 'coordonnees' }))}
                    style={{ padding: '6px 12px', borderRadius: 'calc(8px * var(--lb-rayon, 1))', fontSize: 'calc(11px * var(--lb-echelle, 1))', fontWeight: 'bold', border: 'none', cursor: 'pointer', background: mode === 'coordonnees' ? 'var(--lb-accent, #C8431A)' : 'var(--lb-surface, #FFFFFF)', color: mode === 'coordonnees' ? 'white' : 'var(--lb-doux, #8C5A40)' }}
                  >
                    {tq.collerLatLon}
                  </button>
                </div>

                <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, marginBottom: 10 }}>
                  <input
                    type="text"
                    placeholder={tq.villeFinale}
                    value={saisieVille[entree.id] ?? entree.ville_brute ?? ''}
                    onChange={e => setSaisieVille(prev => ({ ...prev, [entree.id]: e.target.value }))}
                    style={{ flex: 1, minWidth: 140, padding: '7px 10px', borderRadius: 'calc(8px * var(--lb-rayon, 1))', border: '1px solid var(--lb-bord, #E8E0D0)', fontSize: 'calc(12px * var(--lb-echelle, 1))' }}
                  />
                  {mode === 'adresse' ? (
                    <input
                      type="text"
                      placeholder={tq.adresseAGeocoder}
                      value={saisieAdresse[entree.id] ?? ''}
                      onChange={e => setSaisieAdresse(prev => ({ ...prev, [entree.id]: e.target.value }))}
                      style={{ flex: 2, minWidth: 200, padding: '7px 10px', borderRadius: 'calc(8px * var(--lb-rayon, 1))', border: '1px solid var(--lb-bord, #E8E0D0)', fontSize: 'calc(12px * var(--lb-echelle, 1))' }}
                    />
                  ) : (
                    <input
                      type="text"
                      placeholder={tq.latLon}
                      value={saisieLatLon[entree.id] ?? ''}
                      onChange={e => setSaisieLatLon(prev => ({ ...prev, [entree.id]: e.target.value }))}
                      style={{ flex: 2, minWidth: 200, padding: '7px 10px', borderRadius: 'calc(8px * var(--lb-rayon, 1))', border: '1px solid var(--lb-bord, #E8E0D0)', fontSize: 'calc(12px * var(--lb-echelle, 1))' }}
                    />
                  )}
                </div>

                <label style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 'calc(11px * var(--lb-echelle, 1))', color: 'var(--lb-doux, #8C5A40)', marginBottom: 10 }}>
                  <input
                    type="checkbox"
                    checked={!!ajouterLieuxConnus[entree.id]}
                    onChange={e => setAjouterLieuxConnus(prev => ({ ...prev, [entree.id]: e.target.checked }))}
                  />
                  {tq.ajouterLieux}
                </label>

                <div style={{ display: 'flex', gap: 8 }}>
                  <button
                    onClick={() => publierEntreeRevisionGeo(entree)}
                    disabled={busy}
                    style={{ background: 'rgba(140,90,64,0.15)', color: 'var(--lb-doux, #8C5A40)', padding: '7px 16px', borderRadius: 'calc(8px * var(--lb-rayon, 1))', fontSize: 'calc(12px * var(--lb-echelle, 1))', fontWeight: 'bold', border: 'none', cursor: busy ? 'not-allowed' : 'pointer' }}
                  >
                    {busy ? '…' : tq.publier}
                  </button>
                  <button
                    onClick={() => skipperEntreeRevisionGeo(entree.id)}
                    disabled={busy}
                    style={{ background: 'rgba(180,40,40,0.15)', color: 'var(--lb-accent, #C8431A)', padding: '7px 16px', borderRadius: 'calc(8px * var(--lb-rayon, 1))', fontSize: 'calc(12px * var(--lb-echelle, 1))', fontWeight: 'bold', border: 'none', cursor: busy ? 'not-allowed' : 'pointer' }}
                  >
                    {busy ? '…' : tq.ignorer}
                  </button>
                </div>
              </div>
            )
          })}
        </div>
      )}
    </div>
  )
}
