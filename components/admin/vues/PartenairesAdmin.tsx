'use client'

// Admin › Partenaires (maquette validée le 22 déc. 2026) : registre des retraits faits par les
// partenaires, ouverture des espaces, dates du pilote et personnes invitées.

import { useCallback, useEffect, useState } from 'react'
import { plusTroisMois, type PartenaireAdmin, type RetraitAdmin } from '../../../lib/espacePartenaires'
import { type TextesAdmin, remplir } from '../../../lib/textesAdmin'

type Textes = TextesAdmin['partenaires']
type Envoyer = (corps: Record<string, unknown>) => Promise<{ ok: boolean; code: string; emailEnvoye?: boolean }>

const STYLES = `
.pa h2, .pa h3, .pa p { margin: 0; }
.pa { display: flex; flex-direction: column; gap: 28px; font-size: calc(14.5px * var(--lb-echelle, 1)); line-height: 1.5; }
.pa section { display: flex; flex-direction: column; gap: 12px; }
.pa h2 { font-size: calc(20px * var(--lb-echelle, 1)); font-weight: 800; }
.pa h3 { font-size: calc(19px * var(--lb-echelle, 1)); font-weight: 800; }
.pa-doux { color: var(--lb-doux, #8C5A40); }
.pa-carte { background: var(--lb-surface, #FFFFFF); border: 1px solid var(--lb-bord, #E8E0D0); border-radius: calc(16px * var(--lb-rayon, 1)); padding: 18px; }
.pa-grille { display: grid; grid-template-columns: repeat(auto-fit, minmax(min(100%, 400px), 1fr)); gap: 16px; align-items: start; }
.pa-partenaire { display: flex; flex-direction: column; gap: 14px; }
.pa-tete { display: flex; flex-wrap: wrap; justify-content: space-between; align-items: center; gap: 8px 12px; }
.pa-etat { font-size: calc(13px * var(--lb-echelle, 1)); font-weight: 700; padding: 3px 10px; border-radius: 999px; background: #F0E8DA; color: #5E3E2C; }
.pa-etat-ouvert { background: #E7EEF6; color: #27527F; }
.pa-totaux { display: flex; flex-wrap: wrap; gap: 6px 28px; }
.pa-totaux b { font-size: calc(24px * var(--lb-echelle, 1)); font-variant-numeric: tabular-nums; }
.pa-champs { display: flex; flex-wrap: wrap; gap: 10px; align-items: flex-end; }
.pa-champs label { flex: 1 1 150px; min-width: 0; display: flex; flex-direction: column; gap: 4px; font-size: calc(13.5px * var(--lb-echelle, 1)); font-weight: 700; }
.pa input { width: 100%; box-sizing: border-box; min-height: 44px; padding: 0 12px; border: 1px solid #B9A48C; border-radius: calc(10px * var(--lb-rayon, 1)); background: var(--lb-surface, #FFFFFF); color: var(--lb-texte, #1A1410); font: inherit; font-size: 16px; font-weight: 400; }
.pa-acces { display: flex; flex-direction: column; gap: 4px; padding-top: 14px; border-top: 1px solid var(--lb-bord, #E8E0D0); }
.pa-personne { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 0 12px; }
.pa-personne > span:first-child { overflow-wrap: anywhere; }
.pa-btn { min-height: 44px; padding: 0 16px; border-radius: calc(12px * var(--lb-rayon, 1)); border: 1px solid var(--lb-doux, #8C5A40); background: transparent; color: var(--lb-texte, #1A1410); font: inherit; font-weight: 700; cursor: pointer; }
.pa-btn-plein { background: var(--lb-accent, #C8431A); border-color: var(--lb-accent, #C8431A); color: #FFFFFF; }
.pa-btn:disabled, .pa-lien:disabled { opacity: .55; cursor: default; }
.pa-lien { min-height: 44px; padding: 0; border: 0; background: transparent; color: var(--lb-accent, #C8431A); font: inherit; font-weight: 700; text-decoration: underline; text-underline-offset: 3px; cursor: pointer; display: inline-flex; align-items: center; }
.pa-actions { display: flex; flex-wrap: wrap; gap: 6px 18px; align-items: center; }
.pa-retrait { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 2px 20px; padding: 12px 0; border-bottom: 1px solid var(--lb-puce, #F0E8DA); }
.pa-retrait:first-child { padding-top: 0; }
.pa-retrait:last-child { padding-bottom: 0; border-bottom: 0; }
.pa-retrait > div { flex: 1 1 260px; min-width: 0; }
.pa-info { font-weight: 700; }
.pa-erreur { color: var(--lb-erreur, #B3261E); font-weight: 700; }
`

function messageErreur(t: Textes, code: string): string {
  return (t.erreurs as Record<string, string>)[code] ?? t.erreurs.erreur
}

function CartePartenaire({ p, t, locale, envoyer }: { p: PartenaireAdmin; t: Textes; locale: string; envoyer: Envoyer }) {
  const [debut, setDebut] = useState(p.pilote_debut ?? '')
  const [fin, setFin] = useState(p.pilote_fin ?? '')
  const [email, setEmail] = useState('')
  const [occupe, setOccupe] = useState(false)
  const [message, setMessage] = useState<{ texte: string; erreur: boolean } | null>(null)
  const nf = (n: number) => n.toLocaleString(locale)
  const datesChangees = debut !== (p.pilote_debut ?? '') || fin !== (p.pilote_fin ?? '')

  const agir = async (corps: Record<string, unknown>, succes: string) => {
    setOccupe(true)
    setMessage(null)
    const r = await envoyer({ partenaireId: p.id, ...corps })
    setOccupe(false)
    setMessage(r.ok
      ? { texte: r.emailEnvoye === false ? t.emailNonEnvoye : succes, erreur: r.emailEnvoye === false }
      : { texte: messageErreur(t, r.code), erreur: true })
    return r.ok
  }

  const inviter = async (adresse: string) => {
    if (await agir({ action: 'inviter', email: adresse }, remplir(t.invitationEnvoyee, { email: adresse }))) setEmail('')
  }

  return (
    <article className="pa-carte pa-partenaire">
      <div className="pa-tete">
        <h3>{p.nom}</h3>
        <span className={p.ouvert ? 'pa-etat pa-etat-ouvert' : 'pa-etat'}>{p.ouvert ? t.ouvert : t.ferme}</span>
      </div>
      <div className="pa-totaux">
        <span><b>{nf(p.evenements)}</b> {t.evenements}</span>
        <span><b>{nf(p.clics)}</b> {t.clics}</span>
      </div>

      <form className="pa-champs" onSubmit={e => { e.preventDefault(); void agir({ action: 'regler', pilote_debut: debut || null, pilote_fin: fin || null }, t.datesEnregistrees) }}>
        <label>{t.debutPilote}
          <input type="date" value={debut} onChange={e => { setDebut(e.target.value); if (e.target.value && !fin) setFin(plusTroisMois(e.target.value)) }} />
        </label>
        <label>{t.finPilote}<input type="date" value={fin} min={debut || undefined} onChange={e => setFin(e.target.value)} /></label>
        {datesChangees && <button type="submit" className="pa-btn" disabled={occupe}>{t.enregistrer}</button>}
      </form>

      <div className="pa-acces">
        <b>{t.personnes}</b>
        {p.acces.length === 0 && <p className="pa-doux">{t.personne}</p>}
        {p.acces.map(a => (
          <div key={a.email} className="pa-personne">
            <span>{a.email} <span className="pa-doux">· {t.roles[a.role]} · {a.premier_acces ? t.dejaVenue : t.pasEncoreVenue}{a.invite_par ? ` · ${remplir(t.invitePar, { email: a.invite_par })}` : ''}</span></span>
            <span className="pa-actions">
              {!a.premier_acces && p.ouvert && <button type="button" className="pa-lien" disabled={occupe} onClick={() => { void inviter(a.email) }}>{t.renvoyer}</button>}
              <button type="button" className="pa-lien" disabled={occupe} aria-label={`${a.role === 'membre' ? t.nommerResponsable : t.passerMembre}, ${a.email}`}
                onClick={() => { void agir({ action: 'definirRole', email: a.email, role: a.role === 'membre' ? 'responsable' : 'membre' }, remplir(t.roleChange, { email: a.email, role: t.roles[a.role === 'membre' ? 'responsable' : 'membre'] })) }}>{a.role === 'membre' ? t.nommerResponsable : t.passerMembre}</button>
              <button type="button" className="pa-lien" disabled={occupe} aria-label={remplir(t.retirerAccesAria, { email: a.email })}
                onClick={() => { void agir({ action: 'retirerAcces', email: a.email }, remplir(t.accesRetire, { email: a.email })) }}>{t.retirerAcces}</button>
            </span>
          </div>
        ))}
        {p.ouvert ? (
          <form className="pa-champs" onSubmit={e => { e.preventDefault(); void inviter(email.trim().toLowerCase()) }}>
            <label>{t.donnerAcces}<input type="email" required value={email} onChange={e => setEmail(e.target.value)} placeholder={`contact@${p.site.replace(/^https:\/\/(www\.)?/, '')}`} /></label>
            <button type="submit" className="pa-btn pa-btn-plein" disabled={occupe}>{t.inviter}</button>
          </form>
        ) : <p className="pa-doux">{t.ouvrirAvant}</p>}
      </div>

      {message && <p role="status" className={message.erreur ? 'pa-erreur' : 'pa-info'}>{message.texte}</p>}
      <div className="pa-actions">
        <button type="button" className={p.ouvert ? 'pa-btn' : 'pa-btn pa-btn-plein'} disabled={occupe}
          onClick={() => { void agir({ action: 'regler', ouvert: !p.ouvert }, p.ouvert ? t.espaceFerme : t.espaceOuvert) }}>{p.ouvert ? t.fermer : t.ouvrir}</button>
        <a className="pa-lien" href={`/partenaire?source=${encodeURIComponent(p.source)}`} target="_blank" rel="noreferrer">{remplir(t.voirComme, { nom: p.nom })}</a>
      </div>
    </article>
  )
}

function AjoutPartenaire({ t, envoyer }: { t: Textes; envoyer: Envoyer }) {
  const [ouvert, setOuvert] = useState(false)
  const [champs, setChamps] = useState({ nom: '', site: 'https://', source: '' })
  const [erreur, setErreur] = useState('')
  const [occupe, setOccupe] = useState(false)

  if (!ouvert) return <div><button type="button" className="pa-btn" onClick={() => setOuvert(true)}>{t.ajouter}</button></div>

  const creer = async () => {
    setOccupe(true)
    setErreur('')
    const r = await envoyer({ action: 'creer', ...champs })
    setOccupe(false)
    if (!r.ok) { setErreur(messageErreur(t, r.code)); return }
    setChamps({ nom: '', site: 'https://', source: '' })
    setOuvert(false)
  }

  return (
    <form className="pa-carte pa-partenaire" onSubmit={e => { e.preventDefault(); void creer() }}>
      <h3>{t.ajouter}</h3>
      <div className="pa-champs">
        <label>{t.nom}<input required maxLength={120} value={champs.nom} placeholder="GoPass Events" onChange={e => setChamps({ ...champs, nom: e.target.value })} /></label>
        <label>{t.site}<input required type="url" pattern="https://.+" value={champs.site} onChange={e => setChamps({ ...champs, site: e.target.value })} /></label>
        <label>{t.source}<input required pattern="[a-z0-9_\-]{2,60}" value={champs.source} placeholder="gopass" onChange={e => setChamps({ ...champs, source: e.target.value.toLowerCase() })} /></label>
      </div>
      <p className="pa-doux">{t.sourceAide}</p>
      {erreur && <p role="alert" className="pa-erreur">{erreur}</p>}
      <div className="pa-actions">
        <button type="submit" className="pa-btn pa-btn-plein" disabled={occupe}>{t.creer}</button>
        <button type="button" className="pa-btn" onClick={() => setOuvert(false)}>{t.annuler}</button>
      </div>
    </form>
  )
}

export default function PartenairesAdmin({ jeton, ta, locale }: { jeton: string; ta: TextesAdmin; locale: string }) {
  const t = ta.partenaires
  const [donnees, setDonnees] = useState<{ partenaires: PartenaireAdmin[]; retraits: RetraitAdmin[] } | null>(null)
  const [echec, setEchec] = useState(false)
  const [enCours, setEnCours] = useState<string | null>(null)
  const [erreurRetrait, setErreurRetrait] = useState(false)

  const charger = useCallback(async () => {
    const res = await fetch('/api/admin/partenaires', { headers: { Authorization: `Bearer ${jeton}` } }).catch(() => null)
    const json = res?.ok ? await res.json().catch(() => null) as { partenaires: PartenaireAdmin[]; retraits: RetraitAdmin[] } | null : null
    setEchec(!json)
    if (json) setDonnees(json)
  }, [jeton])

  useEffect(() => {
    const minuterie = setTimeout(() => { void charger() }, 0)
    return () => clearTimeout(minuterie)
  }, [charger])

  const envoyer: Envoyer = async corps => {
    const res = await fetch('/api/admin/partenaires', {
      method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${jeton}` }, body: JSON.stringify(corps),
    }).catch(() => null)
    const json = await res?.json().catch(() => null) as { code?: string; emailEnvoye?: boolean } | null | undefined
    if (res?.ok) await charger()
    return { ok: res?.ok ?? false, code: json?.code ?? 'erreur', emailEnvoye: json?.emailEnvoye }
  }

  const retablir = async (id: string) => {
    setEnCours(id)
    setErreurRetrait(false)
    const r = await envoyer({ action: 'retablir', retraitId: id })
    setErreurRetrait(!r.ok)
    setEnCours(null)
  }

  const quand = (iso: string) => new Date(iso).toLocaleString(locale, { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' })

  return (
    <div className="pa">
      <style>{STYLES}</style>
      {echec && <p role="alert" className="pa-erreur">{t.lectureImpossible} <button type="button" className="pa-lien" onClick={() => { void charger() }}>{t.reessayer}</button></p>}
      {!donnees ? !echec && <p className="pa-doux">{t.chargement}</p> : (
        <>
          <section>
            <h2>{t.registre}</h2>
            <p className="pa-doux" style={{ maxWidth: '70ch' }}>{t.registreAide}</p>
            {erreurRetrait && <p role="alert" className="pa-erreur">{t.retablirImpossible}</p>}
            <div className="pa-carte">
              {donnees.retraits.length === 0 ? <p className="pa-doux">{t.aucunRetrait}</p> : donnees.retraits.map(r => (
                <div key={r.id} className="pa-retrait">
                  <div>
                    <b>{r.titre}</b>
                    <p className="pa-doux">{r.partenaire} · {quand(r.retire_le)} · {remplir(t.chiffresRetrait, { vues: r.vues.toLocaleString(locale), clics: r.clics.toLocaleString(locale) })}</p>
                    {r.motif && <p>« {r.motif} »</p>}
                  </div>
                  {r.retabli_le ? <b>{remplir(t.remisLe, { date: quand(r.retabli_le) })}</b>
                    : r.retablissable ? <button type="button" className="pa-lien" disabled={enCours !== null} onClick={() => { void retablir(r.id) }}>{t.retablir}</button>
                    : <span className="pa-doux">{t.effacee}</span>}
                </div>
              ))}
            </div>
          </section>
          <section>
            <h2>{t.titre}</h2>
            <div className="pa-grille">
              {donnees.partenaires.map(p => <CartePartenaire key={p.id} p={p} t={t} locale={locale} envoyer={envoyer} />)}
            </div>
            <AjoutPartenaire t={t} envoyer={envoyer} />
          </section>
        </>
      )}
    </div>
  )
}
