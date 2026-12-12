'use client'

// Page publique d'un membre (n° 16, maquette du 11 déc. 2026, décisions du 11 déc.).
// Nom, photo, ville, badges, événements publiés ; « Je serai là » et « A été à » si le membre l'a choisi.
// Suivre, Féliciter et le menu « ⋯ » (Bloquer, Signaler). Derrière l'interrupteur « social_leger » :
// tant qu'il est fermé, le visiteur est renvoyé vers son propre profil (ancien comportement du lien /u/…).

import { useCallback, useEffect, useState } from 'react'
import Link from 'next/link'
import { useParams, useRouter } from 'next/navigation'
import { useLangue } from '../../../lib/useLangue'
import { getTraductions } from '../../../lib/i18n'
import { BADGES_CONTRIBUTEUR, BADGES_ORGANISATEUR } from '../../../lib/badges'
import { segmentEvenement } from '../../../lib/lienEvenement'
import type { EvenementMembre, PageMembre } from '../../../lib/social'
import {
  AvatarMembre, FenetreSociale, SignalerSocial, boutonClair, boutonPlein, entetesSociaux, remplirTexte,
} from '../../../components/social/OutilsSociaux'

export default function PageMembrePublique() {
  const params = useParams()
  const router = useRouter()
  const id = params?.id as string
  const { langue } = useLangue()
  const t = getTraductions(langue)
  const ts = t.social
  const locale = langue === 'ht' ? 'fr' : langue
  const [page, setPage] = useState<PageMembre | null>(null)
  const [fenetre, setFenetre] = useState<'feliciter' | 'menu' | 'signaler' | null>(null)
  const [message, setMessage] = useState('')
  const [envoi, setEnvoi] = useState(false)

  const charger = useCallback(async () => {
    const r = await fetch(`/api/membre/${encodeURIComponent(id)}`, { headers: await entetesSociaux() }).catch(() => null)
    const d = r?.ok ? await r.json() as PageMembre : null
    if (d && !d.visible) { window.location.replace('/profil?utm_source=share&utm_medium=deeplink&utm_campaign=profile'); return }
    setPage(d ?? { visible: true, active: false, introuvable: true })
  }, [id])

  useEffect(() => {
    const minuterie = setTimeout(() => { void charger() }, 0)
    return () => clearTimeout(minuterie)
  }, [charger])

  const date = (iso: string | null, mois: 'long' | 'short' = 'short') => iso
    ? new Date(iso).toLocaleDateString(locale, { day: 'numeric', month: mois, ...(mois === 'long' ? { year: 'numeric' as const } : {}) })
    : ''

  const action = async (chemin: string, methode: 'POST' | 'DELETE') => {
    setEnvoi(true); setMessage('')
    const r = await fetch(`/api/membre/${encodeURIComponent(id)}/${chemin}`, { method: methode, headers: await entetesSociaux() }).catch(() => null)
    const d = r ? await r.json().catch(() => ({})) as { error?: string; prochaine?: string } : { error: 'RESEAU' }
    setEnvoi(false)
    if (r?.ok) return d
    if (d.error === 'CONNEXION') router.push(`/login?redirect=/membre/${id}`)
    else if (d.error === 'RESTREINT') setMessage(ts.membre.restreint)
    else if (d.error !== 'DEJA') setMessage(ts.membre.erreur)
    return null
  }

  const basculerSuivi = async () => {
    if (!page?.relation) return
    const ok = await action('suivre', page.relation.je_suis ? 'DELETE' : 'POST')
    if (ok) void charger()
  }
  const feliciter = async () => {
    const ok = await action('feliciter', 'POST')
    setFenetre(null)
    if (ok) { setMessage(ts.membre.felicitationEnvoyee); void charger() }
  }
  const basculerBlocage = async () => {
    if (!page?.relation) return
    const bloque = page.relation.bloque_par_moi
    const ok = await action('bloquer', bloque ? 'DELETE' : 'POST')
    setFenetre(null)
    if (ok) { if (!bloque) setMessage(ts.membre.bloque); void charger() }
  }

  const fond: React.CSSProperties = { minHeight: '100dvh', background: '#F7F2E8', color: '#1A1410' }
  const carte: React.CSSProperties = { background: 'white', border: '1px solid #E8E0D0', borderRadius: 16, padding: 16, marginBottom: 12 }

  if (!page) return <div style={{ ...fond, display: 'grid', placeItems: 'center' }}><p style={{ color: '#8C5A40' }}>…</p></div>

  const entete = (
    <header style={{ background: '#1A1410', color: '#F7F2E8', padding: '14px 16px', display: 'flex', alignItems: 'center', gap: 10 }}>
      <button type="button" onClick={() => router.back()} aria-label="‹" style={{ background: 'none', border: 'none', color: '#F7F2E8', fontSize: 22, cursor: 'pointer', padding: 0 }}>‹</button>
      <span style={{ fontWeight: 700 }}>{ts.membre.retour}</span>
    </header>
  )

  if (page.introuvable || page.prive || !page.membre) {
    return (
      <div style={fond}>{entete}
        <p style={{ textAlign: 'center', color: '#8C5A40', padding: 40 }}>{page.prive ? ts.membre.prive : ts.membre.introuvable}</p>
      </div>
    )
  }

  const m = page.membre
  const rel = page.relation
  const nom = m.nom || t.classement?.membreParDefaut || '—'
  const libelleBadge = (type: 'contributeur' | 'organisateur', badgeId: string) => {
    const liste = type === 'contributeur' ? BADGES_CONTRIBUTEUR : BADGES_ORGANISATEUR
    const def = liste.find(b => b.id === badgeId)
    const trad = (t.profil.badges[type] as Record<string, { label?: string }>)[badgeId]?.label ?? def?.label ?? badgeId
    return `${def?.emoji ?? '🏅'} ${trad}`
  }
  const ligneEv = (e: EvenementMembre, etiquette: string) => (
    <Link key={`${etiquette}-${e.id}`} href={`/evenement/${segmentEvenement(e.id, e.titre)}`}
      style={{ display: 'flex', gap: 10, alignItems: 'center', padding: '10px 0', borderTop: '1px solid #F0E8DA', textDecoration: 'none', color: 'inherit' }}>
      <span style={{ fontSize: 11, fontWeight: 700, color: '#C8431A', background: 'rgba(200,67,26,.1)', borderRadius: 999, padding: '2px 8px', flex: 'none' }}>{etiquette}</span>
      <span style={{ fontSize: 14, minWidth: 0, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
        {e.titre}{e.ville ? ` · ${e.ville}` : ''}{e.date_debut ? ` · ${date(e.date_debut)}` : ''}
      </span>
    </Link>
  )
  const nbAbonnes = m.nb_abonnes ?? 0

  return (
    <div style={fond}>
      {entete}
      <main style={{ maxWidth: 560, margin: '0 auto', padding: 16 }}>
        {!page.active && <p style={{ background: '#FBE7DC', color: '#7A3A18', borderRadius: 10, padding: '8px 12px', fontSize: 12, margin: '0 0 12px' }}>{ts.membre.apercuAdmin}</p>}
        {page.moi && <p style={{ background: 'white', border: '1px solid #E8E0D0', color: '#8C5A40', borderRadius: 10, padding: '8px 12px', fontSize: 12, margin: '0 0 12px' }}>{ts.membre.moi}</p>}

        <section style={{ ...carte, textAlign: 'center', padding: 20 }}>
          <div style={{ display: 'flex', justifyContent: 'center' }}><AvatarMembre nom={nom} photo={m.photo_url} taille={72} /></div>
          <h1 style={{ fontSize: 20, margin: '10px 0 2px' }}>{nom}</h1>
          <p style={{ color: '#8C5A40', fontSize: 13, margin: 0 }}>
            {[m.ville, m.membre_depuis ? remplirTexte(ts.membre.membreDepuis, { date: new Date(m.membre_depuis).toLocaleDateString(locale, { month: 'long', year: 'numeric' }) }) : null].filter(Boolean).join(' · ')}
          </p>
          {m.badges.length > 0 && (
            <div style={{ display: 'flex', gap: 6, justifyContent: 'center', flexWrap: 'wrap', marginTop: 10 }}>
              {m.badges.map(b => <span key={b.type} style={{ fontSize: 12, background: '#FAF0D2', color: '#9A7410', borderRadius: 999, padding: '3px 10px', fontWeight: 700 }}>{libelleBadge(b.type, b.id)}</span>)}
            </div>
          )}
          {m.nb_abonnes !== null && <p style={{ fontSize: 13, color: '#3D2F25', margin: '10px 0 0' }}><b>{nbAbonnes}</b> {ts.membre.abonnes[nbAbonnes > 1 ? 1 : 0]}</p>}

          {!page.moi && (
            <>
              {!m.autorise_abonnes && <p style={{ fontSize: 13, color: '#8C5A40', margin: '10px 0 0' }}>{ts.membre.nonSuivable}</p>}
              {rel?.connecte ? (
                <div style={{ display: 'flex', gap: 8, marginTop: 14 }}>
                  {m.autorise_abonnes && (
                    <button type="button" onClick={basculerSuivi} disabled={envoi}
                      style={rel.je_suis ? { ...boutonClair, flex: 1 } : boutonPlein}>{rel.je_suis ? ts.membre.suivi : ts.membre.suivre}</button>
                  )}
                  <button type="button" onClick={() => setFenetre('feliciter')} disabled={envoi || !!rel.felicite_jusqu_au}
                    style={{ ...boutonClair, flex: 1, opacity: rel.felicite_jusqu_au ? 0.55 : 1, cursor: rel.felicite_jusqu_au ? 'not-allowed' : 'pointer' }}>
                    {rel.felicite_jusqu_au ? remplirTexte(ts.membre.dejaFelicite, { date: date(rel.felicite_jusqu_au) }) : ts.membre.feliciter}
                  </button>
                  <button type="button" onClick={() => setFenetre('menu')} aria-label={ts.membre.plus} style={{ ...boutonClair, padding: '12px 14px' }}>⋯</button>
                </div>
              ) : (
                <div style={{ marginTop: 14 }}>
                  <p style={{ fontSize: 13, color: '#8C5A40', margin: '0 0 8px' }}>{ts.membre.connexion}</p>
                  <Link href={`/login?redirect=/membre/${id}`} style={{ ...boutonPlein, display: 'inline-block', textDecoration: 'none' }}>{ts.membre.seConnecter}</Link>
                </div>
              )}
              {message && <p role="status" style={{ fontSize: 13, color: '#3D2F25', margin: '10px 0 0' }}>{message}</p>}
            </>
          )}
        </section>

        <section style={carte}>
          <h2 style={{ fontSize: 15, margin: '0 0 4px' }}>{ts.membre.contributions}</h2>
          {m.publies.length === 0 && m.badges.length === 0
            ? <p style={{ fontSize: 13, color: '#8C5A40', margin: '8px 0 0' }}>{ts.membre.aucuneContribution}</p>
            : <>
                {m.publies.map(e => ligneEv(e, ts.membre.publie))}
                {m.badges.map(b => (
                  <div key={`badge-${b.type}`} style={{ display: 'flex', gap: 10, alignItems: 'center', padding: '10px 0', borderTop: '1px solid #F0E8DA' }}>
                    <span style={{ fontSize: 11, fontWeight: 700, color: '#9A7410', background: '#FAF0D2', borderRadius: 999, padding: '2px 8px' }}>{ts.membre.badge}</span>
                    <span style={{ fontSize: 14 }}>{libelleBadge(b.type, b.id)} ({b.type === 'contributeur' ? ts.membre.badgeContributeur : ts.membre.badgeOrganisateur}, {b.nb})</span>
                  </div>
                ))}
              </>}
        </section>

        {m.participations && (m.participations.a_venir.length > 0 || m.participations.passees.length > 0) && (
          <section style={carte}>
            {m.participations.a_venir.length > 0 && <>
              <h2 style={{ fontSize: 15, margin: '0 0 4px' }}>{ts.membre.seraLa}</h2>
              {m.participations.a_venir.map(e => ligneEv(e, ts.membre.seraLa))}
            </>}
            {m.participations.passees.length > 0 && <>
              <h2 style={{ fontSize: 15, margin: m.participations.a_venir.length ? '14px 0 4px' : '0 0 4px' }}>{ts.membre.aEteA}</h2>
              {m.participations.passees.map(e => ligneEv(e, ts.membre.aEteA))}
            </>}
          </section>
        )}
      </main>

      {fenetre === 'feliciter' && (
        <FenetreSociale titre={remplirTexte(ts.feliciter.titre, { nom })} onFermer={() => setFenetre(null)}>
          <p style={{ fontSize: 40, textAlign: 'center', margin: '4px 0' }} aria-hidden="true">👏</p>
          <p style={{ color: '#3D2F25', fontSize: 14, lineHeight: 1.5, margin: '0 0 16px' }}>{ts.feliciter.texte}</p>
          <div style={{ display: 'flex', gap: 8 }}>
            <button type="button" onClick={feliciter} disabled={envoi} style={boutonPlein}>{ts.feliciter.envoyer}</button>
            <button type="button" onClick={() => setFenetre(null)} style={boutonClair}>{ts.feliciter.annuler}</button>
          </div>
        </FenetreSociale>
      )}
      {fenetre === 'menu' && (
        <FenetreSociale titre={nom} onFermer={() => setFenetre(null)}>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
            <button type="button" onClick={basculerBlocage} disabled={envoi} style={{ ...boutonClair, textAlign: 'left' }}>
              {remplirTexte(rel?.bloque_par_moi ? ts.membre.debloquer : ts.membre.bloquer, { nom })}
            </button>
            <button type="button" onClick={() => setFenetre('signaler')} style={{ ...boutonClair, textAlign: 'left', color: '#b42828' }}>{ts.membre.signaler}</button>
          </div>
        </FenetreSociale>
      )}
      {fenetre === 'signaler' && (
        <SignalerSocial cibleType="profil" cibleId={m.id} titre={remplirTexte(ts.signaler.titreProfil, { nom })} t={ts} onFermer={() => setFenetre(null)} />
      )}
    </div>
  )
}
