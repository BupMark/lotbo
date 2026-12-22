'use client'

// Historique des paiements d'un fournisseur (Supabase, Claude Pro…), ouvert d'un clic sur sa ligne.
// Un clic sur un paiement déplie ses détails et son reçu.

import { useEffect, useRef, useState } from 'react'
import { Icone } from '../../IconesEvenement'
import { type TextesAdmin, remplir } from '../../../lib/textesAdmin'
import type { Depense, Devise, Echeance, Historique } from '../../../lib/comptabilite'
import { CSS_FENETRE, useFenetre } from './fenetreComptabilite'

/** Aperçu du reçu quand c'est une photo ; un PDF s'ouvre avec le bouton. */
function ApercuRecu({ chemin, titre, lienRecu, onRecu }: { chemin: string; titre: string; lienRecu: (chemin: string) => Promise<string | null>; onRecu: (chemin: string) => void }) {
  const [lien, setLien] = useState<string | null>(null)
  const estPhoto = !/\.pdf$/i.test(chemin)
  useEffect(() => {
    if (!estPhoto) return
    let annule = false
    lienRecu(chemin).then(l => { if (!annule) setLien(l) }).catch(() => undefined)
    return () => { annule = true }
  // lienRecu change à chaque rendu du parent : seul le reçu compte.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [chemin])
  if (!lien) return null
  return (
    <button type="button" className="cpt-apercu" aria-label={titre} onClick={() => onRecu(chemin)}>
      {/* Lien privé et temporaire : pas d'optimisation d'image possible */}
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={lien} alt="" onError={() => setLien(null)} />
    </button>
  )
}

export default function HistoriqueComptabilite({ nom, ouverte, historique, t, argent, dateLisible, onDeplier, onModifier, onModifierEcheance, onAjouter, onRecu, lienRecu, onFermer }: {
  nom: string
  ouverte: string | null   // paiement déplié
  historique: Historique
  t: TextesAdmin['comptabilite']
  argent: (montant: number | null, devise: Devise) => string
  dateLisible: (iso: string | null, approx: boolean) => string
  onDeplier: (id: string | null) => void
  onModifier: (d: Depense) => void
  onModifierEcheance: (e: Echeance) => void
  onAjouter: () => void
  onRecu: (chemin: string) => void
  lienRecu: (chemin: string) => Promise<string | null>
  onFermer: () => void
}) {
  const fenetreRef = useRef<HTMLDivElement>(null)
  useFenetre(fenetreRef, onFermer, false)
  // Le paiement déplié reste visible, même au bas d'une longue liste
  useEffect(() => {
    if (ouverte) fenetreRef.current?.querySelector('.cpt-details')?.parentElement?.scrollIntoView({ block: 'nearest' })
  }, [ouverte])
  const valeurs = t.valeurs as Record<string, string>
  const { paiements, echeances, nombrePayes, totalUsd, parDevise } = historique
  const enDollarsSeulement = parDevise.every(d => d.devise === 'USD')

  return (
    <div className="cpt-voile" onMouseDown={e => { if (e.target === e.currentTarget) onFermer() }}>
      <style>{CSS_FENETRE}</style>
      <div ref={fenetreRef} className="cpt-fenetre" role="dialog" tabIndex={-1} aria-modal="true" aria-label={remplir(t.historiqueDe, { nom })}>
        <h2 style={{ marginBottom: 4 }}>{nom}</h2>
        <p className="cpt-doux">{t.historique}</p>
        <p className="cpt-total" style={{ marginTop: 14 }}>{enDollarsSeulement ? argent(totalUsd, 'USD') : parDevise.map(d => argent(d.total, d.devise)).join(' + ')}</p>
        <p className="cpt-doux">{remplir(t.paiementsN, { n: nombrePayes })}{!enDollarsSeulement && ` · ≈ ${argent(totalUsd, 'USD')}`}</p>

        {echeances.map(e => (
          <div key={e.id} className="cpt-prochain">
            <div>
              <p className="cpt-doux">{t.prochainPaiement}</p>
              <strong>{dateLisible(e.echeance, e.date_approx)} · {argent(e.montant, e.devise)}</strong>
            </div>
            <button type="button" className="cpt-lien" style={{ minHeight: 44 }} onClick={() => onModifierEcheance(e)}>{t.modifier}</button>
          </div>
        ))}

        <div style={{ marginTop: 12 }}>
          {paiements.length === 0 ? <p className="cpt-doux" style={{ padding: '14px 0' }}>{t.aucunPaiement}</p> : paiements.map(d => {
            const depliee = d.id === ouverte
            const details: [string, string | null][] = [
              [t.champs.statut, valeurs[d.statut]],
              [t.champs.categorie, valeurs[d.categorie]],
              [t.champs.recurrence, valeurs[d.recurrence]],
              [t.champs.moyen_paiement, d.moyen_paiement],
              [t.champs.note, d.note],
            ]
            return (
              <div key={d.id} className="cpt-paiement">
                <button type="button" className="cpt-ligne cpt-deplier" aria-expanded={depliee} onClick={() => onDeplier(depliee ? null : d.id)}>
                  <span className="cpt-infos">
                    <strong>{dateLisible(d.date_depense, d.date_approx)}</strong>
                    {d.description && <span className="cpt-doux">{d.description}</span>}
                  </span>
                  <span className="cpt-droite">
                    <span className="cpt-num" style={{ fontWeight: 700 }}>{argent(d.montant, d.devise)}</span>
                    {d.statut !== 'paye' && <span className={`cpt-puce${d.statut === 'a_confirmer' ? ' alerte' : ''}`}>{valeurs[d.statut]}</span>}
                  </span>
                  {d.recu_chemin && <Icone nom="recu" taille={18} />}
                  <span className="cpt-chevron" aria-hidden="true">›</span>
                </button>
                {depliee && (
                  <div className="cpt-details">
                    <dl>
                      {details.map(([libelle, valeur]) => valeur && <div key={libelle}><dt>{libelle}</dt><dd>{valeur}</dd></div>)}
                    </dl>
                    {d.recu_chemin
                      ? <ApercuRecu key={d.recu_chemin} chemin={d.recu_chemin} titre={t.voirRecu} lienRecu={lienRecu} onRecu={onRecu} />
                      : <p className="cpt-doux">{t.sansRecu}</p>}
                    <div className="cpt-details-actions">
                      {d.recu_chemin && <button type="button" className="cpt-btn" onClick={() => onRecu(d.recu_chemin as string)}><Icone nom="recu" taille={18} />{t.voirRecu}</button>}
                      <button type="button" className="cpt-btn" onClick={() => onModifier(d)}>{t.modifier}</button>
                    </div>
                  </div>
                )}
              </div>
            )
          })}
        </div>

        <div className="cpt-actions">
          <button type="button" className="cpt-btn fort" onClick={onAjouter}>{t.ajouterPaiement}</button>
          <button type="button" className="cpt-btn" onClick={onFermer}>{t.fermer}</button>
        </div>
      </div>
    </div>
  )
}
