'use client'

// Admin › Comptabilité (22 déc. 2026) : recettes, dépenses, échéances, tâches, crédits et reçus de LOTBO.
// Réservée au fondateur : la base refuse toute lecture ou écriture aux autres comptes (RLS),
// donc le navigateur lui parle directement. Seule la lecture d'une facture passe par une route /api.

import { type MouseEvent, useEffect, useMemo, useState } from 'react'
import { Icone } from '../../IconesEvenement'
import { supabase } from '../../../lib/supabase'
import { type TextesAdmin, remplir } from '../../../lib/textesAdmin'
import {
  CATEGORIES, STATUTS_DEPENSE, DEVISES, JOURS_URGENTS, TAILLE_LECTURE_MAX, TAUX_DEFAUT, TYPES_RECU_LISIBLES,
  aujourdhuiLocal, avancerDate, datesCritiques, echeanceReglee, echeancesAVenir, enUsd, historiqueFournisseur, joursAvant, paiementDejaSaisi, synthetiser, versCsv,
  type Categorie, type Credit, type DateCritique, type Depense, type Devise, type Echeance, type LectureRecu, type Mouvement, type Periode,
  type Recette, type StatutDepense, type Tache, type TauxUsd,
} from '../../../lib/comptabilite'
import HistoriqueComptabilite from './HistoriqueComptabilite'
import RattacherPaiement from './RattacherPaiement'
import FormulaireComptabilite, { type EditionComptabilite, type ValeursFormulaire } from './FormulaireComptabilite'

export type VueComptabilite = 'synthese' | 'recettes' | 'depenses' | 'echeances' | 'taches' | 'credits'

const TABLES = {
  depense: 'comptabilite_depenses', recette: 'comptabilite_recettes', echeance: 'comptabilite_echeances',
  tache: 'comptabilite_taches', credit: 'comptabilite_credits',
} as const
const BUCKET = 'comptabilite-recus'
const TAILLE_MAX = 10 * 1024 * 1024

const CSS = `
.cpt { font-size: calc(14px * var(--lb-echelle, 1)); }
.cpt h2, .cpt h3 { font-weight: 800; }
.cpt h2 { font-size: calc(20px * var(--lb-echelle, 1)); margin: 0; }
.cpt h3 { font-size: calc(15px * var(--lb-echelle, 1)); margin: 0 0 10px; }
.cpt p { margin: 0; }
.cpt-doux { color: var(--lb-doux, #8C5A40); font-size: calc(12.5px * var(--lb-echelle, 1)); }
.cpt-tete { display: flex; flex-wrap: wrap; align-items: center; gap: 12px; justify-content: space-between; margin-bottom: 16px; }
.cpt-carte { background: var(--lb-surface, #FFFFFF); border: 1px solid var(--lb-bord, #E8E0D0); border-radius: calc(14px * var(--lb-rayon, 1)); padding: 16px; min-width: 0; }
.cpt-grille { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 14px; }
.cpt-btn { display: inline-flex; align-items: center; justify-content: center; gap: 8px; min-height: 44px; padding: 0 16px; border-radius: calc(12px * var(--lb-rayon, 1)); font: inherit; font-weight: 700; cursor: pointer; border: 1px solid var(--lb-bord, #E8E0D0); background: var(--lb-surface, #FFFFFF); color: var(--lb-texte, #1A1410); }
.cpt-btn.fort { background: var(--lb-accent, #C8431A); border-color: var(--lb-accent, #C8431A); color: #FFFFFF; }
.cpt-btn:disabled { opacity: .5; cursor: default; }
.cpt-lien { background: none; border: none; padding: 0; font: inherit; color: var(--lb-accent, #C8431A); font-weight: 700; cursor: pointer; text-align: left; }
.cpt-actions-tete { display: flex; flex-wrap: wrap; gap: 10px; }
.cpt-periodes { display: inline-flex; flex-wrap: wrap; gap: 4px; padding: 4px; margin-bottom: 14px; border: 1px solid var(--lb-bord, #E8E0D0); border-radius: calc(12px * var(--lb-rayon, 1)); background: var(--lb-surface, #FFFFFF); }
.cpt-periodes button { min-height: 40px; padding: 0 14px; border: none; border-radius: calc(9px * var(--lb-rayon, 1)); background: none; color: var(--lb-doux, #8C5A40); font: inherit; font-weight: 700; cursor: pointer; }
.cpt-periodes button[aria-pressed=true] { background: var(--lb-puce, #F2EBDD); color: var(--lb-texte, #1A1410); }
.cpt-chiffres { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 14px; margin-bottom: 14px; }
.cpt-chiffre { display: flex; flex-direction: column; gap: 4px; }
.cpt-chiffre strong { font-size: calc(25px * var(--lb-echelle, 1)); font-weight: 800; line-height: 1.15; font-variant-numeric: tabular-nums; }
.cpt-chiffre.une { background: #1A1410; border-color: #1A1410; color: #F7F2E8; }
.cpt-chiffre.une .cpt-doux { color: #CDBFAE; }
.cpt-legende { display: flex; gap: 16px; flex-wrap: wrap; margin-bottom: 8px; }
.cpt-legende i { display: inline-block; width: 10px; height: 10px; border-radius: 3px; margin-right: 6px; }
.cpt-coche { width: 44px; height: 44px; flex: none; display: grid; place-items: center; margin-left: -10px; }
.cpt-coche input { width: 22px; height: 22px; accent-color: var(--lb-accent, #C8431A); cursor: pointer; }
.cpt-num { font-variant-numeric: tabular-nums; white-space: nowrap; }
.cpt-devises { display: flex; flex-wrap: wrap; gap: 4px 18px; margin-top: 10px; }
.cpt-barre { display: grid; grid-template-columns: minmax(84px, 118px) 1fr auto; gap: 10px; align-items: center; padding: 5px 0; }
.cpt-barre i { display: block; height: 10px; border-radius: 3px; background: var(--lb-accent, #C8431A); min-width: 2px; }
.cpt-mois { display: flex; align-items: flex-end; gap: 6px; }
.cpt-mois > div { flex: 1; min-width: 0; display: flex; flex-direction: column; align-items: center; gap: 2px; }
.cpt-mois .barres { display: flex; align-items: flex-end; justify-content: center; gap: 2px; width: 100%; height: 110px; border-bottom: 1px solid var(--lb-bord, #E8E0D0); }
.cpt-mois .barres i { flex: 1; max-width: 18px; border-radius: 4px 4px 0 0; }
.cpt-mois span { font-size: calc(11px * var(--lb-echelle, 1)); font-variant-numeric: tabular-nums; min-height: 1.3em; }
.cpt-ligne { display: flex; align-items: center; gap: 12px; padding: 12px 0; border-top: 1px solid var(--lb-bord, #F0E8DA); }
.cpt-ligne:first-child { border-top: none; }
.cpt-ligne > div:first-child { flex: 1; min-width: 0; }
.cpt-ligne strong { overflow-wrap: anywhere; }
.cpt-droite { text-align: right; flex: none; }
.cpt-modifier { display: block; margin-left: auto; min-height: 36px; font-size: calc(12.5px * var(--lb-echelle, 1)); }
.cpt-ligne.cliquable { cursor: pointer; }
.cpt-paiement { border-top: 1px solid var(--lb-bord, #F0E8DA); }
.cpt-paiement:first-child { border-top: none; }
.cpt-deplier { width: 100%; min-height: 52px; border: none; background: none; color: inherit; font: inherit; text-align: left; cursor: pointer; }
.cpt-deplier .cpt-infos { flex: 1; min-width: 0; }
.cpt-deplier .cpt-infos > *, .cpt-deplier .cpt-num { display: block; }
.cpt-chevron { flex: none; font-size: 20px; line-height: 1; color: var(--lb-doux, #8C5A40); transition: transform .15s; }
.cpt-deplier[aria-expanded="true"] .cpt-chevron { transform: rotate(90deg); }
.cpt-details { padding: 0 0 16px; }
.cpt-details dl { margin: 0 0 10px; }
.cpt-details dl > div { display: flex; justify-content: space-between; gap: 16px; padding: 4px 0; }
.cpt-details dt { flex: none; color: var(--lb-doux, #8C5A40); }
.cpt-details dd { margin: 0; text-align: right; overflow-wrap: anywhere; }
.cpt-details-actions { display: flex; gap: 10px; margin-top: 10px; }
.cpt-details-actions .cpt-btn { flex: 1; }
.cpt-apercu { display: block; width: 100%; padding: 0; border: 1px solid var(--lb-bord, #E8E0D0); border-radius: calc(12px * var(--lb-rayon, 1)); overflow: hidden; background: var(--lb-puce, #F2EBDD); cursor: pointer; }
.cpt-apercu img { display: block; width: 100%; max-height: 260px; object-fit: contain; }
@media (prefers-reduced-motion: reduce) { .cpt-chevron { transition: none; } }
.cpt-prochain { display: flex; align-items: center; justify-content: space-between; gap: 12px; margin-top: 14px; padding: 8px 12px; border-radius: calc(12px * var(--lb-rayon, 1)); background: var(--lb-puce, #F2EBDD); }
.cpt-fenetre .cpt-total { font-size: calc(26px * var(--lb-echelle, 1)); font-weight: 800; line-height: 1.2; font-variant-numeric: tabular-nums; }
.cpt-puce { display: inline-block; border-radius: 999px; padding: 2px 9px; font-size: calc(11.5px * var(--lb-echelle, 1)); font-weight: 700; background: var(--lb-puce, #F2EBDD); color: var(--lb-doux, #8C5A40); }
.cpt-puce.alerte { background: color-mix(in srgb, var(--lb-accent, #C8431A) 12%, transparent); color: var(--lb-accent, #C8431A); }
.cpt-icone { width: 44px; height: 44px; flex: none; display: inline-grid; place-items: center; border-radius: calc(10px * var(--lb-rayon, 1)); border: 1px solid var(--lb-bord, #E8E0D0); background: var(--lb-surface, #FFFFFF); color: var(--lb-doux, #8C5A40); cursor: pointer; }
.cpt-filtres { display: grid; grid-template-columns: 2fr 1fr 1fr; gap: 10px; margin-bottom: 14px; }
.cpt-champ { width: 100%; min-height: 44px; box-sizing: border-box; padding: 9px 12px; border-radius: calc(10px * var(--lb-rayon, 1)); border: 1px solid var(--lb-bord, #E8E0D0); background: var(--lb-surface, #FFFFFF); color: var(--lb-texte, #1A1410); font: inherit; font-size: max(16px, calc(14px * var(--lb-echelle, 1))); }
.cpt-info { margin-bottom: 12px !important; padding: 10px 14px; border-radius: calc(12px * var(--lb-rayon, 1)); background: var(--lb-puce, #F2EBDD); font-weight: 700; }
.cpt-erreur { color: var(--lb-accent, #C8431A); font-weight: 700; margin-bottom: 12px !important; }
.cpt-taux { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 10px; margin: 10px 0 12px; }
.cpt :focus-visible, .cpt-fenetre :focus-visible { outline: 2px solid var(--lb-accent, #C8431A); outline-offset: 2px; }
@media (max-width: 767px) {
  .cpt-grille { grid-template-columns: minmax(0, 1fr); }
  .cpt-filtres { grid-template-columns: 1fr 1fr; }
  .cpt-filtres > :first-child { grid-column: 1 / -1; }
  .cpt-chiffres { grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 10px; }
  .cpt-chiffre { padding: 12px; }
  .cpt-chiffre strong { font-size: calc(20px * var(--lb-echelle, 1)); }
  .cpt-actions-tete { width: 100%; }
  .cpt-actions-tete .cpt-btn { flex: 1 1 auto; padding: 0 8px; }
  .cpt-periodes { display: flex; }
  .cpt-periodes button { flex: 1 1 auto; padding: 0 6px; white-space: nowrap; }
}
`

// Couleurs vérifiées pour le daltonisme (tableaux de bord, 13 déc. 2026)
const BLEU_RECETTES = '#3B6EA5'

interface Donnees { depenses: Depense[]; recettes: Recette[]; echeances: Echeance[]; taches: Tache[]; credits: Credit[]; taux: TauxUsd }

type FiltreStatut = StatutDepense | 'sans_recu' | ''

const nombre = (v: number | string | null): number | null => (v === null ? null : Number(v))

async function lireTout(): Promise<Donnees | null> {
  const [d, e, c, t, r, a] = await Promise.all([
    supabase.from('comptabilite_depenses').select('id, date_depense, date_approx, fournisseur, description, categorie, montant, devise, statut, recurrence, moyen_paiement, note, recu_chemin')
      .order('date_depense', { ascending: false, nullsFirst: true }).order('cree_le', { ascending: false }),
    supabase.from('comptabilite_echeances').select('id, service, nature, categorie, montant, devise, periodicite, echeance, date_approx, decision, terminee, note'),
    supabase.from('comptabilite_credits').select('id, programme, montant, reste, devise, statut, expiration, date_approx, note').order('expiration', { nullsFirst: false }),
    supabase.from('comptabilite_taux').select('devise, taux_usd'),
    supabase.from('comptabilite_recettes').select('id, date_recette, date_approx, source, description, type, montant, frais, devise, note, recu_chemin')
      .order('date_recette', { ascending: false, nullsFirst: true }).order('cree_le', { ascending: false }),
    supabase.from('comptabilite_taches').select('id, titre, echeance, faite, note').order('echeance', { nullsFirst: false }).order('cree_le'),
  ])
  if (d.error || e.error || c.error || t.error || r.error || a.error) return null
  const taux = { ...TAUX_DEFAUT }
  for (const l of t.data as { devise: Devise; taux_usd: number | string }[]) taux[l.devise] = Number(l.taux_usd)
  return {
    depenses: (d.data as Depense[]).map(x => ({ ...x, montant: nombre(x.montant) })),
    recettes: (r.data as Recette[]).map(x => ({ ...x, montant: Number(x.montant), frais: nombre(x.frais) })),
    taches: a.data as Tache[],
    echeances: (e.data as Echeance[]).map(x => ({ ...x, montant: nombre(x.montant) })),
    credits: (c.data as Credit[]).map(x => ({ ...x, montant: nombre(x.montant), reste: nombre(x.reste) })),
    taux,
  }
}

const recuDe = (e: EditionComptabilite): string | null =>
  (e.type === 'depense' || e.type === 'recette' ? e.initial.recu_chemin : null) ?? null

/** Envoie la facture à l'IA de LOTBO, qui propose les champs. null = illisible ou indisponible. */
async function lireRecu(fichier: File): Promise<LectureRecu | null> {
  if (!TYPES_RECU_LISIBLES.includes(fichier.type) || fichier.size > TAILLE_LECTURE_MAX) return null
  const { data } = await supabase.auth.getSession()
  if (!data.session) return null
  const rep = await fetch('/api/admin/comptabilite/lire-recu', {
    method: 'POST',
    headers: { Authorization: `Bearer ${data.session.access_token}`, 'Content-Type': fichier.type },
    body: fichier,
  })
  if (!rep.ok) return null
  return ((await rep.json()) as { lecture: LectureRecu }).lecture
}

/** Range le fichier dans le bucket privé. Rend son chemin, ou null en cas d'échec. */
async function envoyerRecu(fichier: File, empreinte: string | null): Promise<string | null> {
  if (fichier.size > TAILLE_MAX) return null
  const ext = (fichier.name.split('.').pop() ?? '').toLowerCase().replace(/[^a-z0-9]/g, '').slice(0, 5) || 'jpg'
  const chemin = `${empreinte ?? Date.now()}-${crypto.randomUUID()}.${ext}`
  const { error } = await supabase.storage.from(BUCKET).upload(chemin, fichier, { contentType: fichier.type || undefined })
  return error ? null : chemin
}

export default function ComptabiliteAdmin({ vue, ta, locale, onNaviguer }: {
  vue: VueComptabilite
  ta: TextesAdmin
  locale: string
  onNaviguer: (chemin: string) => void
}) {
  const t = ta.comptabilite
  const valeurs = t.valeurs as Record<string, string>
  const [donnees, setDonnees] = useState<Donnees | null>(null)
  const [erreur, setErreur] = useState<string | null>(null)
  const [rechargement, setRechargement] = useState(0)
  const [edition, setEdition] = useState<EditionComptabilite | null>(null)
  const [historique, setHistorique] = useState<{ nom: string; ouverte: string | null } | null>(null)   // fournisseur affiché, paiement déplié
  const [rattachement, setRattachement] = useState<{ echeance: Echeance; depense: Depense } | null>(null)   // « J'ai payé » sur une dépense déjà saisie
  const [info, setInfo] = useState<string | null>(null)
  const [recherche, setRecherche] = useState('')
  const [statut, setStatut] = useState<FiltreStatut>('')
  const [categorie, setCategorie] = useState<Categorie | ''>('')
  const [periode, setPeriode] = useState<Periode>('tout')
  const auj = aujourdhuiLocal()

  useEffect(() => {
    let annule = false
    lireTout().catch(() => null).then(r => {
      if (annule) return
      if (r) setDonnees(r)
      else setErreur(t.erreurLecture)
    })
    return () => { annule = true }
  }, [rechargement, t.erreurLecture])

  const recharger = () => { setErreur(null); setInfo(null); setRechargement(n => n + 1) }

  const argent = (montant: number | null, devise: Devise) => montant === null ? t.montantInconnu
    : new Intl.NumberFormat(locale, { style: 'currency', currency: devise, currencyDisplay: 'code' }).format(montant)
  const dateLisible = (iso: string | null, approx: boolean) => iso === null ? t.dateInconnue
    : `${approx ? '~ ' : ''}${new Intl.DateTimeFormat(locale, approx ? { month: 'short', year: 'numeric', timeZone: 'UTC' } : { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' }).format(new Date(`${iso}T00:00:00Z`))}`

  const synthese = useMemo(() => (donnees ? synthetiser(donnees, periode, auj) : null), [donnees, periode, auj])

  // ─── Écritures ───────────────────────────────────────────────────────────────

  /** Échéance payée : elle passe à la période suivante, ou se termine si elle est unique. Rend la nouvelle date, ou null en cas d'échec. */
  const avancerEcheance = async (e: Echeance, datePaiement: string): Promise<{ prochaine: string | null } | null> => {
    const prochaine = e.periodicite === 'unique' ? null : avancerDate(e.echeance ?? datePaiement, e.periodicite)
    const { data, error } = await supabase.from('comptabilite_echeances').update(prochaine ? { echeance: prochaine } : { terminee: true }).eq('id', e.id).select('id')
    return error || !data || data.length === 0 ? null : { prochaine }
  }

  const annoncer = (e: Echeance, prochaine: string | null) => setInfo(prochaine
    ? remplir(t.echeanceAvancee, { nom: e.service, date: dateLisible(prochaine, false) })
    : remplir(t.echeanceReglee, { nom: e.service }))

  /** « J'ai payé » avec une dépense déjà saisie : l'échéance avance ; le reçu choisi n'est gardé que s'il manquait. */
  const rattacher = async (e: Echeance, m: Pick<Mouvement, 'id' | 'date' | 'recu_chemin'>, fichier: File | null, empreinte: string | null): Promise<string | null> => {
    if (fichier && !m.recu_chemin) {
      const probleme = await rangerRecu('comptabilite_depenses', m.id, fichier, empreinte)
      if (probleme) return probleme
    }
    const r = await avancerEcheance(e, m.date ?? auj)
    if (!r) return t.erreurEnregistrement
    setEdition(null)
    setRattachement(null)
    recharger()
    annoncer(e, r.prochaine)
    return null
  }

  /** Envoie un reçu et le pose sur une ligne déjà enregistrée. */
  const rangerRecu = async (table: string, id: string, fichier: File, empreinte: string | null): Promise<string | null> => {
    const chemin = await envoyerRecu(fichier, empreinte)
    if (!chemin) return t.erreurRecu
    const { data, error } = await supabase.from(table).update({ recu_chemin: chemin }).eq('id', id).select('id')
    if (!error && data && data.length > 0) return null
    await supabase.storage.from(BUCKET).remove([chemin])
    return t.erreurEnregistrement
  }

  /** Double ajout évité : le reçu rejoint la dépense déjà enregistrée, sans changer ses montants. */
  const joindre = async (e: EditionComptabilite, m: Mouvement, fichier: File, empreinte: string | null): Promise<string | null> => {
    const probleme = await rangerRecu(TABLES[e.type], m.id, fichier, empreinte)
    if (probleme) return probleme
    setEdition(null)
    recharger()
    return null
  }

  /** Enregistre le formulaire. Rend un message d'erreur, ou null si tout va bien. */
  const enregistrer = async (e: EditionComptabilite, v: ValeursFormulaire, fichier: File | null, empreinte: string | null): Promise<string | null> => {
    const table = TABLES[e.type]
    const ligne: ValeursFormulaire = { ...v }
    let nouveauRecu: string | null = null

    if (fichier) {
      nouveauRecu = await envoyerRecu(fichier, empreinte)
      if (!nouveauRecu) return t.erreurRecu
      ligne.recu_chemin = nouveauRecu
    }

    const requete = e.id
      ? supabase.from(table).update(ligne).eq('id', e.id).select('id')
      : supabase.from(table).insert(ligne).select('id')
    const { data, error } = await requete
    if (error || !data || data.length === 0) {
      if (nouveauRecu) await supabase.storage.from(BUCKET).remove([nouveauRecu])
      return t.erreurEnregistrement
    }
    // Reçu remplacé ou retiré : l'ancien fichier ne sert plus
    const ancienRecu = recuDe(e)
    if (ancienRecu && ligne.recu_chemin !== undefined && ligne.recu_chemin !== ancienRecu) {
      await supabase.storage.from(BUCKET).remove([ancienRecu])
    }

    // Une nouvelle dépense qui règle une échéance la fait avancer, même saisie sans passer par « J'ai payé »
    const reglee = e.type !== 'depense' || e.id ? null
      : e.echeancePayee ?? echeanceReglee({
        fournisseur: String(ligne.fournisseur ?? ''), montant: ligne.montant as number | null, devise: ligne.devise as Devise,
        statut: ligne.statut as StatutDepense, date_depense: ligne.date_depense as string | null,
      }, donnees?.echeances ?? [])
    const avance = reglee && await avancerEcheance(reglee, String(ligne.date_depense ?? auj))
    setEdition(null)
    recharger()
    if (reglee && !avance) setErreur(t.erreurAvance)
    if (reglee && avance) annoncer(reglee, avance.prochaine)
    return null
  }

  const supprimer = async (e: EditionComptabilite): Promise<string | null> => {
    if (!e.id) return null
    const nom = e.type === 'depense' ? e.initial.fournisseur : e.type === 'recette' ? e.initial.source : e.type === 'echeance' ? e.initial.service
      : e.type === 'tache' ? e.initial.titre : e.initial.programme
    if (!window.confirm(remplir(t.confirmerSuppression, { nom: nom ?? '' }))) return null
    const table = TABLES[e.type]
    const { data, error } = await supabase.from(table).delete().eq('id', e.id).select('id')
    if (error || !data || data.length === 0) return t.erreurEnregistrement
    const recu = recuDe(e)
    if (recu) await supabase.storage.from(BUCKET).remove([recu])
    setEdition(null)
    recharger()
    return null
  }

  /** Lien privé vers un reçu, valable 5 minutes. */
  const lienRecu = async (chemin: string): Promise<string | null> => {
    const { data, error } = await supabase.storage.from(BUCKET).createSignedUrl(chemin, 300)
    return error ? null : data?.signedUrl ?? null
  }

  const ouvrirRecu = async (chemin: string) => {
    // La fenêtre s'ouvre tout de suite : après une attente, les téléphones la bloquent.
    const fenetre = window.open('', '_blank')
    const lien = await lienRecu(chemin)
    if (!lien) { fenetre?.close(); setErreur(t.erreurOuverture); return }
    if (fenetre) { fenetre.opener = null; fenetre.location.replace(lien) } else window.location.assign(lien)
  }

  /** Tâche faite, ou fin de plan réglée : un seul geste, sans formulaire. */
  const cocher = async (type: 'tache' | 'echeance', id: string, valeur: boolean) => {
    const { data, error } = await supabase.from(TABLES[type]).update(type === 'tache' ? { faite: valeur } : { terminee: valeur }).eq('id', id).select('id')
    if (error || !data || data.length === 0) { setErreur(t.erreurEnregistrement); return }
    recharger()
  }

  const exporter = (quoi: 'depenses' | 'recettes') => {
    if (!donnees) return
    const c = t.champs
    const arrondiUsd = (montant: number | null, devise: Devise) => montant === null ? null : Math.round(enUsd(montant, devise, donnees.taux) * 100) / 100
    const lignes: (string | number | null)[][] = quoi === 'depenses' ? [
      [c.date, c.fournisseur, c.description, c.categorie, c.montant, c.devise, 'USD', c.statut, c.recurrence, c.moyen_paiement, c.note],
      ...donnees.depenses.map(d => [
        d.date_depense, d.fournisseur, d.description, valeurs[d.categorie], d.montant, d.devise, arrondiUsd(d.montant, d.devise),
        valeurs[d.statut], valeurs[d.recurrence], d.moyen_paiement, d.note,
      ]),
    ] : [
      [c.date, c.source, c.description, c.type, c.montant_brut, c.frais, c.devise, 'USD', c.note],
      ...donnees.recettes.map(r => [r.date_recette, r.source, r.description, valeurs[r.type], r.montant, r.frais, r.devise, arrondiUsd(r.montant, r.devise), r.note]),
    ]
    const url = URL.createObjectURL(new Blob([versCsv(lignes)], { type: 'text/csv;charset=utf-8' }))
    const a = document.createElement('a')
    a.href = url
    a.download = `lotbo-${quoi}-${auj}.csv`
    a.click()
    setTimeout(() => URL.revokeObjectURL(url), 1000)
  }

  // ─── Ouverture des formulaires ───────────────────────────────────────────────

  const nouvelleDepense = () => setEdition({ type: 'depense', initial: { date_depense: auj, statut: 'paye', devise: 'USD', categorie: 'outils', recurrence: 'unique' } })
  /** Nouveau paiement d'un fournisseur connu : on repart de son échéance, sinon de son dernier paiement. */
  const ajouterPaiement = (nom: string) => {
    if (!donnees) return
    const { echeances, paiements } = historiqueFournisseur(nom, donnees)
    if (echeances[0]) { payer(echeances[0]); return }
    const dernier = paiements[0]
    setEdition({ type: 'depense', initial: { date_depense: auj, statut: 'paye', fournisseur: nom, montant: dernier?.montant ?? null, devise: dernier?.devise ?? 'USD', categorie: dernier?.categorie ?? 'outils', recurrence: dernier?.recurrence ?? 'unique' } })
  }
  const nouvelleRecette = () => setEdition({ type: 'recette', initial: { date_recette: auj, type: 'vente', devise: 'USD' } })
  const payer = (e: Echeance) => {
    const depense = paiementDejaSaisi(e, donnees?.depenses ?? [])
    if (depense) setRattachement({ echeance: e, depense })
    else saisirPaiement(e)
  }
  const saisirPaiement = (e: Echeance) => setEdition({
    type: 'depense', echeancePayee: e,
    initial: { date_depense: auj, statut: 'paye', fournisseur: e.service, montant: e.montant, devise: e.devise, categorie: e.categorie, recurrence: e.periodicite },
  })
  const ajouter = () => {
    if (vue === 'echeances') setEdition({ type: 'echeance', initial: { nature: 'paiement', devise: 'USD', categorie: 'outils', periodicite: 'mensuel', decision: 'garder', echeance: auj } })
    else if (vue === 'recettes') nouvelleRecette()
    else if (vue === 'taches') setEdition({ type: 'tache', initial: {} })
    else if (vue === 'credits') setEdition({ type: 'credit', initial: { devise: 'USD', statut: 'actif' } })
    else nouvelleDepense()
  }

  // ─── Morceaux d'affichage ────────────────────────────────────────────────────

  const delai = (iso: string | null) => {
    if (!iso) return null
    const n = joursAvant(iso, auj)
    const texte = n === 0 ? t.aujourdhui : n > 0 ? remplir(t.dansJours, { n }) : remplir(t.retardJours, { n: -n })
    return <span className={`cpt-puce${n <= JOURS_URGENTS ? ' alerte' : ''}`}>{texte}</span>
  }

  /** Toute la ligne se clique ; ses boutons gardent leur propre action. Au clavier, on passe par le nom. */
  const surLigne = (ouvrir: () => void) => (ev: MouseEvent<HTMLDivElement>) => {
    if (!(ev.target as HTMLElement).closest('button')) ouvrir()
  }

  const ouvrirEcheance = (e: Echeance) => (e.nature === 'paiement' ? setHistorique({ nom: e.service, ouverte: null }) : setEdition({ type: 'echeance', id: e.id, initial: e }))

  const ligneEcheance = (e: Echeance) => (
    <div key={e.id} className="cpt-ligne cliquable" onClick={surLigne(() => ouvrirEcheance(e))}>
      <div>
        <button type="button" className="cpt-lien" onClick={() => ouvrirEcheance(e)}>{e.service}</button>
        <p className="cpt-doux">{e.nature === 'fin_plan' ? `${valeurs.fin_plan} · ` : ''}{dateLisible(e.echeance, e.date_approx)}{e.nature === 'paiement' && ` · ${valeurs[e.periodicite]} · ${valeurs[e.decision]}`}</p>
        <p style={{ marginTop: 4 }}>{!e.terminee && delai(e.echeance)}</p>
      </div>
      <div className="cpt-droite">
        {(e.nature === 'paiement' || e.montant !== null) && <p className="cpt-num" style={{ fontWeight: 700, marginBottom: 6 }}>{argent(e.montant, e.devise)}</p>}
        {!e.terminee && (e.nature === 'paiement'
          ? <button type="button" className="cpt-btn" onClick={() => payer(e)}>{t.payee}</button>
          : <button type="button" className="cpt-btn" onClick={() => void cocher('echeance', e.id, true)}>{t.reglee}</button>)}
      </div>
    </div>
  )

  const ligneTache = (x: Tache) => (
    <div key={x.id} className="cpt-ligne">
      <span className="cpt-coche"><input type="checkbox" checked={x.faite} aria-label={remplir(t.marquerFaite, { nom: x.titre })} onChange={e => void cocher('tache', x.id, e.target.checked)} /></span>
      <div style={{ flex: 1, minWidth: 0 }}>
        <button type="button" className="cpt-lien" style={x.faite ? { textDecoration: 'line-through', color: 'var(--lb-doux, #8C5A40)' } : undefined} onClick={() => setEdition({ type: 'tache', id: x.id, initial: x })}>{x.titre}</button>
        {x.note && <p className="cpt-doux">{x.note}</p>}
        {x.echeance && <p className="cpt-doux">{dateLisible(x.echeance, false)} {!x.faite && delai(x.echeance)}</p>}
      </div>
    </div>
  )

  const ligneCredit = (c: Credit) => (
    <div key={c.id} className="cpt-ligne">
      <div>
        <button type="button" className="cpt-lien" onClick={() => setEdition({ type: 'credit', id: c.id, initial: c })}>{c.programme}</button>
        {c.expiration && <p className="cpt-doux">{remplir(t.expire, { date: dateLisible(c.expiration, c.date_approx) })}</p>}
        <p style={{ marginTop: 4 }}>{c.statut !== 'termine' && c.expiration && joursAvant(c.expiration, auj) <= 60 ? delai(c.expiration) : <span className="cpt-puce">{valeurs[c.statut]}</span>}</p>
      </div>
      <div className="cpt-droite">
        <p className="cpt-num" style={{ fontWeight: 700 }}>{argent(c.montant, c.devise)}</p>
        {c.reste !== null && <p className="cpt-doux cpt-num">{t.reste} : {argent(c.reste, c.devise)}</p>}
      </div>
    </div>
  )

  const ligneCritique = (d: DateCritique) =>
    d.type === 'echeance' ? ligneEcheance(d.element) : d.type === 'credit' ? ligneCredit(d.element) : ligneTache(d.element)

  if (!donnees || !synthese) {
    return (
      <div className="cpt">
        <style>{CSS}</style>
        {erreur
          ? <><p className="cpt-erreur" role="alert">{erreur}</p><button type="button" className="cpt-btn" onClick={recharger}>{t.reessayer}</button></>
          : <p className="cpt-doux">{t.chargement}</p>}
      </div>
    )
  }

  const aVenir = echeancesAVenir(donnees.echeances)
  const closes = donnees.echeances.filter(e => !aVenir.includes(e))
  const terme = recherche.trim().toLowerCase()
  const filtrees = donnees.depenses.filter(d =>
    (!statut || (statut === 'sans_recu' ? d.statut === 'paye' && !d.recu_chemin && (d.montant ?? 0) > 0 : d.statut === statut)) && (!categorie || d.categorie === categorie)
    && (!terme || [d.fournisseur, d.description, d.note].some(x => x?.toLowerCase().includes(terme))))
  // Les tâches datées ont déjà leur place dans « À faire », juste à côté
  const critiques = datesCritiques({ ...donnees, taches: [] }, auj)
  const tachesOuvertes = donnees.taches.filter(x => !x.faite)
  const tachesFaites = donnees.taches.filter(x => x.faite)
  // Tâches que la page trouve toute seule ; elles disparaissent dès que c'est réglé
  const automatiques: { cle: string; texte: string; ouvrir: () => void }[] = [
    ...aVenir.filter(e => e.nature === 'paiement' && e.decision === 'a_decider' && e.echeance && joursAvant(e.echeance, auj) <= 30)
      .map(e => ({ cle: e.id, texte: remplir(t.aDeciderNom, { nom: e.service }), ouvrir: () => setEdition({ type: 'echeance', id: e.id, initial: e }) })),
    ...(synthese.aConfirmer > 0 ? [{ cle: 'confirmer', texte: remplir(t.aConfirmerN, { n: synthese.aConfirmer }), ouvrir: () => { setStatut('a_confirmer'); onNaviguer('/admin/comptabilite/depenses') } }] : []),
    ...(synthese.sansRecu > 0 ? [{ cle: 'recus', texte: remplir(t.sansRecuN, { n: synthese.sansRecu }), ouvrir: () => { setStatut('sans_recu'); onNaviguer('/admin/comptabilite/depenses') } }] : []),
  ]
  const lignesAutomatiques = automatiques.map(a => (
    <div key={a.cle} className="cpt-ligne">
      <div><button type="button" className="cpt-lien" onClick={a.ouvrir}>{a.texte}</button></div>
      <span aria-hidden="true" className="cpt-doux">›</span>
    </div>
  ))
  const mouvements: Mouvement[] = edition?.type === 'recette'
    ? donnees.recettes.map(r => ({ ...r, nom: r.source, date: r.date_recette }))
    : donnees.depenses.filter(d => d.statut !== 'annule').map(d => ({ ...d, nom: d.fournisseur, date: d.date_depense }))
  const maxMois = Math.max(...synthese.parMois.map(m => Math.max(m.recettes, m.depenses)), 1)
  const maxCategorie = Math.max(...synthese.parCategorie.map(c => c.usd), 1)
  const usd = (n: number) => new Intl.NumberFormat(locale, { maximumFractionDigits: 0 }).format(n)
  const libelleAjout = vue === 'echeances' ? t.ajouterEcheance : vue === 'credits' ? t.ajouterCredit : vue === 'recettes' ? t.ajouterRecette : vue === 'taches' ? t.ajouterTache : t.ajouterDepense

  return (
    <div className="cpt">
      <style>{CSS}</style>
      <div className="cpt-tete">
        <div>
          <h2>{(ta.nav.vues as Record<string, string>)[`comptabilite/${vue}`]}</h2>
          <p className="cpt-doux" style={{ display: 'flex', alignItems: 'center', gap: 5, marginTop: 3 }}><Icone nom="cadenas" taille={14} />{t.prive}</p>
        </div>
        <div className="cpt-actions-tete">
          {vue === 'synthese' && <button type="button" className="cpt-btn" onClick={nouvelleRecette}>{t.ajouterRecette}</button>}
          <button type="button" className="cpt-btn fort" onClick={ajouter}>{libelleAjout}</button>
        </div>
      </div>
      {erreur && <p className="cpt-erreur" role="alert">{erreur}</p>}
      {info && <p className="cpt-info" role="status">{info}</p>}

      {vue === 'synthese' && (<>
        <div className="cpt-periodes" role="group" aria-label={t.periode}>
          {([['tout', t.periodeTout], ['annee', t.periodeAnnee], ['mois', t.periodeMois]] as const).map(([p, nom]) => (
            <button key={p} type="button" aria-pressed={periode === p} onClick={() => setPeriode(p)}>{nom}</button>
          ))}
        </div>
        <div className="cpt-chiffres">
          <div className="cpt-carte cpt-chiffre une">
            <span className="cpt-doux">{t.chiffreAffaires}</span>
            <strong>{argent(synthese.ventesUsd, 'USD')}</strong>
            <span className="cpt-doux">{t.chiffreAffairesAide}</span>
          </div>
          <div className="cpt-carte cpt-chiffre">
            <span className="cpt-doux">{t.autresRecettes}</span>
            <strong>{argent(synthese.autresRecettesUsd, 'USD')}</strong>
            {synthese.fraisUsd > 0 && <span className="cpt-doux">{remplir(t.fraisN, { montant: argent(synthese.fraisUsd, 'USD') })}</span>}
          </div>
          <div className="cpt-carte cpt-chiffre">
            <span className="cpt-doux">{t.depensesPayees}</span>
            <strong>{argent(synthese.depensesUsd, 'USD')}</strong>
            {synthese.regulierUsd > 0 && <span className="cpt-doux">{remplir(t.regulierN, { montant: argent(synthese.regulierUsd, 'USD') })}</span>}
          </div>
          <div className="cpt-carte cpt-chiffre">
            <span className="cpt-doux">{t.solde}</span>
            <strong>{argent(synthese.soldeUsd, 'USD')}</strong>
            <span className="cpt-doux">{t.soldeAide}</span>
          </div>
        </div>
        <div className="cpt-grille">
          <section className="cpt-carte">
            <h3>{t.datesCritiques}</h3>
            {critiques.length === 0 ? <p className="cpt-doux">{t.aucuneDateCritique}</p> : critiques.slice(0, 5).map(ligneCritique)}
            <button type="button" className="cpt-lien" style={{ minHeight: 44 }} onClick={() => onNaviguer('/admin/comptabilite/echeances')}>{t.toutesEcheances}</button>
          </section>
          <section className="cpt-carte">
            <h3>{t.aFaire}</h3>
            {automatiques.length + tachesOuvertes.length === 0 && <p className="cpt-doux">{t.aucuneTache}</p>}
            {tachesOuvertes.slice(0, 5).map(ligneTache)}
            {lignesAutomatiques}
            <button type="button" className="cpt-lien" style={{ minHeight: 44 }} onClick={() => setEdition({ type: 'tache', initial: {} })}>{t.ajouterTache}</button>
          </section>
          <section className="cpt-carte">
            <h3>{t.parMois} (USD)</h3>
            <div className="cpt-legende cpt-doux">
              <span><i style={{ background: BLEU_RECETTES }} />{t.recettes}</span>
              <span><i style={{ background: '#C8431A' }} />{t.depenses}</span>
            </div>
            <div className="cpt-mois">
              {synthese.parMois.map(m => (
                <div key={m.mois}>
                  <span style={{ color: BLEU_RECETTES }}>{m.recettes > 0 ? usd(m.recettes) : ''}</span>
                  <span style={{ color: '#C8431A' }}>{m.depenses > 0 ? usd(m.depenses) : ''}</span>
                  <div className="barres">
                    {m.recettes > 0 && <i style={{ background: BLEU_RECETTES, height: `${(m.recettes / maxMois) * 100}%` }} />}
                    {m.depenses > 0 && <i style={{ background: '#C8431A', height: `${(m.depenses / maxMois) * 100}%` }} />}
                  </div>
                  <span className="cpt-doux">{new Intl.DateTimeFormat(locale, { month: 'short', timeZone: 'UTC' }).format(new Date(`${m.mois}-01T00:00:00Z`))}</span>
                </div>
              ))}
            </div>
            {synthese.sansDateUsd > 0 && <p className="cpt-doux" style={{ marginTop: 8 }}>{t.sansDate} : {argent(synthese.sansDateUsd, 'USD')}</p>}
          </section>
          <section className="cpt-carte">
            <h3>{t.parCategorie} (USD)</h3>
            {synthese.parCategorie.map(c => (
              <div key={c.categorie} className="cpt-barre">
                <span>{valeurs[c.categorie]}</span>
                <i style={{ width: `${(c.usd / maxCategorie) * 100}%` }} />
                <span className="cpt-num">{new Intl.NumberFormat(locale, { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(c.usd)}</span>
              </div>
            ))}
            {synthese.parCategorie.length === 0 && <p className="cpt-doux">{t.aucuneDepense}</p>}
            {synthese.parDevise.length > 1 && (
              <div className="cpt-devises cpt-doux">{t.payeEnDevise} {synthese.parDevise.map(d => <span key={d.devise} className="cpt-num">{argent(d.total, d.devise)}</span>)}</div>
            )}
          </section>
          <TauxDeChange key={DEVISES.map(d => donnees.taux[d]).join()} taux={donnees.taux} t={t} onEnregistre={recharger} />
        </div>
      </>)}

      {vue === 'recettes' && (
        <>
          <p className="cpt-doux" style={{ marginBottom: 12 }}>{t.recettesAide}</p>
          <section className="cpt-carte" style={{ paddingTop: 4, paddingBottom: 4 }}>
            {donnees.recettes.length === 0 ? <p className="cpt-doux" style={{ padding: '14px 0' }}>{t.aucuneRecette}</p> : donnees.recettes.map(r => (
              <div key={r.id} className="cpt-ligne">
                <div>
                  <button type="button" className="cpt-lien" onClick={() => setEdition({ type: 'recette', id: r.id, initial: r })}>{r.source}</button>
                  {r.description && <p>{r.description}</p>}
                  <p className="cpt-doux">{dateLisible(r.date_recette, r.date_approx)} · {valeurs[r.type]}</p>
                </div>
                <div className="cpt-droite">
                  <p className="cpt-num" style={{ fontWeight: 700 }}>{argent(r.montant, r.devise)}</p>
                  {r.frais !== null && <p className="cpt-doux cpt-num">{remplir(t.fraisN, { montant: argent(r.frais, r.devise) })}</p>}
                </div>
                {r.recu_chemin && (
                  <button type="button" className="cpt-icone" aria-label={t.voirRecu} title={t.voirRecu} onClick={() => void ouvrirRecu(r.recu_chemin as string)}><Icone nom="recu" taille={20} /></button>
                )}
              </div>
            ))}
          </section>
          {donnees.recettes.length > 0 && <button type="button" className="cpt-btn" style={{ marginTop: 14 }} onClick={() => exporter('recettes')}><Icone nom="telecharger" taille={18} />{t.exporter}</button>}
        </>
      )}

      {vue === 'taches' && (
        <>
          <section className="cpt-carte" style={{ paddingTop: 4, paddingBottom: 4 }}>
            {tachesOuvertes.length === 0 ? <p className="cpt-doux" style={{ padding: '14px 0' }}>{t.aucuneTache}</p> : tachesOuvertes.map(ligneTache)}
          </section>
          {automatiques.length > 0 && (
            <section className="cpt-carte" style={{ marginTop: 14 }}>
              <h3>{t.automatiques}</h3>
              {lignesAutomatiques}
            </section>
          )}
          {tachesFaites.length > 0 && (
            <section className="cpt-carte" style={{ marginTop: 14 }}>
              <h3>{t.tachesFaites}</h3>
              {tachesFaites.map(ligneTache)}
            </section>
          )}
        </>
      )}

      {vue === 'depenses' && (
        <>
          <div className="cpt-filtres">
            <input className="cpt-champ" type="search" value={recherche} onChange={e => setRecherche(e.target.value)} placeholder={t.rechercher} aria-label={t.rechercher} />
            <select className="cpt-champ" value={statut} onChange={e => setStatut(e.target.value as FiltreStatut)} aria-label={t.champs.statut}>
              <option value="">{t.tousStatuts}</option>
              {STATUTS_DEPENSE.map(s => <option key={s} value={s}>{valeurs[s]}</option>)}
              <option value="sans_recu">{t.sansRecu}</option>
            </select>
            <select className="cpt-champ" value={categorie} onChange={e => setCategorie(e.target.value as Categorie | '')} aria-label={t.champs.categorie}>
              <option value="">{t.toutesCategories}</option>
              {CATEGORIES.map(c => <option key={c} value={c}>{valeurs[c]}</option>)}
            </select>
          </div>
          <section className="cpt-carte" style={{ paddingTop: 4, paddingBottom: 4 }}>
            {filtrees.length === 0 ? <p className="cpt-doux" style={{ padding: '14px 0' }}>{t.aucuneDepense}</p> : filtrees.map(d => (
              <div key={d.id} className="cpt-ligne cliquable" onClick={surLigne(() => setHistorique({ nom: d.fournisseur, ouverte: d.id }))}>
                <div>
                  <button type="button" className="cpt-lien" onClick={() => setHistorique({ nom: d.fournisseur, ouverte: d.id })}>{d.fournisseur}</button>
                  {d.description && <p>{d.description}</p>}
                  <p className="cpt-doux">{dateLisible(d.date_depense, d.date_approx)} · {valeurs[d.categorie]}</p>
                </div>
                <div className="cpt-droite">
                  <p className="cpt-num" style={{ fontWeight: 700 }}>{argent(d.montant, d.devise)}</p>
                  {d.statut !== 'paye' && <span className={`cpt-puce${d.statut === 'a_confirmer' ? ' alerte' : ''}`}>{valeurs[d.statut]}</span>}
                  <button type="button" className="cpt-lien cpt-modifier" onClick={() => setEdition({ type: 'depense', id: d.id, initial: d })}>{t.modifier}</button>
                </div>
                {d.recu_chemin && (
                  <button type="button" className="cpt-icone" aria-label={t.voirRecu} title={t.voirRecu} onClick={() => void ouvrirRecu(d.recu_chemin as string)}><Icone nom="recu" taille={20} /></button>
                )}
              </div>
            ))}
          </section>
          <button type="button" className="cpt-btn" style={{ marginTop: 14 }} onClick={() => exporter('depenses')}><Icone nom="telecharger" taille={18} />{t.exporter}</button>
        </>
      )}

      {vue === 'echeances' && (
        <>
          <section className="cpt-carte" style={{ paddingTop: 4, paddingBottom: 4 }}>
            {aVenir.length === 0 ? <p className="cpt-doux" style={{ padding: '14px 0' }}>{t.aucuneEcheance}</p> : aVenir.map(ligneEcheance)}
          </section>
          {closes.length > 0 && (
            <section className="cpt-carte" style={{ marginTop: 14 }}>
              <h3>{t.terminees}</h3>
              {closes.map(ligneEcheance)}
            </section>
          )}
        </>
      )}

      {vue === 'credits' && (
        <section className="cpt-carte" style={{ paddingTop: 4, paddingBottom: 4 }}>
          {donnees.credits.length === 0 ? <p className="cpt-doux" style={{ padding: '14px 0' }}>{t.aucunCredit}</p> : donnees.credits.map(ligneCredit)}
        </section>
      )}

      {/* Pendant une modification, l'historique s'efface ; il revient à jour ensuite */}
      {historique && !edition && !rattachement && (
        <HistoriqueComptabilite nom={historique.nom} ouverte={historique.ouverte} historique={historiqueFournisseur(historique.nom, donnees)} t={t} argent={argent} dateLisible={dateLisible}
          onDeplier={id => setHistorique({ nom: historique.nom, ouverte: id })}
          onModifier={d => setEdition({ type: 'depense', id: d.id, initial: d })}
          onModifierEcheance={e => setEdition({ type: 'echeance', id: e.id, initial: e })}
          onAjouter={() => ajouterPaiement(historique.nom)} onRecu={chemin => void ouvrirRecu(chemin)} lienRecu={lienRecu} onFermer={() => setHistorique(null)} />
      )}

      {rattachement && (
        <RattacherPaiement service={rattachement.echeance.service} t={t}
          paiement={`${rattachement.depense.fournisseur} · ${argent(rattachement.depense.montant, rattachement.depense.devise)} · ${dateLisible(rattachement.depense.date_depense, rattachement.depense.date_approx)}`}
          onRattacher={() => rattacher(rattachement.echeance, { id: rattachement.depense.id, date: rattachement.depense.date_depense, recu_chemin: rattachement.depense.recu_chemin }, null, null)}
          onAutre={() => { const e = rattachement.echeance; setRattachement(null); saisirPaiement(e) }}
          onFermer={() => setRattachement(null)} />
      )}

      {edition && (
        <FormulaireComptabilite edition={edition} t={t} fournisseurs={[...new Set(donnees.depenses.map(d => d.fournisseur))].sort()}
          mouvements={mouvements} decrire={m => `${m.nom} · ${argent(m.montant, m.devise)} · ${dateLisible(m.date, m.date_approx)}`}
          onLire={lireRecu} onJoindre={(m, fichier, empreinte) => joindre(edition, m, fichier, empreinte)} 
          onRattacher={async (m, fichier, empreinte) => (edition.type === 'depense' && edition.echeancePayee ? rattacher(edition.echeancePayee, m, fichier, empreinte) : t.erreurEnregistrement)}
          onEnregistrer={enregistrer} onSupprimer={supprimer} onFermer={() => setEdition(null)} />
      )}
    </div>
  )
}

function TauxDeChange({ taux, t, onEnregistre }: { taux: TauxUsd; t: TextesAdmin['comptabilite']; onEnregistre: () => void }) {
  const modifiables = DEVISES.filter(d => d !== 'USD')
  const [champs, setChamps] = useState<Record<string, string>>(() => Object.fromEntries(modifiables.map(d => [d, String(taux[d])])))
  const [erreur, setErreur] = useState(false)
  const [envoi, setEnvoi] = useState(false)

  const enregistrer = async () => {
    // Pas lireMontant : il arrondit à 2 décimales, or la gourde vaut 0,0076 USD.
    const lignes = modifiables.map(devise => ({ devise, taux_usd: Number(champs[devise].replace(',', '.')) }))
    if (lignes.some(l => !(l.taux_usd > 0))) { setErreur(true); return }
    setEnvoi(true)
    const { error } = await supabase.from('comptabilite_taux').upsert(lignes)
    setEnvoi(false)
    setErreur(!!error)
    if (!error) onEnregistre()
  }

  return (
    <section className="cpt-carte">
      <h3>{t.taux}</h3>
      <p className="cpt-doux">{t.tauxAide}</p>
      <div className="cpt-taux">
        {modifiables.map(d => (
          <label key={d}><span className="cpt-doux">{d}</span>
            <input className="cpt-champ" inputMode="decimal" value={champs[d]} onChange={e => setChamps(x => ({ ...x, [d]: e.target.value }))} />
          </label>
        ))}
      </div>
      {erreur && <p className="cpt-erreur" role="alert">{t.erreurEnregistrement}</p>}
      <button type="button" className="cpt-btn" disabled={envoi} onClick={() => void enregistrer()}>{envoi ? t.enregistrement : t.enregistrer}</button>
    </section>
  )
}
