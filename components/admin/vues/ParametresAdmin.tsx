'use client'

// Admin › Paramètres admin : préférences propres à l'admin connecté.
// Textes : section « admin.parametres » des fichiers de langue.

import { useState } from 'react'
import { Icone } from '../../IconesEvenement'
import { type RubriqueAdmin, cheminDe, libelleRubrique, libelleVue } from '../vuesAdmin'
import { type TextesAdmin, remplir } from '../../../lib/textesAdmin'
import { langues, type Langue } from '../../../lib/i18n'
import { type PreferencesAdmin, COULEURS_ACCENT, COULEURS_RAIL, PREFERENCES_DEFAUT, enregistrerPreferences } from '../preferencesAdmin'

export default function ParametresAdmin({ userId, preferences, rubriques, ta, onEnregistre }: {
  ta: TextesAdmin
  userId: string
  preferences: PreferencesAdmin
  rubriques: RubriqueAdmin[]
  onEnregistre: (p: PreferencesAdmin) => void
}) {
  const [p, setP] = useState<PreferencesAdmin>(preferences)
  const [etat, setEtat] = useState<'' | 'enregistrement' | 'ok' | 'erreur'>('')
  const maj = <K extends keyof PreferencesAdmin>(cle: K, valeur: PreferencesAdmin[K]) => { setP(x => ({ ...x, [cle]: valeur })); setEtat('') }

  const tp = ta.parametres
  const pagesOuverture = [{ chemin: '/admin', libelle: ta.nav.rubriques.accueil }].concat(
    rubriques.filter(r => r.id && !r.cachee).flatMap(r => r.vues.map(v => ({ chemin: cheminDe(r, v), libelle: `${libelleRubrique(r, ta)} › ${libelleVue(r, v, ta)}` }))),
  )
  const rubriquesVisibles = rubriques.filter(r => !r.cachee)

  const basculerBas = (id: string) => {
    setEtat('')
    setP(x => {
      const deja = x.rubriquesBas.includes(id)
      if (deja) return { ...x, rubriquesBas: x.rubriquesBas.filter(r => r !== id) }
      if (x.rubriquesBas.length >= 4) return x
      return { ...x, rubriquesBas: [...x.rubriquesBas, id] }
    })
  }

  const enregistrer = async () => {
    if (p.rubriquesBas.length !== 4) { setEtat('erreur'); return }
    setEtat('enregistrement')
    const ok = await enregistrerPreferences(userId, p)
    setEtat(ok ? 'ok' : 'erreur')
    if (ok) onEnregistre(p)
  }

  const carte: React.CSSProperties = { background: 'var(--lb-surface, #FFFFFF)', border: '1px solid var(--lb-bord, #E8E0D0)', borderRadius: 'calc(14px * var(--lb-rayon, 1))', padding: '12px 16px', marginBottom: 14 }
  const ligne: React.CSSProperties = { display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12, padding: '10px 0', borderTop: '1px solid var(--lb-bord, #F0E8DA)', flexWrap: 'wrap' }
  const sel: React.CSSProperties = { appearance: 'none', background: 'var(--lb-surface, #FFFFFF)', border: '1px solid var(--lb-bord, #E8E0D0)', borderRadius: 999, padding: '6px 14px', fontSize: 'calc(13px * var(--lb-echelle, 1))', color: 'var(--lb-texte, #1A1410)' }
  const titre = (icone: Parameters<typeof Icone>[0]['nom'], texte: string, bientot = false) => (
    <h2 style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 'calc(15px * var(--lb-echelle, 1))', fontWeight: 800, margin: '0 0 2px' }}>
      <span style={{ color: 'var(--lb-accent, #C8431A)', display: 'inline-flex' }}><Icone nom={icone} taille={18} /></span>{texte}
      {bientot && <span style={{ fontSize: 'calc(11px * var(--lb-echelle, 1))', fontWeight: 700, background: 'var(--lb-puce, #F2EBDD)', color: 'var(--lb-doux, #8C5A40)', borderRadius: 999, padding: '2px 8px' }}>bientôt</span>}
    </h2>
  )
  const aide = (t: string) => <span style={{ display: 'block', fontSize: 'calc(11.5px * var(--lb-echelle, 1))', color: 'var(--lb-doux, #8C5A40)' }}>{t}</span>
  const interrupteur = (actif: boolean, onClick?: () => void, desactive = false) => (
    <button type="button" role="switch" aria-checked={actif} disabled={desactive} onClick={onClick}
      style={{ width: 40, height: 22, borderRadius: 999, border: 'none', position: 'relative', cursor: desactive ? 'not-allowed' : 'pointer', background: actif ? 'var(--lb-accent, #C8431A)' : '#D9CDB8', flex: 'none' }}>
      <span style={{ position: 'absolute', top: 3, left: actif ? 21 : 3, width: 16, height: 16, borderRadius: '50%', background: 'var(--lb-surface, #FFFFFF)', transition: 'left .15s' }} />
    </button>
  )
  const pastilles = (liste: { valeur: string; nom: string }[], actuelle: string, choisir: (v: string) => void) => (
    <span style={{ display: 'flex', gap: 8 }}>
      {liste.map(c => (
        <button key={c.valeur} type="button" title={c.nom} aria-label={c.nom} aria-pressed={actuelle === c.valeur} onClick={() => choisir(c.valeur)}
          style={{ width: 28, height: 28, borderRadius: '50%', background: c.valeur, cursor: 'pointer', border: actuelle === c.valeur ? '2px solid #1A1410' : '2px solid transparent', boxShadow: actuelle === c.valeur ? 'inset 0 0 0 2px white' : 'none' }} />
      ))}
    </span>
  )

  return (
    <div style={{ maxWidth: 980 }}>
      <h1 style={{ fontSize: 'calc(24px * var(--lb-echelle, 1))', fontWeight: 800, margin: '0 0 2px' }}>{tp.titre}</h1>
      <p style={{ fontSize: 'calc(13px * var(--lb-echelle, 1))', color: 'var(--lb-doux, #8C5A40)', margin: '0 0 16px' }}>{tp.intro}</p>

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 340px), 1fr))', gap: 14, alignItems: 'start' }}>
        <div>
          <section style={carte}>
            {titre('art', tp.apparence)}
            <div style={{ ...ligne, borderTop: 'none' }}><span>{tp.couleurRail}{aide(tp.couleurRailAide)}</span>{pastilles(COULEURS_RAIL, p.couleurRail, v => maj('couleurRail', v))}</div>
            <div style={ligne}><span>{tp.couleurAccent}{aide(tp.couleurAccentAide)}</span>{pastilles(COULEURS_ACCENT, p.couleurAccent, v => maj('couleurAccent', v))}</div>
            <div style={ligne}>
              <span>{tp.densite}</span>
              <select value={p.densite} onChange={e => maj('densite', e.target.value as PreferencesAdmin['densite'])} style={sel}>
                <option value="confortable">{tp.confortable}</option>
                <option value="compacte">{tp.compacte}</option>
              </select>
            </div>
            <div style={ligne}><span>{tp.railDeplie}{aide(tp.railDeplieAide)}</span>{interrupteur(p.railDeplie, () => maj('railDeplie', !p.railDeplie))}</div>
          </section>

          <section style={carte}>
            {titre('enLigne', tp.langue)}
            <div style={{ ...ligne, borderTop: 'none', display: 'block' }}>
              <span>{tp.langueAdmin}{aide(tp.langueAdminAide)}</span>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, marginTop: 8 }}>
                {([''] as ('' | Langue)[]).concat(Object.keys(langues) as Langue[]).map(l => {
                  const on = p.langueAdmin === l
                  return (
                    <button key={l || 'site'} type="button" aria-pressed={on} onClick={() => maj('langueAdmin', l)}
                      style={{ fontSize: 'calc(12px * var(--lb-echelle, 1))', fontWeight: 700, borderRadius: 999, padding: '5px 11px', cursor: 'pointer', border: `1px solid ${on ? 'var(--lb-accent, #C8431A)' : 'var(--lb-bord, #E8E0D0)'}`, background: on ? 'var(--lb-accent, #C8431A)' : 'var(--lb-surface, #FFFFFF)', color: on ? 'white' : 'var(--lb-texte, #1A1410)' }}>
                      {l ? langues[l].nom : tp.langueSite}
                    </button>
                  )
                })}
              </div>
            </div>
          </section>
        </div>

        <div>
          <section style={carte}>
            {titre('accueil', tp.accueilListes)}
            <div style={{ ...ligne, borderTop: 'none' }}>
              <span>{tp.pageOuverture}{aide(tp.pageOuvertureAide)}</span>
              <select value={p.pageOuverture} onChange={e => maj('pageOuverture', e.target.value)} style={{ ...sel, maxWidth: 260 }}>
                {pagesOuverture.map(o => <option key={o.chemin} value={o.chemin}>{o.libelle}</option>)}
              </select>
            </div>
            <div style={ligne}>
              <span>{tp.enRetardApres}</span>
              <select value={p.retardHeures} onChange={e => maj('retardHeures', Number(e.target.value))} style={sel}>
                <option value={24}>24 h</option><option value={48}>48 h</option><option value={72}>72 h</option><option value={168}>{tp.uneSemaine}</option>
              </select>
            </div>
            <div style={ligne}>
              <span>{tp.lignesParPage}{aide(tp.lignesParPageAide)}</span>
              <select value={p.lignesParPage} onChange={e => maj('lignesParPage', Number(e.target.value))} style={sel}>
                <option value={20}>20</option><option value={50}>50</option><option value={100}>100</option>
              </select>
            </div>
            <div style={{ ...ligne, display: 'block' }}>
              <span>{tp.barreBas}{aide(remplir(tp.barreBasAide, { n: p.rubriquesBas.length }))}</span>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, marginTop: 8 }}>
                {rubriquesVisibles.map(r => {
                  const on = p.rubriquesBas.includes(r.id)
                  return (
                    <button key={r.id || 'accueil'} type="button" aria-pressed={on} onClick={() => basculerBas(r.id)}
                      style={{ display: 'inline-flex', alignItems: 'center', gap: 6, fontSize: 'calc(12px * var(--lb-echelle, 1))', fontWeight: 700, borderRadius: 999, padding: '5px 11px', cursor: 'pointer', border: `1px solid ${on ? 'var(--lb-accent, #C8431A)' : 'var(--lb-bord, #E8E0D0)'}`, background: on ? 'var(--lb-accent, #C8431A)' : 'var(--lb-surface, #FFFFFF)', color: on ? 'white' : 'var(--lb-texte, #1A1410)' }}>
                      <Icone nom={r.icone} taille={14} />{libelleRubrique(r, ta)}
                    </button>
                  )
                })}
              </div>
            </div>
          </section>

          <section style={carte}>
            {titre('signaler', tp.alertes)}
            <div style={{ ...ligne, borderTop: 'none' }}><span>{tp.alerteScraper}{aide(tp.alerteScraperAide)}</span>{interrupteur(p.alerteScraperEmail, () => maj('alerteScraperEmail', !p.alerteScraperEmail))}</div>
            <div style={ligne}><span>{tp.resumeMatin}{aide(tp.resumeMatinAide)}</span>{interrupteur(p.resumeMatin, () => maj('resumeMatin', !p.resumeMatin))}</div>
            <div style={ligne}><span>{tp.pushAttente}{aide(tp.pushAttenteAide)}</span>{interrupteur(p.pushEnAttente, () => maj('pushEnAttente', !p.pushEnAttente))}</div>
          </section>
        </div>
      </div>

      <div style={{ display: 'flex', justifyContent: 'flex-end', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
        {etat === 'ok' && <span style={{ fontSize: 'calc(13px * var(--lb-echelle, 1))', color: 'var(--lb-doux, #8C5A40)' }}>{tp.enregistre}</span>}
        {etat === 'erreur' && <span style={{ fontSize: 'calc(13px * var(--lb-echelle, 1))', color: 'var(--lb-accent, #C8431A)' }}>{p.rubriquesBas.length !== 4 ? tp.erreurBarre : tp.erreurEnregistrement}</span>}
        <button type="button" onClick={() => { setP(PREFERENCES_DEFAUT); setEtat('') }}
          style={{ fontSize: 'calc(13px * var(--lb-echelle, 1))', fontWeight: 700, borderRadius: 999, padding: '8px 16px', border: '1px solid var(--lb-bord, #E8E0D0)', background: 'var(--lb-surface, #FFFFFF)', color: 'var(--lb-texte, #1A1410)', cursor: 'pointer' }}>{tp.reinitialiser}</button>
        <button type="button" onClick={enregistrer} disabled={etat === 'enregistrement'}
          style={{ fontSize: 'calc(13px * var(--lb-echelle, 1))', fontWeight: 700, borderRadius: 999, padding: '8px 18px', border: 'none', background: 'var(--lb-accent, #C8431A)', color: 'white', cursor: 'pointer' }}>
          {etat === 'enregistrement' ? tp.enregistrement : tp.enregistrer}
        </button>
      </div>
    </div>
  )
}
