'use client'

// Anniversaire LOTBO (30 nov. 2026) : fenêtre affichée une fois, à la visite qui suit un palier
// (1, 3, 6 mois, puis chaque année). Carte partageable, invitation à contribuer si aucun événement.

import { useEffect, useState } from 'react'
import { usePathname } from 'next/navigation'
import { supabase } from '../lib/supabase'
import Icone3D from './Icone3D'
import PartagerSurAnsanm from './ansanm/PartagerSurAnsanm'
import { lancerConfettis, depuisElement } from '../lib/confettis'
import { useLangue } from '../lib/useLangue'
import { getTraductions } from '../lib/i18n'
import {
  type StatsAnniversaire, TEXTES_ANNIV, remplirA, libellePalier, dateLongue, chiffresCarte,
  lignesNonContributeur, estContributeur, initiales,
} from '../lib/textesAnniversaire'

interface Anniv { id: string; palier: string; stats: StatsAnniversaire }

const EXCLUS = ['/admin', '/anniversaire', '/login', '/inscription', '/enquete', '/auth']

export default function AnniversaireLotboGlobal() {
  const chemin = usePathname() ?? '/'
  const { langue } = useLangue()
  const [anniv, setAnniv] = useState<Anniv | null>(null)
  const [jeton, setJeton] = useState<string | null>(null)
  const [message, setMessage] = useState<string | null>(null)
  const exclu = EXCLUS.some(e => chemin.startsWith(e))

  useEffect(() => {
    if (exclu) return
    let annule = false
    const minuteur = setTimeout(async () => {
      const { data } = await supabase.auth.getSession()
      const j = data.session?.access_token
      if (!j || annule) return
      const r = await fetch('/api/anniversaire', { headers: { Authorization: `Bearer ${j}` } })
        .then(x => x.json()).catch(() => null) as { anniversaire?: Anniv | null } | null
      if (annule || !r?.anniversaire) return
      setJeton(j); setAnniv(r.anniversaire)
      setTimeout(() => lancerConfettis(), 350)
    }, 1500)
    return () => { annule = true; clearTimeout(minuteur) }
  // Une seule vérification par chargement de page (pas à chaque navigation)
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  if (!anniv || exclu) return null
  const t = TEXTES_ANNIV[langue]
  const s = anniv.stats
  const contrib = estContributeur(s)
  const url = `https://app.lotbo.app/anniversaire/${anniv.id}`
  const palier = libellePalier(anniv.palier, langue)

  const signaler = (action: 'vu' | 'partage') => {
    if (!jeton) return
    void fetch('/api/anniversaire', {
      method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${jeton}` },
      body: JSON.stringify({ id: anniv.id, action }),
    }).catch(() => {})
  }
  const fermer = () => { signaler('vu'); setAnniv(null) }

  const partager = async () => {
    signaler('partage')
    const titre = remplirA(t.pageTitre, { prenom: s.prenom, palier })
    if (typeof navigator.share === 'function') {
      try { await navigator.share({ title: titre, text: titre, url }); return } catch { return }
    }
    try { await navigator.clipboard.writeText(url); setMessage(t.copie) } catch { setMessage(url) }
  }

  const badges = (getTraductions(langue) as { profil?: { badges?: { contributeur?: Record<string, { label: string }> } } })
    .profil?.badges?.contributeur
  const libelleBadge = s.badge ? badges?.[s.badge]?.label ?? null : null
  const chiffres = chiffresCarte(s, langue, libelleBadge)

  const avatar = s.photo_url
    // eslint-disable-next-line @next/next/no-img-element
    ? <img src={s.photo_url} alt="" style={{ width: 64, height: 64, borderRadius: '50%', objectFit: 'cover', border: '3px solid var(--lb-bord, #fff)', display: 'block', margin: '0 auto 8px' }} />
    : <div style={{ width: 64, height: 64, borderRadius: '50%', border: '3px solid var(--lb-bord, #fff)', background: 'var(--lb-surface, #fff)', color: 'var(--lb-accent, #C8431A)', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 'calc(22px * var(--lb-echelle, 1))', fontWeight: 700, margin: '0 auto 8px' }}>{initiales(s.prenom)}</div>

  return (
    <div role="dialog" aria-modal="true" aria-label={t.surtitre} onClick={e => { if (e.target === e.currentTarget) fermer() }}
      style={{ position: 'fixed', inset: 0, zIndex: 2000, background: 'rgba(26,20,16,.5)', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 16 }}>
      <style>{`@keyframes anl-in{from{opacity:0;transform:translateY(14px) scale(.97)}to{opacity:1;transform:none}}@media (prefers-reduced-motion:reduce){.anl-c{animation:none!important}}`}</style>
      <div className="anl-c" style={{ background: 'var(--lb-fond, #F7F2E8)', borderRadius: 'calc(20px * var(--lb-rayon, 1))', width: '100%', maxWidth: 360, maxHeight: '92vh', overflowY: 'auto', animation: 'anl-in .45s ease-out both' }}>
        <div style={{ background: 'linear-gradient(160deg, var(--lb-accent, #C8431A) 0%, #8C3A18 100%)', padding: '22px 16px 18px', textAlign: 'center', color: '#fff', borderRadius: '20px 20px 0 0' }}>
          {avatar}
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 6, fontSize: 'calc(12px * var(--lb-echelle, 1))', letterSpacing: '.08em', opacity: 0.9 }}><Icone3D nom="gateau" taille={26} anime />{t.surtitre}</div>
          <div style={{ fontSize: 'calc(44px * var(--lb-echelle, 1))', fontWeight: 700, lineHeight: 1.05, margin: '4px 0' }}>{palier}</div>
          <div style={{ fontSize: 'calc(15px * var(--lb-echelle, 1))' }}>{remplirA(t.cestTonAnniv, { prenom: s.prenom })}</div>
        </div>
        <div style={{ padding: '14px 16px 16px' }}>
          <p style={{ fontSize: 'calc(14px * var(--lb-echelle, 1))', color: 'var(--lb-doux, #5C4A3E)', margin: '0 0 12px', textAlign: 'center', lineHeight: 1.45 }}>
            {remplirA(contrib ? t.depuis : t.merci, { date: dateLongue(s.inscrit_le, langue) })}
          </p>
          {contrib ? (
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
              {chiffres.map(c => (
                <div key={c.libelle} style={{ background: 'var(--lb-surface, #fff)', borderRadius: 'calc(12px * var(--lb-rayon, 1))', padding: '10px 8px', textAlign: 'center' }}>
                  <b style={{ fontSize: 'calc(20px * var(--lb-echelle, 1))', color: 'var(--lb-accent, #C8431A)', display: 'block' }}>{c.valeur}</b>
                  <span style={{ fontSize: 'calc(12px * var(--lb-echelle, 1))', color: 'var(--lb-doux, #8C5A40)' }}>{c.libelle}</span>
                </div>
              ))}
            </div>
          ) : (
            <>
              <p style={{ fontSize: 'calc(13px * var(--lb-echelle, 1))', color: 'var(--lb-doux, #8C5A40)', margin: '0 0 12px', textAlign: 'center' }}>
                {lignesNonContributeur(s, langue).slice(0, -1).join(' · ')}
              </p>
              <div style={{ background: 'var(--lb-surface, #fff)', border: '1px dashed #E8865F', borderRadius: 'calc(14px * var(--lb-rayon, 1))', padding: 14, textAlign: 'center' }}>
                <p style={{ fontSize: 'calc(14px * var(--lb-echelle, 1))', fontWeight: 700, color: 'var(--lb-texte, #1A1410)', margin: '0 0 4px' }}>{t.invitationTitre}</p>
                <p style={{ fontSize: 'calc(13px * var(--lb-echelle, 1))', color: 'var(--lb-doux, #5C4A3E)', margin: '0 0 12px', lineHeight: 1.45 }}>{t.invitationTexte}</p>
                <a href="/ajouter?utm_source=anniversaire" onClick={() => signaler('vu')} className="l-btn" style={{ padding: '9px 16px', fontSize: 'calc(13px * var(--lb-echelle, 1))' }}>
                  <Icone3D nom="scan" taille={20} />{t.invitationBouton}</a>
              </div>
            </>
          )}
          <div style={{ display: 'flex', gap: 8, marginTop: 14 }}>
            <button type="button" onClick={e => { lancerConfettis({ ...depuisElement(e.currentTarget), nombre: 28 }); void partager() }}
              className={contrib ? 'l-btn' : 'l-btn-clair'} style={{ flex: 1, padding: 10, ...(contrib ? {} : { color: 'var(--lb-accent, #C8431A)' }) }}>{t.partager}</button>
            <button type="button" onClick={fermer}
              style={{ flex: 'none', background: 'transparent', color: 'var(--lb-doux, #5C4A3E)', border: '1px solid var(--lb-bord, #D9C9B0)', borderRadius: 999, padding: '10px 14px', fontSize: 'calc(14px * var(--lb-echelle, 1))', cursor: 'pointer' }}>{t.plusTard}</button>
          </div>
          <a href={`/anniversaire/${anniv.id}/image?format=story&telecharger=1`} onClick={() => signaler('partage')}
            style={{ display: 'block', textAlign: 'center', marginTop: 10, fontSize: 'calc(13px * var(--lb-echelle, 1))', color: 'var(--lb-accent, #C8431A)', fontWeight: 700, textDecoration: 'none' }}>⬇ {t.telecharger}</a>
          {message && <p style={{ fontSize: 'calc(12px * var(--lb-echelle, 1))', color: 'var(--lb-doux, #8C5A40)', textAlign: 'center', margin: '8px 0 0', wordBreak: 'break-all' }}>{message}</p>}
          {/* Partager sur Ansanm (19 déc. 2026) : « Tout Ansanm » proposé d'abord pour un palier */}
          <div style={{ marginTop: 14 }}><PartagerSurAnsanm type="palier" anniversaireId={anniv.id} theme="blanc" /></div>
        </div>
      </div>
    </div>
  )
}
