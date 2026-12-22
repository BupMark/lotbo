'use client'

// Page publique d'un membre (n° 16 ; nouveau design du 12 déc. 2026, inspiré de la proposition du fondateur,
// aux couleurs LOTBO). Adresse lisible /membre/<nom-de-profil> ; l'ancien lien /membre/<uuid> reste valable
// et affiche la nouvelle adresse. Couverture, avatar dans un anneau doré, badge, cartes de chiffres,
// contributions avec l'image des événements (Publiés · Sera là · A été à). Charte de mouvement appliquée
// (dévoilement de la couverture, titre mot par mot, compteurs, apparition progressive).
// Derrière l'interrupteur « social_leger » : fermé, le visiteur est renvoyé vers son propre profil.

import { useCallback, useEffect, useState } from 'react'
import Link from 'next/link'
import { useParams, useRouter } from 'next/navigation'
import { useLangue } from '../../../lib/useLangue'
import { getTraductions } from '../../../lib/i18n'
import CocheVerifie from '../../../components/social/CocheVerifie'
import { supabase } from '../../../lib/supabase'
import RecadrageCouverture from '../../../components/RecadrageCouverture'
import { BADGES_CONTRIBUTEUR, BADGES_ORGANISATEUR } from '../../../lib/badges'
import { NOM_PALIER, estPalierSupporteur } from '../../../lib/supporteurs'
import { CarteSupporteur, MedailleSupporteur } from '../../../components/social/CarteSupporteur'
import { segmentEvenement } from '../../../lib/lienEvenement'
import { getEventImage } from '../../../lib/fallbackImages'
import { cssUrl } from '../../../lib/cssUrl'
import type { BadgeMembre, EvenementMembre, PageMembre } from '../../../lib/social'
import { jourEvenement } from '../../../lib/dateEvenement'
import CompteurAnime from '../../../components/CompteurAnime'
import { Couverture, TitreAnime } from '../../../components/mouvement/Couverture'
import { IconeSociale } from '../../../components/social/IconesSociales'
import {
  AvatarMembre, FenetreSociale, SignalerSocial, boutonClair, boutonPlein, entetesSociaux, remplirTexte,
} from '../../../components/social/OutilsSociaux'

type Onglet = 'publies' | 'a_venir' | 'passees'
const APERCU = 5

const STYLES = `
.mb-page { min-height: 100dvh; background: var(--lb-fond, #F7F2E8); color: var(--lb-texte, #1A1410); }
.mb-barre { background: #1A1410; color: #F7F2E8; display: flex; align-items: center; gap: 8px; padding: 12px 14px; }
.mb-barre button { background: none; border: none; color: #F7F2E8; cursor: pointer; padding: 4px; display: grid; place-items: center; border-radius: calc(8px * var(--lb-rayon, 1)); }
.mb-corps { max-width: 1080px; margin: 0 auto; padding-bottom: 110px; }
.mb-couv { height: 150px; }
.mb-plus { position: absolute; top: 12px; right: 12px; width: 40px; height: 40px; border-radius: 50%; border: none; background: rgba(26,20,16,.72); color: #fff; display: grid; place-items: center; cursor: pointer; }
.mb-tete { position: relative; z-index: 2; margin-top: -46px; padding: 0 16px 14px; display: flex; flex-direction: column; gap: 12px; }
.mb-avatar { width: 92px; height: 92px; border-radius: 50%; padding: 4px; background: linear-gradient(140deg, #E9C85A, #D4A820 45%, var(--lb-accent, #C8431A)); box-shadow: 0 6px 16px rgba(26,20,16,.25); }
.mb-couv-btn { position: absolute; right: 12px; bottom: 12px; display: inline-flex; align-items: center; gap: 6px; background: rgba(26,20,16,.72); color: #F7F2E8; border-radius: 999px; padding: 8px 13px; font-size: calc(12.5px * var(--lb-echelle, 1)); font-weight: 700; cursor: pointer; backdrop-filter: blur(4px); transition: background .15s; }
.mb-couv-btn:hover { background: rgba(26,20,16,.88); }
.mb-av-zone { position: relative; flex: none; width: fit-content; align-self: flex-start; }
.mb-av-btn { position: absolute; right: -2px; bottom: 0; width: 34px; height: 34px; border-radius: 50%; background: var(--lb-accent, #C8431A); color: #fff; border: 3px solid var(--lb-bord, #F7F2E8); display: flex; align-items: center; justify-content: center; cursor: pointer; box-shadow: 0 3px 8px rgba(26,20,16,.25); transition: transform .15s; }
.mb-av-btn:hover { transform: scale(1.08); }
.mb-tourne { width: 14px; height: 14px; border-radius: 50%; border: 2px solid rgba(255,255,255,.4); border-top-color: #fff; display: inline-block; animation: mb-tourne .8s linear infinite; }
@keyframes mb-tourne { to { transform: rotate(360deg); } }
.mb-avatar > * { width: 100% !important; height: 100% !important; border: 3px solid var(--lb-bord, #F7F2E8); box-sizing: border-box; }
.mb-nom { font-size: calc(24px * var(--lb-echelle, 1)); font-weight: 800; margin: 0; line-height: 1.15; }
.mb-meta { color: var(--lb-doux, #8C5A40); font-size: calc(13px * var(--lb-echelle, 1)); margin: 4px 0 0; display: flex; gap: 5px; align-items: center; flex-wrap: wrap; }
.mb-pastilles { display: flex; flex-wrap: wrap; gap: 8px; margin-top: 10px; }
.mb-pastilles .mb-badge { margin-top: 0; }
.mb-badge.mb-supporteur { background: color-mix(in srgb, var(--lb-accent, #C8431A) 12%, transparent); color: var(--lb-accent, #C8431A); box-shadow: none; }
.mb-badge.mb-enqueteur { background: rgba(139,69,19,.12); color: var(--lb-brun, #8B4513); box-shadow: none; }
.mb-badge { display: inline-flex; align-items: center; gap: 6px; margin-top: 10px; background: linear-gradient(135deg, #F3D774, #D4A820); color: #3A2A05; font-weight: 800; font-size: calc(13px * var(--lb-echelle, 1)); border-radius: 999px; padding: 6px 14px 6px 10px; box-shadow: 0 3px 10px rgba(212,168,32,.35); }
.mb-actions { display: flex; gap: 8px; }
.mb-actions button, .mb-actions a { display: inline-flex; align-items: center; justify-content: center; gap: 6px; }
.mb-suivi { background: #1A1410 !important; color: #F7F2E8 !important; border-color: #1A1410 !important; }
.mb-toast { margin: 0 16px 14px; background: #1A1410; color: #F7F2E8; border-radius: calc(12px * var(--lb-rayon, 1)); padding: 10px 12px; font-size: calc(13px * var(--lb-echelle, 1)); display: flex; gap: 8px; align-items: center; }
.mb-chiffres { display: grid; grid-template-columns: repeat(var(--mb-col, 3), 1fr); gap: 8px; padding: 0 16px 14px; }
.mb-chiffre { background: var(--lb-surface, #fff); border: 1px solid var(--lb-bord, #E8E0D0); border-radius: calc(16px * var(--lb-rayon, 1)); padding: 12px 8px; text-align: center; color: var(--lb-accent, #C8431A); transition: transform var(--mvt-moyenne) var(--mvt-courbe), box-shadow var(--mvt-moyenne) var(--mvt-courbe); }
.mb-chiffre:hover { transform: translateY(-2px); box-shadow: 0 6px 16px rgba(26,20,16,.08); }
.mb-chiffre b { display: block; font-size: calc(20px * var(--lb-echelle, 1)); color: var(--lb-texte, #1A1410); margin-top: 4px; }
.mb-chiffre small { color: var(--lb-doux, #8C5A40); font-size: calc(11.5px * var(--lb-echelle, 1)); }
.mb-chiffre.or { background: linear-gradient(160deg, var(--lb-puce, #FFF7DD), var(--lb-puce, #FAF0D2)); border-color: var(--lb-bord, #EBD48A); color: #9A7410; }
.mb-chiffre.or b { font-size: calc(13px * var(--lb-echelle, 1)); color: #9A7410; }
.mb-section { margin: 0 16px 14px; background: var(--lb-surface, #fff); border: 1px solid var(--lb-bord, #E8E0D0); border-radius: calc(18px * var(--lb-rayon, 1)); overflow: hidden; }
.mb-section h2 { margin: 0; padding: 12px 14px; font-size: calc(15px * var(--lb-echelle, 1)); display: flex; gap: 8px; align-items: center; background: #1A1410; color: #F7F2E8; }
.mb-section h2 button { margin-left: auto; background: none; border: none; color: #F3C3A9; font-size: calc(12px * var(--lb-echelle, 1)); font-weight: 600; cursor: pointer; display: inline-flex; align-items: center; gap: 2px; }
.mb-onglets { display: flex; gap: 6px; padding: 10px 12px 4px; flex-wrap: wrap; }
.mb-onglets button { font-size: calc(12px * var(--lb-echelle, 1)); font-weight: 700; padding: 6px 12px; border-radius: 999px; border: none; background: var(--lb-puce, #F3ECE0); color: var(--lb-doux, #8C5A40); cursor: pointer; }
.mb-onglets button[aria-selected="true"] { background: var(--lb-accent, #C8431A); color: #fff; }
.mb-ev { display: flex; gap: 10px; align-items: center; padding: 10px 12px; border-top: 1px solid var(--lb-bord, #F0E8DA); text-decoration: none; color: inherit; transition: background-color var(--mvt-rapide) var(--mvt-courbe); }
.mb-ev:first-child { border-top: none; }
.mb-ev:hover { background: var(--lb-puce, #FBF8F2); }
.mb-ev:hover .mb-chev { transform: translateX(3px); }
.mb-vign { width: 64px; height: 52px; border-radius: calc(10px * var(--lb-rayon, 1)); object-fit: cover; flex: none; background: var(--lb-puce, #FAF0D2); display: grid; place-items: center; color: #9A7410; }
.mb-tag { display: inline-block; font-size: calc(10.5px * var(--lb-echelle, 1)); font-weight: 800; padding: 2px 8px; border-radius: 999px; background: color-mix(in srgb, var(--lb-accent, #C8431A) 10%, transparent); color: var(--lb-accent, #C8431A); }
.mb-tag.badge { background: var(--lb-puce, #FAF0D2); color: #9A7410; }
.mb-tag.sombre { background: #1A1410; color: #F7F2E8; }
.mb-ev p { margin: 3px 0 0; font-size: calc(14px * var(--lb-echelle, 1)); font-weight: 700; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.mb-ev small { color: var(--lb-doux, #8C5A40); font-size: calc(12px * var(--lb-echelle, 1)); }
.mb-chev { color: var(--lb-accent, #C8431A); transition: transform var(--mvt-rapide) var(--mvt-courbe); }
.mb-vide { font-size: calc(13px * var(--lb-echelle, 1)); color: var(--lb-doux, #8C5A40); padding: 12px 14px; margin: 0; }
.mb-grille { display: block; }
@media (min-width: 900px) {
  .mb-couv { height: 240px; border-radius: 0 0 20px 20px; }
  .mb-tete { flex-direction: row; align-items: flex-end; margin-top: -60px; padding: 0 28px 18px; gap: 18px; }
  .mb-avatar { width: 124px; height: 124px; flex: none; }
  .mb-ident { flex: 1; padding-top: 70px; }
  .mb-actions { flex: 0 0 320px; }
  .mb-toast { margin: 0 28px 16px; }
  .mb-grille { display: grid; grid-template-columns: 1fr 1.7fr; gap: 16px; padding: 0 28px; align-items: start; }
  .mb-grille .mb-chiffres { grid-template-columns: 1fr 1fr; padding: 0; }
  .mb-grille .mb-section { margin: 0; }
}
`

export default function PageMembrePublique() {
  const params = useParams()
  const router = useRouter()
  const segment = params?.id as string
  const { langue } = useLangue()
  const t = getTraductions(langue)
  const ts = t.social
  const locale = langue === 'ht' ? 'fr' : langue
  const [page, setPage] = useState<PageMembre | null>(null)
  const [fenetre, setFenetre] = useState<'feliciter' | 'menu' | 'signaler' | null>(null)
  const [message, setMessage] = useState<{ texte: string; ok: boolean } | null>(null)
  const [envoi, setEnvoi] = useState(false)
  const [onglet, setOnglet] = useState<Onglet>('publies')
  const [tout, setTout] = useState(false)
  const [envoiPhoto, setEnvoiPhoto] = useState(false)
  const [aRecadrer, setARecadrer] = useState<File | null>(null)

  const charger = useCallback(async () => {
    const r = await fetch(`/api/membre/${encodeURIComponent(segment)}`, { headers: await entetesSociaux() }).catch(() => null)
    const d = r?.ok ? await r.json() as PageMembre : null
    if (d && !d.visible) { window.location.replace('/profil?utm_source=share&utm_medium=deeplink&utm_campaign=profile'); return }
    setPage(d ?? { visible: true, active: false, introuvable: true })
    // Ancien lien (code) ou nom de profil changé : l'adresse affichée devient /membre/<nom-de-profil>
    const pseudo = d?.membre?.pseudo
    if (pseudo && decodeURIComponent(segment).toLowerCase() !== pseudo) {
      window.history.replaceState(null, '', `/membre/${pseudo}${window.location.search}`)
    }
  }, [segment])

  useEffect(() => {
    const minuterie = setTimeout(() => { void charger() }, 0)
    return () => clearTimeout(minuterie)
  }, [charger])

  useEffect(() => {
    if (!message) return
    const minuterie = setTimeout(() => setMessage(null), 5000)
    return () => clearTimeout(minuterie)
  }, [message])

  const date = (iso: string | null) => iso ? new Date(iso).toLocaleDateString(locale, { day: 'numeric', month: 'short' }) : ''
  const dateDebut = (jour: string | null) => jour ? jourEvenement(jour).toLocaleDateString(locale, { day: 'numeric', month: 'short' }) : ''
  const membreId = page?.membre?.id ?? ''

  const action = async (chemin: string, methode: 'POST' | 'DELETE') => {
    setEnvoi(true); setMessage(null)
    const r = await fetch(`/api/membre/${membreId}/${chemin}`, { method: methode, headers: await entetesSociaux() }).catch(() => null)
    const d = r ? await r.json().catch(() => ({})) as { error?: string } : { error: 'RESEAU' }
    setEnvoi(false)
    if (r?.ok) return true
    if (d.error === 'CONNEXION') router.push(`/login?redirect=/membre/${segment}`)
    else if (d.error === 'RESTREINT') setMessage({ texte: ts.membre.restreint, ok: false })
    else if (d.error !== 'DEJA') setMessage({ texte: ts.membre.erreur, ok: false })
    return false
  }

  // Ma propre page : changer la photo de profil directement (12 déc. 2026), même stockage que le profil privé
  const changerPhoto = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const fichier = e.target.files?.[0]
    e.target.value = ''
    const moi = page?.moi ? page.membre?.id : undefined
    if (!fichier || !moi) return
    if (fichier.size > 2 * 1024 * 1024) { setMessage({ texte: t.profil.entete.photoTropLourde, ok: false }); return }
    setEnvoiPhoto(true)
    const chemin = `avatars/${moi}.${fichier.name.split('.').pop()}`
    const { error } = await supabase.storage.from('evenements').upload(chemin, fichier, { upsert: true })
    if (!error) {
      const url = `${supabase.storage.from('evenements').getPublicUrl(chemin).data.publicUrl}?v=${Date.now()}`
      const { error: e2 } = await supabase.from('profiles').update({ photo_url: url, updated_at: new Date().toISOString() }).eq('id', moi)
      if (!e2) setPage(p => p?.membre ? { ...p, membre: { ...p.membre, photo_url: url } } : p)
      else setMessage({ texte: t.profil.entete.photoErreur, ok: false })
    } else setMessage({ texte: t.profil.entete.photoErreur, ok: false })
    setEnvoiPhoto(false)
  }

  // Ma propre page : changer la couverture directement (12 déc. 2026), même recadrage et même route que le profil privé
  const choisirCouverture = (e: React.ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0]
    e.target.value = ''
    if (f) setARecadrer(f)
  }
  const envoyerCouverture = async (image: Blob) => {
    const r = await fetch('/api/social/couverture', { method: 'POST', headers: { ...(await entetesSociaux()), 'Content-Type': image.type || 'image/webp' }, body: image }).catch(() => null)
    if (!r?.ok) throw new Error('envoi')
    const { couverture_url } = await r.json() as { couverture_url: string }
    setPage(p => p?.membre ? { ...p, membre: { ...p.membre, couverture_url: `${couverture_url}?v=${Date.now()}` } } : p)
    setARecadrer(null)
  }
  const to = t.organisation
  const recadrageTextes = {
    titre: to.v_recadrerTitre, glisser: to.v_recadrerGlisser, zoom: to.v_recadrerZoom,
    apercu: to.v_recadrerApercu, telephone: to.v_recadrerTelephone, ordinateur: to.v_recadrerOrdinateur,
    annuler: to.v_recadrerAnnuler, enregistrer: to.v_recadrerEnregistrer, erreur: to.v_recadrerErreur,
  }

  const nomAffiche = page?.membre?.nom || t.classement?.membreParDefaut || '—'
  const basculerSuivi = async () => {
    if (!page?.relation) return
    const suivait = page.relation.je_suis
    if (await action('suivre', suivait ? 'DELETE' : 'POST')) {
      if (!suivait) setMessage({ texte: remplirTexte(ts.membre.suiviOk, { nom: nomAffiche }), ok: true })
      void charger()
    }
  }
  const feliciter = async () => {
    const ok = await action('feliciter', 'POST')
    setFenetre(null)
    if (ok) { setMessage({ texte: ts.membre.felicitationEnvoyee, ok: true }); void charger() }
  }
  const basculerBlocage = async () => {
    if (!page?.relation) return
    const bloque = page.relation.bloque_par_moi
    const ok = await action('bloquer', bloque ? 'DELETE' : 'POST')
    setFenetre(null)
    if (ok) { if (!bloque) setMessage({ texte: ts.membre.bloque, ok: true }); void charger() }
  }

  const barre = (
    <div className="mb-barre">
      <button type="button" onClick={() => router.back()} aria-label={ts.membre.retour}><IconeSociale nom="retour" taille={22} /></button>
      <span style={{ fontWeight: 700 }}>{ts.membre.retour}</span>
    </div>
  )

  if (!page) return <div className="mb-page"><style>{STYLES}</style>{barre}</div>
  if (page.introuvable || page.prive || !page.membre) {
    return (
      <div className="mb-page"><style>{STYLES}</style>{barre}
        <p style={{ textAlign: 'center', color: 'var(--lb-doux, #8C5A40)', padding: 40 }}>{page.prive ? ts.membre.prive : ts.membre.introuvable}</p>
      </div>
    )
  }

  const m = page.membre
  const rel = page.relation
  const defBadge = (b: BadgeMembre) => (b.type === 'contributeur' ? BADGES_CONTRIBUTEUR : BADGES_ORGANISATEUR).find(x => x.id === b.id)
  const libelleBadge = (b: BadgeMembre) => (t.profil.badges[b.type] as Record<string, { label?: string }>)[b.id]?.label ?? defBadge(b)?.label ?? b.id
  const badgePrincipal = m.badges[0] ?? null
  const fondCouverture = m.couverture_url
    ? `center / cover no-repeat ${cssUrl(m.couverture_url)}`
    : 'linear-gradient(135deg, #1A1410 0%, #5A2410 55%, #C8431A 100%)'
  const accord = (n: number, formes: string[]) => formes[n > 1 ? 1 : 0]

  const listes: Record<Onglet, { evs: EvenementMembre[]; tag: string; classe: string }> = {
    publies: { evs: m.publies, tag: ts.membre.publie, classe: '' },
    a_venir: { evs: m.participations?.a_venir ?? [], tag: ts.membre.seraLa, classe: 'sombre' },
    passees: { evs: m.participations?.passees ?? [], tag: ts.membre.aEteA, classe: '' },
  }
  const onglets: { cle: Onglet; libelle: string }[] = [
    { cle: 'publies', libelle: ts.membre.onglePublies },
    ...(m.participations?.a_venir.length ? [{ cle: 'a_venir' as const, libelle: ts.membre.seraLa }] : []),
    ...(m.participations?.passees.length ? [{ cle: 'passees' as const, libelle: ts.membre.aEteA }] : []),
  ]
  const courant = listes[onglets.some(o => o.cle === onglet) ? onglet : 'publies']
  const visibles = tout ? courant.evs : courant.evs.slice(0, APERCU)

  return (
    <div className="mb-page">
      <style>{STYLES}</style>
      {barre}
      <main className="mb-corps">
        {!page.active && <p style={{ background: 'var(--lb-puce, #FBE7DC)', color: 'var(--lb-doux, #7A3A18)', padding: '8px 16px', fontSize: 'calc(12px * var(--lb-echelle, 1))', margin: 0 }}>{ts.membre.apercuAdmin}</p>}
        {page.moi && <p style={{ background: 'var(--lb-surface, #fff)', borderBottom: '1px solid var(--lb-bord, #E8E0D0)', color: 'var(--lb-doux, #8C5A40)', padding: '8px 16px', fontSize: 'calc(12px * var(--lb-echelle, 1))', margin: 0 }}>{ts.membre.moi}</p>}

        <Couverture fond={fondCouverture} className="mb-couv">
          {!page.moi && rel?.connecte && (
            <button type="button" className="mb-plus" onClick={() => setFenetre('menu')} aria-label={ts.membre.plus}><IconeSociale nom="plusActions" taille={22} /></button>
          )}
          {page.moi && (
            <label className="mb-couv-btn">
              <IconeSociale nom="camera" taille={15} />
              {m.couverture_url ? t.profil.entete.changerCouverture : t.profil.entete.ajouterCouverture}
              <input type="file" accept="image/jpeg,image/png,image/webp" onChange={choisirCouverture} style={{ display: 'none' }} />
            </label>
          )}
        </Couverture>
        {aRecadrer && <RecadrageCouverture source={aRecadrer} t={recadrageTextes} onAnnuler={() => setARecadrer(null)} onEnregistrer={envoyerCouverture} />}

        <section className="mb-tete">
          <div className="mb-av-zone">
            <div className="mb-avatar"><AvatarMembre nom={nomAffiche} photo={m.photo_url} taille={84} /></div>
            {estPalierSupporteur(m.supporteur) && <MedailleSupporteur palier={m.supporteur} titre={t.profil.badgesRoles.supporteurFondateur} />}
            {page.moi && (
              <label className="mb-av-btn" title={t.profil.entete.changerPhoto} aria-label={t.profil.entete.changerPhoto}>
                {envoiPhoto
                  ? <span role="status" aria-label={t.profil.entete.envoiEnCours} className="mb-tourne" />
                  : <IconeSociale nom="camera" taille={16} />}
                <input type="file" accept="image/jpeg,image/png,image/webp" onChange={changerPhoto} style={{ display: 'none' }} />
              </label>
            )}
          </div>
          <div className="mb-ident">
            <h1 className="mb-nom"><TitreAnime texte={nomAffiche} delai={200} />{m.verifie && <CocheVerifie libelle={ts.verifie.libelle} explication={ts.verifie.explication} taille={22} />}</h1>
            <p className="mb-meta">
              {m.ville && <><IconeSociale nom="lieu" taille={15} style={{ color: 'var(--lb-accent, #C8431A)' }} /><span>{m.ville}</span><span aria-hidden="true">·</span></>}
              {m.membre_depuis && <span>{remplirTexte(ts.membre.membreDepuis, { date: new Date(m.membre_depuis).toLocaleDateString(locale, { month: 'long', year: 'numeric' }) })}</span>}
            </p>
            {(badgePrincipal || m.enqueteur || m.supporteur) && (
              <div className="mb-pastilles">
                {badgePrincipal && <span className="mb-badge"><IconeSociale nom="pousse" taille={16} />{libelleBadge(badgePrincipal)}</span>}
                {estPalierSupporteur(m.supporteur) && <span className="mb-badge mb-supporteur"><IconeSociale nom="etoile" taille={16} />{t.profil.badgesRoles.supporteurFondateur} · {NOM_PALIER[m.supporteur]}</span>}
                {m.enqueteur && <span className="mb-badge mb-enqueteur"><IconeSociale nom="cible" taille={16} />{t.profil.badgesRoles.enqueteurTerrain.replace(/^[^\p{L}]+/u, '')}</span>}
              </div>
            )}
            {estPalierSupporteur(m.supporteur) && (
              <CarteSupporteur palier={m.supporteur} titre={t.profil.badgesRoles.supporteurFondateur}
                texte={t.profil.badgesRoles.supporteurAsoutenu} lien={t.profil.badgesRoles.supporteurVoirTous} />
            )}
            {!page.moi && !m.autorise_abonnes && <p style={{ fontSize: 'calc(13px * var(--lb-echelle, 1))', color: 'var(--lb-doux, #8C5A40)', margin: '10px 0 0' }}>{ts.membre.nonSuivable}</p>}
          </div>

          {!page.moi && (rel?.connecte ? (
            <div className="mb-actions">
              {m.autorise_abonnes && (
                <button type="button" onClick={basculerSuivi} disabled={envoi} className={rel.je_suis ? 'mb-suivi' : undefined}
                  style={rel.je_suis ? { ...boutonClair, flex: 1 } : boutonPlein}>
                  <IconeSociale nom={rel.je_suis ? 'coche' : 'plus'} taille={17} />{rel.je_suis ? ts.membre.suivi : ts.membre.suivre}
                </button>
              )}
              <button type="button" onClick={() => setFenetre('feliciter')} disabled={envoi || !!rel.felicite_jusqu_au}
                style={{ ...boutonClair, flex: 1, opacity: rel.felicite_jusqu_au ? 0.6 : 1, cursor: rel.felicite_jusqu_au ? 'not-allowed' : 'pointer' }}>
                <IconeSociale nom="bravo" taille={17} style={{ color: 'var(--lb-accent, #C8431A)' }} />
                {rel.felicite_jusqu_au ? (() => {
                  const [haut, bas] = remplirTexte(ts.membre.dejaFelicite, { date: date(rel.felicite_jusqu_au) }).split(' · ')
                  return <span style={{ display: 'flex', flexDirection: 'column', lineHeight: 1.2, textAlign: 'left' }}><span>{haut}</span>{bas && <small style={{ fontWeight: 500, fontSize: 'calc(11.5px * var(--lb-echelle, 1))' }}>{bas}</small>}</span>
                })() : ts.membre.feliciter}
              </button>
            </div>
          ) : (
            <div className="mb-actions">
              <Link href={`/login?redirect=/membre/${segment}`} style={{ ...boutonPlein, textDecoration: 'none' }}>{ts.membre.seConnecter}</Link>
            </div>
          ))}
        </section>

        {message && (
          <p role="status" className="mb-toast lb-apparait" style={message.ok ? undefined : { background: 'var(--lb-puce, #FBE7DC)', color: 'var(--lb-doux, #7A3A18)' }}>
            {message.ok && <IconeSociale nom="coche" taille={16} />}{message.texte}
          </p>
        )}

        <div className="mb-grille">
          <div className="mb-chiffres" style={{ '--mb-col': (m.nb_abonnes !== null ? 1 : 0) + 2 + m.badges.length === 4 ? 2 : 3 } as React.CSSProperties}>
            {m.nb_abonnes !== null && (
              <div className="mb-chiffre lb-apparait"><IconeSociale nom="abonnes" taille={22} /><b><CompteurAnime valeur={m.nb_abonnes} locale={locale} /></b><small>{accord(m.nb_abonnes, ts.membre.abonnes)}</small></div>
            )}
            <div className="mb-chiffre lb-apparait"><IconeSociale nom="bravo" taille={22} /><b><CompteurAnime valeur={m.nb_felicitations} locale={locale} /></b><small>{accord(m.nb_felicitations, ts.membre.nbFelicitations)}</small></div>
            <div className="mb-chiffre lb-apparait"><IconeSociale nom="calendrier" taille={22} /><b><CompteurAnime valeur={m.nb_publies} locale={locale} /></b><small>{accord(m.nb_publies, ts.membre.nbPublies)}</small></div>
            {m.badges.map(b => (
              <div key={b.type} className="mb-chiffre or lb-apparait">
                <IconeSociale nom="trophee" taille={24} /><b>{libelleBadge(b)}</b>
                <small>{b.type === 'contributeur' ? ts.membre.badgeContributeur : ts.membre.badgeOrganisateur}, {b.nb}</small>
              </div>
            ))}
          </div>

          <section className="mb-section">
            <h2>
              <IconeSociale nom="etoile" taille={18} /> {ts.membre.contributions}
              {courant.evs.length > APERCU && (
                <button type="button" onClick={() => setTout(v => !v)}>{tout ? ts.membre.voirMoins : ts.membre.voirTout}<IconeSociale nom="chevron" taille={14} /></button>
              )}
            </h2>
            {onglets.length > 1 && (
              <div className="mb-onglets" role="tablist">
                {onglets.map(o => (
                  <button key={o.cle} type="button" role="tab" aria-selected={courant === listes[o.cle]} onClick={() => { setOnglet(o.cle); setTout(false) }}>{o.libelle}</button>
                ))}
              </div>
            )}
            <div key={onglet}>
              {visibles.length === 0 && m.badges.length === 0 && <p className="mb-vide">{ts.membre.aucuneContribution}</p>}
              {visibles.map(e => (
                <Link key={e.id} href={`/evenement/${segmentEvenement(e.id, e.titre)}`} className="mb-ev lb-apparait">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img className="mb-vign" src={getEventImage(e.image_url, e.categorie ?? '')} alt="" loading="lazy" />
                  <span style={{ flex: 1, minWidth: 0 }}>
                    <span className={`mb-tag ${courant.classe}`}>{courant.tag}</span>
                    <p>{e.titre}</p>
                    <small>{[e.ville, dateDebut(e.date_debut)].filter(Boolean).join(' · ')}</small>
                  </span>
                  <span className="mb-chev"><IconeSociale nom="chevron" taille={20} /></span>
                </Link>
              ))}
              {courant === listes.publies && m.badges.map(b => (
                <div key={`badge-${b.type}`} className="mb-ev lb-apparait">
                  <span className="mb-vign"><IconeSociale nom="pousse" taille={26} /></span>
                  <span style={{ flex: 1, minWidth: 0 }}>
                    <span className="mb-tag badge">{ts.membre.badge}</span>
                    <p>{libelleBadge(b)}</p>
                    <small>{b.type === 'contributeur' ? ts.membre.badgeContributeur : ts.membre.badgeOrganisateur} · {b.nb}</small>
                  </span>
                </div>
              ))}
            </div>
          </section>
        </div>
      </main>

      {fenetre === 'feliciter' && (
        <FenetreSociale titre={remplirTexte(ts.feliciter.titre, { nom: nomAffiche })} onFermer={() => setFenetre(null)}>
          <div style={{ display: 'grid', placeItems: 'center', color: 'var(--lb-accent, #C8431A)', margin: '4px 0 8px' }}><IconeSociale nom="bravo" taille={44} epaisseur={1.6} /></div>
          <p style={{ color: 'var(--lb-doux, #3D2F25)', fontSize: 'calc(14px * var(--lb-echelle, 1))', lineHeight: 1.5, margin: '0 0 16px' }}>{ts.feliciter.texte}</p>
          <div style={{ display: 'flex', gap: 8 }}>
            <button type="button" onClick={feliciter} disabled={envoi} style={boutonPlein}>{ts.feliciter.envoyer}</button>
            <button type="button" onClick={() => setFenetre(null)} style={boutonClair}>{ts.feliciter.annuler}</button>
          </div>
        </FenetreSociale>
      )}
      {fenetre === 'menu' && (
        <FenetreSociale titre={nomAffiche} onFermer={() => setFenetre(null)}>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
            <button type="button" onClick={basculerBlocage} disabled={envoi} style={{ ...boutonClair, display: 'flex', alignItems: 'center', gap: 10, textAlign: 'left' }}>
              <IconeSociale nom="bloquer" taille={18} />{remplirTexte(rel?.bloque_par_moi ? ts.membre.debloquer : ts.membre.bloquer, { nom: nomAffiche })}
            </button>
            <button type="button" onClick={() => setFenetre('signaler')} style={{ ...boutonClair, display: 'flex', alignItems: 'center', gap: 10, textAlign: 'left', color: 'var(--lb-erreur, #b42828)' }}>
              <IconeSociale nom="drapeau" taille={18} />{ts.membre.signaler}
            </button>
          </div>
        </FenetreSociale>
      )}
      {fenetre === 'signaler' && (
        <SignalerSocial cibleType="profil" cibleId={m.id} titre={remplirTexte(ts.signaler.titreProfil, { nom: nomAffiche })} t={ts} onFermer={() => setFenetre(null)} />
      )}
    </div>
  )
}
