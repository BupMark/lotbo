'use client'

// Espace partenaire (maquette validée le 22 déc. 2026) : ce que LOTBO apporte à une plateforme
// partenaire (vues, clics vers son site), l'état de ses fiches, l'export CSV et le retrait.
// Droits contrôlés par /api/partenaire ; textes au vouvoiement (interlocuteurs professionnels).

import { useEffect, useState } from 'react'
import Link from 'next/link'
import { Icone } from '../../components/IconesEvenement'
import { calculerVariation } from '../../components/stats/BriquesStats'
import ListeFiches from '../../components/partenaire/ListeFiches'
import EquipePartenaire from '../../components/partenaire/EquipePartenaire'
import GrapheVuesClics from '../../components/partenaire/GrapheVuesClics'
import { STYLES_PARTENAIRE } from '../../components/partenaire/styles'
import { PERIODES_PARTENAIRE, domaineDe, ecartJours, semainePilote, type DonneesPartenaire, type PeriodePartenaire } from '../../lib/espacePartenaires'
import { getTraductions, langues, type Langue } from '../../lib/i18n'
import { supabase } from '../../lib/supabase'
import { LOCALE_ADMIN, remplir } from '../../lib/textesAdmin'
import { useLangue } from '../../lib/useLangue'
import type fr from '../messages/fr.json'

type Refus = 'connexion' | 'emailNonConfirme' | 'aucunAcces' | 'pasOuvert' | 'erreur'
const REFUS: Refus[] = ['connexion', 'emailNonConfirme', 'aucunAcces', 'pasOuvert', 'erreur']

export default function PagePartenaire() {
  const { langue, setLangue } = useLangue()
  const t = (getTraductions(langue) as typeof fr).partenaire
  const locale = LOCALE_ADMIN[langue]
  const [periode, setPeriode] = useState<PeriodePartenaire>('28j')
  const [source, setSource] = useState<string | null | undefined>(undefined)   // undefined : adresse pas encore lue
  const [donnees, setDonnees] = useState<DonneesPartenaire | null>(null)
  const [refus, setRefus] = useState<Refus | null>(null)
  const [charge, setCharge] = useState(true)
  const [essai, setEssai] = useState(0)   // augmenté par « Réessayer »

  useEffect(() => {
    const minuterie = setTimeout(() => setSource(new URLSearchParams(window.location.search).get('source')), 0)
    return () => clearTimeout(minuterie)
  }, [])

  useEffect(() => {
    if (source === undefined) return
    let actif = true   // faux dès qu'une autre période ou un autre espace est choisi
    const charger = async () => {
      setCharge(true)
      const { data: { session } } = await supabase.auth.getSession()
      const params = new URLSearchParams({ periode, ...(source ? { source } : {}) })
      const res = session && await fetch(`/api/partenaire?${params}`, { headers: { Authorization: `Bearer ${session.access_token}` } }).catch(() => null)
      const json = res ? await res.json().catch(() => null) as (DonneesPartenaire & { code?: Refus }) | null : null
      if (!actif) return
      if (res?.ok && json) {
        setDonnees(json)
        setRefus(null)
      } else {
        setRefus(!session ? 'connexion' : json?.code && REFUS.includes(json.code) ? json.code : 'erreur')
      }
      setCharge(false)
    }
    void charger()
    return () => { actif = false }
  }, [periode, source, essai])

  const nf = (n: number) => n.toLocaleString(locale)
  const jour = (iso: string) => new Date(`${iso.slice(0, 10)}T00:00:00Z`).toLocaleDateString(locale, {
    timeZone: 'UTC', year: 'numeric', ...(langue === 'ht' ? { day: '2-digit', month: '2-digit' } : { day: 'numeric', month: 'long' }),
  })

  const entete = (
    <header className="pt-entete">
      <div className="pt-large pt-entete-in">
        <Link href="/" className="pt-marque"><span className="pt-logo">lot<span>bo</span></span><span>{t.espace}</span></Link>
        <div className="pt-entete-d">
          {donnees && donnees.espaces.length > 1 ? (
            <select className="pt-choix" aria-label={t.choisirEspace} value={donnees.partenaire.source} onChange={e => setSource(e.target.value)}>
              {donnees.espaces.map(e => <option key={e.source} value={e.source}>{e.nom}</option>)}
            </select>
          ) : donnees && <span className="pt-equipe">{remplir(t.equipe, { nom: donnees.partenaire.nom })}</span>}
          <select className="pt-choix" aria-label={t.langue} value={langue} onChange={e => { void setLangue(e.target.value as Langue) }}>
            {(Object.keys(langues) as Langue[]).map(l => <option key={l} value={l}>{langues[l].nom}</option>)}
          </select>
        </div>
      </div>
    </header>
  )

  if (refus && (refus !== 'erreur' || !donnees)) {
    const retour = encodeURIComponent(`/partenaire${source ? `?source=${encodeURIComponent(source)}` : ''}`)
    return (
      <div className="pt-page">
        <style>{STYLES_PARTENAIRE}</style>
        {entete}
        <main className="pt-large">
          <section className="pt-refus">
            <h1>{t.refus[refus].titre}</h1>
            <p>{t.refus[refus].texte}</p>
            {refus === 'connexion' && <a className="pt-btn pt-btn-plein" href={`/login?redirect=${retour}`}>{t.seConnecter}</a>}
            {refus === 'erreur' && <button type="button" className="pt-btn pt-btn-plein" onClick={() => setEssai(n => n + 1)}>{t.reessayer}</button>}
          </section>
        </main>
      </div>
    )
  }

  if (!donnees) {
    return (
      <div className="pt-page">
        <style>{STYLES_PARTENAIRE}</style>
        {entete}
        <main className="pt-large"><p className="pt-doux" role="status">{t.chargement}</p></main>
      </div>
    )
  }

  const { partenaire, fiches, barres, semaine, semaineAvant, aujourdhui } = donnees
  const domaine = domaineDe(partenaire.site)
  const total = barres.reduce((s, b) => ({ vues: s.vues + b.vues, clics: s.clics + b.clics }), { vues: 0, clics: 0 })
  const enLigne = fiches.filter(f => f.etat === 'en_ligne').length
  const pilote = semainePilote(partenaire.pilote_debut, partenaire.pilote_fin, aujourdhui)
  const sousTitre = pilote ? remplir(t.pilote, { n: pilote.n, total: pilote.total, debut: jour(partenaire.pilote_debut ?? ''), fin: jour(partenaire.pilote_fin ?? '') })
    : partenaire.pilote_fin && aujourdhui > partenaire.pilote_fin ? remplir(t.piloteFini, { fin: jour(partenaire.pilote_fin) })
    : partenaire.pilote_debut && aujourdhui < partenaire.pilote_debut ? remplir(t.piloteAVenir, { debut: jour(partenaire.pilote_debut) })
    : t.sansPilote
  const evolution = (cle: 'vues' | 'clics') => {
    const v = calculerVariation(semaine[cle], semaineAvant[cle], locale)
    return v ? remplir(t.evolution, { v: v.texte }) : t.sansEvolution
  }
  const parJour = barres.length > 0 && barres.every(b => b.du === b.au)
  const parMois = barres.length > 0 && ecartJours(barres[0].du, barres[0].au) > 6

  return (
    <div className="pt-page">
      <style>{STYLES_PARTENAIRE}</style>
      {entete}
      <main className="pt-large" aria-busy={charge}>
        {donnees.apercu && <p className="pt-apercu"><Icone nom="oeil" taille={18} />{remplir(t.apercu, { nom: partenaire.nom })}</p>}
        <div className="pt-titre">
          <div>
            <h1>{remplir(t.titre, { nom: partenaire.nom })}</h1>
            <p className="pt-doux">{sousTitre}</p>
          </div>
          <div className="pt-periodes" role="group" aria-label={t.periode}>
            {PERIODES_PARTENAIRE.map(p => (
              <button key={p} type="button" aria-pressed={periode === p} onClick={() => setPeriode(p)}>
                {p === 'tout' && !partenaire.pilote_debut ? t.periodes.depuisDebut : t.periodes[p]}
              </button>
            ))}
          </div>
        </div>
        {refus === 'erreur' && <p className="pt-erreur" role="alert">{t.refus.erreur.texte}</p>}

        <div className={charge ? 'pt-contenu pt-attente' : 'pt-contenu'}>
          <section className="pt-chiffres" aria-label={t.chiffres}>
            <div className="pt-clics">
              <h2>{remplir(t.clicsVers, { domaine })}</h2>
              <strong>{nf(total.clics)}</strong>
              <span>{evolution('clics')}</span>
            </div>
            <div><h2>{t.vues}</h2><strong>{nf(total.vues)}</strong><span>{evolution('vues')}</span></div>
            <div>
              <h2>{t.taux}</h2>
              <strong>{total.vues > 0 ? new Intl.NumberFormat(locale, { style: 'percent', maximumFractionDigits: 0 }).format(total.clics / total.vues) : '–'}</strong>
              <span>{t.tauxAide}</span>
            </div>
            <div><h2>{t.repris}</h2><strong>{nf(fiches.length)}</strong><span>{remplir(t.enLigneAujourdhui, { n: nf(enLigne) })}</span></div>
          </section>

          <GrapheVuesClics barres={barres} titre={parJour ? t.parJour : parMois ? t.parMois : t.parSemaine} t={t} langue={langue} locale={locale} />

          <ListeFiches
            donnees={donnees} domaine={domaine} t={t} langue={langue} locale={locale}
            onRetrait={(id, retire_le) => setDonnees(d => d && { ...d, fiches: d.fiches.map(f => f.id === id ? { ...f, etat: 'retire', retire_le } : f) })}
          />

          {donnees.equipe && (
            <EquipePartenaire
              key={partenaire.source} source={partenaire.source} equipe={donnees.equipe} apercu={donnees.apercu} domaine={domaine} t={t.gestionEquipe}
              onChange={equipe => setDonnees(d => d && d.partenaire.source === partenaire.source ? { ...d, equipe } : d)}
            />
          )}
        </div>

        <section className="pt-notes">
          <p><b>{t.noteVue}</b> {t.noteVueTexte}</p>
          <p><b>{t.noteClic}</b> {t.noteClicTexte}</p>
          <p><b>{t.noteDonnees}</b> {t.noteDonneesTexte} <a href="mailto:contact@lotbo.app">contact@lotbo.app</a></p>
        </section>
      </main>
    </div>
  )
}
