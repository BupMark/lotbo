'use client'

// « J'ai payé » alors que la dépense est déjà saisie : on relie l'échéance à ce paiement,
// sans redemander le reçu ni créer une deuxième dépense.

import { useRef, useState } from 'react'
import { type TextesAdmin, remplir } from '../../../lib/textesAdmin'
import { CSS_FENETRE, useFenetre } from './fenetreComptabilite'

export default function RattacherPaiement({ service, paiement, t, onRattacher, onAutre, onFermer }: {
  service: string
  paiement: string   // paiement déjà enregistré, décrit en une ligne
  t: TextesAdmin['comptabilite']
  onRattacher: () => Promise<string | null>
  onAutre: () => void
  onFermer: () => void
}) {
  const fenetreRef = useRef<HTMLDivElement>(null)
  useFenetre(fenetreRef, onFermer, false)
  const [envoi, setEnvoi] = useState(false)
  const [erreur, setErreur] = useState<string | null>(null)

  const rattacher = async () => {
    setErreur(null)
    setEnvoi(true)
    const e = await onRattacher().catch(() => t.erreurEnregistrement)
    if (e) { setErreur(e); setEnvoi(false) }
  }

  return (
    <div className="cpt-voile" onMouseDown={e => { if (e.target === e.currentTarget && !envoi) onFermer() }}>
      <style>{CSS_FENETRE}</style>
      <div ref={fenetreRef} className="cpt-fenetre" role="dialog" tabIndex={-1} aria-modal="true" aria-label={remplir(t.dejaSaisiTitre, { nom: service })}>
        <h2>{remplir(t.dejaSaisiTitre, { nom: service })}</h2>
        <p><strong>{paiement}</strong></p>
        <p className="cpt-doux" style={{ marginTop: 8 }}>{t.dejaSaisiAide}</p>
        {erreur && <p className="cpt-erreur" role="alert" style={{ marginTop: 12 }}>{erreur}</p>}
        <div className="cpt-actions">
          <button type="button" className="cpt-btn fort" style={{ flexBasis: '100%' }} disabled={envoi} onClick={() => void rattacher()}>{envoi ? t.enregistrement : t.cestCePaiement}</button>
          <button type="button" className="cpt-btn" disabled={envoi} onClick={onAutre}>{t.autrePaiement}</button>
          <button type="button" className="cpt-btn" disabled={envoi} onClick={onFermer}>{t.annuler}</button>
        </div>
      </div>
    </div>
  )
}
