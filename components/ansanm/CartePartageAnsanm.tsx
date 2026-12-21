'use client'

// Carte d'un partage volontaire dans le fil Ansanm (maquette validée le 19 déc. 2026, écrans 2 et 4).
// Palier : grande carte personnelle (nom, photo, chiffres) + Féliciter.
// « Je serai là » : affiche de l'événement + expression + Moi aussi / Voir l'événement ; disparaît après l'événement.
// Menu ··· : l'auteur change le public ou retire sa carte ; les autres peuvent la signaler.

import { useState } from 'react'
import Link from 'next/link'
import { Icone } from '../IconesEvenement'
import Icone3D from '../Icone3D'
import { AvatarMembre, SignalerSocial, entetesSociaux, remplirTexte, type TextesSocial } from '../social/OutilsSociaux'
import { supabase } from '../../lib/supabase'
import { attributerPoints } from '../../lib/points'
import { getSessionId } from '../../lib/getSessionId'
import { cssUrl } from '../../lib/cssUrl'
import { getEventImage } from '../../lib/fallbackImages'
import { cheminEvenement } from '../../lib/lienEvenement'
import { libellePalier, dateLongue, nombre } from '../../lib/textesAnniversaire'
import type { Langue } from '../../lib/i18n'
import type { PartageFil, PublicPartage } from '../../lib/partagesAnsanm'

interface Props {
  partage: PartageFil
  langue: Langue
  t: TextesSocial
  quand: string | null
  onRetire: (id: string) => void
  onPublic: (id: string, pub: PublicPartage) => void
}

const bouton: React.CSSProperties = {
  flex: 1, borderRadius: 'calc(10px * var(--lb-rayon, 1))', padding: 9, fontSize: 'calc(12px * var(--lb-echelle, 1))', fontWeight: 700, display: 'flex', gap: 6, alignItems: 'center',
  justifyContent: 'center', border: '1px solid var(--lb-bord, #E8E0D0)', background: 'var(--lb-surface, #fff)', color: 'var(--lb-texte, #1A1410)', cursor: 'pointer', textDecoration: 'none', font: 'inherit',
}
const plein: React.CSSProperties = { ...bouton, background: 'var(--lb-accent, #C8431A)', borderColor: 'var(--lb-accent, #C8431A)', color: '#fff' }

export default function CartePartageAnsanm({ partage, langue, t, quand, onRetire, onPublic }: Props) {
  const tp = t.partage
  const [menu, setMenu] = useState(false)
  const [signaler, setSignaler] = useState(false)
  const [felicite, setFelicite] = useState<string | null>(null)
  const [moiAussi, setMoiAussi] = useState(!!partage.evenement?.moi_aussi)
  const [nbPart, setNbPart] = useState(partage.evenement?.nb_participants ?? 0)
  const [occupe, setOccupe] = useState(false)
  const { auteur, mien } = partage
  const ev = partage.evenement

  const feliciter = async () => {
    if (occupe) return
    setOccupe(true)
    const r = await fetch(`/api/membre/${auteur.id}/feliciter`, { method: 'POST', headers: await entetesSociaux() }).catch(() => null)
    const d = r ? await r.json().catch(() => null) as { prochaine?: string } | null : null
    if (r?.ok) setFelicite(t.membre.felicitationEnvoyee)
    else if (r?.status === 429 && d?.prochaine) setFelicite(remplirTexte(t.membre.dejaFelicite, { date: dateLongue(d.prochaine, langue) }))
    else setFelicite(t.membre.erreur)
    setOccupe(false)
  }

  const direMoiAussi = async () => {
    if (!ev || occupe || moiAussi) return
    setOccupe(true)
    const { data } = await supabase.auth.getSession()
    const userId = data.session?.user?.id
    if (!userId) { setOccupe(false); return }
    const { error } = await supabase.from('participations').insert([{ evenement_id: ev.id, session_id: getSessionId(), user_id: userId }])
    if (!error) {
      setMoiAussi(true); setNbPart(n => n + 1)
      void attributerPoints({ user_id: userId, action: 'serai_la', evenement_id: ev.id, type_role: 'utilisateur' })
      try {
        const memo = JSON.parse(localStorage.getItem('lotbo_participations') || '{}') as Record<string, boolean>
        memo[ev.id] = true
        localStorage.setItem('lotbo_participations', JSON.stringify(memo))
      } catch { /* sans effet */ }
    }
    setOccupe(false)
  }

  const changerPublic = async () => {
    setMenu(false)
    const pub: PublicPartage = partage.public === 'tous' ? 'abonnes' : 'tous'
    const r = await fetch(`/api/ansanm/partages/${partage.id}`, { method: 'PATCH', headers: await entetesSociaux(), body: JSON.stringify({ public: pub }) }).catch(() => null)
    if (r?.ok) onPublic(partage.id, pub)
  }

  const retirer = async () => {
    setMenu(false)
    const r = await fetch(`/api/ansanm/partages/${partage.id}`, { method: 'DELETE', headers: await entetesSociaux() }).catch(() => null)
    if (r?.ok) onRetire(partage.id)
  }

  const partagerPalier = async () => {
    if (!partage.palier) return
    const url = `${window.location.origin}/anniversaire/${partage.palier.anniversaire_id}`
    if (typeof navigator.share === 'function') { try { await navigator.share({ url }) } catch { /* annulé */ } return }
    try { await navigator.clipboard.writeText(url) } catch { /* sans effet */ }
  }

  const s = partage.palier?.stats ?? {}
  const chiffres = [
    { v: s.evenements ?? 0, l: tp.nbEvenements }, { v: s.villes ?? 0, l: tp.nbVilles }, { v: s.points ?? 0, l: tp.nbPoints },
  ].filter(c => c.v > 0)
  const dateEv = ev?.date_debut ? `${dateLongue(ev.date_debut, langue)}${ev.heure_debut ? ` · ${ev.heure_debut.slice(0, 5)}` : ''}` : null
  const expression = ev ? (tp.expressions as Record<string, string>)[ev.expression] ?? '' : ''

  return (
    <article className="lb-apparait" style={{ background: 'var(--lb-surface, #fff)', border: '1px solid var(--lb-bord, #EBE2D4)', borderRadius: 'calc(18px * var(--lb-rayon, 1))', overflow: 'hidden', boxShadow: '0 2px 10px rgba(26,20,16,.05)', position: 'relative' }}>
      {/* En-tête : auteur, type ou public, moment */}
      <div style={{ display: 'flex', gap: 10, alignItems: 'center', padding: '12px 12px 8px' }}>
        <Link href={`/membre/${auteur.id}`} style={{ display: 'flex', gap: 10, alignItems: 'center', minWidth: 0, flex: 1, textDecoration: 'none', color: 'var(--lb-texte, #1A1410)' }}>
          <AvatarMembre nom={auteur.nom} photo={auteur.photo_url} taille={40} userId={auteur.id} />
          <span style={{ minWidth: 0 }}>
            <b style={{ display: 'block', fontSize: 'calc(13px * var(--lb-echelle, 1))', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{auteur.nom || '—'}</b>
            <span style={{ fontSize: 'calc(11px * var(--lb-echelle, 1))', color: 'var(--lb-doux, #8C5A40)', display: 'flex', alignItems: 'center', gap: 4 }}>
              {partage.type === 'palier'
                ? <span style={{ fontSize: 'calc(10px * var(--lb-echelle, 1))', fontWeight: 800, background: 'var(--lb-puce, #F1E6DC)', borderRadius: 999, padding: '2px 7px', display: 'inline-flex', gap: 3, alignItems: 'center' }}><Icone nom="palier" taille={10} />{tp.etiquettePalier}</span>
                : <><Icone nom={partage.public === 'tous' ? 'globe' : 'cadenas'} taille={11} />{partage.public === 'tous' ? tp.publicTous : tp.publicAbonnes}</>}
              {quand && <span>· {quand}</span>}
            </span>
          </span>
        </Link>
        <button type="button" aria-label={tp.plus} aria-expanded={menu} onClick={() => setMenu(m => !m)}
          style={{ background: 'none', border: 'none', color: 'var(--lb-doux, #8C7A6A)', fontWeight: 900, letterSpacing: 1, fontSize: 'calc(16px * var(--lb-echelle, 1))', cursor: 'pointer', padding: '4px 6px' }}>···</button>
      </div>
      {menu && (
        <div role="menu" style={{ position: 'absolute', right: 12, top: 50, zIndex: 5, background: 'var(--lb-surface, #fff)', border: '1px solid var(--lb-bord, #E8E0D0)', borderRadius: 'calc(12px * var(--lb-rayon, 1))', boxShadow: '0 8px 24px rgba(26,20,16,.15)', fontSize: 'calc(13px * var(--lb-echelle, 1))', overflow: 'hidden', minWidth: 200 }}>
          {mien ? (
            <>
              <button type="button" role="menuitem" onClick={() => void changerPublic()} style={{ ...bouton, border: 'none', borderRadius: 0, justifyContent: 'flex-start', width: '100%', padding: '10px 12px', fontWeight: 600 }}>
                <Icone nom={partage.public === 'tous' ? 'cadenas' : 'globe'} taille={15} />{tp.changerPublic} : {partage.public === 'tous' ? tp.publicAbonnes : tp.publicTous}</button>
              <button type="button" role="menuitem" onClick={() => void retirer()} style={{ ...bouton, border: 'none', borderTop: '1px solid var(--lb-bord, #F1EBE1)', borderRadius: 0, justifyContent: 'flex-start', width: '100%', padding: '10px 12px', fontWeight: 600, color: 'var(--lb-accent, #C8431A)' }}>
                <Icone nom="corbeille" taille={15} />{tp.retirer}</button>
            </>
          ) : (
            <button type="button" role="menuitem" onClick={() => { setMenu(false); setSignaler(true) }} style={{ ...bouton, border: 'none', borderRadius: 0, justifyContent: 'flex-start', width: '100%', padding: '10px 12px', fontWeight: 600 }}>
              <Icone nom="signaler" taille={15} />{tp.signaler}</button>
          )}
        </div>
      )}

      {/* Visuel */}
      {partage.palier && (
        <div style={{ margin: '0 12px', borderRadius: 'calc(14px * var(--lb-rayon, 1))', background: 'linear-gradient(135deg,#1A1410,#3A2418)', color: '#F7F2E8', padding: '22px 16px', textAlign: 'center' }}>
          <div style={{ fontSize: 'calc(40px * var(--lb-echelle, 1))', fontWeight: 900, color: '#E8865F', lineHeight: 1 }}>{libellePalier(partage.palier.palier, langue)}</div>
          <div style={{ fontSize: 'calc(13px * var(--lb-echelle, 1))', marginTop: 4, color: '#D9C9B0' }}>{tp.avecLotbo}</div>
          {chiffres.length > 0 && (
            <div style={{ display: 'flex', justifyContent: 'center', gap: 16, marginTop: 12, fontSize: 'calc(11px * var(--lb-echelle, 1))', color: '#C9B79F' }}>
              {chiffres.map(c => <span key={c.l}><b style={{ display: 'block', color: '#F7F2E8', fontSize: 'calc(16px * var(--lb-echelle, 1))' }}>{nombre(c.v, langue)}</b>{c.l}</span>)}
            </div>
          )}
        </div>
      )}
      {ev && (
        <Link href={cheminEvenement(ev.id, ev.titre)} style={{ display: 'block', margin: '0 12px', borderRadius: 'calc(14px * var(--lb-rayon, 1))', overflow: 'hidden', textDecoration: 'none' }}>
          <div style={{ height: 190, color: '#fff', display: 'flex', flexDirection: 'column', justifyContent: 'flex-end', padding: 14,
            backgroundImage: `linear-gradient(180deg,rgba(26,20,16,.05),rgba(26,20,16,.85)), ${cssUrl(getEventImage(ev.image_url, ev.categorie ?? 'autre'))}`,
            backgroundSize: 'cover', backgroundPosition: 'center' }}>
            <span style={{ alignSelf: 'flex-start', background: 'var(--lb-accent, #C8431A)', borderRadius: 999, padding: '4px 10px', fontSize: 'calc(12px * var(--lb-echelle, 1))', fontWeight: 800, display: 'flex', gap: 6, alignItems: 'center', marginBottom: 8 }}>
              <Icone3D nom="serai-la" taille={16} />{expression}</span>
            <b style={{ fontSize: 'calc(17px * var(--lb-echelle, 1))', lineHeight: 1.25 }}>{ev.titre}</b>
            {(dateEv || ev.ville) && <span style={{ fontSize: 'calc(12px * var(--lb-echelle, 1))', color: '#EADCCB', marginTop: 3 }}>{[dateEv, ev.ville].filter(Boolean).join(' · ')}</span>}
          </div>
        </Link>
      )}

      {/* Actions */}
      <div style={{ display: 'flex', gap: 8, padding: '10px 12px 12px' }}>
        {partage.palier && (
          <>
            {!mien && (
              <button type="button" onClick={() => void feliciter()} disabled={occupe || !!felicite} style={{ ...plein, opacity: felicite ? 0.7 : 1 }}>
                <Icone nom="jaime" taille={15} />{t.membre.feliciter}</button>
            )}
            <button type="button" onClick={() => void partagerPalier()} style={bouton}><Icone nom="partager" taille={15} />{tp.partager}</button>
          </>
        )}
        {ev && (
          <>
            {!mien && (
              moiAussi
                ? <Link href={`${cheminEvenement(ev.id, ev.titre)}?carte=1`} style={bouton}><Icone nom="carte" taille={15} />{tp.creerCarte}</Link>
                : <button type="button" onClick={() => void direMoiAussi()} disabled={occupe} style={plein}><Icone3D nom="serai-la" taille={16} />{tp.moiAussi}</button>
            )}
            <Link href={cheminEvenement(ev.id, ev.titre)} style={bouton}><Icone nom="date" taille={15} />{tp.voirEvenement}</Link>
          </>
        )}
      </div>
      {felicite && <p style={{ margin: '0 12px 12px', fontSize: 'calc(12px * var(--lb-echelle, 1))', color: 'var(--lb-doux, #8C5A40)' }}>{felicite}</p>}
      {ev && (
        <div style={{ padding: '0 12px 12px', fontSize: 'calc(11px * var(--lb-echelle, 1))', color: 'var(--lb-doux, #8C5A40)', display: 'flex', flexDirection: 'column', gap: 4 }}>
          {moiAussi && !mien && <span style={{ fontWeight: 700, color: 'var(--lb-accent, #C8431A)' }}>{tp.moiAussiFait}</span>}
          {nbPart > 0 && <span>{remplirTexte(nbPart === 1 ? tp.seront[0] : tp.seront[1], { n: nombre(nbPart, langue) })}</span>}
          <span style={{ display: 'flex', alignItems: 'center', gap: 4 }}><Icone nom="heure" taille={12} />{tp.disparait}</span>
        </div>
      )}
      {signaler && (
        <SignalerSocial cibleType="partage" cibleId={partage.id} titre={remplirTexte(tp.titreSignaler, { nom: auteur.nom || '—' })} t={t} onFermer={() => setSignaler(false)} />
      )}
    </article>
  )
}
