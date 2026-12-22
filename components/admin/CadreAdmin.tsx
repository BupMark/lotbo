'use client'

// Cadre de l'espace admin : rail de rubriques (se déploie au survol sur ordinateur,
// noms sous les icônes sur tablette, barre du bas sur téléphone), barre du haut avec
// recherche, sous-menu de la rubrique, puis le contenu.

import { useEffect, useRef, useState } from 'react'
import Link from 'next/link'
import { Icone } from '../IconesEvenement'
import { supabase } from '../../lib/supabase'
import { type CleCompteur, type RubriqueAdmin, type VueAdmin, cheminDe, libelleRubrique, libelleVue, libelleGroupe } from './vuesAdmin'
import { type TextesAdmin, remplir } from '../../lib/textesAdmin'
import type { PreferencesAdmin } from './preferencesAdmin'

export type TypeRecherche = 'evenements' | 'membres' | 'ville'

const CSS = `
.adm { min-height: 100dvh; background: var(--lb-fond, #F7F2E8); color: var(--lb-texte, #1A1410); }
.adm-rail { position: fixed; top: 0; bottom: 0; left: 0; z-index: 60; width: 56px; background: var(--adm-rail); display: flex; flex-direction: column; overflow: hidden; transition: width .18s ease, box-shadow .18s ease; }
.adm-rail:hover, .adm-rail:focus-within { width: 212px; box-shadow: 8px 0 24px rgba(0,0,0,.25); }
.adm-logo { height: 56px; flex: none; display: flex; align-items: center; padding: 0 18px; white-space: nowrap; text-decoration: none; }
.adm-it { display: flex; align-items: center; gap: 14px; height: 42px; padding: 0 18px; color: #C9B79F; font-size: calc(13px * var(--lb-echelle, 1)); font-weight: 600; white-space: nowrap; background: none; border: none; width: 100%; text-align: left; cursor: pointer; text-decoration: none; position: relative; }
.adm-it:hover { color: #F7F2E8; background: color-mix(in srgb, var(--lb-surface, #FFFFFF) 5%, transparent); }
.adm-it.on { color: #F7F2E8; background: color-mix(in srgb, var(--adm-accent) 28%, transparent); box-shadow: inset 3px 0 var(--adm-accent); }
.adm-lb { opacity: 0; transition: opacity .12s; }
.adm-rail:hover .adm-lb, .adm-rail:focus-within .adm-lb { opacity: 1; }
.adm-pt { position: absolute; top: 9px; left: 32px; width: 8px; height: 8px; border-radius: 50%; background: var(--adm-accent); border: 1.5px solid var(--adm-rail); }
.adm-profil-menu { margin: 0 8px 6px; background: #2A211B; border-radius: calc(10px * var(--lb-rayon, 1)); padding: 4px 0; }
.adm-droite { margin-left: 56px; min-width: 0; }
.adm-haut { position: sticky; top: 0; z-index: 40; height: 52px; background: var(--adm-rail); display: flex; align-items: center; padding: 0 16px; }
.adm-recherche { position: relative; flex: 1; max-width: 460px; margin: 0 auto; }
.adm-recherche label { display: flex; align-items: center; gap: 8px; background: color-mix(in srgb, var(--lb-surface, #FFFFFF) 10%, transparent); border-radius: 999px; padding: 7px 14px; color: #C9B79F; }
.adm-recherche input { flex: 1; min-width: 0; background: none; border: none; outline: none; color: #F7F2E8; font-size: calc(14px * var(--lb-echelle, 1)); }
.adm-recherche input::placeholder { color: #C9B79F; }
.adm-kbd { font-size: calc(11px * var(--lb-echelle, 1)); opacity: .7; white-space: nowrap; }
.adm-choix { position: absolute; top: calc(100% + 6px); left: 0; right: 0; background: var(--lb-surface, #FFFFFF); border: 1px solid var(--lb-bord, #E8E0D0); border-radius: calc(12px * var(--lb-rayon, 1)); box-shadow: 0 12px 30px rgba(0,0,0,.18); padding: 6px; }
.adm-choix button { display: flex; align-items: center; gap: 10px; width: 100%; background: none; border: none; border-radius: calc(8px * var(--lb-rayon, 1)); padding: 9px 10px; font-size: calc(13px * var(--lb-echelle, 1)); color: var(--lb-texte, #1A1410); cursor: pointer; text-align: left; }
.adm-choix button:hover, .adm-choix button:focus-visible { background: var(--lb-fond, #F7F2E8); outline: none; }
.adm-corps { display: flex; align-items: flex-start; }
.adm-sous { position: sticky; top: 52px; width: 216px; flex: none; height: calc(100dvh - 52px); overflow-y: auto; background: var(--lb-puce, #F2EBDD); border-right: 1px solid var(--lb-bord, #E8E0D0); padding: 16px 10px; }
.adm-sous-t { font-size: calc(11px * var(--lb-echelle, 1)); font-weight: 700; color: var(--lb-doux, #8C5A40); margin: 0 0 8px 10px; text-transform: uppercase; letter-spacing: .05em; }
.adm-sous-g { font-size: calc(11px * var(--lb-echelle, 1)); font-weight: 700; color: var(--lb-doux, #8C5A40); margin: 16px 0 8px 10px; text-transform: uppercase; letter-spacing: .05em; }
.adm-sv { display: flex; align-items: center; justify-content: space-between; gap: 8px; width: 100%; font-size: calc(13px * var(--lb-echelle, 1)); color: var(--lb-texte, #1A1410); padding: 8px 10px; border-radius: calc(9px * var(--lb-rayon, 1)); background: none; border: none; cursor: pointer; text-align: left; text-decoration: none; }
.adm-sv:hover { background: color-mix(in srgb, var(--lb-surface, #FFFFFF) 60%, transparent); }
.adm-sv.on { background: var(--lb-surface, #FFFFFF); color: var(--adm-accent); font-weight: 700; box-shadow: inset 0 0 0 1px var(--lb-bord, #E8E0D0); }
.adm-sv b { font-size: calc(11px * var(--lb-echelle, 1)); font-weight: 700; background: rgba(26,20,16,.07); color: var(--lb-doux, #8C5A40); border-radius: 999px; padding: 1px 8px; }
.adm-sv.on b { background: var(--adm-accent); color: white; }
.adm-contenu { flex: 1; min-width: 0; padding: 20px 24px 64px; }
.adm-ariane { display: flex; align-items: center; gap: 6px; font-size: calc(12px * var(--lb-echelle, 1)); color: var(--lb-doux, #8C5A40); margin: 0 0 16px; }
.adm-ariane strong { color: var(--lb-texte, #1A1410); }
.adm-bas { display: none; }
.adm-liste-mobile { display: none; }
.adm-profil-mobile { position: fixed; inset: 0; z-index: 55; background: rgba(26,20,16,.45); display: flex; flex-direction: column; justify-content: flex-end; }
@media (min-width: 768px) { .adm-profil-mobile { display: none; } }

/* Tablette : noms sous les icônes, pas de survol */
@media (max-width: 1023px) {
  .adm-rail, .adm-rail:hover, .adm-rail:focus-within { width: 84px; box-shadow: none; }
  .adm-it { flex-direction: column; justify-content: center; gap: 4px; height: 62px; padding: 0 4px; font-size: calc(10.5px * var(--lb-echelle, 1)); text-align: center; white-space: normal; line-height: 1.15; }
  .adm-lb { opacity: 1; }
  .adm-pt { left: 48px; top: 8px; }
  .adm-logo { justify-content: center; padding: 0; }
  .adm-logo img { margin-left: 0 !important; }
  .adm-logo .adm-lb { display: none; }
  .adm-droite { margin-left: 84px; }
  .adm-profil-it .adm-lb { display: none; }
  .adm-sous { width: 190px; }
}
/* Téléphone : barre du bas, sous-menu en liste plein écran */
@media (max-width: 767px) {
  .adm-rail { display: none; }
  .adm-droite { margin-left: 0; padding-bottom: calc(64px + env(safe-area-inset-bottom)); }
  .adm-haut { padding: 0 10px; }
  .adm-kbd { display: none; }
  .adm-sous { display: none; }
  .adm-contenu { padding: 14px 12px 32px; }
  .adm-racine .adm-contenu-vue { display: none; }
  .adm-racine .adm-liste-mobile { display: block; }
  .adm-bas { display: flex; position: fixed; left: 0; right: 0; bottom: 0; z-index: 60; background: var(--adm-rail); padding: 6px 4px calc(8px + env(safe-area-inset-bottom)); }
  .adm-bas button { flex: 1; display: flex; flex-direction: column; align-items: center; gap: 3px; background: none; border: none; color: rgba(255,255,255,.55); font-size: calc(10px * var(--lb-echelle, 1)); font-weight: 700; cursor: pointer; position: relative; }
  .adm-bas button.on { color: var(--adm-accent); }
  .adm-bas .adm-pt { left: calc(50% + 6px); top: -2px; }
}
/* Préférences : rail toujours déplié (ordinateur), densité compacte */
@media (min-width: 1024px) {
  .adm-deplie .adm-rail, .adm-deplie .adm-rail:hover { width: 212px; box-shadow: none; }
  .adm-deplie .adm-lb { opacity: 1; }
  .adm-deplie .adm-droite { margin-left: 212px; }
}
.adm-compacte .adm-sv { padding: 5px 10px; font-size: calc(12.5px * var(--lb-echelle, 1)); }
.adm-compacte .adm-contenu { padding-top: 14px; font-size: calc(13px * var(--lb-echelle, 1)); }
.adm-compacte .orgs-ligne { padding-top: 6px !important; padding-bottom: 6px !important; }
@media (prefers-reduced-motion: reduce) { .adm-rail, .adm-lb { transition: none; } }
`

export default function CadreAdmin({ rubriques: toutesRubriques, rubrique, vue, estRacine, compteurs, aTraiterParRubrique, prenom, email, preferences, ta, locale, onNaviguer, onRecherche, children }: {
  ta: TextesAdmin
  locale: string
  rubriques: RubriqueAdmin[]
  preferences: PreferencesAdmin
  rubrique: RubriqueAdmin
  vue: VueAdmin | null
  estRacine: boolean
  compteurs: Partial<Record<CleCompteur, number>>
  aTraiterParRubrique: Record<string, boolean>
  prenom: string
  email: string
  onNaviguer: (chemin: string) => void
  onRecherche: (type: TypeRecherche, q: string) => void
  children: React.ReactNode
}) {
  const rubriques = toutesRubriques.filter(r => !r.cachee)
  const rubriquesRail = rubriques.filter(r => !r.separee)
  const rubriquesSeparees = rubriques.filter(r => r.separee)
  // Peu de rubriques (enquêteur admin) : toutes tiennent dans la barre du bas
  const rubriquesBas = rubriques.length <= 4 ? rubriques : preferences.rubriquesBas.map(id => rubriques.find(r => r.id === id)).filter((r): r is RubriqueAdmin => !!r).slice(0, 4)
  const rubriquesPlus = rubriques.filter(r => !rubriquesBas.includes(r))
  const [q, setQ] = useState('')
  const [choixOuvert, setChoixOuvert] = useState(false)
  const champRef = useRef<HTMLInputElement>(null)
  const [profilOuvert, setProfilOuvert] = useState(false)
  const [profilMobileOuvert, setProfilMobileOuvert] = useState(false)

  // Ctrl K / ⌘ K : aller à la recherche
  useEffect(() => {
    const surTouche = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); champRef.current?.focus() }
      if (e.key === 'Escape') { setChoixOuvert(false); setProfilOuvert(false) }
    }
    window.addEventListener('keydown', surTouche)
    return () => window.removeEventListener('keydown', surTouche)
  }, [])

  const lancer = (type: TypeRecherche) => {
    const terme = q.trim()
    if (!terme) return
    onRecherche(type, terme)
    setChoixOuvert(false)
    setQ('')
    champRef.current?.blur()
  }

  const initiales = (prenom || email || 'A').split(/[\s@.]+/).filter(Boolean).slice(0, 2).map(m => m[0]?.toUpperCase()).join('')
  const compte = (v: VueAdmin) => (v.compteur ? compteurs[v.compteur] : undefined)

  const sousMenu = (classeVue: string) => (
    <>
      <p className="adm-sous-t">{libelleRubrique(rubrique, ta)}</p>
      {rubrique.id === 'agent' && (
        <p className="adm-sous-g" style={{ display: 'flex', alignItems: 'center', gap: 6, textTransform: 'none', letterSpacing: 0 }}>
          <span aria-hidden="true" style={{ width: 8, height: 8, borderRadius: '50%', background: (compteurs.agentEnCours ?? 0) > 0 ? 'var(--lb-accent, #C8431A)' : '#B9CFA0' }} />
          {(compteurs.agentEnCours ?? 0) > 0 ? remplir(ta.agent.statutTravail, { n: compteurs.agentEnCours ?? 0 }) : ta.agent.statutRepos}
        </p>
      )}
      {rubrique.vues.map(v => {
        const n = compte(v)
        return (
          <div key={v.slug}>
            {v.groupe && <p className="adm-sous-g">{libelleGroupe(v.groupe, ta)}</p>}
            <a href={cheminDe(rubrique, v)} className={`${classeVue}${vue?.slug === v.slug && !estRacine ? ' on' : ''}`}
              onClick={e => { e.preventDefault(); onNaviguer(cheminDe(rubrique, v)) }}>
              <span>{libelleVue(rubrique, v, ta)}</span>
              {n !== undefined && n > 0 && <b>{n.toLocaleString(locale)}</b>}
            </a>
          </div>
        )
      })}
    </>
  )

  return (
    <div className={`adm${estRacine ? ' adm-racine' : ''}${preferences.railDeplie ? ' adm-deplie' : ''}${preferences.densite === 'compacte' ? ' adm-compacte' : ''}`}
      style={{ ['--adm-rail' as string]: preferences.couleurRail, ['--adm-accent' as string]: preferences.couleurAccent, ['--lb-accent' as string]: preferences.couleurAccent } as React.CSSProperties}>
      <style>{CSS}</style>

      {/* Niveau 1 — rail */}
      <nav className="adm-rail" aria-label={ta.cadre.rubriquesAria} onMouseLeave={() => setProfilOuvert(false)}>
        <Link href="/admin" className="adm-logo" aria-label="LOTBO admin" onClick={e => { e.preventDefault(); onNaviguer('/admin') }}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/Logomark.png" alt="" width={28} height={28} style={{ borderRadius: 'calc(7px * var(--lb-rayon, 1))', flex: 'none', marginLeft: -4 }} />
          <span className="adm-lb" style={{ marginLeft: 12, display: 'inline-flex', alignItems: 'baseline', gap: 10 }}>
            <span style={{ fontFamily: 'serif', fontStyle: 'italic', fontWeight: 'bold', fontSize: 'calc(22px * var(--lb-echelle, 1))' }}>
              <span style={{ color: '#F7F2E8' }}>lot</span><span style={{ color: 'var(--lb-accent, #C8431A)' }}>bo</span>
            </span>
            <span style={{ fontFamily: 'serif', fontStyle: 'italic', fontSize: 'calc(14px * var(--lb-echelle, 1))', color: '#C9B79F', fontWeight: 'normal' }}>admin</span>
          </span>
        </Link>
        {rubriquesRail.map(r => (
          <a key={r.id || 'accueil'} href={cheminDe(r)} className={`adm-it${r.id === rubrique.id ? ' on' : ''}`} aria-current={r.id === rubrique.id ? 'page' : undefined}
            onClick={e => { e.preventDefault(); onNaviguer(cheminDe(r)) }}>
            <Icone nom={r.icone} taille={20} />
            {aTraiterParRubrique[r.id] && <span className="adm-pt" aria-hidden="true" />}
            <span className="adm-lb">{libelleRubrique(r, ta)}</span>
          </a>
        ))}
        <div style={{ flex: 1 }} />
        {rubriquesSeparees.length > 0 && <div aria-hidden="true" style={{ height: 1, background: 'rgba(247,242,232,0.15)', margin: '6px 14px' }} />}
        {rubriquesSeparees.map(r => {
          const n = r.compteurRail ? compteurs[r.compteurRail] ?? 0 : 0
          return (
            <a key={r.id} href={cheminDe(r)} className={`adm-it${r.id === rubrique.id ? ' on' : ''}`} aria-current={r.id === rubrique.id ? 'page' : undefined}
              onClick={e => { e.preventDefault(); onNaviguer(cheminDe(r)) }}>
              <Icone nom={r.icone} taille={20} />
              {n > 0 && (
                <span aria-hidden="true" style={{ position: 'absolute', top: 5, left: 30, minWidth: 16, height: 16, padding: '0 4px', borderRadius: 999, background: 'var(--lb-accent, #C8431A)', color: '#fff', fontSize: 'calc(10px * var(--lb-echelle, 1))', fontWeight: 700, display: 'grid', placeItems: 'center', border: '1.5px solid var(--adm-rail)' }}>
                  {n > 99 ? '99+' : n}
                </span>
              )}
              <span className="adm-lb">{libelleRubrique(r, ta)}{n > 0 ? ` · ${n.toLocaleString(locale)}` : ''}</span>
            </a>
          )
        })}
        {profilOuvert && (
          <div className="adm-profil-menu">
            <a href="/profil" className="adm-it" style={{ height: 36 }}><Icone nom="organisateur" taille={17} /><span className="adm-lb">{ta.cadre.monProfil}</span></a>
            <Link href="/admin/parametres/preferences" className="adm-it" style={{ height: 36 }} onClick={e => { e.preventDefault(); setProfilOuvert(false); onNaviguer('/admin/parametres/preferences') }}><Icone nom="gerer" taille={17} /><span className="adm-lb">{ta.cadre.parametres}</span></Link>
            <Link href="/" className="adm-it" style={{ height: 36 }}><Icone nom="retour" taille={17} /><span className="adm-lb">{ta.cadre.retourSite}</span></Link>
            <button type="button" className="adm-it" style={{ height: 36 }} onClick={async () => { await supabase.auth.signOut(); window.location.href = '/' }}>
              <Icone nom="deconnexion" taille={17} /><span className="adm-lb">{ta.cadre.deconnexion}</span>
            </button>
          </div>
        )}
        <button type="button" className="adm-it adm-profil-it" style={{ height: 58, padding: '0 12px' }} aria-expanded={profilOuvert}
          onClick={() => setProfilOuvert(o => !o)}>
          <span style={{ width: 32, height: 32, borderRadius: '50%', background: 'var(--lb-accent, #C8431A)', color: 'white', display: 'grid', placeItems: 'center', fontSize: 'calc(12px * var(--lb-echelle, 1))', fontWeight: 700, flex: 'none' }}>{initiales}</span>
          <span className="adm-lb" style={{ display: 'flex', flexDirection: 'column', minWidth: 0 }}>
            <span style={{ color: '#F7F2E8' }}>{prenom || 'Admin'}</span>
            <span style={{ fontSize: 'calc(11px * var(--lb-echelle, 1))', fontWeight: 500, overflow: 'hidden', textOverflow: 'ellipsis' }}>{email}</span>
          </span>
        </button>
      </nav>

      <div className="adm-droite">
        {/* Barre du haut — recherche */}
        <header className="adm-haut">
          <form className="adm-recherche" role="search" onSubmit={e => { e.preventDefault(); lancer('evenements') }}>
            <label>
              <Icone nom="recherche" taille={17} />
              <input ref={champRef} type="search" value={q} placeholder={ta.cadre.rechercher}
                aria-label={ta.cadre.rechercherAria}
                onChange={e => { setQ(e.target.value); setChoixOuvert(e.target.value.trim().length > 0) }}
                onFocus={() => setChoixOuvert(q.trim().length > 0)}
                onBlur={() => setTimeout(() => setChoixOuvert(false), 150)} />
              <span className="adm-kbd">Ctrl K</span>
            </label>
            {choixOuvert && (
              <div className="adm-choix" role="listbox">
                <button type="button" onMouseDown={e => e.preventDefault()} onClick={() => lancer('evenements')}><Icone nom="date" taille={16} />{remplir(ta.cadre.chercherEvenements, { q: q.trim() })}</button>
                <button type="button" onMouseDown={e => e.preventDefault()} onClick={() => lancer('membres')}><Icone nom="equipe" taille={16} />{remplir(ta.cadre.chercherMembres, { q: q.trim() })}</button>
                <button type="button" onMouseDown={e => e.preventDefault()} onClick={() => lancer('ville')}><Icone nom="lieu" taille={16} />{remplir(ta.cadre.pageVille, { q: q.trim() })}</button>
              </div>
            )}
          </form>
        </header>

        <div className="adm-corps">
          {/* Niveau 2 — sous-menu */}
          {rubrique.vues.length > 0 && <aside className="adm-sous" aria-label={remplir(ta.cadre.vuesAria, { rubrique: libelleRubrique(rubrique, ta) })}>{sousMenu('adm-sv')}</aside>}

          {/* Niveau 3 — contenu */}
          <main className="adm-contenu">
            {rubrique.vues.length > 0 && (
              <div className="adm-liste-mobile">
                <p style={{ fontSize: 'calc(20px * var(--lb-echelle, 1))', fontWeight: 800, margin: '4px 4px 12px' }}>{libelleRubrique(rubrique, ta)}</p>
                <div style={{ background: 'var(--lb-surface, #FFFFFF)', border: '1px solid var(--lb-bord, #E8E0D0)', borderRadius: 'calc(14px * var(--lb-rayon, 1))', padding: 6 }}>{sousMenu('adm-sv')}</div>
              </div>
            )}
            <div className="adm-contenu-vue">
              {vue && (
                <p className="adm-ariane">
                  <a href={cheminDe(rubrique)} onClick={e => { e.preventDefault(); onNaviguer(cheminDe(rubrique)) }} style={{ color: 'var(--lb-doux, #8C5A40)', textDecoration: 'none' }}>
                    <span className="adm-ariane-retour" aria-hidden="true">‹ </span>{libelleRubrique(rubrique, ta)}
                  </a>
                  <span aria-hidden="true">›</span>
                  <strong>{libelleVue(rubrique, vue, ta)}</strong>
                </p>
              )}
              {children}
            </div>
          </main>
        </div>
      </div>

      {/* Téléphone — barre du bas */}
      <nav className="adm-bas" aria-label={ta.cadre.rubriquesAria}>
        {rubriquesBas.map(r => (
          <button key={r.id || 'accueil'} type="button" className={r.id === rubrique.id && !profilMobileOuvert ? 'on' : undefined} onClick={() => { setProfilMobileOuvert(false); onNaviguer(cheminDe(r)) }}>
            <Icone nom={r.icone} taille={20} />
            {aTraiterParRubrique[r.id] && <span className="adm-pt" aria-hidden="true" />}
            {libelleRubrique(r, ta, true)}
          </button>
        ))}
        <button type="button" className={profilMobileOuvert || (rubriquesPlus.some(r => r.id === rubrique.id) || rubrique.cachee) ? 'on' : undefined} aria-expanded={profilMobileOuvert} onClick={() => setProfilMobileOuvert(o => !o)}>
          <span style={{ width: 22, height: 22, borderRadius: '50%', background: 'var(--lb-accent, #C8431A)', color: 'white', display: 'grid', placeItems: 'center', fontSize: 'calc(9px * var(--lb-echelle, 1))', fontWeight: 700 }}>{initiales}</span>
          {rubriquesPlus.some(r => aTraiterParRubrique[r.id]) && <span className="adm-pt" aria-hidden="true" />}
          {ta.cadre.plus}
        </button>
      </nav>
      {profilMobileOuvert && (
        <div className="adm-profil-mobile" onClick={() => setProfilMobileOuvert(false)}>
          <div onClick={e => e.stopPropagation()} style={{ background: 'var(--lb-fond, #F7F2E8)', borderRadius: '18px 18px 0 0', padding: '14px 14px calc(78px + env(safe-area-inset-bottom))', maxHeight: '85dvh', overflowY: 'auto' }}>
            {rubriquesPlus.map(r => (
              <button key={r.id} type="button" className={`adm-sv${r.id === rubrique.id ? ' on' : ''}`} style={{ padding: '13px 8px', fontSize: 'calc(15px * var(--lb-echelle, 1))' }} onClick={() => { setProfilMobileOuvert(false); onNaviguer(cheminDe(r)) }}>
                <span style={{ display: 'inline-flex', gap: 10, alignItems: 'center' }}><Icone nom={r.icone} taille={18} />{libelleRubrique(r, ta)}</span>
              </button>
            ))}
            <div style={{ display: 'flex', alignItems: 'center', gap: 12, padding: '14px 4px 12px', margin: '8px 0 0', borderTop: '1px solid var(--lb-bord, #E8E0D0)', borderBottom: '1px solid var(--lb-bord, #E8E0D0)' }}>
              <span style={{ width: 40, height: 40, borderRadius: '50%', background: 'var(--lb-accent, #C8431A)', color: 'white', display: 'grid', placeItems: 'center', fontSize: 'calc(14px * var(--lb-echelle, 1))', fontWeight: 700 }}>{initiales}</span>
              <span style={{ minWidth: 0 }}>
                <span style={{ display: 'block', fontWeight: 800, color: 'var(--lb-texte, #1A1410)' }}>{prenom || 'Admin'}</span>
                <span style={{ display: 'block', fontSize: 'calc(12px * var(--lb-echelle, 1))', color: 'var(--lb-doux, #8C5A40)', overflow: 'hidden', textOverflow: 'ellipsis' }}>{email}</span>
              </span>
            </div>
            <button type="button" className="adm-sv" style={{ padding: '13px 8px', fontSize: 'calc(15px * var(--lb-echelle, 1))' }} onClick={() => { setProfilMobileOuvert(false); onNaviguer('/admin/parametres/preferences') }}>
              <span style={{ display: 'inline-flex', gap: 10, alignItems: 'center' }}><Icone nom="gerer" taille={18} />{ta.cadre.parametres}</span>
            </button>
            <Link href="/profil" className="adm-sv" style={{ padding: '13px 8px', fontSize: 'calc(15px * var(--lb-echelle, 1))' }}><span style={{ display: 'inline-flex', gap: 10, alignItems: 'center' }}><Icone nom="organisateur" taille={18} />{ta.cadre.monProfil}</span></Link>
            <Link href="/" className="adm-sv" style={{ padding: '13px 8px', fontSize: 'calc(15px * var(--lb-echelle, 1))' }}><span style={{ display: 'inline-flex', gap: 10, alignItems: 'center' }}><Icone nom="retour" taille={18} />{ta.cadre.retourSite}</span></Link>
            <button type="button" className="adm-sv" style={{ padding: '13px 8px', fontSize: 'calc(15px * var(--lb-echelle, 1))' }} onClick={async () => { await supabase.auth.signOut(); window.location.href = '/' }}>
              <span style={{ display: 'inline-flex', gap: 10, alignItems: 'center' }}><Icone nom="deconnexion" taille={18} />{ta.cadre.deconnexion}</span>
            </button>
          </div>
        </div>
      )}
    </div>
  )
}
