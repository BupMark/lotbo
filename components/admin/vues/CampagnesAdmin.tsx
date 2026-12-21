'use client'

// Admin › Campagnes Ansanm (n° 13, maquettes validées le 7 déc. 2026).
// À traiter (brouillons automatiques : compléter, programmer l'activation, me rappeler, ignorer) · Toutes ·
// En cours · Programmées · Terminées. Formulaire avec remplissage depuis Commons et aperçu en direct.

import { useEffect, useMemo, useState } from 'react'
import { Icone } from '../../IconesEvenement'
import { type TextesAdmin, remplir } from '../../../lib/textesAdmin'
import { getTraductions, type Langue } from '../../../lib/i18n'
import { supabase } from '../../../lib/supabase'
import { CarteCampagne } from '../../ansanm/CampagnesAnsanm'
import {
  TYPES_CAMPAGNE, LANGUES_CAMPAGNE, CIBLAGES, LIMITES_TEXTE, TONS_CAMPAGNE, aujourdhuiIso, etatCampagne, languesManquantes, promptCampagne,
  type Campagne, type DemandeTexteIA, type TextesGeneres, type TonCampagne, type Ciblage, type EtatCampagne, type LangueCampagne, type TexteLangues, type TypeCampagne,
} from '../../../lib/campagnesAnsanm'

export type FiltreCampagnes = 'a-traiter' | 'toutes' | 'en-cours' | 'programmees' | 'terminees'

const ETATS_DU_FILTRE: Record<FiltreCampagnes, EtatCampagne[] | null> = {
  'a-traiter': ['a_traiter'], toutes: null, 'en-cours': ['en_cours'], programmees: ['programmee'], terminees: ['terminee'],
}

const decaler = (iso: string, jours: number) => {
  const d = new Date(`${iso}T12:00:00Z`)
  d.setUTCDate(d.getUTCDate() + jours)
  return d.toISOString().slice(0, 10)
}

type Brouillon = Omit<Campagne, 'id' | 'created_at' | 'origine' | 'cle_auto' | 'a_traiter' | 'ignoree_le' | 'rappel_le'> & { id?: string }

const VIDE: Brouillon = {
  type: 'grand_evenement', titre: {}, description: {}, bouton: {}, image_url_wikimedia: null, lien_source: null,
  credit_auteur: null, licence: null, lien: null, filtre_ville: null, filtre_categorie: null, filtre_mot_cle: null,
  ciblage: 'monde', ciblage_pays: [], ciblage_villes: [], sponsorise: false, sponsor_nom: null,
  actif: false, date_debut: aujourdhuiIso(), date_fin: null, ordre: 0,
}

export default function CampagnesAdmin({ filtre, jeton, ta, locale, langue, onCompteur }: {
  filtre: FiltreCampagnes
  jeton: string
  ta: TextesAdmin
  locale: string
  langue: Langue
  onCompteur: (aTraiter: number) => void
}) {
  const tc = ta.campagnes
  const tPublic = getTraductions(langue).ansanm.campagnes
  const [campagnes, setCampagnes] = useState<Campagne[] | null>(null)
  const [erreur, setErreur] = useState<string | null>(null)
  const [edition, setEdition] = useState<Brouillon | null>(null)
  const [fenetre, setFenetre] = useState<{ type: 'programmer' | 'rappeler'; c: Campagne } | null>(null)
  const [rechargement, setRechargement] = useState(0)
  const auj = aujourdhuiIso()
  const entetes = useMemo(() => ({ 'Content-Type': 'application/json', Authorization: `Bearer ${jeton}` }), [jeton])

  useEffect(() => {
    let annule = false
    fetch('/api/admin/campagnes', { headers: entetes })
      .then(r => r.json())
      .then((d: { campagnes?: Campagne[]; error?: string }) => {
        if (annule) return
        if (!d.campagnes) { setErreur(d.error ?? tc.erreur); return }
        setCampagnes(d.campagnes)
        setErreur(null)
        onCompteur(d.campagnes.filter(c => etatCampagne(c, auj) === 'a_traiter').length)
      })
      .catch(() => { if (!annule) setErreur(tc.erreur) })
    return () => { annule = true }
  }, [entetes, rechargement, onCompteur, auj, tc.erreur])

  // Always send the current session token (it is refreshed every hour), not the one from page load.
  const entetesFrais = async (): Promise<Record<string, string>> => {
    const { data: { session } } = await supabase.auth.getSession()
    return { 'Content-Type': 'application/json', Authorization: `Bearer ${session?.access_token ?? jeton}` }
  }
  // Show the server's reason next to the generic message, so a failure can be diagnosed.
  const messageErreur = async (r: Response | null): Promise<string> => {
    if (!r) return tc.erreur
    const code = ((await r.json().catch(() => ({}))) as { error?: string }).error
    return code ? `${tc.erreur} (${r.status} · ${code})` : `${tc.erreur} (${r.status})`
  }

  const recharger = () => setRechargement(n => n + 1)
  const dateCourte = (iso: string | null) => iso ? new Intl.DateTimeFormat(locale, { day: 'numeric', month: 'short', timeZone: 'UTC' }).format(new Date(`${iso.slice(0, 10)}T12:00:00Z`)) : '…'

  const agir = async (c: Campagne, action: string, extra: Record<string, unknown> = {}) => {
    if (action === 'ignorer' && !window.confirm(tc.confirmerIgnorer)) return
    const r = await fetch('/api/admin/campagnes', { method: 'PATCH', headers: await entetesFrais(), body: JSON.stringify({ id: c.id, action, ...extra }) }).catch(() => null)
    if (!r?.ok) { window.alert(await messageErreur(r)); return }
    setFenetre(null)
    recharger()
  }
  const supprimer = async (c: Campagne) => {
    if (!window.confirm(tc.confirmerSupprimer)) return
    const r = await fetch(`/api/admin/campagnes?id=${encodeURIComponent(c.id)}`, { method: 'DELETE', headers: await entetesFrais() }).catch(() => null)
    if (!r?.ok) { window.alert(await messageErreur(r)); return }
    recharger()
  }

  if (edition) {
    return <FormulaireCampagne initiale={edition} tc={tc} tPublic={tPublic} langue={langue} entetes={entetes}
      onFermer={() => setEdition(null)} onEnregistre={() => { setEdition(null); recharger() }} />
  }

  const etats = ETATS_DU_FILTRE[filtre]
  const visibles = (campagnes ?? []).filter(c => {
    const e = etatCampagne(c, auj)
    return etats ? etats.includes(e) : e !== 'ignoree'
  })
  const libelleEtat: Record<EtatCampagne, string> = {
    a_traiter: tc.etatATraiter, ignoree: tc.etatIgnoree, en_cours: tc.etatEnCours, programmee: tc.etatProgrammee, terminee: tc.etatTerminee, desactivee: tc.etatDesactivee,
  }
  const styleEtat: Record<EtatCampagne, React.CSSProperties> = {
    a_traiter: { background: 'var(--lb-puce, #FBEAE7)', color: 'var(--lb-erreur, #B3261E)' }, en_cours: { background: 'var(--lb-accent, #C8431A)', color: '#fff' }, programmee: { background: 'var(--lb-puce, #F3E3D6)', color: 'var(--lb-doux, #8C3A18)' },
    terminee: { background: 'var(--lb-puce, #EFE6D8)', color: 'var(--lb-doux, #8C5A40)' }, desactivee: { background: 'var(--lb-surface, #fff)', color: 'var(--lb-doux, #8C5A40)', border: '1px solid var(--lb-bord, #D9C9B0)' }, ignoree: { background: 'var(--lb-puce, #EFE6D8)', color: 'var(--lb-doux, #8C5A40)' },
  }
  const bouton: React.CSSProperties = { display: 'inline-flex', alignItems: 'center', gap: 6, borderRadius: 999, padding: '8px 13px', fontSize: 'calc(12.5px * var(--lb-echelle, 1))', fontWeight: 700, border: '1px solid var(--lb-bord, #D9C9B0)', background: 'var(--lb-surface, #fff)', color: 'var(--lb-texte, #1A1410)', cursor: 'pointer' }
  const plein: React.CSSProperties = { ...bouton, background: 'var(--lb-accent, #C8431A)', borderColor: 'var(--lb-accent, #C8431A)', color: '#fff' }
  const vignette = (c: Campagne) => c.image_url_wikimedia
    // eslint-disable-next-line @next/next/no-img-element
    ? <img src={c.image_url_wikimedia} alt="" style={{ width: 96, height: 62, objectFit: 'cover', borderRadius: 'calc(10px * var(--lb-rayon, 1))', flex: 'none', background: 'var(--lb-puce, #EFE6D8)' }} />
    : <span style={{ width: 96, height: 62, borderRadius: 'calc(10px * var(--lb-rayon, 1))', flex: 'none', background: 'repeating-linear-gradient(45deg,var(--lb-puce, #EFE6D8),var(--lb-puce, #EFE6D8) 8px,var(--lb-fond, #F7F2E8) 8px,var(--lb-fond, #F7F2E8) 16px)' }} />

  return (
    <section style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 12, flexWrap: 'wrap' }}>
        <p style={{ margin: 0, color: 'var(--lb-doux, #8C5A40)', fontSize: 'calc(13px * var(--lb-echelle, 1))', maxWidth: 640 }}>{tc.sousTitre}</p>
        <button type="button" style={plein} onClick={() => setEdition({ ...VIDE })}>{tc.nouvelle}</button>
      </div>

      {erreur && <p style={{ color: 'var(--lb-erreur, #B3261E)', fontSize: 'calc(13px * var(--lb-echelle, 1))' }}>{erreur}</p>}
      {!campagnes && !erreur && <p style={{ color: 'var(--lb-doux, #8C5A40)', fontSize: 'calc(13px * var(--lb-echelle, 1))' }}>{tc.chargement}</p>}
      {campagnes && visibles.length === 0 && <p style={{ color: 'var(--lb-doux, #8C5A40)', fontSize: 'calc(13px * var(--lb-echelle, 1))' }}>{tc.aucune}</p>}

      {visibles.map(c => {
        const etat = etatCampagne(c, auj)
        const manquantes = languesManquantes(c)
        const origine = c.origine === 'auto_calendrier' ? remplir(tc.origineCalendrier, { nom: c.titre.fr ?? '' })
          : c.origine === 'auto_ville_n1' ? remplir(tc.origineVille, { nom: c.filtre_ville ?? '' }) : null
        return (
          <article key={c.id} style={{ background: 'var(--lb-surface, #fff)', border: '1px solid var(--lb-bord, #E8E0D0)', borderRadius: 'calc(14px * var(--lb-rayon, 1))', overflow: 'hidden' }}>
            <div style={{ display: 'flex', gap: 12, padding: 14, alignItems: 'flex-start' }}>
              {vignette(c)}
              <div style={{ flex: 1, minWidth: 0 }}>
                <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', alignItems: 'center' }}>
                  <span style={{ fontSize: 'calc(11px * var(--lb-echelle, 1))', fontWeight: 700, borderRadius: 999, padding: '2px 8px', ...styleEtat[etat] }}>{libelleEtat[etat]}</span>
                  {c.sponsorise && <span style={{ fontSize: 'calc(11px * var(--lb-echelle, 1))', fontWeight: 700, background: 'var(--lb-puce, #F3E3D6)', color: 'var(--lb-doux, #8C3A18)', borderRadius: 999, padding: '2px 8px' }}>{tc.sponsoriseChamp} · {c.sponsor_nom}</span>}
                  {origine && <span style={{ fontSize: 'calc(11px * var(--lb-echelle, 1))', fontWeight: 700, background: '#1A1410', color: '#F7F2E8', borderRadius: 999, padding: '2px 8px' }}>{origine}</span>}
                  <span style={{ fontSize: 'calc(12px * var(--lb-echelle, 1))', color: 'var(--lb-doux, #8C5A40)' }}>{tc.types[c.type]} · {tc.ciblages[c.ciblage ?? 'monde']}{c.ciblage === 'villes' ? ` : ${c.ciblage_villes.join(', ')}` : c.ciblage === 'pays' || c.ciblage === 'monde_sauf' ? ` : ${c.ciblage_pays.join(', ')}` : ''}</span>
                </div>
                <p style={{ margin: '6px 0 3px', fontSize: 'calc(15px * var(--lb-echelle, 1))', fontWeight: 700 }}>{c.titre.fr}</p>
                <p style={{ margin: 0, fontSize: 'calc(12.5px * var(--lb-echelle, 1))', color: 'var(--lb-doux, #8C5A40)' }}>
                  {dateCourte(c.date_debut)} → {c.date_fin ? dateCourte(c.date_fin) : '…'}
                  {c.origine !== 'manuelle' && ` · ${remplir(tc.proposeeLe, { date: dateCourte(c.created_at) })}`}
                  {' · '}{LANGUES_CAMPAGNE.filter(l => !manquantes.includes(l)).map(l => l.toUpperCase()).join(' ')}
                </p>
                {etat === 'a_traiter' && (!c.image_url_wikimedia || manquantes.length > 0) && (
                  <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginTop: 7, alignItems: 'center' }}>
                    <span style={{ fontSize: 'calc(11.5px * var(--lb-echelle, 1))', color: 'var(--lb-doux, #8C5A40)' }}>{tc.manque}</span>
                    {!c.image_url_wikimedia && <span style={{ fontSize: 'calc(11px * var(--lb-echelle, 1))', border: '1px dashed #E8B89A', color: 'var(--lb-alerte, #9A3412)', borderRadius: 999, padding: '2px 8px' }}>{tc.manquePhoto}</span>}
                    {manquantes.length > 0 && <span style={{ fontSize: 'calc(11px * var(--lb-echelle, 1))', border: '1px dashed #E8B89A', color: 'var(--lb-alerte, #9A3412)', borderRadius: 999, padding: '2px 8px' }}>{remplir(tc.manqueTextes, { langues: manquantes.map(l => l.toUpperCase()).join(' · ') })}</span>}
                  </div>
                )}
              </div>
            </div>
            <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', padding: '10px 14px', background: 'var(--lb-puce, #FBF6EE)', borderTop: '1px solid var(--lb-bord, #F0E8DC)' }}>
              {etat === 'a_traiter' ? (
                <>
                  <button type="button" style={plein} onClick={() => setEdition(c)}>{tc.completer}</button>
                  <button type="button" style={bouton} onClick={() => setFenetre({ type: 'programmer', c })}>{tc.programmer}</button>
                  <button type="button" style={bouton} onClick={() => setFenetre({ type: 'rappeler', c })}>{tc.rappeler}</button>
                  <button type="button" style={{ ...bouton, border: 'none', background: 'none', color: 'var(--lb-doux, #8C5A40)', textDecoration: 'underline' }} onClick={() => agir(c, 'ignorer')}>{tc.ignorer}</button>
                </>
              ) : (
                <>
                  <button type="button" style={bouton} onClick={() => setEdition(c)}><Icone nom="modifier" taille={15} />{' '}{tc.modifier}</button>
                  <button type="button" style={bouton} onClick={() => agir(c, 'dupliquer')}>{tc.dupliquer}</button>
                  {c.actif
                    ? <button type="button" style={bouton} onClick={() => agir(c, 'desactiver')}>{tc.desactiver}</button>
                    : <button type="button" style={bouton} onClick={() => agir(c, 'activer')}>{tc.activer}</button>}
                  <button type="button" style={{ ...bouton, color: 'var(--lb-erreur, #B3261E)' }} onClick={() => supprimer(c)}><Icone nom="corbeille" taille={15} />{' '}{tc.supprimer}</button>
                </>
              )}
            </div>
          </article>
        )
      })}

      {fenetre && <FenetreDate type={fenetre.type} c={fenetre.c} tc={tc} auj={auj}
        onFermer={() => setFenetre(null)}
        onValider={(debut, fin) => fenetre.type === 'programmer'
          ? agir(fenetre.c, 'programmer', { date_debut: debut, date_fin: fin })
          : agir(fenetre.c, 'rappeler', { rappel_le: debut })} />}
    </section>
  )
}

function FenetreDate({ type, c, tc, auj, onFermer, onValider }: {
  type: 'programmer' | 'rappeler'
  c: Campagne
  tc: TextesAdmin['campagnes']
  auj: string
  onFermer: () => void
  onValider: (debut: string, fin: string | null) => void
}) {
  // Date de référence : la fin prévue moins une semaine environ (= la grande date du calendrier)
  const reference = c.date_fin ?? c.date_debut
  const [debut, setDebut] = useState(type === 'programmer' ? [c.date_debut, auj].sort().pop() as string : decaler(auj, 3))
  const [fin, setFin] = useState<string>(c.date_fin ?? '')
  // A start date after the planned end would be refused by the server: drop the end date then.
  const choisirDebut = (d: string) => {
    setDebut(d)
    if (fin && d && fin < d) setFin('')
  }
  const valide = /^\d{4}-\d{2}-\d{2}$/.test(debut) && (!fin || fin >= debut)
  const raccourci = (d: string) => (
    <button key={d} type="button" onClick={() => choisirDebut(d < auj ? auj : d)}
      style={{ border: '1px solid var(--lb-bord, #D9C9B0)', borderRadius: 999, padding: '4px 10px', fontSize: 'calc(12px * var(--lb-echelle, 1))', margin: '3px 4px 3px 0', background: 'var(--lb-puce, #FBF6EE)', cursor: 'pointer' }}>
      {d === auj ? tc.raccourciMaintenant : d}
    </button>
  )
  const champ: React.CSSProperties = { display: 'block', width: '100%', boxSizing: 'border-box', border: '1px solid var(--lb-bord, #D9C9B0)', borderRadius: 'calc(10px * var(--lb-rayon, 1))', padding: '8px 10px', fontSize: 'calc(13px * var(--lb-echelle, 1))', margin: '6px 0', font: 'inherit' }
  return (
    <>
      <div onClick={onFermer} style={{ position: 'fixed', inset: 0, zIndex: 90, background: 'rgba(26,20,16,.45)' }} />
      <div role="dialog" aria-modal="true" style={{ position: 'fixed', zIndex: 91, top: '50%', left: '50%', transform: 'translate(-50%,-50%)', width: 'min(340px, 92vw)', background: 'var(--lb-surface, #fff)', borderRadius: 'calc(14px * var(--lb-rayon, 1))', padding: 16, boxShadow: '0 12px 32px rgba(26,20,16,.25)', fontSize: 'calc(13px * var(--lb-echelle, 1))' }}>
        <h3 style={{ margin: '0 0 8px', fontSize: 'calc(15px * var(--lb-echelle, 1))' }}>{type === 'programmer' ? tc.programmerTitre : tc.rappelTitre}</h3>
        <p style={{ margin: 0, color: 'var(--lb-doux, #5C4A3E)' }}>{type === 'programmer' ? tc.programmerTexte : tc.rappelTexte}</p>
        <input type="date" value={debut} min={auj} onChange={e => choisirDebut(e.target.value)} style={champ} />
        {type === 'programmer' && (
          <>
            <span style={{ color: 'var(--lb-doux, #5C4A3E)' }}>{tc.jusquau}</span>
            <input type="date" value={fin} min={debut} onChange={e => setFin(e.target.value)} style={champ} />
          </>
        )}
        <div>
          {type === 'programmer'
            ? [raccourci(decaler(reference, -7)), raccourci(decaler(auj, 1)), raccourci(auj)]
            : [raccourci(decaler(auj, 3)), raccourci(decaler(auj, 7)), raccourci(decaler(reference, -10))]}
        </div>
        <div style={{ display: 'flex', gap: 8, marginTop: 12 }}>
          <button type="button" onClick={onFermer} style={{ flex: 1, borderRadius: 999, padding: '9px 12px', border: '1px solid var(--lb-bord, #D9C9B0)', background: 'var(--lb-surface, #fff)', fontWeight: 700, cursor: 'pointer' }}>{tc.annuler}</button>
          <button type="button" disabled={!valide} onClick={() => onValider(debut, type === 'programmer' ? (fin || null) : null)}
            style={{ flex: 1, borderRadius: 999, padding: '9px 12px', border: 'none', background: 'var(--lb-accent, #C8431A)', color: '#fff', fontWeight: 700, cursor: valide ? 'pointer' : 'not-allowed', opacity: valide ? 1 : 0.5 }}>
            {type === 'programmer' ? tc.programmerOk : tc.rappelOk}
          </button>
        </div>
      </div>
    </>
  )
}

// « Écrire avec l'IA » : générer dans l'admin, vérifier, corriger, puis accepter (remplit le formulaire) ou ignorer.
// « Copier le prompt » donne le même prompt pour une autre IA.
function BlocEcrireIA({ tc, demandeBase, sujetInitial, entetes, onAccepter }: {
  tc: TextesAdmin['campagnes']
  demandeBase: Omit<DemandeTexteIA, 'sujet' | 'idee' | 'ton'>
  sujetInitial: string
  entetes: Record<string, string>
  onAccepter: (textes: TextesGeneres) => void
}) {
  const tia = tc.ia
  const [ouvert, setOuvert] = useState(false)
  const [sujet, setSujet] = useState(sujetInitial)
  const [idee, setIdee] = useState('')
  const [ton, setTon] = useState<TonCampagne>('chaleureux')
  const [proposition, setProposition] = useState<TextesGeneres | null>(null)
  const [ongletIA, setOngletIA] = useState<LangueCampagne>('fr')
  const [enCours, setEnCours] = useState(false)
  const [message, setMessage] = useState<{ ok: boolean; texte: string } | null>(null)

  const demande: DemandeTexteIA = { ...demandeBase, sujet, idee, ton }
  const champ: React.CSSProperties = { display: 'block', width: '100%', boxSizing: 'border-box', border: '1px solid var(--lb-bord, #D9C9B0)', borderRadius: 'calc(10px * var(--lb-rayon, 1))', padding: '8px 10px', fontSize: 'calc(13px * var(--lb-echelle, 1))', background: 'var(--lb-surface, #fff)', color: 'var(--lb-texte, #1A1410)', font: 'inherit' }
  const petit: React.CSSProperties = { fontSize: 'calc(12px * var(--lb-echelle, 1))', fontWeight: 700, color: 'var(--lb-doux, #5C4A3E)', margin: '10px 0 4px', display: 'block' }
  const bouton = (fonce: boolean): React.CSSProperties => ({ borderRadius: 999, border: fonce ? 'none' : '1px solid var(--lb-bord, #D9C9B0)', background: fonce ? 'var(--lb-accent, #C8431A)' : 'var(--lb-surface, #fff)', color: fonce ? '#fff' : 'var(--lb-texte, #1A1410)', padding: '8px 14px', fontWeight: 700, fontSize: 'calc(12.5px * var(--lb-echelle, 1))', cursor: 'pointer' })

  const generer = async () => {
    setMessage(null)
    if (!sujet.trim()) { setMessage({ ok: false, texte: tia.erreurSujet }); return }
    setEnCours(true)
    const r = await fetch('/api/admin/campagnes/generer', { method: 'POST', headers: entetes, body: JSON.stringify(demande) }).catch(() => null)
    setEnCours(false)
    if (!r?.ok) {
      const code = r ? ((await r.json().catch(() => ({}))) as { error?: string }).error : 'IA_INDISPONIBLE'
      setMessage({ ok: false, texte: code === 'LIMITE' ? tia.erreurLimite : code === 'SUJET' ? tia.erreurSujet : code === 'REPONSE' ? tia.erreurReponse : tia.erreurIa })
      return
    }
    const d = await r.json() as { textes: TextesGeneres }
    setProposition(d.textes)
    setOngletIA('fr')
  }

  const copier = async () => {
    setMessage(null)
    if (!sujet.trim()) { setMessage({ ok: false, texte: tia.erreurSujet }); return }
    try { await navigator.clipboard.writeText(promptCampagne(demande)); setMessage({ ok: true, texte: tia.copie }) }
    catch { setMessage({ ok: false, texte: tia.erreurIa }) }
  }

  const majProposition = (k: 'titre' | 'description' | 'bouton', v: string) =>
    setProposition(p => p ? { ...p, [ongletIA]: { ...p[ongletIA], [k]: v } } : p)

  const compteur = (k: keyof typeof LIMITES_TEXTE) => {
    const n = proposition?.[ongletIA][k].length ?? 0
    return <span style={{ float: 'right', fontWeight: 600, color: n > LIMITES_TEXTE[k] ? 'var(--lb-erreur, #B3261E)' : 'var(--lb-doux, #8C5A40)' }}>{n}/{LIMITES_TEXTE[k]}</span>
  }

  return (
    <div style={{ border: '1px solid var(--lb-bord, #E5D6C0)', borderRadius: 'calc(12px * var(--lb-rayon, 1))', background: 'var(--lb-puce, #FBF6EE)', margin: '14px 0 4px' }}>
      <button type="button" onClick={() => setOuvert(o => !o)} aria-expanded={ouvert}
        style={{ display: 'flex', width: '100%', alignItems: 'center', justifyContent: 'space-between', background: 'none', border: 'none', padding: '10px 12px', cursor: 'pointer', fontWeight: 700, fontSize: 'calc(13.5px * var(--lb-echelle, 1))', color: 'var(--lb-texte, #1A1410)' }}>
        <span><span style={{ color: 'var(--lb-accent, #C8431A)' }}>✦</span> {tia.titre}</span>
        <span style={{ transform: ouvert ? 'rotate(180deg)' : undefined, transition: 'transform .15s' }}>▾</span>
      </button>
      {ouvert && (
        <div style={{ padding: '0 12px 12px' }}>
          <label><span style={petit}>{tia.sujet} *</span>
            <input value={sujet} onChange={e => setSujet(e.target.value)} placeholder={tia.sujetExemple} maxLength={200} style={champ} />
          </label>
          <label><span style={petit}>{tia.idee}</span>
            <input value={idee} onChange={e => setIdee(e.target.value)} placeholder={tia.ideeExemple} maxLength={400} style={champ} />
          </label>
          <span style={petit}>{tia.ton}</span>
          <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap', fontSize: 'calc(13px * var(--lb-echelle, 1))' }}>
            {TONS_CAMPAGNE.map(t => (
              <label key={t}><input type="radio" checked={ton === t} onChange={() => setTon(t)} /> {tia.tons[t]}</label>
            ))}
          </div>
          <p style={{ fontSize: 'calc(11.5px * var(--lb-echelle, 1))', color: 'var(--lb-doux, #8C5A40)', margin: '8px 0 0' }}>{tia.aide}</p>
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginTop: 10 }}>
            <button type="button" onClick={generer} disabled={enCours} style={{ ...bouton(true), opacity: enCours ? .6 : 1 }}>✦ {enCours ? tia.enCours : tia.generer}</button>
            <button type="button" onClick={copier} style={bouton(false)}>{tia.copier}</button>
          </div>
          {message && <p role="status" style={{ fontSize: 'calc(12.5px * var(--lb-echelle, 1))', margin: '8px 0 0', color: message.ok ? 'var(--lb-doux, #7A3A18)' : '#B3261E', background: message.ok ? 'var(--lb-puce, #FBF1E6)' : 'var(--lb-puce, #FBEAE7)', borderRadius: 'calc(8px * var(--lb-rayon, 1))', padding: '6px 9px' }}>{message.texte}</p>}

          {proposition && (
            <div style={{ borderTop: '1px solid var(--lb-bord, #E5D6C0)', marginTop: 12, paddingTop: 10 }}>
              <span style={{ ...petit, marginTop: 0 }}>{tia.proposition}</span>
              <div style={{ display: 'flex', gap: 4, marginBottom: 6 }}>
                {LANGUES_CAMPAGNE.map(l => (
                  <button key={l} type="button" onClick={() => setOngletIA(l)}
                    style={{ fontSize: 'calc(12px * var(--lb-echelle, 1))', fontWeight: 700, padding: '4px 10px', borderRadius: 'calc(8px * var(--lb-rayon, 1))', border: 'none', cursor: 'pointer', background: ongletIA === l ? '#1A1410' : 'var(--lb-puce, #EFE6D8)', color: ongletIA === l ? '#F7F2E8' : 'var(--lb-doux, #8C5A40)' }}>
                    {l.toUpperCase()}
                  </button>
                ))}
              </div>
              <label><span style={petit}>{tc.titreChamp} {compteur('titre')}</span>
                <input value={proposition[ongletIA].titre} onChange={e => majProposition('titre', e.target.value)} maxLength={120} style={champ} />
              </label>
              <label><span style={petit}>{tc.texteChamp} {compteur('description')}</span>
                <textarea value={proposition[ongletIA].description} onChange={e => majProposition('description', e.target.value)} maxLength={400} rows={3} style={{ ...champ, resize: 'vertical' }} />
              </label>
              <label><span style={petit}>{tc.bouton} {compteur('bouton')}</span>
                <input value={proposition[ongletIA].bouton} onChange={e => majProposition('bouton', e.target.value)} maxLength={40} style={champ} />
              </label>
              {ongletIA === 'ht' && <p style={{ fontSize: 'calc(12px * var(--lb-echelle, 1))', color: 'var(--lb-doux, #7A3A18)', margin: '6px 0 0' }}><Icone nom="alerte" taille={15} />{' '}{tia.relireHt}</p>}
              <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginTop: 10 }}>
                <button type="button" onClick={() => { onAccepter(proposition); setProposition(null); setMessage({ ok: true, texte: tia.accepte }) }} style={bouton(true)}>✓ {tia.accepter}</button>
                <button type="button" onClick={generer} disabled={enCours} style={bouton(false)}>↻ {tia.regenerer}</button>
                <button type="button" onClick={() => { setProposition(null); setMessage(null); setOuvert(false) }} style={bouton(false)}>✕ {tia.ignorer}</button>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  )
}

function FormulaireCampagne({ initiale, tc, tPublic, langue, entetes, onFermer, onEnregistre }: {
  initiale: Brouillon
  tc: TextesAdmin['campagnes']
  tPublic: ReturnType<typeof getTraductions>['ansanm']['campagnes']
  langue: Langue
  entetes: Record<string, string>
  onFermer: () => void
  onEnregistre: () => void
}) {
  const [c, setC] = useState<Brouillon>(initiale)
  const [onglet, setOnglet] = useState<LangueCampagne>('fr')
  const [langueApercu, setLangueApercu] = useState<LangueCampagne>((LANGUES_CAMPAGNE as readonly string[]).includes(langue) ? langue as LangueCampagne : 'fr')
  const [destination, setDestination] = useState<'filtre' | 'lien'>(initiale.lien ? 'lien' : 'filtre')
  const [lienCommons, setLienCommons] = useState(initiale.lien_source ?? '')
  const [commons, setCommons] = useState<{ ok: boolean; texte: string } | null>(null)
  const [erreur, setErreur] = useState<string | null>(null)
  const [envoi, setEnvoi] = useState(false)
  const [paysSaisis, setPaysSaisis] = useState((initiale.ciblage_pays ?? []).join(', '))
  const [villesSaisies, setVillesSaisies] = useState((initiale.ciblage_villes ?? []).join(', '))
  const decouper = (t: string) => [...new Set(t.split(/[,;\n]/).map(x => x.trim()).filter(Boolean))]
  const nomPays = (code: string) => { try { return new Intl.DisplayNames([langue], { type: 'region' }).of(code) ?? code } catch { return code } }

  const maj = <K extends keyof Brouillon>(k: K, v: Brouillon[K]) => setC(p => ({ ...p, [k]: v }))
  const majTexte = (k: 'titre' | 'description' | 'bouton', v: string) => setC(p => ({ ...p, [k]: { ...p[k], [onglet]: v } as TexteLangues }))
  const champ: React.CSSProperties = { display: 'block', width: '100%', boxSizing: 'border-box', border: '1px solid var(--lb-bord, #D9C9B0)', borderRadius: 'calc(10px * var(--lb-rayon, 1))', padding: '9px 11px', fontSize: 'calc(13px * var(--lb-echelle, 1))', background: 'var(--lb-surface, #fff)', color: 'var(--lb-texte, #1A1410)', font: 'inherit' }
  const etiquette: React.CSSProperties = { display: 'block', fontSize: 'calc(12px * var(--lb-echelle, 1))', fontWeight: 700, color: 'var(--lb-doux, #5C4A3E)', margin: '12px 0 5px' }
  const deux: React.CSSProperties = { display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }

  const chercherCommons = async () => {
    setCommons(null)
    const r = await fetch(`/api/admin/campagnes/commons?lien=${encodeURIComponent(lienCommons)}`, { headers: entetes }).catch(() => null)
    const d = r && r.ok ? await r.json() as { url: string; page: string; auteur: string; licence: string } : null
    if (!d) { setCommons({ ok: false, texte: tc.photoErreur }); return }
    setC(p => ({ ...p, image_url_wikimedia: d.url, lien_source: d.page, credit_auteur: d.auteur, licence: d.licence }))
    setCommons({ ok: true, texte: remplir(tc.photoAuto, { auteur: d.auteur || '?', licence: d.licence }) })
  }

  const enregistrer = async () => {
    setErreur(null)
    if (!c.titre.fr?.trim()) { setErreur(tc.erreurTitre); return }
    const corps = { ...c,
      ciblage_pays: decouper(paysSaisis).map(x => x.toUpperCase()).filter(x => /^[A-Z]{2}$/.test(x)),
      ciblage_villes: decouper(villesSaisies),
      ...(destination === 'lien'
      ? { filtre_ville: null, filtre_categorie: null, filtre_mot_cle: null }
      : { lien: null }) }
    setEnvoi(true)
    const r = await fetch('/api/admin/campagnes', { method: c.id ? 'PATCH' : 'POST', headers: entetes, body: JSON.stringify(corps) }).catch(() => null)
    setEnvoi(false)
    if (!r?.ok) {
      const code = r ? ((await r.json().catch(() => ({}))) as { error?: string }).error : undefined
      setErreur(code === 'CREDIT' || code === 'IMAGE' ? tc.erreurCredit : code === 'TITRE_FR' ? tc.erreurTitre : code === 'CIBLAGE' ? tc.erreurCiblage : code === 'SPONSOR' ? tc.erreurSponsor : tc.erreur)
      return
    }
    onEnregistre()
  }

  return (
    <section>
      <button type="button" onClick={onFermer} style={{ background: 'none', border: 'none', color: 'var(--lb-doux, #8C5A40)', cursor: 'pointer', padding: 0, fontSize: 'calc(13px * var(--lb-echelle, 1))' }}>{tc.retour}</button>
      <h2 style={{ fontSize: 'calc(20px * var(--lb-echelle, 1))', margin: '8px 0 12px' }}>{c.id ? tc.formModifier : tc.formNouvelle}</h2>
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(320px, 1fr))', gap: 22, alignItems: 'start' }}>
        <div>
          <div style={deux}>
            <label><span style={etiquette}>{tc.type}</span>
              <select value={c.type} onChange={e => maj('type', e.target.value as TypeCampagne)} style={champ}>
                {TYPES_CAMPAGNE.map(ty => <option key={ty} value={ty}>{tc.types[ty]}</option>)}
              </select>
            </label>
            <label><span style={etiquette}>{tc.ordre}</span>
              <input type="number" value={c.ordre} onChange={e => maj('ordre', Number(e.target.value) || 0)} style={champ} />
            </label>
          </div>

          <label><span style={etiquette}>{tc.photoLien}</span>
            <div style={{ display: 'flex', gap: 6 }}>
              <input value={lienCommons} onChange={e => setLienCommons(e.target.value)} placeholder="https://commons.wikimedia.org/wiki/File:…" style={champ} />
              <button type="button" onClick={chercherCommons} disabled={!lienCommons.trim()}
                style={{ flex: 'none', borderRadius: 'calc(10px * var(--lb-rayon, 1))', border: 'none', background: '#1A1410', color: '#F7F2E8', padding: '0 12px', fontWeight: 700, fontSize: 'calc(12px * var(--lb-echelle, 1))', cursor: 'pointer' }}>{tc.photoChercher}</button>
            </div>
          </label>
          <p style={{ fontSize: 'calc(11.5px * var(--lb-echelle, 1))', color: 'var(--lb-doux, #8C5A40)', margin: '4px 0 0' }}>{tc.photoAide}</p>
          {commons && <p style={{ fontSize: 'calc(12.5px * var(--lb-echelle, 1))', margin: '6px 0 0', color: commons.ok ? 'var(--lb-doux, #7A3A18)' : '#B3261E', background: commons.ok ? 'var(--lb-puce, #FBF1E6)' : 'var(--lb-puce, #FBEAE7)', borderRadius: 'calc(8px * var(--lb-rayon, 1))', padding: '6px 9px' }}>{commons.texte}</p>}
          <div style={deux}>
            <label><span style={etiquette}>{tc.auteur}</span><input value={c.credit_auteur ?? ''} onChange={e => maj('credit_auteur', e.target.value || null)} style={champ} /></label>
            <label><span style={etiquette}>{tc.licence}</span><input value={c.licence ?? ''} onChange={e => maj('licence', e.target.value || null)} style={champ} /></label>
          </div>

          <BlocEcrireIA tc={tc} entetes={entetes} sujetInitial={initiale.titre.fr ?? ''}
            demandeBase={{
              type: c.type, ciblage: c.ciblage,
              ciblage_pays: decouper(paysSaisis).map(x => x.toUpperCase()), ciblage_villes: decouper(villesSaisies),
              filtre_ville: destination === 'filtre' ? c.filtre_ville : null,
              filtre_categorie: destination === 'filtre' ? c.filtre_categorie : null,
              filtre_mot_cle: destination === 'filtre' ? c.filtre_mot_cle : null,
              lien: destination === 'lien' ? c.lien : null,
            }}
            onAccepter={textes => setC(p => ({ ...p,
              titre: Object.fromEntries(LANGUES_CAMPAGNE.map(l => [l, textes[l].titre])) as TexteLangues,
              description: Object.fromEntries(LANGUES_CAMPAGNE.map(l => [l, textes[l].description])) as TexteLangues,
              bouton: Object.fromEntries(LANGUES_CAMPAGNE.map(l => [l, textes[l].bouton])) as TexteLangues,
            }))} />

          <span style={etiquette}>{tc.textes}</span>
          <div style={{ display: 'flex', gap: 4, marginBottom: 6 }}>
            {LANGUES_CAMPAGNE.map(l => (
              <button key={l} type="button" onClick={() => setOnglet(l)}
                style={{ fontSize: 'calc(12px * var(--lb-echelle, 1))', fontWeight: 700, padding: '4px 10px', borderRadius: 'calc(8px * var(--lb-rayon, 1))', border: 'none', cursor: 'pointer', background: onglet === l ? '#1A1410' : 'var(--lb-puce, #EFE6D8)', color: onglet === l ? '#F7F2E8' : 'var(--lb-doux, #8C5A40)' }}>
                {l.toUpperCase()}{c.titre[l]?.trim() ? ' ✓' : ''}
              </button>
            ))}
          </div>
          <input value={c.titre[onglet] ?? ''} onChange={e => majTexte('titre', e.target.value)} placeholder={tc.titreChamp} maxLength={120} style={{ ...champ, marginBottom: 6 }} />
          <textarea value={c.description[onglet] ?? ''} onChange={e => majTexte('description', e.target.value)} placeholder={tc.texteChamp} maxLength={400} rows={3} style={{ ...champ, resize: 'vertical' }} />
          <label><span style={etiquette}>{tc.bouton}</span>
            <input value={c.bouton[onglet] ?? ''} onChange={e => majTexte('bouton', e.target.value)} placeholder={tPublic.boutonDefaut} maxLength={40} style={champ} />
          </label>

          <span style={etiquette}>{tc.destination}</span>
          <div style={{ display: 'flex', gap: 14, fontSize: 'calc(13px * var(--lb-echelle, 1))', marginBottom: 6 }}>
            <label><input type="radio" checked={destination === 'filtre'} onChange={() => setDestination('filtre')} /> {tc.destFiltre}</label>
            <label><input type="radio" checked={destination === 'lien'} onChange={() => setDestination('lien')} /> {tc.destLien}</label>
          </div>
          {destination === 'filtre' ? (
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: 8 }}>
              <input value={c.filtre_ville ?? ''} onChange={e => maj('filtre_ville', e.target.value || null)} placeholder={tc.filtreVille} style={champ} />
              <input value={c.filtre_categorie ?? ''} onChange={e => maj('filtre_categorie', e.target.value || null)} placeholder={tc.filtreCategorie} style={champ} />
              <input value={c.filtre_mot_cle ?? ''} onChange={e => maj('filtre_mot_cle', e.target.value || null)} placeholder={tc.filtreMotCle} style={champ} />
            </div>
          ) : (
            <input value={c.lien ?? ''} onChange={e => maj('lien', e.target.value || null)} placeholder="https://… ou /ville/Jacmel" style={champ} />
          )}

          <span style={etiquette}>{tc.ciblage}</span>
          <select value={c.ciblage} onChange={e => maj('ciblage', e.target.value as Ciblage)} style={champ}>
            {CIBLAGES.map(ci => <option key={ci} value={ci}>{tc.ciblages[ci]}</option>)}
          </select>
          {(c.ciblage === 'monde_sauf' || c.ciblage === 'pays') && (
            <>
              <input value={paysSaisis} onChange={e => setPaysSaisis(e.target.value)} onBlur={() => maj('ciblage_pays', decouper(paysSaisis).map(x => x.toUpperCase()).filter(x => /^[A-Z]{2}$/.test(x)))}
                placeholder="HT, US, CA, FR" style={{ ...champ, marginTop: 6 }} />
              <p style={{ fontSize: 'calc(11.5px * var(--lb-echelle, 1))', color: 'var(--lb-doux, #8C5A40)', margin: '4px 0 0' }}>{tc.ciblagePaysAide} {c.ciblage_pays.map(nomPays).join(' · ')}</p>
            </>
          )}
          {c.ciblage === 'villes' && (
            <>
              <input value={villesSaisies} onChange={e => setVillesSaisies(e.target.value)} onBlur={() => maj('ciblage_villes', decouper(villesSaisies))}
                placeholder="Petit-Goâve, Jacmel, Port-au-Prince" style={{ ...champ, marginTop: 6 }} />
              <p style={{ fontSize: 'calc(11.5px * var(--lb-echelle, 1))', color: 'var(--lb-doux, #8C5A40)', margin: '4px 0 0' }}>{tc.ciblageVillesAide}</p>
            </>
          )}

          <label style={{ display: 'flex', alignItems: 'center', gap: 8, margin: '14px 0 6px', fontSize: 'calc(13px * var(--lb-echelle, 1))' }}>
            <input type="checkbox" checked={c.sponsorise} onChange={e => maj('sponsorise', e.target.checked)} style={{ width: 18, height: 18, accentColor: '#C8431A' }} />
            <b>{tc.sponsoriseChamp}</b> <span style={{ color: 'var(--lb-doux, #8C5A40)', fontSize: 'calc(12px * var(--lb-echelle, 1))' }}>— {tc.sponsoriseAide}</span>
          </label>
          {c.sponsorise && <input value={c.sponsor_nom ?? ''} onChange={e => maj('sponsor_nom', e.target.value || null)} placeholder={tc.sponsorNom} maxLength={80} style={champ} />}

          <div style={deux}>
            <label><span style={etiquette}>{tc.debut}</span><input type="date" value={c.date_debut} onChange={e => maj('date_debut', e.target.value)} style={champ} /></label>
            <label><span style={etiquette}>{tc.fin}</span><input type="date" value={c.date_fin ?? ''} min={c.date_debut} onChange={e => maj('date_fin', e.target.value || null)} style={champ} /></label>
          </div>
          <label style={{ display: 'flex', alignItems: 'center', gap: 8, margin: '14px 0', fontSize: 'calc(13px * var(--lb-echelle, 1))' }}>
            <input type="checkbox" checked={c.actif} onChange={e => maj('actif', e.target.checked)} style={{ width: 18, height: 18, accentColor: '#C8431A' }} />
            <b>{tc.active}</b> <span style={{ color: 'var(--lb-doux, #8C5A40)', fontSize: 'calc(12px * var(--lb-echelle, 1))' }}>— {tc.activeAide}</span>
          </label>
          {erreur && <p role="alert" style={{ color: 'var(--lb-erreur, #B3261E)', fontSize: 'calc(13px * var(--lb-echelle, 1))' }}>{erreur}</p>}
          <button type="button" onClick={enregistrer} disabled={envoi}
            style={{ borderRadius: 999, padding: '10px 18px', border: 'none', background: 'var(--lb-accent, #C8431A)', color: '#fff', fontWeight: 700, cursor: envoi ? 'wait' : 'pointer' }}>
            {envoi ? '…' : tc.enregistrer}
          </button>
        </div>

        <div style={{ position: 'sticky', top: 16 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
            <span style={{ fontSize: 'calc(12px * var(--lb-echelle, 1))', fontWeight: 700, letterSpacing: '.06em', textTransform: 'uppercase', color: 'var(--lb-doux, #8C5A40)' }}>{tc.apercu}</span>
            <select value={langueApercu} onChange={e => setLangueApercu(e.target.value as LangueCampagne)} style={{ ...champ, width: 'auto', padding: '4px 8px' }}>
              {LANGUES_CAMPAGNE.map(l => <option key={l} value={l}>{l.toUpperCase()}</option>)}
            </select>
          </div>
          <CarteCampagne c={{ id: c.id ?? 'apercu', ...c, lien: destination === 'lien' ? c.lien : null }} langue={langueApercu}
            t={getTraductions(langueApercu as Langue).ansanm.campagnes} large={false} anime={false} />
        </div>
      </div>
    </section>
  )
}
