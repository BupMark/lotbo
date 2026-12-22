'use client'

// Fenêtre d'ajout et de modification de la Comptabilité (dépense, recette, échéance, tâche ou crédit).
// Pour une dépense, la photo ou le PDF est lu automatiquement et remplit les champs encore intacts.
// Sur téléphone, elle monte du bas de l'écran ; les champs rares sont sous « Plus de détails ».

import { useEffect, useRef, useState } from 'react'
import type { TextesAdmin } from '../../../lib/textesAdmin'
import {
  CATEGORIES, DECISIONS, DEVISES, NATURES, PERIODICITES, STATUTS_CREDIT, STATUTS_DEPENSE, TYPES_RECETTE, chercherDoublon, empreinteFichier, lireMontant,
  type Credit, type Depense, type Devise, type Doublon, type Echeance, type LectureRecu, type Mouvement, type Recette, type Tache,
} from '../../../lib/comptabilite'

export type EditionComptabilite =
  | { type: 'depense'; id?: string; initial: Partial<Depense>; echeancePayee?: Echeance }
  | { type: 'echeance'; id?: string; initial: Partial<Echeance> }
  | { type: 'recette'; id?: string; initial: Partial<Recette> }
  | { type: 'tache'; id?: string; initial: Partial<Tache> }
  | { type: 'credit'; id?: string; initial: Partial<Credit> }

export type ValeursFormulaire = Record<string, string | number | boolean | null>

type Textes = TextesAdmin['comptabilite']
type CleChamp = keyof Textes['champs']

interface Champ {
  colonne: string
  libelle: CleChamp
  genre: 'nom' | 'texte' | 'long' | 'montant' | 'date' | 'choix' | 'case'
  options?: readonly string[]
  demi?: boolean      // partage la ligne avec le champ voisin
  detail?: boolean    // sous « Plus de détails »
}

const CHAMPS: Record<EditionComptabilite['type'], Champ[]> = {
  depense: [
    { colonne: 'fournisseur', libelle: 'fournisseur', genre: 'nom' },
    { colonne: 'montant', libelle: 'montant', genre: 'montant', demi: true },
    { colonne: 'devise', libelle: 'devise', genre: 'choix', options: DEVISES, demi: true },
    { colonne: 'date_depense', libelle: 'date', genre: 'date', demi: true },
    { colonne: 'categorie', libelle: 'categorie', genre: 'choix', options: CATEGORIES, demi: true },
    { colonne: 'statut', libelle: 'statut', genre: 'choix', options: STATUTS_DEPENSE, detail: true, demi: true },
    { colonne: 'recurrence', libelle: 'recurrence', genre: 'choix', options: PERIODICITES, detail: true, demi: true },
    { colonne: 'description', libelle: 'description', genre: 'texte', detail: true },
    { colonne: 'moyen_paiement', libelle: 'moyen_paiement', genre: 'texte', detail: true },
    { colonne: 'note', libelle: 'note', genre: 'long', detail: true },
    { colonne: 'date_approx', libelle: 'date_approx', genre: 'case', detail: true },
  ],
  recette: [
    { colonne: 'source', libelle: 'source', genre: 'nom' },
    { colonne: 'montant', libelle: 'montant_brut', genre: 'montant', demi: true },
    { colonne: 'devise', libelle: 'devise', genre: 'choix', options: DEVISES, demi: true },
    { colonne: 'date_recette', libelle: 'date', genre: 'date', demi: true },
    { colonne: 'type', libelle: 'type', genre: 'choix', options: TYPES_RECETTE, demi: true },
    { colonne: 'frais', libelle: 'frais', genre: 'montant', detail: true },
    { colonne: 'description', libelle: 'description', genre: 'texte', detail: true },
    { colonne: 'note', libelle: 'note', genre: 'long', detail: true },
    { colonne: 'date_approx', libelle: 'date_approx', genre: 'case', detail: true },
  ],
  tache: [
    { colonne: 'titre', libelle: 'titre', genre: 'nom' },
    { colonne: 'echeance', libelle: 'echeance', genre: 'date' },
    { colonne: 'note', libelle: 'note', genre: 'long' },
    { colonne: 'faite', libelle: 'faite', genre: 'case' },
  ],
  echeance: [
    { colonne: 'service', libelle: 'service', genre: 'nom' },
    { colonne: 'nature', libelle: 'nature', genre: 'choix', options: NATURES },
    { colonne: 'montant', libelle: 'montant', genre: 'montant', demi: true },
    { colonne: 'devise', libelle: 'devise', genre: 'choix', options: DEVISES, demi: true },
    { colonne: 'echeance', libelle: 'echeance', genre: 'date', demi: true },
    { colonne: 'periodicite', libelle: 'recurrence', genre: 'choix', options: PERIODICITES, demi: true },
    { colonne: 'decision', libelle: 'decision', genre: 'choix', options: DECISIONS, demi: true },
    { colonne: 'categorie', libelle: 'categorie', genre: 'choix', options: CATEGORIES, demi: true },
    { colonne: 'note', libelle: 'note', genre: 'long' },
    { colonne: 'date_approx', libelle: 'date_approx', genre: 'case' },
    { colonne: 'terminee', libelle: 'terminee', genre: 'case' },
  ],
  credit: [
    { colonne: 'programme', libelle: 'programme', genre: 'nom' },
    { colonne: 'montant', libelle: 'montant', genre: 'montant', demi: true },
    { colonne: 'reste', libelle: 'reste', genre: 'montant', demi: true },
    { colonne: 'devise', libelle: 'devise', genre: 'choix', options: DEVISES, demi: true },
    { colonne: 'statut', libelle: 'statut', genre: 'choix', options: STATUTS_CREDIT, demi: true },
    { colonne: 'expiration', libelle: 'expiration', genre: 'date' },
    { colonne: 'note', libelle: 'note', genre: 'long' },
    { colonne: 'date_approx', libelle: 'date_approx', genre: 'case' },
  ],
}

const COTE_MAX = 2000

/** Photo de téléphone (3 à 8 Mo) → JPEG léger et lisible. PDF ou format inconnu du navigateur : inchangé. */
async function alleger(fichier: File): Promise<File> {
  if (!fichier.type.startsWith('image/')) return fichier
  try {
    const image = await createImageBitmap(fichier)
    const echelle = Math.min(1, COTE_MAX / Math.max(image.width, image.height))
    const toile = document.createElement('canvas')
    toile.width = Math.round(image.width * echelle)
    toile.height = Math.round(image.height * echelle)
    const contexte = toile.getContext('2d')
    if (!contexte) return fichier
    contexte.fillStyle = '#FFFFFF' // un PNG transparent deviendrait noir en JPEG
    contexte.fillRect(0, 0, toile.width, toile.height)
    contexte.drawImage(image, 0, 0, toile.width, toile.height)
    image.close()
    const blob = await new Promise<Blob | null>(r => toile.toBlob(r, 'image/jpeg', 0.85))
    return blob ? new File([blob], 'recu.jpg', { type: 'image/jpeg' }) : fichier
  } catch {
    return fichier
  }
}

const CSS = `
.cpt-voile { position: fixed; inset: 0; z-index: 10000; background: rgba(26,20,16,.5); display: grid; place-items: center; padding: 16px; }
.cpt-fenetre { background: var(--lb-surface, #FFFFFF); color: var(--lb-texte, #1A1410); width: 100%; max-width: 480px; max-height: calc(100dvh - 32px); overflow-y: auto; border-radius: calc(16px * var(--lb-rayon, 1)); padding: 20px; box-sizing: border-box; font-size: calc(14px * var(--lb-echelle, 1)); }
.cpt-fenetre h2 { font-size: calc(19px * var(--lb-echelle, 1)); margin: 0 0 14px; }
.cpt-form { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 12px; }
.cpt-form > * { grid-column: 1 / -1; min-width: 0; }
.cpt-form > .demi { grid-column: auto; }
.cpt-form label > span { display: block; font-weight: 700; font-size: calc(12.5px * var(--lb-echelle, 1)); margin-bottom: 5px; }
.cpt-form label.case { display: flex; align-items: center; gap: 10px; min-height: 44px; }
.cpt-form label.case > span { margin: 0; }
.cpt-form label.case input { width: 20px; height: 20px; accent-color: var(--lb-accent, #C8431A); }
.cpt-form textarea { min-height: 76px; resize: vertical; }
.cpt-depot { border: 1.5px dashed var(--lb-accent, #C8431A); border-radius: calc(12px * var(--lb-rayon, 1)); padding: 12px; }
.cpt-doublon { margin-top: 14px; padding: 12px; border-radius: calc(12px * var(--lb-rayon, 1)); background: color-mix(in srgb, var(--lb-accent, #C8431A) 10%, transparent); }
.cpt-doublon p { margin: 4px 0 0; }
.cpt-doublon .cpt-btn { margin-top: 10px; width: 100%; }
.cpt-actions { display: flex; flex-wrap: wrap; gap: 10px; margin-top: 18px; }
.cpt-actions .fort { flex: 1 1 100%; }
.cpt-actions .cpt-btn { flex: 1; }
@media (max-width: 767px) {
  .cpt-voile { place-items: end stretch; padding: 0; }
  .cpt-fenetre { max-width: none; max-height: 92dvh; border-radius: calc(18px * var(--lb-rayon, 1)) calc(18px * var(--lb-rayon, 1)) 0 0; padding-bottom: calc(20px + env(safe-area-inset-bottom)); }
}
`

export default function FormulaireComptabilite({ edition, t, fournisseurs, mouvements, decrire, onLire, onJoindre, onEnregistrer, onSupprimer, onFermer }: {
  edition: EditionComptabilite
  t: Textes
  fournisseurs: string[]
  mouvements: Mouvement[]                  // lignes déjà enregistrées du même genre, pour repérer les doublons
  decrire: (m: Mouvement) => string
  onJoindre: (m: Mouvement, fichier: File, empreinte: string | null) => Promise<string | null>
  onLire: (fichier: File) => Promise<LectureRecu | null>
  onEnregistrer: (e: EditionComptabilite, valeurs: ValeursFormulaire, fichier: File | null, empreinte: string | null) => Promise<string | null>
  onSupprimer: (e: EditionComptabilite) => Promise<string | null>
  onFermer: () => void
}) {
  const champs = CHAMPS[edition.type]
  const avecRecu = edition.type === 'depense' || edition.type === 'recette'
  const initial = edition.initial as Record<string, string | number | boolean | null | undefined>
  const [valeurs, setValeurs] = useState<Record<string, string | boolean>>(() => Object.fromEntries(champs.map(c => {
    const v = initial[c.colonne]
    if (c.genre === 'case') return [c.colonne, v === true]
    if (c.genre === 'choix') return [c.colonne, String(v ?? c.options?.[0] ?? '')]
    return [c.colonne, v === null || v === undefined ? '' : String(v)]
  })))
  const [fichier, setFichier] = useState<File | null>(null)
  const [recuRetire, setRecuRetire] = useState(false)
  const [details, setDetails] = useState(!!edition.id)
  const [lecture, setLecture] = useState<'rien' | 'encours' | 'lue' | 'echec'>('rien')
  const touches = useRef(new Set<string>(edition.type === 'depense' && edition.echeancePayee ? ['fournisseur', 'categorie'] : []))   // champs remplis à la main : la lecture n'y touche pas
  const [doublon, setDoublon] = useState<Doublon | null>(null)
  const [empreinte, setEmpreinte] = useState<string | null>(null)
  const numeroLecture = useRef(0)
  const [envoi, setEnvoi] = useState(false)
  const [erreur, setErreur] = useState<string | null>(null)
  const fenetreRef = useRef<HTMLDivElement>(null)

  // Échap ferme ; Tab reste dans la fenêtre ; le focus revient où il était.
  useEffect(() => {
    const avant = document.activeElement as HTMLElement | null
    // Nouvelle dépense : le clavier du téléphone ne doit pas cacher la zone de la photo
    if (edition.type === 'depense' && !edition.id) fenetreRef.current?.focus()
    else fenetreRef.current?.querySelector<HTMLElement>('input:not([type=file]), select')?.focus()
    const surTouche = (e: KeyboardEvent) => {
      if (e.key === 'Escape') { onFermer(); return }
      if (e.key !== 'Tab' || !fenetreRef.current) return
      const cibles = [...fenetreRef.current.querySelectorAll<HTMLElement>('button:not(:disabled), input, select, textarea')]
      const premier = cibles[0]
      const dernier = cibles[cibles.length - 1]
      if (e.shiftKey && (document.activeElement === premier || document.activeElement === fenetreRef.current)) { e.preventDefault(); dernier.focus() }
      else if (!e.shiftKey && document.activeElement === dernier) { e.preventDefault(); premier.focus() }
    }
    document.addEventListener('keydown', surTouche)
    return () => { document.removeEventListener('keydown', surTouche); avant?.focus() }
  // Seulement à l'ouverture : sinon le focus sauterait à chaque rendu du parent.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const maj = (colonne: string, v: string | boolean) => { touches.current.add(colonne); setErreur(null); setDoublon(null); setValeurs(x => ({ ...x, [colonne]: v })) }

  const choisirFichier = async (choisi: File | null) => {
    const numero = ++numeroLecture.current
    setFichier(choisi)
    setLecture('rien')
    setDoublon(null)
    setEmpreinte(null)
    if (!choisi) return
    // Sur le fichier d'origine : la photo allégée peut varier d'un navigateur à l'autre
    const marque = await empreinteFichier(choisi).catch(() => null)
    if (numero !== numeroLecture.current) return
    setEmpreinte(marque)
    const deja = chercherDoublon(mouvements, { id: edition.id, nom: '', montant: null, devise: '', date: null, date_approx: false, empreinte: marque })
    if (deja) { setDoublon(deja); return }
    const leger = await alleger(choisi)
    if (numero !== numeroLecture.current) return
    setFichier(leger)
    // Une dépense déjà enregistrée garde ses valeurs : on n'y joint que le reçu
    if (edition.type !== 'depense' || edition.id) return
    setLecture('encours')
    const lu = await onLire(leger).catch(() => null)
    if (numero !== numeroLecture.current) return
    setLecture(lu ? 'lue' : 'echec')
    if (!lu) return
    setValeurs(avant => {
      const apres = { ...avant }
      for (const [colonne, v] of Object.entries(lu)) {
        if (v !== null && !touches.current.has(colonne)) apres[colonne] = String(v)
      }
      return apres
    })
  }

  const soumettre = async () => {
    const ligne: ValeursFormulaire = {}
    for (const c of champs) {
      const v = valeurs[c.colonne]
      if (typeof v === 'boolean') { ligne[c.colonne] = v; continue }
      const s = v.trim()
      if (c.genre === 'nom' && !s) { setErreur(t.nomRequis); return }
      if (c.genre === 'montant') {
        const n = lireMontant(s)
        const obligatoire = c.colonne === 'montant' && ((edition.type === 'depense' && valeurs.statut === 'paye') || edition.type === 'recette')
        if ((s && n === null) || (!s && obligatoire)) { setErreur(t.montantRequis); return }
        ligne[c.colonne] = n
        continue
      }
      ligne[c.colonne] = s || null
    }
    if (recuRetire) ligne.recu_chemin = null
    // Premier appui : on prévient. Second appui (« quand même ») : la personne a décidé.
    if (avecRecu && !doublon) {
      const trouve = chercherDoublon(mouvements, {
        id: edition.id, nom: String(ligne[edition.type === 'depense' ? 'fournisseur' : 'source'] ?? ''), montant: ligne.montant as number | null,
        devise: ligne.devise as Devise, date: (ligne[edition.type === 'depense' ? 'date_depense' : 'date_recette'] ?? null) as string | null,
        date_approx: ligne.date_approx === true, empreinte,
      })
      // Modifier une ligne ancienne ne redemande pas : seul un nouvel ajout ou un nouveau fichier est vérifié
      if (trouve && (!edition.id || trouve.raison === 'meme_recu')) { setDoublon(trouve); return }
    }
    setEnvoi(true)
    const e = await onEnregistrer(edition, ligne, fichier, empreinte).catch(() => t.erreurEnregistrement)
    if (e) { setErreur(e); setEnvoi(false) }
  }

  const joindre = async () => {
    if (!doublon || !fichier) return
    setEnvoi(true)
    const e = await onJoindre(doublon.mouvement, fichier, empreinte).catch(() => t.erreurRecu)
    if (e) { setErreur(e); setEnvoi(false) }
  }

  const retirer = async () => {
    setEnvoi(true)
    const e = await onSupprimer(edition).catch(() => t.erreurEnregistrement)
    if (e) setErreur(e)
    setEnvoi(false)
  }

  const rendreChamp = (c: Champ) => {
    const v = valeurs[c.colonne]
    const libelle = t.champs[c.libelle]
    if (typeof v === 'boolean') {
      return <label key={c.colonne} className="case"><input type="checkbox" checked={v} onChange={e => maj(c.colonne, e.target.checked)} /><span>{libelle}</span></label>
    }
    return (
      <label key={c.colonne} className={c.demi ? 'demi' : undefined}>
        <span>{libelle}</span>
        {c.genre === 'choix' ? (
          <select className="cpt-champ" value={v} onChange={e => maj(c.colonne, e.target.value)}>
            {c.options?.map(o => <option key={o} value={o}>{(t.valeurs as Record<string, string>)[o] ?? o}</option>)}
          </select>
        ) : c.genre === 'long' ? (
          <textarea className="cpt-champ" value={v} maxLength={2000} onChange={e => maj(c.colonne, e.target.value)} />
        ) : (
          <input className="cpt-champ" type={c.genre === 'date' ? 'date' : 'text'} inputMode={c.genre === 'montant' ? 'decimal' : undefined}
            maxLength={c.genre === 'date' ? undefined : 200} list={c.colonne === 'fournisseur' ? 'cpt-fournisseurs' : undefined} autoComplete="off"
            value={v} onChange={e => maj(c.colonne, e.target.value)} />
        )}
      </label>
    )
  }

  const [ajout, modification] = {
    depense: [t.ajouterDepense, t.modifierDepense],
    recette: [t.ajouterRecette, t.modifierRecette],
    echeance: [t.ajouterEcheance, t.modifierEcheance],
    tache: [t.ajouterTache, t.modifierTache],
    credit: [t.ajouterCredit, t.modifierCredit],
  }[edition.type]
  const titre = edition.id ? modification : ajout
  const recuActuel = !!initial.recu_chemin && !recuRetire
  const zoneRecu = avecRecu && (
    <div className={edition.type === 'depense' && !edition.id ? 'cpt-depot' : undefined}>
      <label><span>{t.champs.recu}</span>
        <input className="cpt-champ" type="file" accept="image/*,application/pdf" onChange={e => void choisirFichier(e.target.files?.[0] ?? null)} />
      </label>
      {edition.type === 'depense' && !edition.id && (
        <p className="cpt-doux" role="status" style={{ marginTop: 8 }}>
          {lecture === 'encours' ? t.lectureEnCours : lecture === 'lue' ? t.lectureFaite : lecture === 'echec' ? t.lectureEchec : t.lectureAide}
        </p>
      )}
      {recuActuel && !fichier && <button type="button" className="cpt-lien" style={{ minHeight: 44 }} onClick={() => setRecuRetire(true)}>{t.retirerRecu}</button>}
    </div>
  )
  const enDetail = champs.filter(c => c.detail)

  return (
    <div className="cpt-voile" onMouseDown={e => { if (e.target === e.currentTarget && !envoi) onFermer() }}>
      <style>{CSS}</style>
      <div ref={fenetreRef} className="cpt-fenetre" role="dialog" tabIndex={-1} aria-modal="true" aria-label={titre}>
        <h2>{titre}</h2>
        <form onSubmit={e => { e.preventDefault(); void soumettre() }}>
          <div className="cpt-form">
            {!edition.id && zoneRecu}
            {champs.filter(c => !c.detail).map(rendreChamp)}
            {edition.id && zoneRecu}
            {enDetail.length > 0 && !details && <button type="button" className="cpt-lien" style={{ minHeight: 44 }} onClick={() => setDetails(true)}>{t.plusDeDetails}</button>}
            {details && enDetail.map(rendreChamp)}
          </div>
          <datalist id="cpt-fournisseurs">{fournisseurs.map(f => <option key={f} value={f} />)}</datalist>
          {erreur && <p className="cpt-erreur" role="alert" style={{ marginTop: 12 }}>{erreur}</p>}
          {doublon && (
            <div className="cpt-doublon" role="alert">
              <strong>{doublon.raison === 'meme_recu' ? t.doublonRecu : t.doublonPaiement}</strong>
              <p>{decrire(doublon.mouvement)}</p>
              {doublon.raison === 'meme_paiement' && fichier && !doublon.mouvement.recu_chemin && !edition.id && (
                <button type="button" className="cpt-btn" disabled={envoi} onClick={() => void joindre()}>{t.joindreExistante}</button>
              )}
            </div>
          )}
          <div className="cpt-actions">
            <button type="submit" className={`cpt-btn${doublon ? '' : ' fort'}`} disabled={envoi}>{envoi ? t.enregistrement : doublon ? t.enregistrerQuandMeme : t.enregistrer}</button>
            {edition.id && <button type="button" className="cpt-btn" disabled={envoi} onClick={() => void retirer()}>{t.supprimer}</button>}
            <button type="button" className="cpt-btn" disabled={envoi} onClick={onFermer}>{t.annuler}</button>
          </div>
        </form>
      </div>
    </div>
  )
}
