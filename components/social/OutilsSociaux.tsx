'use client'

// N° 16 : briques partagées du social léger (avatar, fenêtre de signalement, en-têtes d'appel).

import { useState } from 'react'
import { supabase } from '../../lib/supabase'
import type { getTraductions } from '../../lib/i18n'
import { MOTIFS_SIGNALEMENT_SOCIAL, type MotifSignalementSocial } from '../../lib/social'
import { AvecMedaille } from './MedailleAvatar'

export type TextesSocial = ReturnType<typeof getTraductions>['social']

export const remplirTexte = (t: string, v: Record<string, string | number>) => t.replace(/\{(\w+)\}/g, (_, k: string) => String(v[k] ?? ''))

export async function entetesSociaux(): Promise<Record<string, string>> {
  const { data } = await supabase.auth.getSession()
  const jeton = data.session?.access_token
  return jeton ? { 'Content-Type': 'application/json', Authorization: `Bearer ${jeton}` } : { 'Content-Type': 'application/json' }
}

export function initiales(nom: string): string {
  return nom.split(/\s+/).filter(Boolean).slice(0, 2).map(m => m[0]?.toUpperCase() ?? '').join('') || '?'
}

/** `userId` : pose le médaillon Supporteur Fondateur (petits avatars ; les grands l'ont déjà). */
export function AvatarMembre({ nom, photo, taille = 40, userId }: { nom: string; photo: string | null; taille?: number; userId?: string | null }) {
  const style: React.CSSProperties = { width: taille, height: taille, borderRadius: '50%', flex: 'none', objectFit: 'cover' }
  const avatar = photo
    // eslint-disable-next-line @next/next/no-img-element
    ? <img src={photo} alt="" style={style} />
    : (
      <span aria-hidden="true" style={{ ...style, background: 'var(--lb-puce, #EFE6D8)', color: 'var(--lb-doux, #8C5A40)', display: 'grid', placeItems: 'center', fontWeight: 700, fontSize: Math.round(taille * 0.36) }}>
        {initiales(nom)}
      </span>
    )
  return userId ? <AvecMedaille userId={userId} taille={taille}>{avatar}</AvecMedaille> : avatar
}

const panneau: React.CSSProperties = {
  position: 'fixed', bottom: 0, left: 0, right: 0, zIndex: 61, background: 'var(--lb-fond, #F7F2E8)', borderTop: '1px solid var(--lb-bord, #E8E0D0)',
  borderRadius: '20px 20px 0 0', padding: '24px 20px 32px', maxWidth: 560, margin: '0 auto',
}
const voile: React.CSSProperties = { position: 'fixed', inset: 0, zIndex: 60, background: 'rgba(0,0,0,0.6)' }
export const boutonPlein: React.CSSProperties = { flex: 1, background: 'var(--lb-accent, #C8431A)', color: '#fff', border: 'none', borderRadius: 'calc(12px * var(--lb-rayon, 1))', padding: '12px 16px', fontWeight: 700, fontSize: 'calc(14px * var(--lb-echelle, 1))', cursor: 'pointer' }
export const boutonClair: React.CSSProperties = { background: 'var(--lb-surface, #FFFFFF)', color: 'var(--lb-texte, #1A1410)', border: '1px solid var(--lb-bord, #E8E0D0)', borderRadius: 'calc(12px * var(--lb-rayon, 1))', padding: '12px 16px', fontWeight: 700, fontSize: 'calc(14px * var(--lb-echelle, 1))', cursor: 'pointer' }

export function FenetreSociale({ titre, onFermer, children }: { titre: string; onFermer: () => void; children: React.ReactNode }) {
  return (
    <>
      <div onClick={onFermer} style={voile} />
      <div role="dialog" aria-modal="true" aria-label={titre} style={panneau}>
        <h3 style={{ color: 'var(--lb-texte, #1A1410)', fontSize: 'calc(16px * var(--lb-echelle, 1))', fontWeight: 'bold', margin: '0 0 12px' }}>{titre}</h3>
        {children}
      </div>
    </>
  )
}

/** Signaler un profil, une félicitation ou une relation de suivi. */
export function SignalerSocial({ cibleType, cibleId, titre, t, onFermer }: {
  cibleType: 'profil' | 'felicitation' | 'suivi' | 'partage'; cibleId: string; titre: string; t: TextesSocial; onFermer: () => void
}) {
  const [motif, setMotif] = useState<MotifSignalementSocial | null>(null)
  const [detail, setDetail] = useState('')
  const [etat, setEtat] = useState<'saisie' | 'envoi' | 'fait' | 'erreur'>('saisie')
  const envoyer = async () => {
    if (!motif) return
    setEtat('envoi')
    const r = await fetch('/api/social/signaler', {
      method: 'POST', headers: await entetesSociaux(),
      body: JSON.stringify({ cible_type: cibleType, cible_id: cibleId, motif, detail }),
    }).catch(() => null)
    setEtat(r?.ok ? 'fait' : 'erreur')
  }
  return (
    <FenetreSociale titre={titre} onFermer={onFermer}>
      {etat === 'fait' ? (
        <>
          <p style={{ color: 'var(--lb-doux, #3D2F25)', fontSize: 'calc(14px * var(--lb-echelle, 1))', lineHeight: 1.5 }}>{t.signaler.merci}</p>
          <button type="button" onClick={onFermer} style={{ ...boutonClair, width: '100%', marginTop: 12 }}>OK</button>
        </>
      ) : (
        <>
          <div role="radiogroup" style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
            {MOTIFS_SIGNALEMENT_SOCIAL.map(m => (
              <label key={m} style={{ display: 'flex', gap: 10, alignItems: 'center', fontSize: 'calc(14px * var(--lb-echelle, 1))', color: 'var(--lb-texte, #1A1410)', cursor: 'pointer' }}>
                <input type="radio" name="motif-social" checked={motif === m} onChange={() => setMotif(m)} style={{ accentColor: '#C8431A' }} />
                {(t.signaler.motifs as Record<string, string>)[m]}
              </label>
            ))}
          </div>
          <textarea value={detail} onChange={e => setDetail(e.target.value)} maxLength={500} rows={2} placeholder={t.signaler.detail}
            style={{ width: '100%', boxSizing: 'border-box', marginTop: 12, background: 'var(--lb-surface, #FFFFFF)', border: '1px solid var(--lb-bord, #E8E0D0)', borderRadius: 'calc(10px * var(--lb-rayon, 1))', padding: '10px 12px', font: 'inherit', fontSize: 'calc(14px * var(--lb-echelle, 1))' }} />
          <p style={{ color: 'var(--lb-doux, #8C5A40)', fontSize: 'calc(12px * var(--lb-echelle, 1))', margin: '8px 0 0' }}>{t.signaler.discretion}</p>
          {etat === 'erreur' && <p style={{ color: 'var(--lb-erreur, #b42828)', fontSize: 'calc(13px * var(--lb-echelle, 1))', margin: '8px 0 0' }}>{t.membre.erreur}</p>}
          <div style={{ display: 'flex', gap: 8, marginTop: 16 }}>
            <button type="button" onClick={envoyer} disabled={!motif || etat === 'envoi'} style={{ ...boutonPlein, opacity: motif ? 1 : 0.5 }}>{t.signaler.envoyer}</button>
            <button type="button" onClick={onFermer} style={boutonClair}>{t.signaler.annuler}</button>
          </div>
        </>
      )}
    </FenetreSociale>
  )
}
