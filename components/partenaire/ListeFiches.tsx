'use client'

// « Vos événements » : statut, vues et clics de chaque fiche, export CSV et retrait immédiat.
// Une seule liste : tableau sur ordinateur, cartes sur téléphone (voir styles.ts).

import { useEffect, useRef, useState } from 'react'
import { versCsv } from '../../lib/comptabilite'
import type { DonneesPartenaire, EtatFiche, FichePartenaire } from '../../lib/espacePartenaires'
import type { Langue } from '../../lib/i18n'
import { cheminEvenement } from '../../lib/lienEvenement'
import { supabase } from '../../lib/supabase'
import { remplir } from '../../lib/textesAdmin'
import type fr from '../../app/messages/fr.json'

type Filtre = 'tous' | 'enLigne' | 'passes' | 'retires'
const FILTRES: Filtre[] = ['tous', 'enLigne', 'passes', 'retires']
const PAR_PAGE = 50

function correspond(etat: EtatFiche, filtre: Filtre): boolean {
  if (filtre === 'enLigne') return etat === 'en_ligne' || etat === 'en_attente'
  if (filtre === 'passes') return etat === 'passe'
  if (filtre === 'retires') return etat === 'annule' || etat === 'retire'
  return true
}

export default function ListeFiches({ donnees, domaine, t, langue, locale, onRetrait }: {
  donnees: DonneesPartenaire; domaine: string; t: typeof fr.partenaire; langue: Langue; locale: string
  onRetrait: (id: string, retireLe: string) => void
}) {
  const { fiches, partenaire, periode, aujourdhui } = donnees
  const peutRetirer = donnees.role === 'responsable' && !donnees.apercu
  const [filtre, setFiltre] = useState<Filtre>('tous')
  const [visibles, setVisibles] = useState(PAR_PAGE)
  const [choisie, setChoisie] = useState<FichePartenaire | null>(null)
  const [motif, setMotif] = useState('')
  const [envoi, setEnvoi] = useState(false)
  const [erreur, setErreur] = useState(false)
  const [annonce, setAnnonce] = useState('')
  const [justeRetirees, setJusteRetirees] = useState<string[]>([])
  const panneau = useRef<HTMLHeadingElement>(null)
  const titreListe = useRef<HTMLHeadingElement>(null)

  useEffect(() => {
    if (!choisie) return
    panneau.current?.focus({ preventScroll: true })
    panneau.current?.scrollIntoView({ block: 'center' })
  }, [choisie])

  const nf = (n: number) => n.toLocaleString(locale)
  const date = (iso: string) => new Date(iso.length === 10 ? `${iso}T00:00:00Z` : iso).toLocaleDateString(locale, {
    timeZone: 'UTC', year: 'numeric', ...(langue === 'ht' ? { day: '2-digit', month: '2-digit' } : { day: 'numeric', month: 'long' }),
  })
  const lieuDate = (f: FichePartenaire) => [f.ville, f.date_debut ? date(f.date_debut) : null].filter(Boolean).join(', ')
  const affichees = fiches.filter(f => correspond(f.etat, filtre))

  const exporter = () => {
    const c = t.csv
    const lignes = [
      [c.evenement, c.ville, c.date, c.statut, c.vues, c.clics, c.ajoute, c.retire, c.fiche],
      ...affichees.map(f => [
        f.titre, f.ville, f.date_debut, t.etats[f.etat], f.vues, f.clics, f.ajoute_le.slice(0, 10), f.retire_le?.slice(0, 10) ?? null,
        f.etat === 'retire' ? null : `https://app.lotbo.app${cheminEvenement(f.id, f.titre)}`,
      ]),
    ]
    const url = URL.createObjectURL(new Blob([versCsv(lignes)], { type: 'text/csv;charset=utf-8' }))
    const a = document.createElement('a')
    a.href = url
    a.download = `lotbo-${partenaire.source}-${periode}-${aujourdhui}.csv`
    a.click()
    setTimeout(() => URL.revokeObjectURL(url), 1000)
  }

  const ouvrir = (f: FichePartenaire) => { setMotif(''); setErreur(false); setChoisie(f) }
  const fermer = () => { setChoisie(null); titreListe.current?.focus({ preventScroll: true }) }

  const retirer = async () => {
    if (!choisie || envoi) return
    setEnvoi(true)
    setErreur(false)
    const { data } = await supabase.auth.getSession()
    const res = await fetch('/api/partenaire/retrait', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${data.session?.access_token ?? ''}` },
      body: JSON.stringify({ source: partenaire.source, evenementId: choisie.id, motif }),
    }).catch(() => null)
    const json = await res?.json().catch(() => null) as { ok?: boolean; retire_le?: string } | null | undefined
    setEnvoi(false)
    if (!res?.ok || !json?.retire_le) { setErreur(true); return }
    onRetrait(choisie.id, json.retire_le)
    setJusteRetirees(l => [...l, choisie.id])
    setAnnonce(remplir(t.retireeAnnonce, { titre: choisie.titre }))
    fermer()
  }

  const note = (f: FichePartenaire) =>
    justeRetirees.includes(f.id) ? t.retireInstant : f.retire_le ? remplir(t.retireLe, { date: date(f.retire_le) }) : ''

  return (
    <section className="pt-section">
      <div className="pt-section-t">
        <h2 ref={titreListe} tabIndex={-1}>{t.vosEvenements}</h2>
        <button type="button" className="pt-btn pt-btn-sombre" onClick={exporter} disabled={affichees.length === 0}>{t.exporter}</button>
      </div>
      <div className="pt-filtres" role="group" aria-label={t.filtrer}>
        {FILTRES.map(f => (
          <button key={f} type="button" aria-pressed={filtre === f} onClick={() => { setFiltre(f); setVisibles(PAR_PAGE) }}>
            {t.filtres[f]} <b>{nf(fiches.filter(x => correspond(x.etat, f)).length)}</b>
          </button>
        ))}
      </div>
      <p className="pt-lecteur" role="status">{annonce}</p>

      {choisie && (
        <div className="pt-confirmer">
          <div>
            <h3 ref={panneau} tabIndex={-1}>{remplir(t.confirmerTitre, { titre: choisie.titre })}</h3>
            <p>{remplir(t.confirmerTexte, { domaine })}</p>
          </div>
          <label htmlFor="pt-motif">{t.raison}</label>
          <input id="pt-motif" type="text" maxLength={500} value={motif} onChange={e => setMotif(e.target.value)} placeholder={t.raisonExemple} />
          {erreur && <p className="pt-erreur" role="alert">{t.retraitErreur}</p>}
          <div className="pt-actions">
            <button type="button" className="pt-btn pt-btn-plein" onClick={() => { void retirer() }} disabled={envoi}>{envoi ? t.retraitEnCours : t.retirerFiche}</button>
            <button type="button" className="pt-btn" onClick={fermer} disabled={envoi}>{t.garderFiche}</button>
          </div>
        </div>
      )}

      {affichees.length === 0 ? <p className="pt-carte pt-doux">{fiches.length === 0 ? t.aucunEvenement : t.aucunFiltre}</p> : (
        <table className="pt-liste">
          <thead><tr>
            <th scope="col">{t.csv.evenement}</th><th scope="col">{t.csv.statut}</th>
            <th scope="col" className="pt-n">{t.csv.vues}</th><th scope="col" className="pt-n">{t.csv.clics}</th><th scope="col" className="pt-d">{t.csv.fiche}</th>
          </tr></thead>
          <tbody>
            {affichees.slice(0, visibles).map(f => (
              <tr key={f.id}>
                <th scope="row">
                  {f.etat === 'retire' || f.etat === 'en_attente' ? f.titre : <a href={cheminEvenement(f.id, f.titre)} target="_blank" rel="noreferrer">{f.titre}</a>}
                  <span>{lieuDate(f)}</span>
                </th>
                <td className="pt-l-statut"><span className={`pt-etat pt-etat-${f.etat}`}>{t.etats[f.etat]}</span></td>
                <td className="pt-n">{nf(f.vues)}<span className="pt-mot"> {t.motVues}</span></td>
                <td className="pt-n pt-fort">{nf(f.clics)}<span className="pt-mot"> {t.motClics}</span></td>
                <td className="pt-d">
                  {f.etat === 'retire' ? <span className="pt-doux">{note(f)}</span>
                    : peutRetirer && <button type="button" className="pt-lien" onClick={() => ouvrir(f)} aria-label={remplir(t.retirerAria, { titre: f.titre })}>{t.retirer}</button>}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
      {affichees.length > visibles && (
        <button type="button" className="pt-btn pt-suite" onClick={() => setVisibles(v => v + PAR_PAGE)}>{remplir(t.voirPlus, { n: nf(affichees.length - visibles) })}</button>
      )}
    </section>
  )
}
