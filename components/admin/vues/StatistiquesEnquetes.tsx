'use client'

// Admin › Enquêteurs › Statistiques (22 déc. 2026) : fiches terrain et questionnaire public.
// Les fiches sont lues une fois ; les filtres recalculent tout dans le navigateur.

import { useCallback, useEffect, useMemo, useState, type CSSProperties } from 'react'
import { type TextesAdmin, remplir } from '../../../lib/textesAdmin'
import { type FicheStat } from '../../../lib/fichesTerrain'
import { BarresHorizontales, Carte, CarteChiffre, GrilleCartes, GrilleChiffres, HistogrammeCourbe } from '../../stats/BriquesStats'

type Periode = '30' | '90' | 'tout'
type Source = 'toutes' | FicheStat['source']
interface Donnees { fiches: FicheStat[]; enqueteurs: { id: string; nom_affichage: string | null }[] }
interface Ligne { cle: string; nom: string; valeur: number }

const FUSEAU = 'America/Port-au-Prince'
const jourHaiti = (d: Date) => d.toLocaleDateString('sv', { timeZone: FUSEAU })
const ilYa = (n: number) => jourHaiti(new Date(Date.now() - n * 86_400_000))
const enDate = (jour: string) => new Date(`${jour}T00:00:00Z`)

function compter(cles: string[]): [string, number][] {
  const n = new Map<string, number>()
  for (const c of cles) n.set(c, (n.get(c) ?? 0) + 1)
  return [...n].sort((a, b) => b[1] - a[1])
}

/** Garde les premières lignes ; le reste et les valeurs inconnues vont dans « Autre », en dernier. */
function limiter(lignes: Ligne[], max: number, nomAutre: string): Ligne[] {
  const garde = lignes.slice(0, max)
  const reste = lignes.slice(max).reduce((t, l) => t + l.valeur, 0)
  return reste ? [...garde, { cle: '__autre', nom: nomAutre, valeur: reste }] : garde
}

function activite(fiches: FicheStat[], periode: Periode, locale: string) {
  const cases: string[] = []
  const pas = periode === '30' ? 'jour' : periode === '90' ? 'semaine' : 'mois'
  const debut = (jour: string) => {
    if (pas === 'mois') return `${jour.slice(0, 7)}-01`
    if (pas === 'jour') return jour
    const d = enDate(jour)
    d.setUTCDate(d.getUTCDate() - ((d.getUTCDay() || 7) - 1))
    return d.toISOString().slice(0, 10)
  }
  const fin = debut(ilYa(0))
  const premiere = periode === 'tout' ? fiches.reduce((m, f) => (f.date < m ? f.date : m), fin) : ilYa(Number(periode) - 1)
  for (const d = enDate(debut(premiere)); d.toISOString().slice(0, 10) <= fin;) {
    cases.push(d.toISOString().slice(0, 10))
    if (pas === 'mois') d.setUTCMonth(d.getUTCMonth() + 1)
    else d.setUTCDate(d.getUTCDate() + (pas === 'jour' ? 1 : 7))
  }
  const n = new Map(compter(fiches.map(f => debut(f.date))))
  const format = new Intl.DateTimeFormat(locale, pas === 'mois' ? { month: 'short', year: '2-digit', timeZone: 'UTC' } : { day: 'numeric', month: 'short', timeZone: 'UTC' })
  return cases.map(c => ({ etiquette: format.format(enDate(c)), barre: n.get(c) ?? 0 }))
}

const puce = (actif: boolean): CSSProperties => ({
  minHeight: 44, padding: '8px 14px', borderRadius: 'calc(9px * var(--lb-rayon, 1))', cursor: 'pointer', font: 'inherit', fontSize: 'calc(14px * var(--lb-echelle, 1))', fontWeight: 700,
  border: `1px solid ${actif ? '#1A1410' : 'var(--lb-doux, #8C5A40)'}`, background: actif ? '#1A1410' : 'none', color: actif ? '#F7F2E8' : 'var(--lb-texte, #1A1410)',
})

function Choix<T extends string>({ nom, valeur, options, onChoisir }: { nom: string; valeur: T; options: [T, string][]; onChoisir: (v: T) => void }) {
  return (
    <div role="group" aria-label={nom} style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
      {options.map(([v, lib]) => <button key={v} type="button" aria-pressed={v === valeur} onClick={() => onChoisir(v)} style={puce(v === valeur)}>{lib}</button>)}
    </div>
  )
}

export default function StatistiquesEnquetes({ accessToken, ta, locale }: { accessToken: string; ta: TextesAdmin; locale: string }) {
  const ts = ta.statsEnquetes
  const [donnees, setDonnees] = useState<Donnees | null>(null)
  const [erreur, setErreur] = useState(false)
  const [periode, setPeriode] = useState<Periode>('tout')
  const [source, setSource] = useState<Source>('toutes')

  const charger = useCallback(() => {
    fetch('/api/admin/enqueteurs/statistiques', { headers: { Authorization: `Bearer ${accessToken}` } })
      .then(async res => {
        if (!res.ok) throw new Error(String(res.status))
        setDonnees(await res.json() as Donnees)
        setErreur(false)
      })
      .catch(() => setErreur(true))
  }, [accessToken])
  useEffect(() => { charger() }, [charger])

  const s = useMemo(() => {
    if (!donnees) return null
    const depuis = periode === 'tout' ? '' : ilYa(Number(periode) - 1)
    const fiches = donnees.fiches.filter(f => f.date >= depuis && (source === 'toutes' || f.source === source))
    const noms = new Map(donnees.enqueteurs.map(e => [e.id, e.nom_affichage]))
    const terrain = fiches.filter(f => f.source === 'terrain')
    const libelles: Record<string, string> = { ...ts.choix, connexion: ts.choix.connexion_faible }

    // Part des personnes ayant répondu à la question
    const question = (lire: (f: FicheStat) => string[]) => {
      const reponses = fiches.map(f => [...new Set(lire(f).map(v => libelles[v] ?? ts.autre))]).filter(r => r.length)
      const lignes = compter(reponses.flat()).map(([nom, valeur]) => ({ cle: nom, nom, valeur }))
      return { n: reponses.length, lignes: [...lignes.filter(l => l.nom !== ts.autre), ...lignes.filter(l => l.nom === ts.autre)] }
    }
    const notes = fiches.map(f => f.interet).filter((v): v is number => typeof v === 'number')
    const lieux = compter(fiches.map(f => f.lieu?.trim() ?? ''))
    return {
      fiches,
      aujourdhui: fiches.filter(f => f.date === ilYa(0)).length,
      semaine: fiches.filter(f => f.date >= ilYa(6)).length,
      nbLieux: lieux.filter(([l]) => l).length,
      interet: notes.length ? notes.reduce((t, v) => t + v, 0) / notes.length : null,
      temps: activite(fiches, periode, locale),
      enqueteurs: compter(terrain.map(f => (f.enqueteurId && noms.get(f.enqueteurId)) || f.nom || ts.sansNom)).map(([nom, valeur]) => ({ cle: nom, nom, valeur })),
      lieux: limiter(lieux.map(([l, valeur]) => ({ cle: l || '__vide', nom: l || ts.lieuInconnu, valeur })), 10, ts.autre),
      profils: compter(terrain.map(f => f.profil ?? '')).map(([p, valeur]) => ({ cle: p || '__vide', nom: p === 'gp' ? ts.grandPublic : p === 'org' ? ts.organisateurs : p || ts.lieuInconnu, valeur })),
      questions: [
        { titre: ts.canaux, aide: ts.canauxAide, ...question(f => f.canaux) },
        { titre: ts.freins, aide: ts.freinsAide, ...question(f => f.freins) },
        { titre: ts.rate, aide: ts.rateAide, ...question(f => f.rate) },
        { titre: ts.langues, aide: ts.canauxAide, ...question(f => f.langues) },
        { titre: ts.telephone, aide: '', ...question(f => f.telephone) },
      ].filter(q => q.n > 0),
    }
  }, [donnees, periode, source, ts, locale])

  const nombre = (n: number) => n.toLocaleString(locale)
  return (
    <section style={{ color: 'var(--lb-texte, #1A1410)', marginBottom: 48 }}>
      <h2 style={{ fontSize: 'calc(24px * var(--lb-echelle, 1))', fontWeight: 800, lineHeight: 1.15, margin: '0 0 4px' }}>{ts.titre}</h2>
      <p style={{ color: 'var(--lb-doux, #8C5A40)', fontSize: 'calc(13px * var(--lb-echelle, 1))', margin: '0 0 16px' }}>{ts.aide}</p>
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: '10px 24px', marginBottom: 18 }}>
        <Choix nom={ts.periode} valeur={periode} onChoisir={setPeriode} options={[['30', ts.jours30], ['90', ts.jours90], ['tout', ts.tout]]} />
        <Choix nom={ts.source} valeur={source} onChoisir={setSource} options={[['toutes', ts.toutes], ['terrain', ts.terrain], ['public', ts.public]]} />
      </div>
      {!s ? (erreur ? (
        <div role="alert">
          <p style={{ margin: '0 0 12px' }}>{ts.erreur}</p>
          <button type="button" onClick={charger} style={puce(false)}>{ts.reessayer}</button>
        </div>
      ) : <p style={{ color: 'var(--lb-doux, #8C5A40)' }}>{ta.qualiteVue.chargement}</p>) : s.fiches.length === 0 ? <p>{ts.aucune}</p> : (
        <>
          <GrilleChiffres>
            <CarteChiffre une libelle={ts.fiches} valeur={nombre(s.fiches.length)} />
            <CarteChiffre libelle={ts.aujourdhui} valeur={nombre(s.aujourdhui)} />
            <CarteChiffre libelle={ts.sur7jours} valeur={nombre(s.semaine)} />
            <CarteChiffre libelle={ts.lieux} valeur={nombre(s.nbLieux)} />
            {s.interet !== null && <CarteChiffre libelle={ts.interet} valeur={s.interet.toLocaleString(locale, { maximumFractionDigits: 1 })} sousTexte={ts.interetSur} />}
          </GrilleChiffres>
          <Carte titre={ts.activite} sousTitre={ts.activiteAide} style={{ marginBottom: 14 }}>
            <HistogrammeCourbe donnees={s.temps} nomBarre={ts.fichesRecues} locale={locale} hauteur={200} />
          </Carte>
          <GrilleCartes>
            {s.enqueteurs.length > 0 && <Carte titre={ts.parEnqueteur} sousTitre={ts.parEnqueteurAide}><BarresHorizontales lignes={s.enqueteurs} locale={locale} /></Carte>}
            <Carte titre={ts.parLieu} sousTitre={ts.parLieuAide}><BarresHorizontales lignes={s.lieux} locale={locale} /></Carte>
            {s.questions.map(q => (
              <Carte key={q.titre} titre={q.titre} sousTitre={[remplir(ts.reponses, { n: nombre(q.n) }), q.aide].filter(Boolean).join(' · ')}>
                <BarresHorizontales lignes={q.lignes} locale={locale} sur={q.n} />
              </Carte>
            ))}
            {s.profils.length > 0 && <Carte titre={ts.profils} sousTitre={ts.terrain}><BarresHorizontales lignes={s.profils} locale={locale} /></Carte>}
          </GrilleCartes>
          <a href="/enquete/tableau-de-bord" style={{ ...puce(false), display: 'inline-flex', alignItems: 'center', textDecoration: 'none' }}>{ts.detail}</a>
        </>
      )}
    </section>
  )
}
