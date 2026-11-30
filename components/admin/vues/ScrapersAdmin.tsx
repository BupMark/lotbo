'use client'

// Admin › Import et scrapers › État : dernier passage de chaque workflow GitHub Actions,
// relance des scrapers, lien vers le journal, et ajouts des 24 dernières heures par source.

import { useEffect, useState } from 'react'
import { Icone } from '../../IconesEvenement'

interface Dernier { etat: string; le: string; duree_s: number; declencheur: string; lien: string }
interface LigneWf { fichier: string; nom: string; actif: boolean; categorie: 'scraper' | 'correction' | 'tache'; dernier: Dernier | null }

const TITRES: Record<LigneWf['categorie'], string> = {
  scraper: 'Scrapers',
  correction: 'Outils de correction (lancés à la main)',
  tache: 'Tâches automatiques',
}

function ilYa(iso: string): string {
  const s = (Date.now() - new Date(iso).getTime()) / 1000
  if (s < 3600) return `il y a ${Math.max(1, Math.round(s / 60))} min`
  if (s < 86400) return `il y a ${Math.round(s / 3600)} h`
  return `il y a ${Math.round(s / 86400)} j`
}

function pastilleEtat(etat: string | undefined) {
  const ok = etat === 'success'
  const enCours = etat === 'in_progress' || etat === 'queued' || etat === 'waiting' || etat === 'pending'
  const texte = ok ? 'OK' : enCours ? 'en cours' : etat === 'cancelled' ? 'annulé' : etat === 'skipped' ? 'sauté' : etat ? 'échec' : 'jamais lancé'
  const rouge = !ok && !enCours && etat !== 'skipped' && etat !== 'cancelled' && !!etat
  return (
    <span style={{ fontSize: 11, fontWeight: 700, borderRadius: 999, padding: '2px 8px', whiteSpace: 'nowrap', background: rouge ? 'rgba(200,67,26,0.12)' : '#F2EBDD', color: rouge ? '#C8431A' : '#8C5A40' }}>
      {texte}
    </span>
  )
}

export default function ScrapersAdmin({ jeton, onEchecs }: { jeton: string; onEchecs: (n: number) => void }) {
  const [wfs, setWfs] = useState<LigneWf[] | null>(null)
  const [ajouts, setAjouts] = useState<{ source: string; nb: number }[]>([])
  const [erreur, setErreur] = useState<string | null>(null)
  const [messages, setMessages] = useState<Record<string, string>>({})
  const [rechargement, setRechargement] = useState(0)

  useEffect(() => {
    let annule = false
    fetch('/api/admin/scrapers', { headers: { Authorization: `Bearer ${jeton}` } })
      .then(r => r.json())
      .then((d: { workflows?: LigneWf[]; ajouts24h?: { source: string; nb: number }[]; error?: string }) => {
        if (annule) return
        if (!d.workflows) { setErreur(d.error ?? 'Chargement impossible'); return }
        setWfs(d.workflows)
        setAjouts(d.ajouts24h ?? [])
        setErreur(null)
        onEchecs(d.workflows.filter(w => w.actif && w.dernier && w.dernier.etat === 'failure').length)
      })
      .catch(() => { if (!annule) setErreur('Chargement impossible') })
    return () => { annule = true }
  }, [jeton, onEchecs, rechargement])

  const lancer = async (w: LigneWf) => {
    if (!window.confirm(`Lancer « ${w.nom} » maintenant ?`)) return
    setMessages(m => ({ ...m, [w.fichier]: 'Demande envoyée à GitHub…' }))
    const res = await fetch('/api/admin/scrapers', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${jeton}` },
      body: JSON.stringify({ fichier: w.fichier }),
    })
    const d = await res.json().catch(() => ({})) as { error?: string }
    setMessages(m => ({ ...m, [w.fichier]: res.ok ? 'Lancé. L’état se met à jour dans quelques secondes.' : (d.error ?? 'Échec du lancement') }))
    if (res.ok) setTimeout(() => setRechargement(n => n + 1), 6000)
  }

  if (erreur && !wfs) return <p style={{ color: '#C8431A', fontSize: 14 }}>{erreur}</p>
  if (!wfs) return <p style={{ color: '#8C5A40', fontSize: 14 }}>Lecture de l’état des workflows sur GitHub…</p>

  const categories: LigneWf['categorie'][] = ['scraper', 'correction', 'tache']

  return (
    <div>
      <div style={{ display: 'flex', justifyContent: 'flex-end', marginBottom: 10 }}>
        <button type="button" onClick={() => setRechargement(n => n + 1)}
          style={{ display: 'inline-flex', alignItems: 'center', gap: 6, fontSize: 12, fontWeight: 700, color: '#8C5A40', background: 'white', border: '1px solid #E8E0D0', borderRadius: 999, padding: '6px 12px', cursor: 'pointer' }}>
          <Icone nom="heure" taille={14} />Actualiser
        </button>
      </div>

      {categories.map(cat => {
        const liste = wfs.filter(w => w.categorie === cat)
        if (liste.length === 0) return null
        return (
          <section key={cat} style={{ marginBottom: 18 }}>
            <h2 style={{ fontSize: 14, fontWeight: 800, margin: '0 0 8px' }}>{TITRES[cat]}</h2>
            <div style={{ background: 'white', border: '1px solid #E8E0D0', borderRadius: 14 }}>
              {liste.map((w, i) => (
                <div key={w.fichier} style={{ borderTop: i ? '1px solid #F0E8DA' : 'none', padding: '10px 14px' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
                    <span style={{ flex: '1 1 220px', minWidth: 0 }}>
                      <span style={{ fontWeight: 700, fontSize: 13 }}>{w.nom}</span>
                      {!w.actif && <span style={{ fontSize: 11, color: '#8C5A40', marginLeft: 6 }}>(désactivé)</span>}
                      <span style={{ display: 'block', fontSize: 11, color: '#8C5A40' }}>{w.fichier}</span>
                    </span>
                    <span style={{ fontSize: 12, color: '#5C4A3E', display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap' }}>
                      {w.dernier ? <>{ilYa(w.dernier.le)} {pastilleEtat(w.dernier.etat)}</> : pastilleEtat(undefined)}
                      {w.dernier && w.dernier.duree_s > 0 && <span>{w.dernier.duree_s < 120 ? `${w.dernier.duree_s} s` : `${Math.round(w.dernier.duree_s / 60)} min`}</span>}
                    </span>
                    <span style={{ display: 'flex', gap: 6 }}>
                      {w.dernier && (
                        <a href={w.dernier.lien} target="_blank" rel="noreferrer"
                          style={{ fontSize: 12, fontWeight: 700, color: '#8C5A40', border: '1px solid #E8E0D0', borderRadius: 999, padding: '4px 11px', textDecoration: 'none', whiteSpace: 'nowrap' }}>Journal ›</a>
                      )}
                      {cat === 'scraper' && w.actif && (
                        <button type="button" onClick={() => lancer(w)}
                          style={{ fontSize: 12, fontWeight: 700, color: '#C8431A', background: 'white', border: '1px solid #C8431A', borderRadius: 999, padding: '4px 11px', cursor: 'pointer' }}>Lancer</button>
                      )}
                    </span>
                  </div>
                  {messages[w.fichier] && <p style={{ margin: '6px 0 0', fontSize: 12, color: '#8C5A40' }}>{messages[w.fichier]}</p>}
                </div>
              ))}
            </div>
          </section>
        )
      })}

      <section>
        <h2 style={{ fontSize: 14, fontWeight: 800, margin: '0 0 8px' }}>Ajouts des dernières 24 h, par source</h2>
        <div style={{ background: 'white', border: '1px solid #E8E0D0', borderRadius: 14, padding: '6px 14px' }}>
          {ajouts.length === 0
            ? <p style={{ fontSize: 13, color: '#8C5A40', margin: '8px 0' }}>Aucun événement ajouté depuis 24 h.</p>
            : ajouts.map((a, i) => (
              <div key={a.source} style={{ display: 'flex', justifyContent: 'space-between', padding: '7px 0', borderTop: i ? '1px solid #F0E8DA' : 'none', fontSize: 13 }}>
                <span>{a.source === 'scan_publie' ? 'Scan & Publie' : a.source}</span>
                <strong>+ {a.nb.toLocaleString('fr-FR')}</strong>
              </div>
            ))}
        </div>
      </section>
    </div>
  )
}
