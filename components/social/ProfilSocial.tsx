'use client'

// Profil › Paramètres (n° 16) : abonnés, abonnements et félicitations reçues, réglages de confidentialité
// sociaux et membres bloqués. Invisible tant que l'interrupteur « social_leger » est fermé (sauf admin).

import { useCallback, useEffect, useState } from 'react'
import Link from 'next/link'
import type { MonSocial } from '../../lib/social'
import { AvatarMembre, SignalerSocial, boutonClair, boutonPlein, entetesSociaux, remplirTexte, type TextesSocial } from './OutilsSociaux'
import RecadrageCouverture, { type TextesRecadrage } from '../RecadrageCouverture'
import { IconeSociale } from './IconesSociales'
import { Icone } from '../IconesEvenement'
import { cssUrl } from '../../lib/cssUrl'

type Liste = 'abonnes' | 'abonnements' | 'felicitations'

export default function ProfilSocial({ t, locale, userId, recadrage }: { t: TextesSocial; locale: string; userId: string | undefined; recadrage: TextesRecadrage }) {
  const [donnees, setDonnees] = useState<MonSocial | null>(null)
  const [liste, setListe] = useState<Liste>('abonnes')
  const [signaler, setSignaler] = useState<{ id: string; nom: string } | null>(null)
  const [erreur, setErreur] = useState(false)
  const [edition, setEdition] = useState<string | null>(null)        // nom de profil en cours de saisie
  const [erreurAdresse, setErreurAdresse] = useState('')
  const [copie, setCopie] = useState(false)
  const [aRecadrer, setARecadrer] = useState<File | null>(null)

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
  const dateLongue = (iso: string) => new Date(iso).toLocaleDateString(locale, { day: 'numeric', month: 'long', year: 'numeric' })
  const adresse = donnees.pseudo ? `app.lotbo.app/membre/${donnees.pseudo}` : ''
  const copier = async () => {
    if (!donnees.pseudo) return
    await navigator.clipboard?.writeText(`https://app.lotbo.app/membre/${donnees.pseudo}`).catch(() => {})
    setCopie(true); setTimeout(() => setCopie(false), 2000)
  }
  const enregistrerAdresse = async () => {
    if (edition === null) return
    setErreurAdresse('')
    const r = await fetch('/api/social/pseudo', { method: 'POST', headers: await entetesSociaux(), body: JSON.stringify({ pseudo: edition }) }).catch(() => null)
    const d = r ? await r.json().catch(() => ({})) as { error?: string; pseudo_modifiable_le?: string } : { error: 'RESEAU' }
    if (r?.ok) { setEdition(null); void charger(); return }
    const e = (tp.erreursAdresse as Record<string, string>)[d.error ?? ''] ?? t.membre.erreur
    setErreurAdresse(remplirTexte(e, { date: d.pseudo_modifiable_le ? dateLongue(d.pseudo_modifiable_le) : '' }))
  }
  const envoyerCouverture = async (image: Blob) => {
    const h = await entetesSociaux()
    const r = await fetch('/api/social/couverture', { method: 'POST', headers: { ...h, 'Content-Type': image.type || 'image/webp' }, body: image }).catch(() => null)
    if (!r?.ok) throw new Error('envoi')
    setARecadrer(null)
    void charger()
  }

  const carte: React.CSSProperties = { background: 'var(--lb-surface, #FFFFFF)', borderRadius: 'calc(16px * var(--lb-rayon, 1))', padding: 20, border: '1px solid var(--lb-bord, #E8E0D0)' }
  const onglet = (actif: boolean): React.CSSProperties => ({
    flex: 1, border: 'none', borderBottom: `2px solid ${actif ? 'var(--lb-accent, #C8431A)' : 'transparent'}`, background: 'none', padding: '8px 4px',
    fontSize: 'calc(13px * var(--lb-echelle, 1))', fontWeight: 700, color: actif ? 'var(--lb-accent, #C8431A)' : 'var(--lb-doux, #8C5A40)', cursor: 'pointer',
  })
  const lien: React.CSSProperties = { background: 'none', border: 'none', padding: 0, fontSize: 'calc(12px * var(--lb-echelle, 1))', color: 'var(--lb-doux, #8C5A40)', textDecoration: 'underline', cursor: 'pointer' }
  const ligne = (cle: string, id: string, nom: string, photo: string | null, sous: string, actions?: React.ReactNode) => (
    <div key={cle} style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '8px 0', borderTop: '1px solid var(--lb-bord, #F0E8DA)' }}>
      <AvatarMembre nom={nom || '?'} photo={photo} taille={34} />
      <div style={{ flex: 1, minWidth: 0 }}>
        <Link href={`/membre/${id}`} style={{ fontSize: 'calc(13px * var(--lb-echelle, 1))', fontWeight: 700, color: 'var(--lb-texte, #1A1410)', textDecoration: 'none' }}>{nom || '—'}</Link>
        <div style={{ fontSize: 'calc(11px * var(--lb-echelle, 1))', color: 'var(--lb-doux, #8C5A40)' }}>{sous}</div>
      </div>
      {actions}
    </div>
  )
  const interrupteur = (cle: keyof MonSocial['reglages'], titre: string, aide: string) => (
    <label style={{ display: 'flex', alignItems: 'flex-start', gap: 10, cursor: 'pointer' }}>
      <input type="checkbox" checked={donnees.reglages[cle]} onChange={e => regler(cle, e.target.checked)}
        style={{ marginTop: 2, accentColor: '#C8431A', width: 16, height: 16, flexShrink: 0 }} />
      <span style={{ fontSize: 'calc(13px * var(--lb-echelle, 1))', color: 'var(--lb-texte, #1A1410)', lineHeight: 1.5 }}>{titre}<br /><span style={{ fontSize: 'calc(12px * var(--lb-echelle, 1))', color: 'var(--lb-doux, #8C5A40)' }}>{aide}</span></span>
    </label>
  )

  return (
    <>
      <div style={carte}>
        <h3 style={{ fontSize: 'calc(14px * var(--lb-echelle, 1))', fontWeight: 'bold', color: 'var(--lb-texte, #1A1410)', margin: '0 0 10px', display: 'flex', gap: 8, alignItems: 'center' }}>
          <IconeSociale nom="lien" taille={18} style={{ color: 'var(--lb-accent, #C8431A)' }} />{tp.adresseTitre}
        </h3>
        <div style={{ display: 'flex', alignItems: 'center', border: '1px solid var(--lb-bord, #E8E0D0)', borderRadius: 'calc(10px * var(--lb-rayon, 1))', overflow: 'hidden', fontSize: 'calc(14px * var(--lb-echelle, 1))' }}>
          <span style={{ background: 'var(--lb-puce, #F3ECE0)', color: 'var(--lb-doux, #8C5A40)', padding: '10px 8px 10px 10px', whiteSpace: 'nowrap' }}>app.lotbo.app/membre/</span>
          {edition === null
            ? <b style={{ padding: 10, fontWeight: 600, overflow: 'hidden', textOverflow: 'ellipsis' }}>{donnees.pseudo ?? '…'}</b>
            : <input value={edition} onChange={e => setEdition(e.target.value.toLowerCase())} maxLength={30} autoFocus aria-label={tp.adresseTitre}
                style={{ flex: 1, minWidth: 0, border: 'none', padding: 10, font: 'inherit', fontSize: 'calc(14px * var(--lb-echelle, 1))', outline: 'none' }} />}
        </div>
        <p style={{ fontSize: 'calc(12px * var(--lb-echelle, 1))', color: 'var(--lb-doux, #8C5A40)', margin: '6px 0 0', lineHeight: 1.5 }}>
          {tp.adresseAide} {donnees.pseudo_modifiable_le ? remplirTexte(tp.adresseProchain, { date: dateLongue(donnees.pseudo_modifiable_le) }) : tp.adresseMaintenant}
        </p>
        {erreurAdresse && <p role="alert" style={{ color: 'var(--lb-erreur, #b42828)', fontSize: 'calc(13px * var(--lb-echelle, 1))', margin: '6px 0 0' }}>{erreurAdresse}</p>}
        <div style={{ display: 'flex', gap: 8, marginTop: 12 }}>
          {edition === null ? <>
            <button type="button" onClick={copier} disabled={!adresse} style={{ ...boutonClair, flex: 1, padding: '10px 12px', fontSize: 'calc(13px * var(--lb-echelle, 1))' }}>{copie ? tp.copie : tp.copier}</button>
            <button type="button" onClick={() => { setEdition(donnees.pseudo ?? ''); setErreurAdresse('') }} disabled={!!donnees.pseudo_modifiable_le}
              style={{ ...boutonPlein, padding: '10px 12px', fontSize: 'calc(13px * var(--lb-echelle, 1))', opacity: donnees.pseudo_modifiable_le ? 0.5 : 1 }}>{tp.modifier}</button>
          </> : <>
            <button type="button" onClick={() => { setEdition(null); setErreurAdresse('') }} style={{ ...boutonClair, flex: 1, padding: '10px 12px', fontSize: 'calc(13px * var(--lb-echelle, 1))' }}>{tp.annuler}</button>
            <button type="button" onClick={enregistrerAdresse} style={{ ...boutonPlein, padding: '10px 12px', fontSize: 'calc(13px * var(--lb-echelle, 1))' }}>{tp.enregistrer}</button>
          </>}
        </div>
      </div>

      <div style={carte}>
        <h3 style={{ fontSize: 'calc(14px * var(--lb-echelle, 1))', fontWeight: 'bold', color: 'var(--lb-texte, #1A1410)', margin: '0 0 10px', display: 'flex', gap: 8, alignItems: 'center' }}>
          <IconeSociale nom="photo" taille={18} style={{ color: 'var(--lb-accent, #C8431A)' }} />{tp.couvertureTitre}
        </h3>
        <div style={{ height: 90, borderRadius: 'calc(12px * var(--lb-rayon, 1))', position: 'relative', overflow: 'hidden',
          background: donnees.couverture_url ? `center / cover no-repeat ${cssUrl(donnees.couverture_url)}` : 'linear-gradient(135deg, #1A1410 0%, #5A2410 55%, #C8431A 100%)' }}>
          <label style={{ position: 'absolute', right: 8, bottom: 8, background: 'rgba(26,20,16,.75)', color: '#fff', fontSize: 'calc(12px * var(--lb-echelle, 1))', fontWeight: 700, padding: '6px 12px', borderRadius: 999, cursor: 'pointer' }}>
            {donnees.couverture_url ? tp.couvertureChanger : tp.couvertureAjouter}
            <input type="file" accept="image/jpeg,image/png,image/webp" style={{ display: 'none' }}
              onChange={e => { const f = e.target.files?.[0]; if (f) setARecadrer(f); e.target.value = '' }} />
          </label>
        </div>
        <p style={{ fontSize: 'calc(12px * var(--lb-echelle, 1))', color: 'var(--lb-doux, #8C5A40)', margin: '6px 0 0', lineHeight: 1.5 }}>{tp.couvertureAide}</p>
        {donnees.couverture_url && (
          <button type="button" style={{ ...lien, marginTop: 6 }} onClick={() => appeler('/api/social/couverture', 'DELETE')}>{tp.couvertureRetirer}</button>
        )}
      </div>

      <div id="social" style={carte}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', gap: 8, marginBottom: 8 }}>
          <h3 style={{ fontSize: 'calc(14px * var(--lb-echelle, 1))', fontWeight: 'bold', color: 'var(--lb-texte, #1A1410)', margin: 0 }}>{tp.titre}</h3>
          {userId && <Link href={`/membre/${userId}`} style={{ fontSize: 'calc(12px * var(--lb-echelle, 1))', color: 'var(--lb-accent, #C8431A)', fontWeight: 700, textDecoration: 'none' }}>{tp.voirMaPage}</Link>}
        </div>
        <div role="tablist" style={{ display: 'flex', borderBottom: '1px solid var(--lb-bord, #F0E8DA)', marginBottom: 4 }}>
          <button type="button" role="tab" aria-selected={liste === 'abonnes'} onClick={() => setListe('abonnes')} style={onglet(liste === 'abonnes')}>{tp.abonnes} {donnees.abonnes.length}</button>
          <button type="button" role="tab" aria-selected={liste === 'abonnements'} onClick={() => setListe('abonnements')} style={onglet(liste === 'abonnements')}>{tp.abonnements} {donnees.abonnements.length}</button>
          <button type="button" role="tab" aria-selected={liste === 'felicitations'} onClick={() => setListe('felicitations')} style={onglet(liste === 'felicitations')} aria-label={`${tp.felicitations} ${donnees.felicitations.length}`}><Icone nom="etincelle" taille={15} /> {donnees.felicitations.length}</button>
        </div>
        {liste === 'abonnes' && (donnees.abonnes.length ? donnees.abonnes.map(a => ligne(a.id, a.id, a.nom, a.photo_url, date(a.depuis))) : <p style={{ fontSize: 'calc(13px * var(--lb-echelle, 1))', color: 'var(--lb-doux, #8C5A40)' }}>{tp.aucun}</p>)}
        {liste === 'abonnements' && (donnees.abonnements.length ? donnees.abonnements.map(a => ligne(a.id, a.id, a.nom, a.photo_url, date(a.depuis))) : <p style={{ fontSize: 'calc(13px * var(--lb-echelle, 1))', color: 'var(--lb-doux, #8C5A40)' }}>{tp.aucun}</p>)}
        {liste === 'felicitations' && (donnees.felicitations.length ? donnees.felicitations.map(f => ligne(f.felicitation_id, f.id, f.nom, f.photo_url, `${date(f.le)}`,
          <span style={{ display: 'flex', gap: 10, flex: 'none' }}>
            <button type="button" style={lien} onClick={() => appeler(`/api/social/felicitations/${f.felicitation_id}`, 'DELETE')}>{tp.supprimer}</button>
            <button type="button" style={{ ...lien, color: 'var(--lb-erreur, #b42828)' }} onClick={() => setSignaler({ id: f.felicitation_id, nom: f.nom })}>⚑ {tp.signaler}</button>
          </span>)) : <p style={{ fontSize: 'calc(13px * var(--lb-echelle, 1))', color: 'var(--lb-doux, #8C5A40)' }}>{tp.aucun}</p>)}
      </div>

      <div style={carte}>
        <h3 style={{ fontSize: 'calc(14px * var(--lb-echelle, 1))', fontWeight: 'bold', color: 'var(--lb-texte, #1A1410)', margin: '0 0 12px' }}>{tp.reglagesTitre}</h3>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          {interrupteur('autoriser_abonnes', tp.autoriserAbonnes, tp.autoriserAbonnesAide)}
          {interrupteur('montrer_participations', tp.montrerParticipations, tp.montrerParticipationsAide)}
          {interrupteur('profil_prive', tp.profilPrive, tp.profilPriveAide)}
        </div>
        <h4 style={{ fontSize: 'calc(13px * var(--lb-echelle, 1))', color: 'var(--lb-texte, #1A1410)', margin: '18px 0 4px' }}>{remplirTexte(tp.bloques, { n: donnees.bloques.length })}</h4>
        <p style={{ fontSize: 'calc(12px * var(--lb-echelle, 1))', color: 'var(--lb-doux, #8C5A40)', margin: '0 0 4px' }}>{tp.bloquesAide}</p>
        {donnees.bloques.map(b => ligne(b.id, b.id, b.nom, b.photo_url, date(b.depuis),
          <button type="button" style={lien} onClick={() => appeler(`/api/membre/${b.id}/bloquer`, 'DELETE')}>{tp.debloquer}</button>))}
        {erreur && <p style={{ color: 'var(--lb-erreur, #b42828)', fontSize: 'calc(13px * var(--lb-echelle, 1))', margin: '8px 0 0' }}>{t.membre.erreur}</p>}
      </div>

      {aRecadrer && <RecadrageCouverture source={aRecadrer} t={recadrage} onAnnuler={() => setARecadrer(null)} onEnregistrer={envoyerCouverture} />}
      {signaler && (
        <SignalerSocial cibleType="felicitation" cibleId={signaler.id} titre={remplirTexte(t.signaler.titreFelicitation, { nom: signaler.nom || '—' })} t={t} onFermer={() => setSignaler(null)} />
      )}
    </>
  )
}
