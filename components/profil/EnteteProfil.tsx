'use client'

// En-tête du profil privé (maquette validée le 12 déc. 2026, 16 h 36) : même structure que la page
// membre publique. Couverture, avatar dans l'anneau doré, nom modifiable, ville et ancienneté,
// 3 pastilles au plus (+N ouvre les badges), « Voir ma page publique » et « Partager »,
// 3 chiffres cliquables et barre « Profil complété ». Icônes au trait, aucun émoji.
// Le partage, les abonnés et les félicitations suivent l'interrupteur « social_leger » ; la couverture est ouverte à tous.

import { useCallback, useEffect, useState, type ChangeEvent, type ReactNode } from 'react'
import QRCode from 'qrcode'
import type { MonSocial } from '../../lib/social'
import { cssUrl } from '../../lib/cssUrl'
import { Couverture, TitreAnime } from '../mouvement/Couverture'
import CompteurAnime from '../CompteurAnime'
import RecadrageCouverture, { type TextesRecadrage } from '../RecadrageCouverture'
import { Icone } from '../IconesEvenement'
import CocheVerifie from '../social/CocheVerifie'
import { IconeSociale, type NomIconeSociale } from '../social/IconesSociales'
import { AvatarMembre, entetesSociaux } from '../social/OutilsSociaux'

type NomIcone = Parameters<typeof Icone>[0]['nom']
export type RubriqueProfil = 'apercu' | 'evenements' | 'badges' | 'favoris' | 'parrainage' | 'parametres'

export interface PastilleProfil { cle: string; label: string; icone: NomIcone; couleur: string; fond: string }

export interface TextesEntete {
  voirPage: string; partager: string; partagerTitre: string; whatsapp: string; copierLien: string; lienCopie: string
  qr: string; qrAide: string; autres: string; fermer: string; messagePartage: string
  ajouterCouverture: string; changerCouverture: string; changerPhoto: string; modifierNom: string; membreDepuis: string
  abonnes: string; felicitations: string; publies: string; enAttente: string; pays: string
  completeTitre: string; completeAide: string; etapePhoto: string; etapeNom: string; etapeContribution: string
  etapeCouverture: string; etapeSuivre: string; tousBadges: string; envoiEnCours: string; telecharger: string
}

const MAX_PASTILLES = 3
const DEGRADE = 'linear-gradient(135deg, #1A1410 0%, #5A2410 55%, #C8431A 100%)'

const CSS = `
.ep{background:var(--lb-surface, #fff);border:1px solid var(--lb-bord, #E8E0D0);border-radius:calc(18px * var(--lb-rayon, 1));overflow:hidden;margin-bottom:16px}
.ep-couv{height:128px}
.ep-couv-btn{position:absolute;right:10px;bottom:10px;display:inline-flex;align-items:center;gap:6px;background:rgba(26,20,16,.72);color:#F7F2E8;border:none;border-radius:999px;padding:7px 12px;font:inherit;font-size:calc(12px * var(--lb-echelle, 1));font-weight:700;cursor:pointer;backdrop-filter:blur(4px)}
.ep-couv-btn:hover{background:rgba(26,20,16,.88)}
.ep-corps{padding:0 16px 18px}
.ep-haut{display:flex;flex-direction:column;gap:12px}
.ep-av-zone{position:relative;width:92px;margin-top:-46px}
.ep-av{width:92px;height:92px;border-radius:50%;padding:4px;box-sizing:border-box;background:linear-gradient(140deg,#E9C85A,#D4A820 45%,var(--lb-accent, #C8431A));box-shadow:0 6px 16px rgba(26,20,16,.25)}
.ep-av > *{width:100% !important;height:100% !important;border:3px solid var(--lb-bord, #fff);box-sizing:border-box}
.ep-av-btn{position:absolute;right:-2px;bottom:0;width:34px;height:34px;border-radius:50%;background:var(--lb-accent, #C8431A);color:#fff;border:3px solid var(--lb-bord, #fff);box-shadow:0 3px 8px rgba(26,20,16,.25);transition:transform .15s;display:flex;align-items:center;justify-content:center;cursor:pointer}
.ep-av-btn:hover{transform:scale(1.08)}
.ep-nom-l{display:flex;align-items:center;gap:8px;min-width:0}
.ep-nom{font-size:calc(22px * var(--lb-echelle, 1));font-weight:800;margin:0;line-height:1.15;color:var(--lb-texte, #1A1410);overflow-wrap:anywhere}
.ep-rond{flex:none;width:32px;height:32px;border-radius:50%;border:1px solid var(--lb-bord, #E8E0D0);background:var(--lb-fond, #F7F2E8);color:var(--lb-doux, #8C5A40);display:inline-flex;align-items:center;justify-content:center;cursor:pointer}
.ep-rond:hover{color:var(--lb-accent, #C8431A);border-color:var(--lb-accent, #C8431A)}
.ep-meta{display:flex;align-items:center;gap:5px;color:var(--lb-doux, #8C5A40);font-size:calc(13px * var(--lb-echelle, 1));margin:4px 0 0;flex-wrap:wrap}
.ep-pills{display:flex;gap:6px;flex-wrap:wrap;margin-top:10px}
.ep-pill{display:inline-flex;align-items:center;gap:4px;padding:4px 10px;border-radius:999px;font-size:calc(11px * var(--lb-echelle, 1));font-weight:700;border:none;font-family:inherit}
.ep-plus{background:var(--lb-puce, #F3ECE2);color:var(--lb-doux, #5C4A3E);cursor:pointer}
.ep-actions{display:grid;grid-template-columns:1fr 1fr;gap:8px}
.ep-bouton{display:inline-flex;align-items:center;justify-content:center;gap:8px;min-height:46px;padding:8px 12px;border-radius:calc(12px * var(--lb-rayon, 1));font:inherit;font-size:calc(13px * var(--lb-echelle, 1));font-weight:700;text-decoration:none;cursor:pointer;text-align:left;line-height:1.2}
.ep-plein{background:#1A1410;color:#F7F2E8;border:1px solid #1A1410}
.ep-plein:hover{background:#2E241D}
.ep-clair{background:var(--lb-surface, #fff);color:var(--lb-texte, #1A1410);border:1px solid var(--lb-bord, #E8E0D0)}
.ep-clair:hover{border-color:var(--lb-accent, #C8431A);color:var(--lb-accent, #C8431A)}
.ep-chiffres{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:8px;margin-top:14px}
.ep-chiffre{display:flex;flex-direction:column;align-items:center;gap:2px;background:var(--lb-fond, #F7F2E8);border:1px solid var(--lb-bord, #EFE6D8);border-radius:calc(14px * var(--lb-rayon, 1));padding:10px 4px;font:inherit;color:var(--lb-texte, #1A1410);cursor:pointer;min-width:0;transition:transform var(--mvt-rapide,.15s) ease,border-color var(--mvt-rapide,.15s) ease}
.ep-chiffre:hover{border-color:var(--lb-accent, #C8431A);transform:translateY(-2px)}
.ep-chiffre:disabled{cursor:default;transform:none;border-color:var(--lb-bord, #EFE6D8)}
.ep-chiffre b{font-size:calc(20px * var(--lb-echelle, 1));line-height:1.1}
.ep-chiffre small{font-size:calc(11px * var(--lb-echelle, 1));color:var(--lb-doux, #8C5A40);text-align:center;line-height:1.25;overflow-wrap:anywhere}
.ep-complet{margin-top:14px;background:var(--lb-puce, #FBF7F0);border:1px solid var(--lb-bord, #EFE6D8);border-radius:calc(14px * var(--lb-rayon, 1));padding:12px 14px}
.ep-barre{height:6px;border-radius:999px;background:var(--lb-puce, #EADCCB);overflow:hidden;margin:8px 0 10px}
.ep-barre i{display:block;height:100%;border-radius:999px;background:linear-gradient(90deg,#E8865F,var(--lb-accent, #C8431A));transition:width var(--mvt-lente,.5s) var(--mvt-courbe,ease)}
.ep-etapes{display:flex;flex-wrap:wrap;gap:6px}
.ep-etape{display:inline-flex;align-items:center;gap:4px;font-size:calc(11px * var(--lb-echelle, 1));padding:3px 9px;border-radius:999px;border:1px solid var(--lb-bord, #E8E0D0);color:var(--lb-doux, #8C5A40);background:var(--lb-surface, #fff)}
.ep-etape.ok{background:rgba(212,168,32,.14);border-color:rgba(212,168,32,.35);color:var(--lb-or-fonce, #8A6A10)}
.ep-voile{position:fixed;inset:0;z-index:10000;background:rgba(26,20,16,.5);display:flex;align-items:flex-end;justify-content:center;animation:lb-fondu var(--mvt-rapide,.15s) ease}
.ep-feuille{width:100%;max-width:440px;background:var(--lb-surface, #fff);border-radius:20px 20px 0 0;padding:18px 18px calc(28px + env(safe-area-inset-bottom));box-shadow:0 -10px 30px rgba(0,0,0,.2);animation:lb-apparait var(--mvt-moyenne,.25s) var(--mvt-courbe,ease)}
.ep-ligne{display:flex;align-items:center;gap:12px;width:100%;padding:12px 2px;background:none;border:none;border-bottom:1px solid var(--lb-bord, #F0E8DC);font:inherit;font-size:calc(14px * var(--lb-echelle, 1));font-weight:600;color:var(--lb-texte, #1A1410);cursor:pointer;text-align:left;text-decoration:none}
.ep-ligne:last-child{border-bottom:none}
.ep-ligne-ic{flex:none;width:36px;height:36px;border-radius:50%;background:var(--lb-fond, #F7F2E8);color:var(--lb-accent, #C8431A);display:flex;align-items:center;justify-content:center}
.ep-ligne small{display:block;font-weight:400;font-size:calc(12px * var(--lb-echelle, 1));color:var(--lb-doux, #8C5A40);overflow-wrap:anywhere}
@media (min-width:900px){
  .ep-couv{height:220px}
  .ep-corps{padding:0 24px 22px}
  .ep-haut{flex-direction:row;align-items:flex-end;gap:18px}
  .ep-av-zone{width:128px;margin-top:-56px;flex:none}
  .ep-av{width:128px;height:128px}
  .ep-av-btn{width:38px;height:38px;right:2px;bottom:4px}
  .ep-info{flex:1;min-width:0}
  .ep-nom{font-size:calc(26px * var(--lb-echelle, 1))}
  .ep-actions{display:flex;flex:none;width:auto}
  .ep-bouton{min-width:170px}
  .ep-chiffres{max-width:560px}
  .ep-voile{align-items:center}
  .ep-feuille{border-radius:calc(20px * var(--lb-rayon, 1));padding:20px 22px 22px}
}
@keyframes ep-tourne{to{transform:rotate(360deg)}}
@media (prefers-reduced-motion:reduce){.ep-chiffre,.ep-barre i,.ep-voile,.ep-feuille{transition:none;animation:none}}
`

export default function EnteteProfil(props: {
  t: TextesEntete
  recadrage: TextesRecadrage
  locale: string
  userId: string | undefined
  nom: string
  nomEnregistre: string
  photoUrl: string | null
  envoiPhoto: boolean
  onPhoto: (e: ChangeEvent<HTMLInputElement>) => void
  onNom: (nom: string) => Promise<void>
  ville: string | null
  inscritLe: string | null
  pastilles: PastilleProfil[]
  nbPublies: number
  nbEnAttente: number
  nbPays: number
  aContribue: boolean
  onRubrique: (r: RubriqueProfil, ancre?: string) => void
  /** Coche « compte vérifié » (interrupteur compte_verifie) : null tant qu'elle n'est pas montrée */
  coche?: { libelle: string; explication: string } | null
  /** Médaillon posé sur l'avatar (Supporteur Fondateur) */
  medaille?: ReactNode
  children?: ReactNode
}) {
  const { t, userId } = props
  const [social, setSocial] = useState<MonSocial | null>(null)
  const [edition, setEdition] = useState(false)
  const [saisie, setSaisie] = useState(props.nomEnregistre)
  const [enregistre, setEnregistre] = useState(false)
  const [aRecadrer, setARecadrer] = useState<File | null>(null)
  const [partage, setPartage] = useState(false)
  const [qr, setQr] = useState<string | null>(null)
  const [copie, setCopie] = useState(false)
  const [partageNatif, setPartageNatif] = useState(false)

  const charger = useCallback(async () => {
    const r = await fetch('/api/social/moi', { headers: await entetesSociaux() }).catch(() => null)
    setSocial(r?.ok ? await r.json() as MonSocial : null)
  }, [])

  useEffect(() => {
    if (!userId) return
    const minuterie = setTimeout(() => {
      void charger()
      setPartageNatif(typeof navigator !== 'undefined' && typeof navigator.share === 'function')
    }, 0)
    return () => clearTimeout(minuterie)
  }, [charger, userId])

  // Échap ferme la feuille de partage
  useEffect(() => {
    if (!partage) return
    const surTouche = (e: KeyboardEvent) => { if (e.key === 'Escape') { setPartage(false); setQr(null) } }
    window.addEventListener('keydown', surTouche)
    return () => window.removeEventListener('keydown', surTouche)
  }, [partage])

  const visible = !!social?.visible
  const pseudo = visible ? social?.pseudo ?? null : null
  const lien = pseudo ? `https://app.lotbo.app/membre/${pseudo}` : ''
  const couverture = social?.couverture_url ?? null

  const enregistrerNom = async () => {
    const n = saisie.trim()
    if (!n) return
    setEnregistre(true)
    await props.onNom(n)
    setEnregistre(false)
    setEdition(false)
  }
  const choisirCouverture = (e: ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0]
    e.target.value = ''
    if (f) setARecadrer(f)
  }
  const envoyerCouverture = async (image: Blob) => {
    const h = await entetesSociaux()
    const r = await fetch('/api/social/couverture', { method: 'POST', headers: { ...h, 'Content-Type': image.type || 'image/webp' }, body: image }).catch(() => null)
    if (!r?.ok) throw new Error('envoi')
    setARecadrer(null)
    void charger()
  }
  const copier = async () => {
    await navigator.clipboard?.writeText(lien).catch(() => {})
    setCopie(true)
    setTimeout(() => setCopie(false), 2000)
  }
  const afficherQr = async () => {
    const image = await QRCode.toDataURL(lien, { width: 480, margin: 1, color: { dark: 'var(--lb-texte, #1A1410)', light: '#FFFFFF' } }).catch(() => null)
    setQr(image)
  }
  const partagerAilleurs = async () => {
    await navigator.share?.({ title: props.nom, text: t.messagePartage, url: lien }).catch(() => {})
  }
  const fermerPartage = () => { setPartage(false); setQr(null) }

  const depuis = props.inscritLe
    ? t.membreDepuis.replace('{date}', new Date(props.inscritLe).toLocaleDateString(props.locale, { month: 'long', year: 'numeric' }))
    : null

  // 3 chiffres : sociaux si le social est ouvert, sinon ceux des contributions
  const chiffres: { cle: string; icone: NomIconeSociale; val: number; label: string; aller?: () => void }[] = visible
    ? [
        { cle: 'abonnes', icone: 'abonnes', val: social?.abonnes.length ?? 0, label: t.abonnes, aller: () => props.onRubrique('parametres', 'profil-social') },
        { cle: 'felicitations', icone: 'bravo', val: social?.felicitations.length ?? 0, label: t.felicitations, aller: () => props.onRubrique('parametres', 'profil-social') },
        { cle: 'publies', icone: 'calendrier', val: props.nbPublies, label: t.publies, aller: () => props.onRubrique('evenements') },
      ]
    : [
        { cle: 'publies', icone: 'calendrier', val: props.nbPublies, label: t.publies, aller: () => props.onRubrique('evenements') },
        { cle: 'attente', icone: 'horloge', val: props.nbEnAttente, label: t.enAttente, aller: () => props.onRubrique('evenements') },
        { cle: 'pays', icone: 'lieu', val: props.nbPays, label: t.pays },
      ]

  // Profil complété : 3 étapes, 5 avec le social
  const etapes = [
    { cle: 'photo', ok: !!props.photoUrl, label: t.etapePhoto },
    { cle: 'nom', ok: !!props.nomEnregistre.trim(), label: t.etapeNom },
    { cle: 'contribution', ok: props.aContribue, label: t.etapeContribution },
    ...(visible ? [
      { cle: 'couverture', ok: !!couverture, label: t.etapeCouverture },
      { cle: 'suivre', ok: (social?.abonnements.length ?? 0) > 0, label: t.etapeSuivre },
    ] : []),
  ]
  const faites = etapes.filter(e => e.ok).length

  const pastillesVues = props.pastilles.slice(0, MAX_PASTILLES)
  const enPlus = props.pastilles.length - pastillesVues.length

  return (
    <section className="ep lb-apparait" aria-label={props.nom}>
      <style>{CSS}</style>
      <Couverture fond={couverture ? `center / cover no-repeat ${cssUrl(couverture)}` : DEGRADE} className="ep-couv">
        {social && (
          <label className="ep-couv-btn">
            <IconeSociale nom="camera" taille={15} />
            {couverture ? t.changerCouverture : t.ajouterCouverture}
            <input type="file" accept="image/jpeg,image/png,image/webp" onChange={choisirCouverture} style={{ display: 'none' }} />
          </label>
        )}
      </Couverture>

      <div className="ep-corps">
        <div className="ep-haut">
          <div className="ep-av-zone">
            <div className="ep-av"><AvatarMembre nom={props.nom} photo={props.photoUrl} taille={84} /></div>
            {props.medaille}
            <label className="ep-av-btn" title={t.changerPhoto} aria-label={t.changerPhoto}>
              {props.envoiPhoto
                ? <span role="status" aria-label={t.envoiEnCours} style={{ width: 14, height: 14, borderRadius: '50%', border: '2px solid rgba(247,242,232,.35)', borderTopColor: '#F7F2E8', display: 'inline-block', animation: 'ep-tourne 0.8s linear infinite' }} />
                : <IconeSociale nom="camera" taille={15} />}
              <input type="file" accept="image/jpeg,image/png,image/webp" onChange={props.onPhoto} style={{ display: 'none' }} />
            </label>
          </div>

          <div className="ep-info">
            {edition ? (
              <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
                <input value={saisie} onChange={e => setSaisie(e.target.value)} maxLength={40} autoFocus aria-label={t.modifierNom}
                  onKeyDown={e => { if (e.key === 'Enter') void enregistrerNom(); if (e.key === 'Escape') setEdition(false) }}
                  style={{ flex: 1, minWidth: 0, background: 'var(--lb-surface, #fff)', border: '1px solid var(--lb-accent, #C8431A)', borderRadius: 'calc(10px * var(--lb-rayon, 1))', padding: '8px 12px', color: 'var(--lb-texte, #1A1410)', fontSize: 'calc(16px * var(--lb-echelle, 1))', outline: 'none' }} />
                <button type="button" className="ep-rond" onClick={() => void enregistrerNom()} disabled={enregistre} aria-label={t.modifierNom} style={{ background: 'var(--lb-accent, #C8431A)', color: '#fff', borderColor: 'var(--lb-accent, #C8431A)' }}>
                  <IconeSociale nom="coche" taille={16} />
                </button>
                <button type="button" className="ep-rond" onClick={() => { setEdition(false); setSaisie(props.nomEnregistre) }} aria-label={t.fermer}>
                  <IconeSociale nom="fermer" taille={14} />
                </button>
              </div>
            ) : (
              <div className="ep-nom-l">
                <h1 className="ep-nom"><TitreAnime texte={props.nom} delai={200} />{props.coche && <CocheVerifie libelle={props.coche.libelle} explication={props.coche.explication} taille={22} />}</h1>
                <button type="button" className="ep-rond" onClick={() => { setSaisie(props.nomEnregistre || props.nom); setEdition(true) }} title={t.modifierNom} aria-label={t.modifierNom}>
                  <IconeSociale nom="crayon" taille={15} />
                </button>
              </div>
            )}
            {(props.ville || depuis) && (
              <p className="ep-meta">
                <IconeSociale nom="lieu" taille={14} style={{ color: 'var(--lb-accent, #C8431A)' }} />
                {[props.ville, depuis].filter(Boolean).join(' · ')}
              </p>
            )}
            {props.pastilles.length > 0 && (
              <div className="ep-pills">
                {pastillesVues.map(p => (
                  <span key={p.cle} className="ep-pill" style={{ background: p.fond, color: p.couleur }}><Icone nom={p.icone} taille={12} />{p.label}</span>
                ))}
                {enPlus > 0 && (
                  <button type="button" className="ep-pill ep-plus" onClick={() => props.onRubrique('badges')} title={t.tousBadges} aria-label={t.tousBadges}>+{enPlus}</button>
                )}
              </div>
            )}
          </div>

          {pseudo && (
            <div className="ep-actions">
              <a className="ep-bouton ep-plein" href={`/membre/${pseudo}`}><IconeSociale nom="oeil" taille={17} />{t.voirPage}</a>
              <button type="button" className="ep-bouton ep-clair" onClick={() => setPartage(true)}><IconeSociale nom="partager" taille={17} />{t.partager}</button>
            </div>
          )}
        </div>

        <div className="ep-chiffres">
          {chiffres.map(c => (
            <button key={c.cle} type="button" className="ep-chiffre" onClick={c.aller} disabled={!c.aller}>
              <IconeSociale nom={c.icone} taille={18} style={{ color: 'var(--lb-accent, #C8431A)' }} />
              <b><CompteurAnime valeur={c.val} /></b>
              <small>{c.label}</small>
            </button>
          ))}
        </div>

        {props.children}

        {faites < etapes.length && (
          <div className="ep-complet">
            <p style={{ margin: 0, fontSize: 'calc(13px * var(--lb-echelle, 1))', fontWeight: 700, color: 'var(--lb-texte, #1A1410)' }}>{t.completeTitre.replace('{n}', String(faites)).replace('{total}', String(etapes.length))}</p>
            <p style={{ margin: '2px 0 0', fontSize: 'calc(12px * var(--lb-echelle, 1))', color: 'var(--lb-doux, #8C5A40)' }}>{t.completeAide}</p>
            <div className="ep-barre"><i style={{ width: `${(faites / etapes.length) * 100}%` }} /></div>
            <div className="ep-etapes">
              {etapes.map(e => (
                <span key={e.cle} className={`ep-etape${e.ok ? ' ok' : ''}`}>
                  {e.ok ? <IconeSociale nom="coche" taille={12} /> : <span aria-hidden="true" style={{ width: 9, height: 9, borderRadius: '50%', border: '1.5px solid currentColor', display: 'inline-block' }} />}
                  {e.label}
                </span>
              ))}
            </div>
          </div>
        )}
      </div>

      {partage && pseudo && (
        <div className="ep-voile" onClick={fermerPartage} role="presentation">
          <div className="ep-feuille" role="dialog" aria-modal="true" aria-label={t.partagerTitre} onClick={e => e.stopPropagation()}>
            <div style={{ display: 'flex', alignItems: 'center', marginBottom: 6 }}>
              <p style={{ margin: 0, flex: 1, fontSize: 'calc(16px * var(--lb-echelle, 1))', fontWeight: 800, color: 'var(--lb-texte, #1A1410)' }}>{t.partagerTitre}</p>
              <button type="button" className="ep-rond" onClick={fermerPartage} aria-label={t.fermer}><IconeSociale nom="fermer" taille={14} /></button>
            </div>
            {qr ? (
              <div style={{ textAlign: 'center', padding: '10px 0 0' }}>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={qr} alt={t.qr} width={240} height={240} style={{ display: 'block', margin: '0 auto', borderRadius: 'calc(12px * var(--lb-rayon, 1))', border: '1px solid var(--lb-bord, #E8E0D0)' }} />
                <p style={{ fontSize: 'calc(12px * var(--lb-echelle, 1))', color: 'var(--lb-doux, #8C5A40)', margin: '10px 0 4px' }}>{t.qrAide}</p>
                <p style={{ fontSize: 'calc(13px * var(--lb-echelle, 1))', fontWeight: 700, color: 'var(--lb-texte, #1A1410)', margin: 0 }}>app.lotbo.app/membre/{pseudo}</p>
                <a href={qr} download={`lotbo-${pseudo}.png`} className="ep-bouton ep-clair" style={{ marginTop: 12, minHeight: 40 }}>{t.telecharger}</a>
              </div>
            ) : (
              <div>
                <a className="ep-ligne" href={`https://wa.me/?text=${encodeURIComponent(`${t.messagePartage} ${lien}`)}`} target="_blank" rel="noopener noreferrer">
                  <span className="ep-ligne-ic"><IconeSociale nom="whatsapp" taille={18} /></span>{t.whatsapp}
                </a>
                <button type="button" className="ep-ligne" onClick={() => void copier()}>
                  <span className="ep-ligne-ic"><IconeSociale nom={copie ? 'coche' : 'lien'} taille={18} /></span>
                  <span>{copie ? t.lienCopie : t.copierLien}<small>app.lotbo.app/membre/{pseudo}</small></span>
                </button>
                <button type="button" className="ep-ligne" onClick={() => void afficherQr()}>
                  <span className="ep-ligne-ic"><IconeSociale nom="qr" taille={18} /></span>{t.qr}
                </button>
                {partageNatif && (
                  <button type="button" className="ep-ligne" onClick={() => void partagerAilleurs()}>
                    <span className="ep-ligne-ic"><IconeSociale nom="partager" taille={18} /></span>{t.autres}
                  </button>
                )}
              </div>
            )}
          </div>
        </div>
      )}

      {aRecadrer && <RecadrageCouverture source={aRecadrer} t={props.recadrage} onAnnuler={() => setARecadrer(null)} onEnregistrer={envoyerCouverture} />}
    </section>
  )
}
