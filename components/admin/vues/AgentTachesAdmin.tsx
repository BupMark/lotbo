'use client'

// Admin › Agent de collecte › Tâches : sources « À transférer » regroupées par site.
// Analyse préliminaire IA (robots.txt + conditions) affichée comme telle : pas un avis juridique.
// « Envoyer à la direction technique » prépare un résumé à copier ; rien n'est créé ailleurs sans accord.

import { useCallback, useEffect, useState, type CSSProperties } from 'react'
import { type TextesAdmin, pluriel } from '../../../lib/textesAdmin'

export type VueTaches = 'a_transferer' | 'scraper_demande' | 'verif_juridique' | 'terminee'
type Action = 'refuser' | 'scraper_demande' | 'verif_juridique' | 'terminer' | 'envoyee'

interface Tache {
  id: string
  domaine: string
  categorie_source: 'A' | 'B' | 'C' | null
  statut: VueTaches
  raison: string | null
  analyse_ia: string | null
  decision: string | null
  decide_le: string | null
  nb_depots: number
  envoye_le: string | null
  note: string | null
}

const st = {
  bouton: { minHeight: 40, padding: '0 14px', borderRadius: 999, border: '1px solid #C8B9A6', background: '#fff', color: '#1A1410', fontSize: 13, fontWeight: 600, cursor: 'pointer' } as CSSProperties,
  primaire: { minHeight: 40, padding: '0 16px', borderRadius: 999, border: 'none', background: '#C8431A', color: '#fff', fontSize: 13, fontWeight: 700, cursor: 'pointer' } as CSSProperties,
}
const CATEGORIES: Record<string, { fond: string; texte: string }> = {
  C: { fond: '#F7DADA', texte: '#8A1F1F' },
  B: { fond: '#F4ECCF', texte: '#6B5410' },
  A: { fond: '#E6EFE0', texte: '#3B5B23' },
}

export default function AgentTachesAdmin({ jeton, ta, locale, vue }: { jeton: string; ta: TextesAdmin; locale: string; vue: VueTaches }) {
  const t = ta.agent
  const tt = t.taches
  const [taches, setTaches] = useState<Tache[] | null>(null)
  const [resume, setResume] = useState<{ id: string; texte: string } | null>(null)
  const [message, setMessage] = useState<string | null>(null)

  const entetes = useCallback((): Record<string, string> => ({ 'Content-Type': 'application/json', Authorization: `Bearer ${jeton}` }), [jeton])
  const charger = useCallback(async () => {
    const res = await fetch(`/api/admin/collecte/taches?vue=${vue}`, { headers: entetes() })
    if (res.ok) setTaches(((await res.json()) as { taches: Tache[] }).taches)
  }, [vue, entetes])

  useEffect(() => {
    const premier = setTimeout(charger, 0)
    return () => clearTimeout(premier)
  }, [charger])

  const agir = async (id: string, action: Action) => {
    const res = await fetch(`/api/admin/collecte/taches/${id}`, { method: 'PATCH', headers: entetes(), body: JSON.stringify({ action }) })
    setMessage(res.ok ? tt.enregistre : t.erreur)
    if (action === 'envoyee') setResume(null)
    await charger()
  }

  const preparerResume = (x: Tache) => {
    const lignes = [
      `${tt.resumeTitre} : ${x.domaine}`,
      `${tt.categorie} ${x.categorie_source ?? '?'} · ${pluriel(x.nb_depots, tt.depots, locale)}`,
      x.raison ? `${tt.raison} : ${(t.raisons as Record<string, string>)[x.raison] ?? x.raison}` : '',
      x.analyse_ia ? `${tt.analyseTitre} :\n${x.analyse_ia}` : '',
      x.note ? `Note : ${x.note}` : '',
    ].filter(Boolean)
    setResume({ id: x.id, texte: lignes.join('\n') })
  }

  const libelleCategorie = (c: string | null) => (c === 'C' ? tt.categorieC : c === 'A' ? tt.categorieA : tt.categorieB)

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
      {message && <p role="status" style={{ margin: 0, fontSize: 13, color: '#5C4A3E' }}>{message}</p>}
      {taches?.length === 0 && <p style={{ margin: 0, color: '#8C5A40' }}>{tt.aucune}</p>}
      {(taches ?? []).map(x => {
        const couleur = CATEGORIES[x.categorie_source ?? 'B']
        return (
          <div key={x.id} style={{ background: '#fff', border: '1px solid #E2D6C4', borderRadius: 12, padding: 12, display: 'flex', flexDirection: 'column', gap: 8 }}>
            <div style={{ display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap' }}>
              <b style={{ fontSize: 15 }}>{x.domaine}</b>
              <span style={{ background: couleur.fond, color: couleur.texte, borderRadius: 999, padding: '2px 10px', fontSize: 12, fontWeight: 600 }}>{libelleCategorie(x.categorie_source)}</span>
              <span style={{ fontSize: 13, color: '#8C5A40' }}>{pluriel(x.nb_depots, tt.depots, locale)}</span>
              {x.envoye_le && <span style={{ fontSize: 12, color: '#3B5B23' }}>{tt.envoyeBadge}</span>}
            </div>

            {x.categorie_source === 'C' ? (
              <p style={{ margin: 0, fontSize: 13, color: '#5C4A3E' }}>{x.raison === 'cgu_interdit' ? tt.interditCgu : tt.interditC}</p>
            ) : (
              <div style={{ background: '#FBF7EE', border: '1px dashed #D8C8B2', borderRadius: 10, padding: 10 }}>
                <p style={{ margin: '0 0 4px', fontSize: 11, color: '#8C5A40' }}>{tt.avertissementIA}</p>
                <p style={{ margin: 0, fontSize: 13, color: '#1A1410', whiteSpace: 'pre-line' }}>{x.analyse_ia ?? tt.analyseEnCours}</p>
              </div>
            )}

            {vue !== 'terminee' && (
              <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', justifyContent: 'flex-end' }}>
                {x.categorie_source === 'C' ? (
                  <button type="button" style={st.bouton} onClick={() => agir(x.id, 'terminer')}>{tt.terminer}</button>
                ) : (
                  <>
                    <button type="button" style={st.bouton} onClick={() => agir(x.id, 'refuser')}>{tt.refuser}</button>
                    {vue !== 'verif_juridique' && <button type="button" style={st.bouton} onClick={() => agir(x.id, 'verif_juridique')}>{tt.verifJuridique}</button>}
                    {vue !== 'scraper_demande' && <button type="button" style={st.bouton} onClick={() => agir(x.id, 'scraper_demande')}>{tt.demanderScraper}</button>}
                    {vue !== 'a_transferer' && <button type="button" style={st.bouton} onClick={() => agir(x.id, 'terminer')}>{tt.terminer}</button>}
                    <button type="button" style={st.primaire} onClick={() => preparerResume(x)}>{tt.envoyerDT}</button>
                  </>
                )}
              </div>
            )}

            {resume?.id === x.id && (
              <div style={{ background: '#F7F2E8', border: '1px solid #E2D6C4', borderRadius: 10, padding: 10, display: 'flex', flexDirection: 'column', gap: 8 }}>
                <p style={{ margin: 0, fontSize: 12, color: '#8C5A40' }}>{tt.resumeAide}</p>
                <textarea readOnly rows={6} value={resume.texte} style={{ width: '100%', borderRadius: 8, border: '1px solid #E2D6C4', padding: 8, fontSize: 13 }} />
                <div style={{ display: 'flex', gap: 8, justifyContent: 'flex-end', flexWrap: 'wrap' }}>
                  <button type="button" style={st.bouton} onClick={() => { navigator.clipboard?.writeText(resume.texte).then(() => setMessage(tt.copie)).catch(() => {}) }}>{tt.copier}</button>
                  <button type="button" style={st.primaire} onClick={() => agir(x.id, 'envoyee')}>{tt.marquerEnvoye}</button>
                </div>
              </div>
            )}
          </div>
        )
      })}
      <p style={{ margin: 0, fontSize: 12, color: '#8C5A40' }}>{tt.journal}</p>
    </div>
  )
}
