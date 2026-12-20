'use client'

import { useEffect, useState } from 'react'
import { supabase } from '../../lib/supabase'
import { Icone } from '../IconesEvenement'

// Supprimer son propre événement (backlog n° 11, maquette validée le 7 déc. 2026) :
// entrées du menu « Gérer » (annuler, rétablir, retirer, supprimer) et feuilles de confirmation.

export interface TextesRetrait {
  annuler: string; annulerSous: string; retirer: string; retirerSous: string
  supprimer: string; supprimerSous: string; supprimerImpossible: string
  retablir: string; retablirSous: string
  annulerTitre: string; annulerP1: string; annulerP2: string; annulerP3: string; annulerP4: string
  messageLabel: string; messagePlaceholder: string; garder: string; confirmerAnnuler: string
  retirerTitre: string; retirerP1: string; retirerP2: string; retirerP3: string; retirerP4: string
  retirerCase: string; confirmerRetirer: string
  supprimerTitre: string; supprimerTexte: string; confirmerSupprimer: string
  erreur: string
}

type Feuille = 'annuler' | 'retirer' | 'supprimer' | null
interface Etat { peutGerer: boolean; peutSupprimer: boolean }

async function appeler(evenementId: string, methode: 'GET' | 'POST', corps?: object): Promise<Response> {
  const { data: { session } } = await supabase.auth.getSession()
  return fetch(`/api/evenement/${evenementId}/retrait`, {
    method: methode,
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${session?.access_token ?? ''}` },
    body: corps ? JSON.stringify(corps) : undefined,
  })
}

/** Entrées du menu « Gérer » ; ouvre les feuilles de confirmation. */
export function EntreesRetrait({ evenementId, annule, t, styleElement, onFermerMenu, onOuvrir, onRetabli }: {
  evenementId: string
  annule: boolean
  t: TextesRetrait
  styleElement: React.CSSProperties
  onFermerMenu: () => void
  onOuvrir: (f: Exclude<Feuille, null>) => void
  onRetabli: () => void
}) {
  const [etat, setEtat] = useState<Etat | null>(null)

  useEffect(() => {
    let actif = true
    appeler(evenementId, 'GET').then(r => r.ok ? r.json() : null)
      .then((d: Etat | null) => { if (actif && d) setEtat({ peutGerer: !!d.peutGerer, peutSupprimer: !!d.peutSupprimer }) })
      .catch(() => {})
    return () => { actif = false }
  }, [evenementId])

  if (!etat?.peutGerer) return null
  const sous: React.CSSProperties = { display: 'block', fontSize: 'calc(11.5px * var(--lb-echelle, 1))', color: 'var(--lb-doux, #8C5A40)', fontWeight: 400, marginTop: 1 }
  const ligne: React.CSSProperties = { ...styleElement, alignItems: 'flex-start', gap: 10 }

  const retablir = async () => {
    onFermerMenu()
    const r = await appeler(evenementId, 'POST', { action: 'retablir' })
    if (r.ok) onRetabli()
  }

  return (
    <>
      <div style={{ borderTop: '1px solid var(--lb-bord, #F0E8DC)', margin: '4px 10px' }} />
      {annule ? (
        <button style={ligne} onClick={retablir}>
          <Icone nom="calendrierBarre" /><span>{t.retablir}<small style={sous}>{t.retablirSous}</small></span>
        </button>
      ) : (
        <button style={ligne} onClick={() => { onFermerMenu(); onOuvrir('annuler') }}>
          <Icone nom="calendrierBarre" /><span>{t.annuler}<small style={sous}>{t.annulerSous}</small></span>
        </button>
      )}
      <button style={{ ...ligne, color: 'var(--lb-erreur, #B3261E)' }} onClick={() => { onFermerMenu(); onOuvrir('retirer') }}>
        <Icone nom="interdit" /><span>{t.retirer}<small style={{ ...sous, color: '#C0766F' }}>{t.retirerSous}</small></span>
      </button>
      <button style={{ ...ligne, color: etat.peutSupprimer ? 'var(--lb-texte, #1A1410)' : '#B9A994', cursor: etat.peutSupprimer ? 'pointer' : 'not-allowed' }}
        disabled={!etat.peutSupprimer} onClick={() => { onFermerMenu(); onOuvrir('supprimer') }}>
        <Icone nom="corbeille" /><span>{t.supprimer}<small style={{ ...sous, color: etat.peutSupprimer ? 'var(--lb-doux, #8C5A40)' : '#C9B79F' }}>{etat.peutSupprimer ? t.supprimerSous : t.supprimerImpossible}</small></span>
      </button>
    </>
  )
}

/** Feuille de confirmation (annuler, retirer, supprimer). Le parent la monte avec key={feuille} pour repartir à zéro. */
export function FeuilleRetrait({ feuille, evenementId, titre, t, onFermer, onAnnule, onParti }: {
  feuille: Feuille
  evenementId: string
  titre: string
  t: TextesRetrait
  onFermer: () => void
  onAnnule: (message: string | null) => void
  onParti: () => void
}) {
  const [message, setMessage] = useState('')
  const [compris, setCompris] = useState(false)
  const [envoi, setEnvoi] = useState(false)
  const [erreur, setErreur] = useState(false)

  useEffect(() => {
    if (!feuille) return
    const echap = (e: KeyboardEvent) => { if (e.key === 'Escape') onFermer() }
    document.addEventListener('keydown', echap)
    return () => document.removeEventListener('keydown', echap)
  }, [feuille, onFermer])

  if (!feuille) return null
  const nom = (modele: string) => modele.replace('{titre}', titre)

  const confirmer = async () => {
    setEnvoi(true); setErreur(false)
    const corps = feuille === 'annuler' ? { action: 'annuler', message } : { action: feuille }
    const r = await appeler(evenementId, 'POST', corps).catch(() => null)
    setEnvoi(false)
    if (!r?.ok) { setErreur(true); return }
    if (feuille === 'annuler') onAnnule(message.trim() || null)
    else onParti()
  }

  const point = (icone: Parameters<typeof Icone>[0]['nom'], texte: string) => (
    <li style={{ display: 'flex', gap: 9, fontSize: 'calc(13.5px * var(--lb-echelle, 1))', lineHeight: 1.45, color: 'var(--lb-doux, #3B2E25)', padding: '5px 0' }}>
      <span style={{ color: 'var(--lb-doux, #8C5A40)', marginTop: 2, display: 'inline-flex' }}><Icone nom={icone} taille={16} /></span>{texte}
    </li>
  )
  const bouton: React.CSSProperties = { flex: 1, padding: '12px 14px', borderRadius: 999, fontSize: 'calc(14px * var(--lb-echelle, 1))', fontWeight: 700, cursor: 'pointer', border: '1px solid var(--lb-bord, #D9C9B0)', background: 'var(--lb-surface, #fff)', color: 'var(--lb-texte, #1A1410)' }
  const rouge = feuille !== 'annuler'
  const actif = !envoi && (feuille !== 'retirer' || compris)

  return (
    <>
      <div onClick={onFermer} style={{ position: 'fixed', inset: 0, zIndex: 80, background: 'rgba(26,20,16,0.55)' }} />
      <div role="dialog" aria-modal="true" style={{ position: 'fixed', zIndex: 81, left: 0, right: 0, bottom: 0, margin: '0 auto', maxWidth: 480, background: 'var(--lb-fond, #F7F2E8)', borderRadius: '22px 22px 0 0', padding: '18px 18px calc(22px + env(safe-area-inset-bottom))', boxShadow: '0 -8px 28px rgba(0,0,0,0.2)', maxHeight: '90dvh', overflowY: 'auto' }}>
        <div style={{ width: 42, height: 5, borderRadius: 'calc(9px * var(--lb-rayon, 1))', background: '#D9C9B0', margin: '0 auto 14px' }} />
        <h3 style={{ margin: '0 0 6px', fontSize: 'calc(19px * var(--lb-echelle, 1))', display: 'flex', alignItems: 'center', gap: 10, color: 'var(--lb-texte, #1A1410)' }}>
          <span style={{ width: 38, height: 38, borderRadius: 'calc(12px * var(--lb-rayon, 1))', flex: 'none', display: 'flex', alignItems: 'center', justifyContent: 'center', background: rouge ? 'var(--lb-puce, #FBEAE7)' : 'var(--lb-puce, #F3E3D6)', color: rouge ? 'var(--lb-erreur, #B3261E)' : 'var(--lb-doux, #8C3A18)' }}>
            <Icone nom={feuille === 'annuler' ? 'calendrierBarre' : feuille === 'retirer' ? 'interdit' : 'corbeille'} taille={20} />
          </span>
          {nom(feuille === 'annuler' ? t.annulerTitre : feuille === 'retirer' ? t.retirerTitre : t.supprimerTitre)}
        </h3>

        {feuille === 'annuler' && (
          <>
            <ul style={{ margin: '10px 0', padding: 0, listStyle: 'none' }}>
              {point('oeil', t.annulerP1)}{point('email', t.annulerP2)}{point('trophee', t.annulerP3)}{point('heure', t.annulerP4)}
            </ul>
            <label style={{ fontSize: 'calc(12px * var(--lb-echelle, 1))', fontWeight: 700, color: 'var(--lb-doux, #5C4A3E)', margin: '12px 0 6px', display: 'block' }}>{t.messageLabel}</label>
            <textarea value={message} onChange={e => setMessage(e.target.value.slice(0, 500))} placeholder={t.messagePlaceholder} rows={3}
              style={{ width: '100%', boxSizing: 'border-box', border: '1px solid var(--lb-bord, #D9C9B0)', borderRadius: 'calc(12px * var(--lb-rayon, 1))', padding: '10px 12px', font: 'inherit', fontSize: 'calc(14px * var(--lb-echelle, 1))', background: 'var(--lb-surface, #fff)', color: 'var(--lb-texte, #1A1410)', resize: 'none' }} />
          </>
        )}

        {feuille === 'retirer' && (
          <>
            <ul style={{ margin: '10px 0', padding: 0, listStyle: 'none' }}>
              {point('oeil', t.retirerP1)}{point('email', t.retirerP2)}{point('corbeille', t.retirerP3)}{point('info', t.retirerP4)}
            </ul>
            <label style={{ display: 'flex', gap: 10, alignItems: 'flex-start', fontSize: 'calc(13.5px * var(--lb-echelle, 1))', color: 'var(--lb-texte, #1A1410)', background: 'var(--lb-surface, #fff)', border: '1px solid var(--lb-bord, #E8E0D0)', borderRadius: 'calc(12px * var(--lb-rayon, 1))', padding: '10px 12px', marginTop: 10, cursor: 'pointer' }}>
              <input type="checkbox" checked={compris} onChange={e => setCompris(e.target.checked)} style={{ width: 18, height: 18, accentColor: '#C8431A', flex: 'none', marginTop: 1 }} />
              {t.retirerCase}
            </label>
          </>
        )}

        {feuille === 'supprimer' && <p style={{ fontSize: 'calc(14px * var(--lb-echelle, 1))', lineHeight: 1.5, color: 'var(--lb-doux, #5C4A3E)', margin: '10px 0' }}>{t.supprimerTexte}</p>}

        {erreur && <p role="alert" style={{ color: 'var(--lb-erreur, #B3261E)', fontSize: 'calc(13px * var(--lb-echelle, 1))', margin: '10px 0 0' }}>{t.erreur}</p>}

        <div style={{ display: 'flex', gap: 8, marginTop: 16 }}>
          <button type="button" style={bouton} onClick={onFermer}>{t.garder}</button>
          <button type="button" disabled={!actif} onClick={confirmer}
            style={{ ...bouton, border: 'none', color: '#fff', background: rouge ? '#B3261E' : 'var(--lb-accent, #C8431A)', opacity: actif ? 1 : 0.45, cursor: actif ? 'pointer' : 'not-allowed' }}>
            {envoi ? '…' : feuille === 'annuler' ? t.confirmerAnnuler : feuille === 'retirer' ? t.confirmerRetirer : t.confirmerSupprimer}
          </button>
        </div>
      </div>
    </>
  )
}
