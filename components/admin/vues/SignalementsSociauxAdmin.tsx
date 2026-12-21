'use client'

// Admin › Modération › Signalements (n° 16) : profils, félicitations et relations de suivi signalés,
// dans la même file que les événements, avec le type de cible. Actions du tableau confirmé le 11 déc. 2026.
// Toute action autre que « Classer sans suite » demande un motif : la personne visée est prévenue (n° 15).

import { useCallback, useEffect, useState } from 'react'
import { type TextesAdmin, remplir } from '../../../lib/textesAdmin'
import { ACTIONS_PAR_CIBLE, type ActionSociale } from '../../../lib/social'
import ModaleDecisionModeration, { type ChoixDecision } from '../ModaleDecisionModeration'
import type { SignalementSocialAdmin } from '../../../app/api/admin/social/route'

export default function SignalementsSociauxAdmin({ jeton, ta, locale }: { jeton: string; ta: TextesAdmin; locale: string }) {
  const t = ta.socialModeration
  const [liste, setListe] = useState<SignalementSocialAdmin[] | null>(null)
  const [decision, setDecision] = useState<{ sig: SignalementSocialAdmin; action: ActionSociale } | null>(null)
  const [jours, setJours] = useState(30)
  const [erreur, setErreur] = useState(false)

  const charger = useCallback(async () => {
    const r = await fetch('/api/admin/social', { headers: { Authorization: `Bearer ${jeton}` } }).catch(() => null)
    setListe(r?.ok ? (await r.json() as { signalements: SignalementSocialAdmin[] }).signalements : [])
  }, [jeton])

  useEffect(() => {
    const minuterie = setTimeout(() => { void charger() }, 0)
    return () => clearTimeout(minuterie)
  }, [charger])

  const appliquer = async (sig: SignalementSocialAdmin, action: ActionSociale, choix?: ChoixDecision) => {
    if (action !== 'classer' && !choix) { setDecision({ sig, action }); return }
    setErreur(false)
    const r = await fetch('/api/admin/social', {
      method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${jeton}` },
      body: JSON.stringify({ signalementId: sig.id, action, motif: choix?.motif, precision: choix?.precision, jours }),
    }).catch(() => null)
    if (!r?.ok) setErreur(true)
    setDecision(null)
    void charger()
  }

  const libelleAction = (sig: SignalementSocialAdmin, a: ActionSociale) =>
    (sig.cible_type === 'felicitation' ? (t.actionsFelicitation as Record<string, string>)[a] : undefined) ?? (t.actions as Record<string, string>)[a] ?? a

  if (!liste || liste.length === 0) return liste ? <p style={{ color: 'var(--lb-doux, #8C5A40)', fontSize: 'calc(13px * var(--lb-echelle, 1))', margin: '0 0 16px' }}>{t.aucun}</p> : null

  return (
    <section style={{ marginBottom: 20 }}>
      <h3 style={{ fontSize: 'calc(16px * var(--lb-echelle, 1))', margin: '0 0 4px', color: 'var(--lb-texte, #1A1410)' }}>{t.titre}</h3>
      <p style={{ fontSize: 'calc(12px * var(--lb-echelle, 1))', color: 'var(--lb-doux, #8C5A40)', margin: '0 0 10px' }}>{t.aide}</p>
      <label style={{ display: 'flex', gap: 8, alignItems: 'center', fontSize: 'calc(12px * var(--lb-echelle, 1))', color: 'var(--lb-doux, #8C5A40)', margin: '0 0 12px' }}>
        {t.jours}
        <input type="number" min={1} max={365} value={jours} onChange={e => setJours(Math.max(1, Math.min(365, Number(e.target.value) || 30)))}
          style={{ width: 70, border: '1px solid var(--lb-bord, #E8E0D0)', borderRadius: 'calc(8px * var(--lb-rayon, 1))', padding: '4px 8px', fontSize: 'calc(13px * var(--lb-echelle, 1))' }} />
      </label>
      {erreur && <p style={{ color: 'var(--lb-erreur, #b42828)', fontSize: 'calc(13px * var(--lb-echelle, 1))' }}>{t.erreur}</p>}
      <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
        {liste.map(sig => {
          const nouveau = !sig.traite_le
          return (
            <div key={sig.id} style={{ background: 'var(--lb-surface, #FFFFFF)', border: '1px solid var(--lb-bord, #E8E0D0)', borderRadius: 'calc(14px * var(--lb-rayon, 1))', padding: 16 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', gap: 10, flexWrap: 'wrap' }}>
                <div style={{ minWidth: 0 }}>
                  <span style={{ fontSize: 'calc(11px * var(--lb-echelle, 1))', fontWeight: 700, padding: '2px 8px', borderRadius: 'calc(6px * var(--lb-rayon, 1))', background: 'color-mix(in srgb, var(--lb-accent, #C8431A) 12%, transparent)', color: 'var(--lb-accent, #C8431A)' }}>
                    {(t.cibles as Record<string, string>)[sig.cible_type]}
                  </span>
                  <p style={{ fontSize: 'calc(13px * var(--lb-echelle, 1))', color: 'var(--lb-texte, #1A1410)', margin: '8px 0 2px' }}>
                    {t.visee} : {sig.visee ? <a href={`/membre/${sig.visee.id}`} target="_blank" rel="noreferrer" style={{ color: 'var(--lb-accent, #C8431A)', fontWeight: 700 }}>{sig.visee.nom} ↗</a> : t.disparu}
                    {sig.autre && <> · {t.autre} : <a href={`/membre/${sig.autre.id}`} target="_blank" rel="noreferrer" style={{ color: 'var(--lb-texte, #1A1410)' }}>{sig.autre.nom}</a></>}
                  </p>
                  <p style={{ fontSize: 'calc(13px * var(--lb-echelle, 1))', color: 'var(--lb-accent, #C8431A)', margin: '0 0 2px' }}>{sig.raison}</p>
                  <p style={{ fontSize: 'calc(11px * var(--lb-echelle, 1))', color: 'var(--lb-doux, #8C5A40)', margin: 0 }}>
                    {t.signalePar} : {sig.signale_par?.nom ?? '—'} · {new Date(sig.created_at).toLocaleString(locale, { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' })}
                  </p>
                </div>
                {!nouveau && (
                  <span style={{ fontSize: 'calc(11px * var(--lb-echelle, 1))', padding: '2px 8px', borderRadius: 'calc(6px * var(--lb-rayon, 1))', background: '#8C5A40', color: 'white', fontWeight: 700, alignSelf: 'flex-start' }}>
                    {remplir(t.traite, { action: sig.decision ? libelleAction(sig, sig.decision as ActionSociale) : '—' })}
                  </span>
                )}
              </div>
              {nouveau && (
                <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginTop: 10 }}>
                  {ACTIONS_PAR_CIBLE[sig.cible_type].filter(a => a === 'classer' || (sig.existe && sig.visee)).map(a => (
                    <button key={a} type="button" onClick={() => appliquer(sig, a)}
                      style={{ background: a === 'classer' ? '#8C5A40' : 'var(--lb-accent, #C8431A)', color: 'white', border: 'none', borderRadius: 'calc(8px * var(--lb-rayon, 1))', padding: '7px 12px', fontSize: 'calc(12px * var(--lb-echelle, 1))', fontWeight: 700, cursor: 'pointer' }}>
                      {libelleAction(sig, a)}
                    </button>
                  ))}
                </div>
              )}
            </div>
          )
        })}
      </div>
      {decision && (
        <ModaleDecisionModeration
          objet={decision.action === 'suspendre' ? 'compte' : decision.sig.cible_type === 'profil' ? 'profil_social' : decision.sig.cible_type}
          titreObjet={decision.sig.visee?.nom ?? ''} libelleAction={libelleAction(decision.sig, decision.action)} ta={ta}
          onConfirmer={choix => appliquer(decision.sig, decision.action, choix)} onFermer={() => setDecision(null)} />
      )}
    </section>
  )
}
