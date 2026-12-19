'use client'

// Admin › Organisations › Changer de propriétaire (30 nov. 2026)
// Nouveau propriétaire parmi les membres ou par e-mail ; l'ancien devient admin, éditeur ou est retiré.

import { useEffect, useState } from 'react'
import { type TextesAdmin, remplir } from '../../../lib/textesAdmin'

type Textes = TextesAdmin['organisations']['transfert']
interface Membre { user_id: string; role: string; nom: string | null }
interface Etat { proprietaire: { id: string; nom: string | null; email: string | null } | null; membres: Membre[] }

export default function TransfertProprietaireAdmin({ org, jeton, tt, onFermer, onFini }: {
  org: { id: string; nom: string }
  jeton: string
  tt: Textes
  onFermer: () => void
  onFini: () => void
}) {
  const [etat, setEtat] = useState<Etat | null>(null)
  const [choix, setChoix] = useState<string>('')              // user_id ou 'email'
  const [email, setEmail] = useState('')
  const [devient, setDevient] = useState<'admin' | 'editeur' | 'retire'>('admin')
  const [motif, setMotif] = useState('')
  const [prevenir, setPrevenir] = useState(true)
  const [erreur, setErreur] = useState<string | null>(null)
  const [envoi, setEnvoi] = useState(false)

  useEffect(() => {
    let annule = false
    fetch(`/api/admin/organisations/proprietaire?org=${org.id}`, { headers: { Authorization: `Bearer ${jeton}` } })
      .then(r => r.json()).then((d: Etat & { error?: string }) => {
        if (annule) return
        if (!d.membres) { setErreur(tt.erreur); return }
        setEtat(d)
        setChoix(d.membres[0]?.user_id ?? 'email')
      }).catch(() => { if (!annule) setErreur(tt.erreur) })
    return () => { annule = true }
  }, [org.id, jeton, tt.erreur])

  const nomProprio = etat?.proprietaire ? (etat.proprietaire.nom ?? etat.proprietaire.email ?? '—') : null
  const membreChoisi = etat?.membres.find(m => m.user_id === choix) ?? null
  const nomNouveau = membreChoisi ? (membreChoisi.nom ?? tt.sansNom) : (email.trim() || tt.ceCompte)

  const transferer = async () => {
    if (!choix || (choix === 'email' && !/^\S+@\S+\.\S+$/.test(email.trim()))) { setErreur(tt.erreurChoix); return }
    setEnvoi(true); setErreur(null)
    const r = await fetch('/api/admin/organisations/proprietaire', {
      method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${jeton}` },
      body: JSON.stringify({
        org: org.id, ...(choix === 'email' ? { email: email.trim() } : { nouveau_id: choix }),
        ancien_devient: devient, motif, prevenir,
      }),
    }).then(x => x.json()).catch(() => null) as { ok?: boolean; error?: string } | null
    setEnvoi(false)
    if (r?.ok) { onFini(); onFermer(); return }
    setErreur(r?.error === 'compte_introuvable' ? tt.erreurCompte : r?.error === 'deja_proprietaire' ? tt.erreurDeja : tt.erreur)
  }

  const ligne: React.CSSProperties = { display: 'flex', alignItems: 'center', gap: 10, padding: '9px 12px', fontSize: 'calc(14px * var(--lb-echelle, 1))', cursor: 'pointer', color: 'var(--lb-texte, #1A1410)' }
  const etiquette: React.CSSProperties = { fontSize: 'calc(12px * var(--lb-echelle, 1))', color: 'var(--lb-doux, #8C5A40)', margin: '14px 0 6px' }
  const champ: React.CSSProperties = { width: '100%', boxSizing: 'border-box', border: '1px solid var(--lb-bord, #E8E0D0)', borderRadius: 'calc(10px * var(--lb-rayon, 1))', padding: '9px 12px', fontSize: 'calc(14px * var(--lb-echelle, 1))', background: 'var(--lb-surface, #fff)', color: 'var(--lb-texte, #1A1410)' }
  const pastille = (actif: boolean): React.CSSProperties => ({ borderRadius: 999, padding: '6px 13px', fontSize: 'calc(13px * var(--lb-echelle, 1))', cursor: 'pointer', border: actif ? '1px solid var(--lb-accent, #C8431A)' : '1px solid var(--lb-bord, #D9C9B0)', background: actif ? 'var(--lb-accent, #C8431A)' : 'var(--lb-surface, #fff)', color: actif ? '#fff' : 'var(--lb-texte, #1A1410)' })

  return (
    <div role="dialog" aria-modal="true" aria-label={tt.titre} onClick={e => { if (e.target === e.currentTarget && !envoi) onFermer() }}
      style={{ position: 'fixed', inset: 0, zIndex: 1000, background: 'rgba(26,20,16,.45)', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 16 }}>
      <div style={{ background: 'var(--lb-fond, #F7F2E8)', borderRadius: 'calc(16px * var(--lb-rayon, 1))', padding: 18, width: '100%', maxWidth: 460, maxHeight: '92vh', overflowY: 'auto' }}>
        <p style={{ margin: '0 0 4px', fontSize: 'calc(17px * var(--lb-echelle, 1))', fontWeight: 700, color: 'var(--lb-texte, #1A1410)' }}>{tt.titre}</p>
        <p style={{ margin: 0, fontSize: 'calc(13px * var(--lb-echelle, 1))', color: 'var(--lb-doux, #5C4A3E)' }}>
          {nomProprio ? remplir(tt.actuel, { nom: org.nom, proprio: nomProprio + (etat?.proprietaire?.email && etat.proprietaire.nom ? ` (${etat.proprietaire.email})` : '') }) : `${org.nom} · ${tt.sansProprio}`}
        </p>

        {!etat && !erreur && <p style={{ fontSize: 'calc(13px * var(--lb-echelle, 1))', color: 'var(--lb-doux, #8C5A40)' }}>{tt.chargement}</p>}
        {etat && (
          <>
            <p style={etiquette}>{tt.parmiMembres}</p>
            <div style={{ background: 'var(--lb-surface, #fff)', border: '1px solid var(--lb-bord, #E8E0D0)', borderRadius: 'calc(12px * var(--lb-rayon, 1))' }}>
              {etat.membres.length === 0 && <p style={{ margin: 0, padding: '9px 12px', fontSize: 'calc(13px * var(--lb-echelle, 1))', color: 'var(--lb-doux, #8C5A40)' }}>{tt.aucunMembre}</p>}
              {etat.membres.map(m => (
                <label key={m.user_id} style={{ ...ligne, borderBottom: '1px solid var(--lb-bord, #F0E8DA)' }}>
                  <input type="radio" name="nouveau" checked={choix === m.user_id} onChange={() => { setChoix(m.user_id); setErreur(null) }} />
                  <span style={{ flex: 1 }}>{m.nom ?? tt.sansNom} <span style={{ color: 'var(--lb-doux, #8C5A40)' }}>· {m.role === 'editeur' ? tt.roleEditeur : m.role === 'admin' ? tt.roleAdmin : m.role === 'lecteur' ? tt.roleAbonne : m.role}</span></span>
                </label>
              ))}
              <label style={ligne}>
                <input type="radio" name="nouveau" checked={choix === 'email'} onChange={() => { setChoix('email'); setErreur(null) }} />
                <span>{tt.autreCompte}</span>
              </label>
            </div>
            {choix === 'email' && (
              <input type="email" value={email} onChange={e => { setEmail(e.target.value); setErreur(null) }} placeholder={tt.placeholderEmail} style={{ ...champ, marginTop: 6 }} autoFocus />
            )}

            {etat.proprietaire && (
              <>
                <p style={etiquette}>{remplir(tt.ancienDevient, { nom: nomProprio ?? '' })}</p>
                <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                  <button type="button" style={pastille(devient === 'admin')} onClick={() => setDevient('admin')}>{tt.roleAdmin}</button>
                  <button type="button" style={pastille(devient === 'editeur')} onClick={() => setDevient('editeur')}>{tt.roleEditeur}</button>
                  <button type="button" style={pastille(devient === 'retire')} onClick={() => setDevient('retire')}>{tt.roleRetire}</button>
                </div>
              </>
            )}

            <p style={etiquette}>{tt.motif}</p>
            <input value={motif} onChange={e => setMotif(e.target.value)} maxLength={300} style={champ} />
            <label style={{ display: 'flex', gap: 8, alignItems: 'center', fontSize: 'calc(13px * var(--lb-echelle, 1))', marginTop: 12, color: 'var(--lb-texte, #1A1410)' }}>
              <input type="checkbox" checked={prevenir} onChange={e => setPrevenir(e.target.checked)} /> {tt.prevenir}
            </label>

            <div style={{ background: 'var(--lb-puce, #FBF1E6)', border: '1px solid var(--lb-bord, #EBD9C3)', borderRadius: 'calc(10px * var(--lb-rayon, 1))', padding: '10px 12px', fontSize: 'calc(12px * var(--lb-echelle, 1))', color: 'var(--lb-doux, #5C4A3E)', marginTop: 12 }}>
              {remplir(tt.avertissement, { nom: nomNouveau })}
            </div>
          </>
        )}
        {erreur && <p style={{ fontSize: 'calc(13px * var(--lb-echelle, 1))', color: 'var(--lb-accent, #C8431A)', margin: '10px 0 0' }}>{erreur}</p>}
        <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8, marginTop: 14 }}>
          <button type="button" onClick={onFermer} disabled={envoi} style={{ background: 'transparent', border: '1px solid var(--lb-bord, #D9C9B0)', color: 'var(--lb-texte, #1A1410)', borderRadius: 999, padding: '8px 16px', fontSize: 'calc(13px * var(--lb-echelle, 1))', cursor: 'pointer' }}>{tt.annuler}</button>
          <button type="button" onClick={transferer} disabled={envoi || !etat}
            style={{ background: 'var(--lb-accent, #C8431A)', color: '#fff', border: 'none', borderRadius: 999, padding: '8px 16px', fontSize: 'calc(13px * var(--lb-echelle, 1))', fontWeight: 700, cursor: envoi ? 'wait' : 'pointer' }}>
            {envoi ? tt.envoi : membreChoisi ? remplir(tt.transferer, { nom: nomNouveau }) : tt.transfererSans}
          </button>
        </div>
      </div>
    </div>
  )
}
