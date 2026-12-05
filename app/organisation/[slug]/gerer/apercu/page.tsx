'use client'

// Gérer une organisation › Aperçu (5 déc. 2026) : même modèle que l'Aperçu du profil.
// Bienvenue animée, carte de l'organisation en haut, chiffres, progression du badge vérifié,
// prochains événements et message de l'Assistant IA LOTBO choisi par des règles sur les
// vraies données (jamais d'appel IA). Son une fois par visite ; animations coupées si
// l'appareil demande de réduire les mouvements.

import { useEffect, useState } from 'react'
import Link from 'next/link'
import { useParams } from 'next/navigation'
import { supabase } from '../../../../../lib/supabase'
import { useLangue } from '../../../../../lib/useLangue'
import { getTraductions } from '../../../../../lib/i18n'
import { jouerBipLoyita } from '../../../../../lib/sonLoyita'
import type fr from '../../../../messages/fr.json'
import { useDonneesGestion } from '../../../../../lib/organisation/contexteGestion'
import { CSS_APERCU } from '../../../../../components/profil/ApercuProfil'
import CompteurAnime from '../../../../../components/CompteurAnime'
import { Icone } from '../../../../../components/IconesEvenement'

interface EvenementCourt { id: string; titre: string | null; date_debut: string | null; ville: string | null }

const CLE_BIENVENUE = 'lotbo_org_bienvenue_vu'
const CLE_SON = 'lotbo_apercu_son_session'
const remplir = (s: string, v: Record<string, string | number>) => s.replace(/\{(\w+)\}/g, (_, k: string) => String(v[k] ?? ''))

const CSS_ORG = `
.oa-carte{background:#fff;border:1px solid #E8E0D0;border-radius:16px;padding:18px;margin-bottom:12px;display:flex;gap:16px;align-items:center;flex-wrap:wrap}
.oa-logo{width:72px;height:72px;border-radius:16px;object-fit:cover;background:#C8431A;flex:none}
.oa-chip{display:inline-flex;align-items:center;gap:6px;padding:5px 12px;border-radius:999px;font-size:13px;font-weight:700}
`

export default function ApercuOrganisation() {
  const params = useParams()
  const slug = params.slug as string
  const donnees = useDonneesGestion()
  const { langue } = useLangue()
  const tr = getTraductions(langue) as typeof fr
  const tg = tr.organisation.gestion
  const t = tg.apercu
  const locale = langue === 'ht' ? 'fr' : langue

  const [premiere] = useState(() => {
    try { return typeof window !== 'undefined' && !localStorage.getItem(CLE_BIENVENUE) } catch { return false }
  })
  const [mots, setMots] = useState(0)
  const [visible, setVisible] = useState(false)
  const [ferme, setFerme] = useState(false)
  const [prochains, setProchains] = useState<EvenementCourt[] | null>(null)

  const titre = (premiere ? t.bienvenue : t.bonRetour).split(' ')

  useEffect(() => {
    try { localStorage.setItem(CLE_BIENVENUE, '1') } catch { /* stockage indisponible */ }
    const reduit = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
    const minuteries: ReturnType<typeof setTimeout>[] = []
    if (reduit) {
      minuteries.push(setTimeout(() => { setMots(titre.length); setVisible(true) }, 0))
    } else {
      titre.forEach((_, i) => minuteries.push(setTimeout(() => setMots(i + 1), 120 * i)))
      minuteries.push(setTimeout(() => setVisible(true), 60))
    }
    minuteries.push(setTimeout(() => {
      try {
        if (!sessionStorage.getItem(CLE_SON)) { sessionStorage.setItem(CLE_SON, '1'); jouerBipLoyita() }
      } catch { /* stockage indisponible */ }
    }, reduit ? 0 : 900))
    return () => minuteries.forEach(clearTimeout)
    // Animation jouée une fois à l'ouverture de l'Aperçu
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const orgId = donnees?.org.id
  useEffect(() => {
    if (!orgId) return
    let actif = true
    ;(async () => {
      const { data: s } = await supabase.auth.getSession()
      if (!s.session) return
      const res = await fetch(`/api/organisation/${orgId}/evenements?vue=a_venir`, { headers: { Authorization: `Bearer ${s.session.access_token}` } })
      const json = res.ok ? await res.json() as { evenements: EvenementCourt[] } : { evenements: [] }
      if (actif) setProchains(json.evenements.slice(0, 4))
    })()
    return () => { actif = false }
  }, [orgId])

  if (!donnees) return null
  const { org, role, compteurs, badges } = donnees
  const c = badges.criteres
  const base = `/organisation/${slug}/gerer`
  const gestionnaire = role === 'owner' || role === 'admin'
  const criteresOk = [c.profil_complet, c.evenements.ok, c.anciennete, c.signalements].filter(Boolean).length
  const pct = Math.round((criteresOk / 4) * 100)
  const total = compteurs.a_venir + compteurs.en_cours + compteurs.passes
  const restantEvts = Math.max(0, c.evenements.seuil - c.evenements.n)
  const lienAjouter = `/ajouter?organisation_id=${org.id}&organisateur=${encodeURIComponent(org.nom)}`
  const fmtDate = new Intl.DateTimeFormat(locale, { day: 'numeric', month: 'short' })

  // Message de l'Assistant : une seule règle, la plus utile
  let message: string
  let action: { href: string; label: string } = { href: lienAjouter, label: `+ ${tg.ajouter}` }
  if (total === 0 && compteurs.brouillons === 0) message = t.msgPremier
  else if (compteurs.brouillons > 0) {
    message = compteurs.brouillons === 1 ? t.msgBrouillons1 : remplir(t.msgBrouillonsN, { n: compteurs.brouillons })
    action = { href: `${base}/evenements/brouillons`, label: t.voirBrouillons }
  } else if (compteurs.a_venir === 0) message = t.msgAucunAVenir
  else if (!c.profil_complet && gestionnaire) {
    message = t.msgProfil
    action = { href: `${base}/reglages`, label: tg.completer }
  } else if (!c.evenements.ok) message = restantEvts === 1 ? t.msgEvts1 : remplir(t.msgEvtsN, { n: restantEvts })
  else if (badges.verifie) message = t.msgBravo
  else message = compteurs.a_venir === 1 ? t.msgAVenir1 : remplir(t.msgAVenirN, { n: compteurs.a_venir })

  const tuiles: { n: number; label: string; href: string; couleur: string }[] = [
    { n: compteurs.a_venir, label: tg.vues.a_venir, href: `${base}/evenements/a-venir`, couleur: '#C8431A' },
    { n: compteurs.en_cours, label: tg.vues.en_cours, href: `${base}/evenements/en-cours`, couleur: '#1A1410' },
    { n: compteurs.passes, label: tg.vues.passes, href: `${base}/evenements/passes`, couleur: '#5C4A3E' },
    { n: compteurs.brouillons, label: tg.brouillons, href: `${base}/evenements/brouillons`, couleur: '#B8901C' },
  ]

  return (
    <section style={{ maxWidth: 1080 }}>
      <style>{CSS_APERCU + CSS_ORG}</style>
      <h1 className="ap-bv" aria-label={titre.join(' ')} style={{ fontFamily: 'serif', fontStyle: 'italic', fontSize: 26, margin: 0, minHeight: 32 }}>
        {titre.map((m, i) => <span key={i} aria-hidden="true" className={i < mots ? 'v' : ''}>{m}&nbsp;</span>)}
      </h1>
      <p style={{ color: '#8C5A40', margin: '4px 0 16px', fontSize: 14 }}>{t.sous}</p>

      {/* Carte de l'organisation, en haut */}
      <div className="oa-carte">
        {org.logo_url
          // eslint-disable-next-line @next/next/no-img-element
          ? <img src={org.logo_url} alt="" className="oa-logo" />
          : <span className="oa-logo" aria-hidden="true" />}
        <div style={{ flex: 1, minWidth: 200 }}>
          <p style={{ fontSize: 22, fontWeight: 800, margin: 0, color: '#1A1410' }}>{org.nom}</p>
          <p style={{ fontSize: 14, color: '#8C5A40', margin: '4px 0 10px' }}>{remplir(t.tonRole, { role: tr.organisations.roles[role] })}</p>
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
            <span className="oa-chip" style={badges.verifie ? { background: '#1A1410', color: '#D4A820' } : { background: '#F3E9DF', color: '#8C5A40' }}>
              <Icone nom={badges.verifie ? 'coche' : 'badge'} taille={14} />{badges.verifie ? t.verifie : t.nonVerifie}
            </span>
            <Link href={`/organisation/${slug}`} className="oa-chip" style={{ background: '#F7F2E8', color: '#C8431A', textDecoration: 'none', border: '1px solid #E8E0D0' }}>
              <Icone nom="oeil" taille={14} />{tg.voirPage}
            </Link>
          </div>
        </div>
      </div>

      <div className="ap-g4">
        {tuiles.map(x => (
          <Link key={x.label} href={x.href} className="ap-k" style={{ textDecoration: 'none', color: x.couleur }}>
            <b><CompteurAnime valeur={x.n} locale={locale} /></b><small>{x.label}</small>
          </Link>
        ))}
      </div>

      <div className="ap-g2" style={ferme ? { gridTemplateColumns: 'minmax(0,1fr)' } : undefined}>
        <div className="ap-k">
          {badges.verifie ? (
            <p style={{ fontWeight: 700, margin: '0 0 12px', fontSize: 14 }}>✓ {t.verifieOk}</p>
          ) : (
            <>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', gap: 8 }}>
                <p style={{ fontWeight: 700, margin: '0 0 8px', fontSize: 14 }}>{remplir(t.progressionVerifie, { n: criteresOk })}</p>
                <Link href={`${base}/badges`} style={{ color: '#C8431A', fontWeight: 700, fontSize: 13, textDecoration: 'none', flex: 'none' }}>{t.voirCriteres}</Link>
              </div>
              <div className="ap-prog" role="progressbar" aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100}>
                <div style={{ width: visible ? `${pct}%` : 0 }} />
              </div>
              <p style={{ color: '#8C5A40', fontSize: 12, margin: '6px 0 12px' }}>
                {tg.criteres.evenements.replace('{n}', String(c.evenements.n)).replace('{seuil}', String(c.evenements.seuil))}
              </p>
            </>
          )}
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline' }}>
            <p style={{ fontWeight: 700, margin: '0 0 2px', fontSize: 14 }}>{t.prochains}</p>
            {compteurs.a_venir > 0 && <Link href={`${base}/evenements/a-venir`} style={{ color: '#C8431A', fontWeight: 700, fontSize: 13, textDecoration: 'none' }}>{t.voirTout}</Link>}
          </div>
          {prochains === null ? (
            <p style={{ color: '#8C5A40', fontSize: 13, margin: '6px 0 0' }}>…</p>
          ) : prochains.length === 0 ? (
            <p style={{ color: '#8C5A40', fontSize: 13, margin: '6px 0 0' }}>{t.aucunProchain}</p>
          ) : prochains.map(e => (
            <a key={e.id} href={`/evenement/${e.id}`} className="ap-li" style={{ textDecoration: 'none' }}>
              <span style={{ color: '#C8431A', display: 'inline-flex' }}><Icone nom="date" taille={16} /></span>
              <span style={{ flex: 1, minWidth: 0, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{e.titre || tg.sansTitre}</span>
              <span style={{ color: '#8C5A40', fontSize: 12, flex: 'none' }}>
                {e.date_debut ? fmtDate.format(new Date(`${e.date_debut}T12:00:00`)) : ''}{e.ville ? ` · ${e.ville}` : ''}
              </span>
            </a>
          ))}
        </div>

        {!ferme && <div className={`ap-bulle${visible ? ' v' : ''}`} role="status">
          <div style={{ display: 'flex', gap: 10, alignItems: 'center' }}>
            <span className="ap-blob" aria-hidden="true" />
            <b style={{ fontSize: 13 }}>{tr.profil.apercu.assistant}</b>
          </div>
          <p style={{ margin: 0, fontSize: 14, lineHeight: 1.55 }}>{message}</p>
          <div style={{ display: 'flex', gap: 8, marginTop: 'auto', flexWrap: 'wrap' }}>
            <Link href={action.href} style={{ background: '#C8431A', color: '#fff', borderRadius: 999, padding: '8px 14px', fontSize: 13, fontWeight: 700, textDecoration: 'none' }}>{action.label}</Link>
            <button type="button" onClick={() => setFerme(true)} style={{ background: 'none', border: '1px solid #5C4A3E', color: '#C9B79F', borderRadius: 999, padding: '8px 14px', fontSize: 13, cursor: 'pointer' }}>{tr.profil.apercu.plusTard}</button>
          </div>
        </div>}
      </div>
    </section>
  )
}
