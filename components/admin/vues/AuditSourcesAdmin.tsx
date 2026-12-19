'use client'

import { useCallback, useEffect, useState } from 'react'
import { type TextesAdmin, remplir } from '../../../lib/textesAdmin'
import { Icone } from '../../IconesEvenement'

// T-JURIDIQUE-5 — audit juridique des sources (table sources_reglages).
// La décision est seulement marquée : aucun scraper n'est arrêté. « Indexation interdite »
// retire la source du plan du site et met ses pages en noindex (lib/sourcesIndexation.ts).

type Statut = 'a_faire' | 'conforme' | 'a_risque' | 'interdite'
type Filtre = Statut | 'non_indexees' | 'toutes'

interface Source {
  source: string
  nom: string | null
  site: string | null
  cgu_url: string | null
  robots_url: string | null
  audit_statut: Statut
  audit_note: string | null
  audit_le: string | null
  indexation_interdite: boolean
  evenements: number
}

interface Brouillon { cgu_url: string; robots_url: string; audit_statut: Statut; audit_note: string; indexation_interdite: boolean }

const STATUTS: Statut[] = ['a_faire', 'conforme', 'a_risque', 'interdite']
const COULEURS: Record<Statut, { fond: string; texte: string }> = {
  a_faire: { fond: '#EFE6D6', texte: '#5C4A3E' },
  conforme: { fond: '#1A1410', texte: '#F7F2E8' },
  a_risque: { fond: '#FBF1E6', texte: '#8C5A40' },
  interdite: { fond: 'color-mix(in srgb, var(--lb-accent, #C8431A) 12%, transparent)', texte: '#C8431A' },
}

const CSS = `
.as-k{flex:1 1 110px;background:var(--lb-surface, #fff);border:1px solid var(--lb-bord, #E8E0D0);border-radius:calc(10px * var(--lb-rayon, 1));padding:8px 10px;text-align:left;cursor:pointer;font:inherit;color:var(--lb-texte, #1A1410)}
.as-k b{display:block;font-size:calc(20px * var(--lb-echelle, 1))}
.as-k.on{box-shadow:inset 0 -3px var(--lb-accent, #C8431A)}
.as-t{background:var(--lb-surface, #fff);border:1px solid var(--lb-bord, #E8E0D0);border-radius:calc(12px * var(--lb-rayon, 1));overflow:hidden}
.as-r{display:grid;grid-template-columns:minmax(0,1fr) 90px 110px 70px 24px;gap:10px;align-items:center;padding:10px 14px;border-bottom:1px solid var(--lb-bord, #F0E8DA);width:100%;background:none;border-left:none;border-right:none;border-top:none;text-align:left;font:inherit;color:var(--lb-texte, #1A1410);cursor:pointer}
.as-r:hover{background:var(--lb-puce, #FBF7EF)}
.as-h{cursor:default;background:var(--lb-puce, #FBF7EF);font-size:calc(11px * var(--lb-echelle, 1));font-weight:700;text-transform:uppercase;letter-spacing:.05em;color:var(--lb-doux, #8C5A40)}
.as-p{font-size:calc(11px * var(--lb-echelle, 1));font-weight:700;border-radius:999px;padding:2px 8px;white-space:nowrap;display:inline-block}
.as-f{background:var(--lb-puce, #FBF7EF);border-bottom:1px solid var(--lb-bord, #E8E0D0);padding:14px}
.as-f label{display:block;font-size:calc(12px * var(--lb-echelle, 1));color:var(--lb-doux, #8C5A40)}
.as-f input[type=url],.as-f textarea{width:100%;box-sizing:border-box;margin-top:4px;border:1px solid var(--lb-bord, #E0D5C4);border-radius:calc(8px * var(--lb-rayon, 1));padding:8px 10px;font:inherit;font-size:calc(13px * var(--lb-echelle, 1));background:var(--lb-surface, #fff);color:var(--lb-texte, #1A1410)}
.as-g{display:grid;grid-template-columns:1fr 1fr;gap:10px;margin-bottom:10px}
.as-btn{border:1px solid var(--lb-bord, #E0D5C4);background:var(--lb-surface, #fff);color:var(--lb-texte, #1A1410);border-radius:999px;padding:6px 12px;font:inherit;font-size:calc(12px * var(--lb-echelle, 1));font-weight:600;cursor:pointer}
.as-choix{border:1px solid var(--lb-bord, #E0D5C4);border-radius:999px;padding:5px 11px;font:inherit;font-size:calc(12px * var(--lb-echelle, 1));font-weight:600;cursor:pointer}
@media (max-width:700px){.as-r{grid-template-columns:minmax(0,1fr) 90px 24px}.as-r .as-m{display:none}.as-g{grid-template-columns:1fr}}
`

export default function AuditSourcesAdmin({ jeton, ta, locale, onAFaire }: { jeton: string; ta: TextesAdmin; locale: string; onAFaire?: (n: number) => void }) {
  const t = ta.auditSources
  const [sources, setSources] = useState<Source[] | null>(null)
  const [filtre, setFiltre] = useState<Filtre>('a_faire')
  const [ouverte, setOuverte] = useState<string | null>(null)
  const [brouillon, setBrouillon] = useState<Brouillon | null>(null)
  const [analyse, setAnalyse] = useState<{ source: string; texte: string; interdit: boolean } | null>(null)
  const [analyseEnCours, setAnalyseEnCours] = useState(false)
  const [message, setMessage] = useState<string | null>(null)
  const [enregistrement, setEnregistrement] = useState(false)

  const entetes = useCallback((): Record<string, string> => ({ 'Content-Type': 'application/json', Authorization: `Bearer ${jeton}` }), [jeton])

  const charger = useCallback(async () => {
    const res = await fetch('/api/admin/sources-audit', { headers: entetes() })
    if (!res.ok) return
    const liste = ((await res.json()) as { sources: Source[] }).sources
    setSources(liste)
    onAFaire?.(liste.filter(s => s.audit_statut === 'a_faire').length)
  }, [entetes, onAFaire])

  useEffect(() => {
    const premier = setTimeout(charger, 0)
    return () => clearTimeout(premier)
  }, [charger])

  const ouvrir = (s: Source) => {
    if (ouverte === s.source) { setOuverte(null); return }
    setOuverte(s.source)
    setMessage(null)
    setBrouillon({ cgu_url: s.cgu_url ?? '', robots_url: s.robots_url ?? '', audit_statut: s.audit_statut, audit_note: s.audit_note ?? '', indexation_interdite: s.indexation_interdite })
  }

  const lancerAnalyse = async (s: Source) => {
    const site = s.site || brouillon?.cgu_url || brouillon?.robots_url
    if (!site) { setMessage(t.erreurAnalyse); return }
    setAnalyseEnCours(true)
    setMessage(null)
    const res = await fetch('/api/admin/sources-audit/analyse', { method: 'POST', headers: entetes(), body: JSON.stringify({ site }) }).catch(() => null)
    setAnalyseEnCours(false)
    if (!res || !res.ok) { setMessage(t.erreurAnalyse); return }
    const r = await res.json() as { analyse: string; interdit: boolean }
    setAnalyse({ source: s.source, texte: r.analyse, interdit: r.interdit })
  }

  const enregistrer = async (s: Source) => {
    if (!brouillon) return
    setEnregistrement(true)
    const res = await fetch('/api/admin/sources-audit', { method: 'PATCH', headers: entetes(), body: JSON.stringify({ source: s.source, ...brouillon }) }).catch(() => null)
    setEnregistrement(false)
    setMessage(res && res.ok ? t.enregistre : t.erreur)
    if (res && res.ok) await charger()
  }

  if (!sources) return <p style={{ color: 'var(--lb-doux, #8C5A40)' }}>…</p>

  const compte = (f: Filtre) => f === 'toutes' ? sources.length
    : f === 'non_indexees' ? sources.filter(s => s.indexation_interdite).length
    : sources.filter(s => s.audit_statut === f).length
  const liste = sources.filter(s => filtre === 'toutes' ? true : filtre === 'non_indexees' ? s.indexation_interdite : s.audit_statut === filtre)
  const nb = (n: number) => n.toLocaleString(locale)
  const date = (iso: string) => new Date(iso).toLocaleDateString(locale, { day: 'numeric', month: 'short', year: 'numeric' })

  return (
    <div style={{ maxWidth: 1100 }}>
      <style>{CSS}</style>
      <div style={{ display: 'flex', alignItems: 'baseline', gap: 10, flexWrap: 'wrap', marginBottom: 12 }}>
        <h1 style={{ margin: 0, fontFamily: 'serif', fontStyle: 'italic', fontSize: 'calc(24px * var(--lb-echelle, 1))' }}>{t.titre}</h1>
        <span style={{ color: 'var(--lb-doux, #8C5A40)', fontSize: 'calc(13px * var(--lb-echelle, 1))' }}>{t.sousTitre}</span>
      </div>

      <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginBottom: 14 }}>
        {([...STATUTS, 'non_indexees', 'toutes'] as Filtre[]).map(f => (
          <button key={f} type="button" className={`as-k${filtre === f ? ' on' : ''}`} onClick={() => { setFiltre(f); setOuverte(null) }} aria-pressed={filtre === f}>
            <b>{nb(compte(f))}</b>
            <span style={{ fontSize: 'calc(12px * var(--lb-echelle, 1))', color: 'var(--lb-doux, #5C4A3E)' }}>{f === 'non_indexees' ? t.nonIndexees : f === 'toutes' ? t.tous : t.statuts[f]}</span>
          </button>
        ))}
      </div>

      {liste.length === 0 ? (
        <p style={{ color: 'var(--lb-doux, #8C5A40)', background: 'var(--lb-surface, #fff)', border: '1px solid var(--lb-bord, #E8E0D0)', borderRadius: 'calc(12px * var(--lb-rayon, 1))', padding: 20, textAlign: 'center' }}>{t.aucune}</p>
      ) : (
        <div className="as-t">
          <div className="as-r as-h" aria-hidden="true">
            <span>{t.colSource}</span><span>{t.colEvenements}</span><span className="as-m">{t.colStatut}</span><span className="as-m">{t.colIndexee}</span><span />
          </div>
          {liste.map(s => {
            const ouvert = ouverte === s.source
            return (
              <div key={s.source}>
                <button type="button" className="as-r" onClick={() => ouvrir(s)} aria-expanded={ouvert}>
                  <span style={{ minWidth: 0 }}>
                    <b style={{ display: 'block', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{s.nom || s.source}</b>
                    <span style={{ fontSize: 'calc(12px * var(--lb-echelle, 1))', color: 'var(--lb-doux, #8C5A40)' }}>{[s.site, s.source].filter(Boolean).join(' · ')}</span>
                  </span>
                  <span>{nb(s.evenements)}</span>
                  <span className="as-m"><span className="as-p" style={{ background: COULEURS[s.audit_statut].fond, color: COULEURS[s.audit_statut].texte }}>{t.statuts[s.audit_statut]}</span></span>
                  <span className="as-m" style={{ color: s.indexation_interdite ? 'var(--lb-accent, #C8431A)' : 'var(--lb-texte, #1A1410)' }}>{s.indexation_interdite ? t.non : t.oui}</span>
                  <span style={{ transform: ouvert ? 'rotate(90deg)' : 'none', display: 'inline-flex', transition: 'transform .15s' }}><Icone nom="chevron" taille={16} /></span>
                </button>

                {ouvert && brouillon && (
                  <div className="as-f">
                    <div className="as-g">
                      <label>{t.cgu}
                        <input type="url" value={brouillon.cgu_url} onChange={e => setBrouillon({ ...brouillon, cgu_url: e.target.value })} placeholder="https://…" />
                      </label>
                      <label>{t.robots}
                        <input type="url" value={brouillon.robots_url} onChange={e => setBrouillon({ ...brouillon, robots_url: e.target.value })} placeholder="https://…/robots.txt" />
                      </label>
                    </div>

                    <div style={{ background: 'var(--lb-surface, #fff)', border: '1px solid var(--lb-bord, #E8E0D0)', borderRadius: 'calc(10px * var(--lb-rayon, 1))', padding: 12, marginBottom: 12 }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap', marginBottom: 6 }}>
                        <b style={{ fontSize: 'calc(13px * var(--lb-echelle, 1))' }}>{t.analyseTitre}</b>
                        <button type="button" className="as-btn" style={{ marginLeft: 'auto' }} onClick={() => { void lancerAnalyse(s) }} disabled={analyseEnCours}>
                          {analyseEnCours ? t.enCours : t.lancer}
                        </button>
                      </div>
                      {analyse?.source === s.source && (
                        <>
                          {analyse.interdit && <p style={{ margin: '0 0 6px', color: 'var(--lb-accent, #C8431A)', fontSize: 'calc(13px * var(--lb-echelle, 1))', fontWeight: 700 }}>{t.analyseInterdit}</p>}
                          <p style={{ margin: '0 0 8px', fontSize: 'calc(13px * var(--lb-echelle, 1))', color: 'var(--lb-doux, #3D2F25)', whiteSpace: 'pre-wrap' }}>{analyse.texte}</p>
                          <button type="button" className="as-btn" onClick={() => setBrouillon({ ...brouillon, audit_note: [brouillon.audit_note, analyse.texte].filter(Boolean).join('\n\n') })}>{t.ajouterNote}</button>
                        </>
                      )}
                      <p style={{ margin: '8px 0 0', fontSize: 'calc(11px * var(--lb-echelle, 1))', color: 'var(--lb-doux, #8C5A40)' }}>{t.avertissement}</p>
                    </div>

                    <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap', marginBottom: 10 }} role="radiogroup" aria-label={t.decision}>
                      <span style={{ fontSize: 'calc(13px * var(--lb-echelle, 1))', fontWeight: 700 }}>{t.decision} :</span>
                      {STATUTS.map(st => {
                        const actif = brouillon.audit_statut === st
                        return (
                          <button key={st} type="button" role="radio" aria-checked={actif} className="as-choix" onClick={() => setBrouillon({ ...brouillon, audit_statut: st })}
                            style={{ background: actif ? COULEURS[st].fond : 'var(--lb-surface, #fff)', color: actif ? COULEURS[st].texte : 'var(--lb-doux, #5C4A3E)', borderColor: actif ? COULEURS[st].texte : 'var(--lb-bord, #E0D5C4)' }}>
                            {t.statuts[st]}
                          </button>
                        )
                      })}
                    </div>

                    <label style={{ display: 'flex', alignItems: 'flex-start', gap: 8, color: 'var(--lb-texte, #1A1410)', fontSize: 'calc(13px * var(--lb-echelle, 1))', marginBottom: 10 }}>
                      <input type="checkbox" checked={brouillon.indexation_interdite} onChange={e => setBrouillon({ ...brouillon, indexation_interdite: e.target.checked })}
                        style={{ accentColor: '#C8431A', width: 18, height: 18, marginTop: 1 }} />
                      <span><b>{t.indexation}</b><br /><span style={{ fontSize: 'calc(12px * var(--lb-echelle, 1))', color: 'var(--lb-doux, #8C5A40)' }}>{t.indexationAide}</span></span>
                    </label>

                    <label>{t.note}
                      <textarea rows={3} value={brouillon.audit_note} onChange={e => setBrouillon({ ...brouillon, audit_note: e.target.value })} />
                    </label>

                    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 10, flexWrap: 'wrap', marginTop: 10 }}>
                      <span style={{ fontSize: 'calc(12px * var(--lb-echelle, 1))', color: 'var(--lb-doux, #8C5A40)' }}>{s.audit_le ? remplir(t.dernierAudit, { date: date(s.audit_le) }) : t.jamais}</span>
                      <span style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                        {message && <span role="status" style={{ fontSize: 'calc(12px * var(--lb-echelle, 1))', color: message === t.enregistre ? 'var(--lb-texte, #1A1410)' : 'var(--lb-accent, #C8431A)' }}>{message}</span>}
                        <button type="button" onClick={() => { void enregistrer(s) }} disabled={enregistrement}
                          style={{ background: 'var(--lb-accent, #C8431A)', color: '#fff', border: 'none', borderRadius: 999, padding: '9px 18px', font: 'inherit', fontSize: 'calc(13px * var(--lb-echelle, 1))', fontWeight: 700, cursor: 'pointer' }}>
                          {t.enregistrer}
                        </button>
                      </span>
                    </div>
                  </div>
                )}
              </div>
            )
          })}
        </div>
      )}
    </div>
  )
}
