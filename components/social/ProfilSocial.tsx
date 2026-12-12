'use client'

// Profil › Paramètres (n° 16) : abonnés, abonnements et félicitations reçues, réglages de confidentialité
// sociaux et membres bloqués. Invisible tant que l'interrupteur « social_leger » est fermé (sauf admin).

import { useCallback, useEffect, useState } from 'react'
import Link from 'next/link'
import type { MonSocial } from '../../lib/social'
import { AvatarMembre, SignalerSocial, entetesSociaux, remplirTexte, type TextesSocial } from './OutilsSociaux'

type Liste = 'abonnes' | 'abonnements' | 'felicitations'

export default function ProfilSocial({ t, locale, userId }: { t: TextesSocial; locale: string; userId: string | undefined }) {
  const [donnees, setDonnees] = useState<MonSocial | null>(null)
  const [liste, setListe] = useState<Liste>('abonnes')
  const [signaler, setSignaler] = useState<{ id: string; nom: string } | null>(null)
  const [erreur, setErreur] = useState(false)

  const charger = useCallback(async () => {
    const r = await fetch('/api/social/moi', { headers: await entetesSociaux() }).catch(() => null)
    setDonnees(r?.ok ? await r.json() as MonSocial : null)
  }, [])

  useEffect(() => {
    if (!userId) return
    const minuterie = setTimeout(() => { void charger() }, 0)
    return () => clearTimeout(minuterie)
  }, [charger, userId])

  if (!donnees?.visible) return null
  const tp = t.profil

  const appeler = async (url: string, methode: 'PATCH' | 'DELETE', corps?: unknown) => {
    setErreur(false)
    const r = await fetch(url, { method: methode, headers: await entetesSociaux(), body: corps ? JSON.stringify(corps) : undefined }).catch(() => null)
    if (!r?.ok) setErreur(true)
    void charger()
  }
  const regler = (cle: keyof MonSocial['reglages'], valeur: boolean) => {
    if (cle === 'autoriser_abonnes' && !valeur && donnees.abonnes.length > 0
      && !window.confirm(remplirTexte(tp.confirmerRetrait, { n: donnees.abonnes.length }))) return
    setDonnees({ ...donnees, reglages: { ...donnees.reglages, [cle]: valeur } })
    void appeler('/api/social/moi', 'PATCH', { [cle]: valeur })
  }
  const date = (iso: string) => new Date(iso).toLocaleDateString(locale, { day: 'numeric', month: 'short' })

  const carte: React.CSSProperties = { background: 'white', borderRadius: 16, padding: 20, border: '1px solid #E8E0D0' }
  const onglet = (actif: boolean): React.CSSProperties => ({
    flex: 1, border: 'none', borderBottom: `2px solid ${actif ? '#C8431A' : 'transparent'}`, background: 'none', padding: '8px 4px',
    fontSize: 13, fontWeight: 700, color: actif ? '#C8431A' : '#8C5A40', cursor: 'pointer',
  })
  const lien: React.CSSProperties = { background: 'none', border: 'none', padding: 0, fontSize: 12, color: '#8C5A40', textDecoration: 'underline', cursor: 'pointer' }
  const ligne = (cle: string, id: string, nom: string, photo: string | null, sous: string, actions?: React.ReactNode) => (
    <div key={cle} style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '8px 0', borderTop: '1px solid #F0E8DA' }}>
      <AvatarMembre nom={nom || '?'} photo={photo} taille={34} />
      <div style={{ flex: 1, minWidth: 0 }}>
        <Link href={`/membre/${id}`} style={{ fontSize: 13, fontWeight: 700, color: '#1A1410', textDecoration: 'none' }}>{nom || '—'}</Link>
        <div style={{ fontSize: 11, color: '#8C5A40' }}>{sous}</div>
      </div>
      {actions}
    </div>
  )
  const interrupteur = (cle: keyof MonSocial['reglages'], titre: string, aide: string) => (
    <label style={{ display: 'flex', alignItems: 'flex-start', gap: 10, cursor: 'pointer' }}>
      <input type="checkbox" checked={donnees.reglages[cle]} onChange={e => regler(cle, e.target.checked)}
        style={{ marginTop: 2, accentColor: '#C8431A', width: 16, height: 16, flexShrink: 0 }} />
      <span style={{ fontSize: 13, color: '#1A1410', lineHeight: 1.5 }}>{titre}<br /><span style={{ fontSize: 12, color: '#8C5A40' }}>{aide}</span></span>
    </label>
  )

  return (
    <>
      <div id="social" style={carte}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', gap: 8, marginBottom: 8 }}>
          <h3 style={{ fontSize: 14, fontWeight: 'bold', color: '#1A1410', margin: 0 }}>{tp.titre}</h3>
          {userId && <Link href={`/membre/${userId}`} style={{ fontSize: 12, color: '#C8431A', fontWeight: 700, textDecoration: 'none' }}>{tp.voirMaPage}</Link>}
        </div>
        <div role="tablist" style={{ display: 'flex', borderBottom: '1px solid #F0E8DA', marginBottom: 4 }}>
          <button type="button" role="tab" aria-selected={liste === 'abonnes'} onClick={() => setListe('abonnes')} style={onglet(liste === 'abonnes')}>{tp.abonnes} {donnees.abonnes.length}</button>
          <button type="button" role="tab" aria-selected={liste === 'abonnements'} onClick={() => setListe('abonnements')} style={onglet(liste === 'abonnements')}>{tp.abonnements} {donnees.abonnements.length}</button>
          <button type="button" role="tab" aria-selected={liste === 'felicitations'} onClick={() => setListe('felicitations')} style={onglet(liste === 'felicitations')}>{tp.felicitations} {donnees.felicitations.length}</button>
        </div>
        {liste === 'abonnes' && (donnees.abonnes.length ? donnees.abonnes.map(a => ligne(a.id, a.id, a.nom, a.photo_url, date(a.depuis))) : <p style={{ fontSize: 13, color: '#8C5A40' }}>{tp.aucun}</p>)}
        {liste === 'abonnements' && (donnees.abonnements.length ? donnees.abonnements.map(a => ligne(a.id, a.id, a.nom, a.photo_url, date(a.depuis))) : <p style={{ fontSize: 13, color: '#8C5A40' }}>{tp.aucun}</p>)}
        {liste === 'felicitations' && (donnees.felicitations.length ? donnees.felicitations.map(f => ligne(f.felicitation_id, f.id, f.nom, f.photo_url, `👏 ${date(f.le)}`,
          <span style={{ display: 'flex', gap: 10, flex: 'none' }}>
            <button type="button" style={lien} onClick={() => appeler(`/api/social/felicitations/${f.felicitation_id}`, 'DELETE')}>{tp.supprimer}</button>
            <button type="button" style={{ ...lien, color: '#b42828' }} onClick={() => setSignaler({ id: f.felicitation_id, nom: f.nom })}>⚑ {tp.signaler}</button>
          </span>)) : <p style={{ fontSize: 13, color: '#8C5A40' }}>{tp.aucun}</p>)}
      </div>

      <div style={carte}>
        <h3 style={{ fontSize: 14, fontWeight: 'bold', color: '#1A1410', margin: '0 0 12px' }}>{tp.reglagesTitre}</h3>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          {interrupteur('autoriser_abonnes', tp.autoriserAbonnes, tp.autoriserAbonnesAide)}
          {interrupteur('montrer_participations', tp.montrerParticipations, tp.montrerParticipationsAide)}
          {interrupteur('profil_prive', tp.profilPrive, tp.profilPriveAide)}
        </div>
        <h4 style={{ fontSize: 13, color: '#1A1410', margin: '18px 0 4px' }}>{remplirTexte(tp.bloques, { n: donnees.bloques.length })}</h4>
        <p style={{ fontSize: 12, color: '#8C5A40', margin: '0 0 4px' }}>{tp.bloquesAide}</p>
        {donnees.bloques.map(b => ligne(b.id, b.id, b.nom, b.photo_url, date(b.depuis),
          <button type="button" style={lien} onClick={() => appeler(`/api/membre/${b.id}/bloquer`, 'DELETE')}>{tp.debloquer}</button>))}
        {erreur && <p style={{ color: '#b42828', fontSize: 13, margin: '8px 0 0' }}>{t.membre.erreur}</p>}
      </div>

      {signaler && (
        <SignalerSocial cibleType="felicitation" cibleId={signaler.id} titre={remplirTexte(t.signaler.titreFelicitation, { nom: signaler.nom || '—' })} t={t} onFermer={() => setSignaler(null)} />
      )}
    </>
  )
}
