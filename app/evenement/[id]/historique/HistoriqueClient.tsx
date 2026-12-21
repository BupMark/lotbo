'use client'

// Onglet « Historique » d'un événement (21 déc. 2026) : toutes les modifications de la
// fiche, de la plus récente à la plus ancienne, avec l'avant et l'après de chaque champ
// (comme « Voir l'historique » sur Wikipédia). Réservé aux membres connectés.
// Jusqu'à 3 modifications : détails ouverts ; au-delà, chacune est repliée et se déplie.

import { useEffect, useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { supabase } from '../../../../lib/supabase'
import { useLangue } from '../../../../lib/useLangue'
import { getTraductions, type Langue } from '../../../../lib/i18n'
import { segmentEvenement } from '../../../../lib/lienEvenement'
import { Icone } from '../../../../components/IconesEvenement'
import type { ChangementHistorique, EntreeHistorique, ReponseHistorique } from '../../../api/evenements/[id]/historique/route'

const LOCALES: Record<Langue, string> = { fr: 'fr-FR', en: 'en-GB', es: 'es-ES', pt: 'pt-BR', ht: 'fr-HT' }

interface TextesHistorique {
  onglet: string; ongletEvenement: string; titre: string; intro: string
  creation: string; importeeDepuis: string; importeeAuto: string
  membreAnonyme: string; equipe: string; propositionPar: string; propositionAnonyme: string; automatique: string
  unChamp: string; plusieursChamps: string; avant: string; apres: string; vide: string
  annule: string; retabli: string; aucune: string; chargement: string; erreur: string; retour: string
  noteDebut: string; voirCarte: string; lireSuite: string; replier: string
  voirDetails: string; masquerDetails: string
  champs: Record<string, string>
}

const CHAMPS_TEXTE_LONG = new Set(['description'])
const CHAMPS_IMAGE = new Set(['image_url', 'image'])
const CHAMPS_DATE = new Set(['date', 'date_fin'])
const CHAMPS_HEURE = new Set(['heure_debut', 'heure_fin'])

// ── Mise en forme des valeurs ────────────────────────────────────────────────

function texteDe(valeur: unknown): string {
  if (valeur === null || valeur === undefined) return ''
  if (typeof valeur === 'string') return valeur.trim()
  if (typeof valeur === 'number' || typeof valeur === 'boolean') return String(valeur)
  return JSON.stringify(valeur)
}

function formaterValeur(champ: string, valeur: unknown, langue: Langue): string {
  const brut = texteDe(valeur)
  if (!brut) return ''
  if (CHAMPS_DATE.has(champ) && /^\d{4}-\d{2}-\d{2}/.test(brut)) {
    const d = new Date(brut.slice(0, 10) + 'T12:00:00Z')
    return new Intl.DateTimeFormat(LOCALES[langue], { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' }).format(d)
  }
  if (CHAMPS_HEURE.has(champ) && /^\d{1,2}:\d{2}/.test(brut)) return brut.slice(0, 5)
  return brut
}

// ── Différence mot à mot (pour les textes longs) ─────────────────────────────

type Morceau = { texte: string; etat: 'egal' | 'retire' | 'ajoute' }

function differenceMots(avant: string, apres: string): Morceau[] | null {
  const a = avant.split(/(\s+)/).filter(Boolean)
  const b = apres.split(/(\s+)/).filter(Boolean)
  if (a.length * b.length > 2_000_000) return null // trop long : on montre avant / après en entier
  const n = a.length, m = b.length
  const lcs: Uint32Array[] = Array.from({ length: n + 1 }, () => new Uint32Array(m + 1))
  for (let i = n - 1; i >= 0; i--) {
    for (let j = m - 1; j >= 0; j--) {
      lcs[i][j] = a[i] === b[j] ? lcs[i + 1][j + 1] + 1 : Math.max(lcs[i + 1][j], lcs[i][j + 1])
    }
  }
  const morceaux: Morceau[] = []
  const pousser = (texte: string, etat: Morceau['etat']) => {
    const dernier = morceaux[morceaux.length - 1]
    if (dernier && dernier.etat === etat) dernier.texte += texte
    else morceaux.push({ texte, etat })
  }
  let i = 0, j = 0
  while (i < n && j < m) {
    if (a[i] === b[j]) { pousser(a[i], 'egal'); i++; j++ }
    else if (lcs[i + 1][j] >= lcs[i][j + 1]) { pousser(a[i], 'retire'); i++ }
    else { pousser(b[j], 'ajoute'); j++ }
  }
  while (i < n) pousser(a[i++], 'retire')
  while (j < m) pousser(b[j++], 'ajoute')
  return morceaux
}

// ── Styles ──────────────────────────────────────────────────────────────────

const styleRetire: React.CSSProperties = {
  background: 'color-mix(in srgb, var(--lb-doux, #8C5A40) 14%, transparent)', color: 'var(--lb-doux, #8C5A40)',
  textDecoration: 'line-through', textDecorationThickness: 1, borderRadius: 3, padding: '0 2px',
}
const styleAjoute: React.CSSProperties = {
  background: 'color-mix(in srgb, var(--lb-accent, #C8431A) 14%, transparent)', color: 'var(--lb-texte, #1A1410)',
  fontWeight: 600, borderRadius: 3, padding: '0 2px',
}
const etiquette: React.CSSProperties = {
  display: 'inline-block', minWidth: 52, fontSize: 'calc(11px * var(--lb-echelle, 1))', fontWeight: 'bold',
  textTransform: 'uppercase', letterSpacing: 0.4, color: 'var(--lb-doux, #8C5A40)', marginRight: 8,
}

// ── Composants ──────────────────────────────────────────────────────────────

function BlocRepliable({ children, t }: { children: React.ReactNode; t: TextesHistorique }) {
  const [ouvert, setOuvert] = useState(false)
  return (
    <div>
      <div style={{ maxHeight: ouvert ? undefined : 180, overflow: 'hidden', position: 'relative', whiteSpace: 'pre-wrap', lineHeight: 1.55 }}>
        {children}
        {!ouvert && <div style={{ position: 'absolute', left: 0, right: 0, bottom: 0, height: 40, background: 'linear-gradient(transparent, var(--lb-surface, #FFFFFF))' }} />}
      </div>
      <button onClick={() => setOuvert(o => !o)}
        style={{ marginTop: 6, background: 'none', border: 'none', padding: 0, color: 'var(--lb-accent, #C8431A)', fontWeight: 'bold', fontSize: 'calc(12px * var(--lb-echelle, 1))', cursor: 'pointer' }}>
        {ouvert ? t.replier : t.lireSuite}
      </button>
    </div>
  )
}

function ValeurSimple({ texte, t, style }: { texte: string; t: TextesHistorique; style: React.CSSProperties }) {
  if (!texte) return <span style={{ color: 'var(--lb-doux, #8C5A40)', fontStyle: 'italic' }}>{t.vide}</span>
  return <span style={{ ...style, overflowWrap: 'anywhere' }}>{texte}</span>
}

function Miniature({ url, barree }: { url: string; barree?: boolean }) {
  if (!url) return null
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img src={url} alt="" loading="lazy"
      style={{ width: 88, height: 66, objectFit: 'cover', borderRadius: 8, border: '1px solid var(--lb-bord, #E8DFD1)', opacity: barree ? 0.55 : 1, filter: barree ? 'grayscale(0.6)' : undefined }} />
  )
}

function LigneChangement({ c, t, langue }: { c: ChangementHistorique; t: TextesHistorique; langue: Langue }) {
  const nom = t.champs[c.champ] ?? c.champ

  if (c.champ === 'annule_at') {
    return (
      <div style={{ display: 'flex', alignItems: 'center', gap: 6, fontWeight: 'bold', color: 'var(--lb-accent, #C8431A)' }}>
        <Icone nom={c.apres ? 'interdit' : 'coche'} taille={15} />{c.apres ? t.annule : t.retabli}
      </div>
    )
  }

  if (CHAMPS_IMAGE.has(c.champ)) {
    const avant = texteDe(c.avant), apres = texteDe(c.apres)
    return (
      <div>
        <div style={{ fontWeight: 'bold', marginBottom: 6 }}>{nom}</div>
        <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
          {avant ? <Miniature url={avant} barree /> : <ValeurSimple texte="" t={t} style={{}} />}
          <Icone nom="fleche" taille={16} />
          {apres ? <Miniature url={apres} /> : <ValeurSimple texte="" t={t} style={{}} />}
        </div>
      </div>
    )
  }

  const avant = formaterValeur(c.champ, c.avant, langue)
  const apres = formaterValeur(c.champ, c.apres, langue)

  if (CHAMPS_TEXTE_LONG.has(c.champ) && avant && apres) {
    const morceaux = differenceMots(avant, apres)
    if (morceaux) {
      return (
        <div>
          <div style={{ fontWeight: 'bold', marginBottom: 6 }}>{nom}</div>
          <BlocRepliable t={t}>
            {morceaux.map((m, i) => (
              <span key={i} style={m.etat === 'retire' ? styleRetire : m.etat === 'ajoute' ? styleAjoute : undefined}>{m.texte}</span>
            ))}
          </BlocRepliable>
        </div>
      )
    }
  }

  const long = CHAMPS_TEXTE_LONG.has(c.champ)
  const corpsAvant = <ValeurSimple texte={avant} t={t} style={styleRetire} />
  const corpsApres = <ValeurSimple texte={apres} t={t} style={styleAjoute} />
  return (
    <div>
      <div style={{ fontWeight: 'bold', marginBottom: 4 }}>{nom}</div>
      <div style={{ marginBottom: 3 }}><span style={etiquette}>{t.avant}</span>{long && avant ? <BlocRepliable t={t}>{corpsAvant}</BlocRepliable> : corpsAvant}</div>
      <div><span style={etiquette}>{t.apres}</span>{long && apres ? <BlocRepliable t={t}>{corpsApres}</BlocRepliable> : corpsApres}</div>
    </div>
  )
}

/** Regroupe latitude + longitude en « Position sur la carte » et masque « lieu » quand
 *  le nom du lieu ou l'adresse (dont il est fait) figurent déjà dans la même modification. */
function preparerChangements(changements: ChangementHistorique[]): ChangementHistorique[] {
  const parChamp = new Map(changements.map(c => [c.champ, c]))
  const resultat: ChangementHistorique[] = []
  const lat = parChamp.get('latitude'), lng = parChamp.get('longitude')
  for (const c of changements) {
    if (c.champ === 'latitude' || c.champ === 'longitude') continue
    if (c.champ === 'lieu' && (parChamp.has('nom_lieu') || parChamp.has('adresse'))) continue
    if (c.champ === 'emplacement_pin') { resultat.push({ ...c, champ: 'position' }); continue }
    resultat.push(c)
  }
  if (lat || lng) {
    const point = (la: unknown, lo: unknown) => {
      const a = typeof la === 'number' ? la.toFixed(5) : texteDe(la)
      const o = typeof lo === 'number' ? lo.toFixed(5) : texteDe(lo)
      return a || o ? `${a || '…'}, ${o || '…'}` : null
    }
    resultat.push({ champ: 'position', avant: point(lat?.avant, lng?.avant), apres: point(lat?.apres, lng?.apres) })
  }
  return resultat
}

function texteAuteur(e: EntreeHistorique, t: TextesHistorique): string {
  if (e.type === 'creation' && e.origine === 'automatique') {
    return e.source ? t.importeeDepuis.replace('{source}', e.source) : t.importeeAuto
  }
  if (e.origine === 'proposition') return e.auteur ? t.propositionPar.replace('{nom}', e.auteur) : t.propositionAnonyme
  if (e.origine === 'automatique') return t.automatique
  if (e.origine === 'equipe') return e.auteur ? `${e.auteur} · ${t.equipe}` : t.equipe
  return e.auteur ?? t.membreAnonyme
}

function CarteEntree({ e, t, langue, ouvertAuDepart }: { e: EntreeHistorique; t: TextesHistorique; langue: Langue; ouvertAuDepart: boolean }) {
  const [ouvert, setOuvert] = useState(ouvertAuDepart)
  const date = new Intl.DateTimeFormat(LOCALES[langue], { day: 'numeric', month: 'long', year: 'numeric', hour: '2-digit', minute: '2-digit' }).format(new Date(e.date))
  const changements = preparerChangements(e.changements)
  const creation = e.type === 'creation'
  return (
    <li style={{ position: 'relative', paddingLeft: 26, paddingBottom: 18 }}>
      {/* Ligne du temps */}
      <span aria-hidden="true" style={{ position: 'absolute', left: 6, top: 6, bottom: 0, width: 2, background: 'var(--lb-bord, #E8DFD1)' }} />
      <span aria-hidden="true" style={{ position: 'absolute', left: 0, top: 4, width: 14, height: 14, borderRadius: 999,
        background: creation ? 'var(--lb-texte, #1A1410)' : 'var(--lb-accent, #C8431A)', border: '3px solid var(--lb-fond, #F7F2E8)' }} />
      <div style={{ background: 'var(--lb-surface, #FFFFFF)', border: '1px solid var(--lb-bord, #E8DFD1)', borderRadius: 14, padding: '12px 14px' }}>
        <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'baseline', columnGap: 10, rowGap: 2, marginBottom: changements.length && ouvert ? 10 : 0 }}>
          <time dateTime={e.date} style={{ fontWeight: 'bold', fontSize: 'calc(14px * var(--lb-echelle, 1))' }}>{date}</time>
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5, color: 'var(--lb-doux, #8C5A40)', fontSize: 'calc(13px * var(--lb-echelle, 1))' }}>
            <Icone nom={e.origine === 'automatique' ? 'repeter' : e.origine === 'equipe' ? 'admin' : 'organisateur'} taille={14} />
            {texteAuteur(e, t)}
          </span>
        </div>
        {creation ? (
          <div style={{ display: 'flex', alignItems: 'center', gap: 6, fontWeight: 'bold', fontSize: 'calc(13px * var(--lb-echelle, 1))', marginTop: 8 }}>
            <Icone nom="etincelle" taille={15} />{t.creation}
          </div>
        ) : (
          <>
            <button onClick={() => setOuvert(o => !o)} aria-expanded={ouvert}
              style={{ display: 'flex', alignItems: 'center', gap: 8, width: '100%', background: 'none', border: 'none', padding: 0, marginTop: ouvert ? 0 : 8, marginBottom: ouvert ? 8 : 0, cursor: 'pointer', textAlign: 'left', color: 'var(--lb-doux, #8C5A40)' }}>
              <span style={{ flex: 1, minWidth: 0 }}>
                <span style={{ fontSize: 'calc(11px * var(--lb-echelle, 1))', fontWeight: 'bold', textTransform: 'uppercase', letterSpacing: 0.4 }}>
                  {changements.length === 1 ? t.unChamp : t.plusieursChamps.replace('{n}', String(changements.length))}
                </span>
                {!ouvert && (
                  <span style={{ display: 'block', marginTop: 2, fontSize: 'calc(13px * var(--lb-echelle, 1))', color: 'var(--lb-texte, #1A1410)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                    {changements.map(c => t.champs[c.champ] ?? c.champ).join(' · ')}
                  </span>
                )}
              </span>
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4, fontSize: 'calc(12px * var(--lb-echelle, 1))', fontWeight: 'bold', color: 'var(--lb-accent, #C8431A)', whiteSpace: 'nowrap' }}>
                {ouvert ? t.masquerDetails : t.voirDetails}
                <span style={{ display: 'inline-flex', transform: ouvert ? 'rotate(180deg)' : undefined, transition: 'transform .2s' }}><Icone nom="chevron" taille={14} /></span>
              </span>
            </button>
            {ouvert && (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 12, fontSize: 'calc(14px * var(--lb-echelle, 1))' }}>
                {changements.map(c => <LigneChangement key={c.champ} c={c} t={t} langue={langue} />)}
              </div>
            )}
          </>
        )}
      </div>
    </li>
  )
}

export default function HistoriqueClient({ segment }: { segment: string }) {
  const { langue } = useLangue()
  const router = useRouter()
  const t = getTraductions(langue).evenement.historique as TextesHistorique
  const [donnees, setDonnees] = useState<ReponseHistorique | null>(null)
  const [erreur, setErreur] = useState(false)

  useEffect(() => {
    let annule = false
    const versConnexion = () => router.replace(`/login?redirect=${encodeURIComponent(`/evenement/${segment}/historique`)}`)
    const charger = async () => {
      // Réservé aux membres connectés
      const { data: { session } } = await supabase.auth.getSession()
      if (!session) { versConnexion(); return }
      const r = await fetch(`/api/evenements/${encodeURIComponent(segment)}/historique`, {
        headers: { Authorization: `Bearer ${session.access_token}` },
      })
      if (r.status === 401) { versConnexion(); return }
      if (!r.ok) throw new Error(String(r.status))
      const d = await r.json() as ReponseHistorique
      if (!annule) setDonnees(d)
    }
    charger().catch(() => { if (!annule) setErreur(true) })
    return () => { annule = true }
  }, [segment, router])

  const lienEvenement = donnees ? `/evenement/${segmentEvenement(donnees.evenement.id, donnees.evenement.titre)}` : `/evenement/${segment}`
  const modifications = donnees?.entrees.filter(e => e.type === 'modification').length ?? 0

  const onglet = (actif: boolean): React.CSSProperties => ({
    display: 'inline-flex', alignItems: 'center', gap: 6, padding: '10px 2px', marginRight: 22, textDecoration: 'none',
    fontWeight: 'bold', fontSize: 'calc(14px * var(--lb-echelle, 1))',
    color: actif ? 'var(--lb-texte, #1A1410)' : 'var(--lb-doux, #8C5A40)',
    borderBottom: actif ? '3px solid var(--lb-accent, #C8431A)' : '3px solid transparent',
  })

  return (
    <main style={{ minHeight: '100dvh', background: 'var(--lb-fond, #F7F2E8)', color: 'var(--lb-texte, #1A1410)' }}>
      <div style={{ maxWidth: 760, margin: '0 auto', padding: '16px 16px 120px' }}>
        <Link href={lienEvenement} style={{ display: 'inline-flex', alignItems: 'center', gap: 6, color: 'var(--lb-doux, #8C5A40)', textDecoration: 'none', fontSize: 'calc(13px * var(--lb-echelle, 1))', fontWeight: 'bold' }}>
          <Icone nom="retour" taille={16} />{t.retour}
        </Link>

        <h1 style={{ fontSize: 'calc(22px * var(--lb-echelle, 1))', lineHeight: 1.25, margin: '14px 0 12px', overflowWrap: 'anywhere' }}>
          {donnees ? t.titre.replace('{titre}', donnees.evenement.titre) : t.onglet}
        </h1>

        <nav style={{ display: 'flex', borderBottom: '1px solid var(--lb-bord, #E8DFD1)', marginBottom: 16 }}>
          <Link href={lienEvenement} style={onglet(false)}>{t.ongletEvenement}</Link>
          <span aria-current="page" style={onglet(true)}><Icone nom="historique" taille={16} />{t.onglet}</span>
        </nav>

        <p style={{ color: 'var(--lb-doux, #8C5A40)', fontSize: 'calc(13px * var(--lb-echelle, 1))', lineHeight: 1.5, margin: '0 0 18px' }}>{t.intro}</p>

        {erreur && <p style={{ color: 'var(--lb-accent, #C8431A)', fontWeight: 'bold' }}>{t.erreur}</p>}
        {!erreur && !donnees && <p style={{ color: 'var(--lb-doux, #8C5A40)' }}>{t.chargement}</p>}

        {donnees && (
          <>
            {modifications === 0 && (
              <p style={{ background: 'var(--lb-surface, #FFFFFF)', border: '1px dashed var(--lb-bord, #E8DFD1)', borderRadius: 12, padding: '12px 14px', fontSize: 'calc(13px * var(--lb-echelle, 1))', margin: '0 0 18px' }}>{t.aucune}</p>
            )}
            <ol style={{ listStyle: 'none', margin: 0, padding: 0 }}>
              {donnees.entrees.map(e => <CarteEntree key={e.id} e={e} t={t} langue={langue} ouvertAuDepart={modifications <= 3} />)}
            </ol>
            <p style={{ color: 'var(--lb-doux, #8C5A40)', fontSize: 'calc(12px * var(--lb-echelle, 1))', lineHeight: 1.5, marginTop: 8 }}>{t.noteDebut}</p>
          </>
        )}
      </div>
    </main>
  )
}
