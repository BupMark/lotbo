'use client'

// Historique des paiements d'un fournisseur (Supabase, Claude Pro…), ouvert d'un clic sur son nom.

import { useRef } from 'react'
import { Icone } from '../../IconesEvenement'
import { type TextesAdmin, remplir } from '../../../lib/textesAdmin'
import type { Depense, Devise, Echeance, Historique } from '../../../lib/comptabilite'
import { CSS_FENETRE, useFenetre } from './fenetreComptabilite'

export default function HistoriqueComptabilite({ nom, historique, t, argent, dateLisible, onModifier, onModifierEcheance, onAjouter, onRecu, onFermer }: {
  nom: string
  historique: Historique
  t: TextesAdmin['comptabilite']
  argent: (montant: number | null, devise: Devise) => string
  dateLisible: (iso: string | null, approx: boolean) => string
  onModifier: (d: Depense) => void
  onModifierEcheance: (e: Echeance) => void
  onAjouter: () => void
  onRecu: (chemin: string) => void
  onFermer: () => void
}) {
  const fenetreRef = useRef<HTMLDivElement>(null)
  useFenetre(fenetreRef, onFermer, false)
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
          {paiements.length === 0 ? <p className="cpt-doux" style={{ padding: '14px 0' }}>{t.aucunPaiement}</p> : paiements.map(d => (
            <div key={d.id} className="cpt-ligne">
              <div>
                <button type="button" className="cpt-lien" onClick={() => onModifier(d)}>{dateLisible(d.date_depense, d.date_approx)}</button>
                {d.description && <p className="cpt-doux">{d.description}</p>}
              </div>
              <div className="cpt-droite">
                <p className="cpt-num" style={{ fontWeight: 700 }}>{argent(d.montant, d.devise)}</p>
                {d.statut !== 'paye' && <span className={`cpt-puce${d.statut === 'a_confirmer' ? ' alerte' : ''}`}>{valeurs[d.statut]}</span>}
              </div>
              {d.recu_chemin && (
                <button type="button" className="cpt-icone" aria-label={t.voirRecu} title={t.voirRecu} onClick={() => onRecu(d.recu_chemin as string)}><Icone nom="recu" taille={20} /></button>
              )}
            </div>
          ))}
        </div>

        <div className="cpt-actions">
          <button type="button" className="cpt-btn fort" onClick={onAjouter}>{t.ajouterPaiement}</button>
          <button type="button" className="cpt-btn" onClick={onFermer}>{t.fermer}</button>
        </div>
      </div>
    </div>
  )
}
