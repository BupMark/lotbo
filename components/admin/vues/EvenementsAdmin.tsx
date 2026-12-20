'use client'

// Admin › Événements (en attente, à venir, en cours, archivés, rejetés, hors ligne, tous).
// Style crème (30 nov. 2026). La logique (approuver, rejeter, supprimer, mettre en avant)
// reste dans AdminApp : cette vue reçoit les actions en props.

import { useState } from 'react'
import { Icone } from '../../IconesEvenement'
import { getEventImage } from '../../../lib/fallbackImages'
import { type TextesAdmin, remplir, pluriel } from '../../../lib/textesAdmin'

export interface EvenementVue {
  id: string
  titre: string
  lieu: string
  ville: string
  organisateur: string | null
  date: string
  date_debut?: string | null
  heure_debut: string | null
  categorie: string
  acces: string
  prix: string
  statut: string
  visibilite?: string | null
  image_url: string | null
  source: string | null
  created_at: string
  user_id?: string | null
  mis_en_avant?: boolean
  pays?: string | null
  suppression_demandee_at?: string | null // statut 'retire' : retrait demandé par l'auteur, suppression définitive à J+90
  annule_at?: string | null
}

export type FiltreTemporelVue = 'aujourd_hui' | 'cette_semaine' | 'ce_mois' | 'tous'
type StatutTemporel = 'a_venir' | 'en_cours' | 'archive'

const NOM_SOURCE: Record<string, string> = { scan_publie: 'Scan & Publie', predicthq: 'PredictHQ', ticketmaster: 'Ticketmaster', sports: 'Sports', eventbrite: 'Eventbrite', peatix: 'Peatix', wikimedia: 'Wikimedia' }

function dateCourte(ev: EvenementVue, te: TextesAdmin['evenementsVue'], locale: string): string {
  const iso = ev.date_debut || ev.date
  if (!iso) return te.dateInconnue
  const d = new Date(`${iso.slice(0, 10)}T12:00:00`)
  if (Number.isNaN(d.getTime())) return iso
  const jour = new Intl.DateTimeFormat(locale === 'fr-HT' ? 'fr-FR' : locale, { weekday: 'short', day: 'numeric', month: 'short', year: d.getFullYear() !== new Date().getFullYear() ? 'numeric' : undefined }).format(d)
  return ev.heure_debut ? `${jour} · ${ev.heure_debut.slice(0, 5)}` : jour
}

function age(iso: string, maintenant: number, te: TextesAdmin['evenementsVue']): string {
  const h = (maintenant - new Date(iso).getTime()) / 3600000
  if (h < 1) return te.moinsUneHeure
  if (h < 48) return remplir(te.heures, { n: Math.round(h) })
  return remplir(te.jours, { n: Math.round(h / 24) })
}

export default function EvenementsAdmin(props: {
  evenements: EvenementVue[]
  maintenant: number
  retardHeures: number
  recherche: string
  setRecherche: (v: string) => void
  filtreTemporel: FiltreTemporelVue
  setFiltreTemporel: (f: FiltreTemporelVue) => void
  nbParTemps: (f: FiltreTemporelVue) => number
  statutTemporel: (ev: EvenementVue) => StatutTemporel
  soumetteur: (userId: string) => { nom: string | null; role: string | null } | undefined
  onVoirMembre: (nom: string) => void
  approuver: (id: string) => void
  rejeter: (ev: EvenementVue) => void
  supprimer: (id: string) => void
  basculerHorsLigne: (ev: EvenementVue) => void
  basculerUne: (id: string, actuel: boolean) => void
  uneEnCours: Record<string, boolean>
  renduUne: (ev: EvenementVue) => React.ReactNode   // formulaire « À la une » (ville, date), gardé dans AdminApp
  ta: TextesAdmin
  locale: string
}) {
  const { evenements, maintenant, retardHeures, locale } = props
  const te = props.ta.evenementsVue
  const [menu, setMenu] = useState<string | null>(null)

  const pastille = (texte: string, ton: 'neutre' | 'attente' | 'brique' | 'sombre' = 'neutre') => {
    const styles = {
      neutre: { background: 'var(--lb-puce, #F2EBDD)', color: 'var(--lb-doux, #8C5A40)' },
      attente: { background: 'rgba(212,168,32,0.18)', color: 'var(--lb-or-fonce, #8A6A10)' },
      brique: { background: 'color-mix(in srgb, var(--lb-accent, #C8431A) 12%, transparent)', color: 'var(--lb-accent, #C8431A)' },
      sombre: { background: '#1A1410', color: '#F7F2E8' },
    }[ton]
    return <span style={{ ...styles, fontSize: 'calc(11px * var(--lb-echelle, 1))', fontWeight: 700, borderRadius: 999, padding: '2px 9px', whiteSpace: 'nowrap', display: 'inline-flex', alignItems: 'center', gap: 4 }}>{texte}</span>
  }
  const btn = (plein: boolean, contour = true): React.CSSProperties => ({
    display: 'inline-flex', alignItems: 'center', gap: 5, fontSize: 'calc(12px * var(--lb-echelle, 1))', fontWeight: 700, borderRadius: 999, padding: '6px 12px', cursor: 'pointer', textDecoration: 'none', whiteSpace: 'nowrap',
    border: plein ? 'none' : `1px solid ${contour ? 'var(--lb-accent, #C8431A)' : 'var(--lb-bord, #E8E0D0)'}`,
    background: plein ? 'var(--lb-accent, #C8431A)' : 'var(--lb-surface, #FFFFFF)', color: plein ? 'white' : contour ? 'var(--lb-accent, #C8431A)' : 'var(--lb-texte, #1A1410)',
  })
  const itemMenu: React.CSSProperties = { display: 'flex', alignItems: 'center', gap: 8, width: '100%', background: 'none', border: 'none', padding: '9px 12px', fontSize: 'calc(13px * var(--lb-echelle, 1))', color: 'var(--lb-texte, #1A1410)', cursor: 'pointer', textAlign: 'left' }

  return (
    <div>
      {/* Recherche et période sur une ligne */}
      <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center', marginBottom: 14 }}>
        <label style={{ flex: '1 1 240px', display: 'flex', alignItems: 'center', gap: 8, background: 'var(--lb-surface, #FFFFFF)', border: '1px solid var(--lb-bord, #E8E0D0)', borderRadius: 999, padding: '8px 14px', color: 'var(--lb-doux, #8C5A40)' }}>
          <Icone nom="recherche" taille={16} />
          <input value={props.recherche} onChange={e => props.setRecherche(e.target.value)} placeholder={te.rechercher} aria-label={te.rechercherAria}
            style={{ flex: 1, minWidth: 0, border: 'none', outline: 'none', background: 'transparent', fontSize: 'calc(14px * var(--lb-echelle, 1))', color: 'var(--lb-texte, #1A1410)' }} />
        </label>
        {([['tous', te.toutesDates], ['aujourd_hui', te.aujourdhui], ['cette_semaine', te.semaine], ['ce_mois', te.mois]] as [FiltreTemporelVue, string][]).map(([cle, texte]) => {
          const on = props.filtreTemporel === cle
          return (
            <button key={cle} type="button" onClick={() => props.setFiltreTemporel(cle)} aria-pressed={on}
              style={{ fontSize: 'calc(12px * var(--lb-echelle, 1))', fontWeight: 700, borderRadius: 999, padding: '6px 12px', cursor: 'pointer', border: `1px solid ${on ? 'var(--lb-accent, #C8431A)' : 'var(--lb-bord, #E8E0D0)'}`, background: on ? 'var(--lb-accent, #C8431A)' : 'var(--lb-surface, #FFFFFF)', color: on ? 'white' : 'var(--lb-texte, #1A1410)' }}>
              {texte} <span style={{ opacity: 0.7, fontWeight: 500 }}>{props.nbParTemps(cle).toLocaleString(locale)}</span>
            </button>
          )
        })}
      </div>

      {(props.recherche || props.filtreTemporel !== 'tous') && (
        <p style={{ fontSize: 'calc(12px * var(--lb-echelle, 1))', color: 'var(--lb-doux, #8C5A40)', margin: '0 0 10px' }}>{pluriel(evenements.length, te.resultats, locale)}</p>
      )}

      <div style={{ display: 'flex', flexDirection: 'column', gap: 10, marginBottom: 48 }}>
        {evenements.length === 0 && <p style={{ color: 'var(--lb-doux, #8C5A40)', textAlign: 'center', padding: 40, background: 'var(--lb-surface, #FFFFFF)', border: '1px solid var(--lb-bord, #E8E0D0)', borderRadius: 'calc(14px * var(--lb-rayon, 1))' }}>{te.vide}</p>}
        {evenements.map(ev => {
          const st = ev.statut === 'approuve' ? props.statutTemporel(ev) : null
          const enRetard = ev.statut === 'en_attente' && maintenant - new Date(ev.created_at).getTime() > retardHeures * 3600000
          const sm = ev.user_id ? props.soumetteur(ev.user_id) : undefined
          return (
            <article key={ev.id} style={{ background: 'var(--lb-surface, #FFFFFF)', border: `1px solid ${ev.mis_en_avant ? 'color-mix(in srgb, var(--lb-accent, #C8431A) 45%, transparent)' : 'var(--lb-bord, #E8E0D0)'}`, borderRadius: 'calc(14px * var(--lb-rayon, 1))', padding: 12 }}>
              <div style={{ display: 'flex', gap: 12, alignItems: 'flex-start' }}>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={getEventImage(ev.image_url, ev.categorie)} alt="" width={68} height={68} style={{ width: 68, height: 68, objectFit: 'cover', borderRadius: 'calc(10px * var(--lb-rayon, 1))', flex: 'none', background: 'var(--lb-puce, #F2EBDD)' }}
                  onError={e => { (e.target as HTMLImageElement).style.visibility = 'hidden' }} />
                <div style={{ flex: 1, minWidth: 0 }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
                    <h2 style={{ fontSize: 'calc(15px * var(--lb-echelle, 1))', fontWeight: 800, margin: 0, color: 'var(--lb-texte, #1A1410)' }}>{ev.titre}</h2>
                    {ev.statut === 'en_attente' && pastille(remplir(te.enAttente, { age: age(ev.created_at, maintenant, te) }), enRetard ? 'brique' : 'attente')}
                    {st === 'a_venir' && pastille(te.aVenir)}
                    {st === 'en_cours' && pastille(te.enCours, 'brique')}
                    {st === 'archive' && pastille(te.archive)}
                    {ev.statut === 'rejete' && pastille(te.rejete, 'brique')}
                    {ev.statut === 'hors_ligne' && pastille(te.horsLigne)}
                    {ev.statut === 'retire' && pastille(ev.suppression_demandee_at
                      ? remplir(te.retireLe, { date: new Date(new Date(ev.suppression_demandee_at).getTime() + 90 * 86400000).toLocaleDateString(locale === 'fr-HT' ? 'fr-FR' : locale, { day: 'numeric', month: 'short', year: 'numeric' }) })
                      : te.retire, 'sombre')}
                    {ev.annule_at && ev.statut !== 'retire' && pastille(te.annule, 'brique')}
                    {ev.visibilite === 'prive' && pastille(te.prive, 'sombre')}
                    {ev.visibilite === 'discret' && pastille(te.discret)}
                    {ev.mis_en_avant && pastille(te.aLaUne, 'brique')}
                  </div>
                  {ev.organisateur && <p style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 'calc(12.5px * var(--lb-echelle, 1))', color: 'var(--lb-doux, #5C4A3E)', margin: '4px 0 0' }}><span style={{ color: 'var(--lb-doux, #8C5A40)', display: 'inline-flex' }}><Icone nom="organisateur" taille={14} /></span>{ev.organisateur}</p>}
                  <p style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 'calc(12.5px * var(--lb-echelle, 1))', color: 'var(--lb-doux, #5C4A3E)', margin: '3px 0 0' }}><span style={{ color: 'var(--lb-doux, #8C5A40)', display: 'inline-flex' }}><Icone nom="lieu" taille={14} /></span>
                    <span>
                      {ev.lieu && ev.lieu !== ev.ville ? `${ev.lieu}${ev.ville ? ', ' : ''}` : ''}
                      {ev.ville
                        ? <a href={`/ville/${encodeURIComponent(ev.ville)}`} target="_blank" rel="noreferrer" style={{ color: 'var(--lb-accent, #C8431A)', fontWeight: 700, textDecoration: 'none' }}>{ev.ville}</a>
                        : (!ev.lieu ? '—' : '')}
                    </span>
                  </p>
                  <p style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 'calc(12.5px * var(--lb-echelle, 1))', color: 'var(--lb-doux, #5C4A3E)', margin: '3px 0 0' }}><span style={{ color: 'var(--lb-doux, #8C5A40)', display: 'inline-flex' }}><Icone nom="date" taille={14} /></span>{dateCourte(ev, te, locale)}</p>
                  <p style={{ fontSize: 'calc(11.5px * var(--lb-echelle, 1))', color: 'var(--lb-doux, #8C5A40)', margin: '5px 0 0' }}>
                    {NOM_SOURCE[ev.source ?? ''] ?? ev.source ?? te.formulaire}
                    {ev.user_id && (
                      <> · {te.soumisPar}{' '}
                        <button type="button" onClick={() => props.onVoirMembre(sm?.nom || '')}
                          style={{ background: 'none', border: 'none', padding: 0, cursor: 'pointer', color: 'var(--lb-accent, #C8431A)', fontSize: 'calc(11.5px * var(--lb-echelle, 1))', fontWeight: 700 }}>
                          {sm?.nom || te.compteSansNom}
                        </button>
                        {sm?.role && ` (${sm.role === 'visiteur' ? te.membre : sm.role})`}
                      </>
                    )}
                    {' · '}{new Date(ev.created_at).toLocaleString(locale, { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' })}
                  </p>
                  <div style={{ display: 'flex', gap: 5, flexWrap: 'wrap', marginTop: 7 }}>
                    {ev.categorie && pastille(ev.categorie)}
                    {ev.acces && pastille(ev.acces === 'public' ? te.public : ev.acces === 'prive' ? te.privee : ev.acces)}
                    {ev.prix && pastille(ev.prix === 'gratuit' ? te.gratuit : ev.prix === 'payant' ? te.payant : ev.prix)}
                  </div>

                  <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginTop: 10, alignItems: 'center' }}>
                    {ev.statut === 'retire' && <span style={{ fontSize: 'calc(12px * var(--lb-echelle, 1))', color: 'var(--lb-doux, #8C5A40)' }}>{te.retireAide}</span>}
                    {ev.statut !== 'approuve' && ev.statut !== 'retire' && <button type="button" style={btn(true)} onClick={() => props.approuver(ev.id)}><Icone nom="coche" taille={14} />{te.approuver}</button>}
                    {ev.statut !== 'rejete' && ev.statut !== 'retire' && <button type="button" style={btn(false)} onClick={() => props.rejeter(ev)}>{te.rejeter}</button>}
                    {ev.statut !== 'retire' && <a href={`/evenement/${ev.id}/modifier`} target="_blank" rel="noreferrer" style={btn(false, false)}><Icone nom="modifier" taille={14} />{te.modifier}</a>}
                    <a href={`/evenement/${ev.id}`} target="_blank" rel="noreferrer" style={btn(false, false)}><Icone nom="lien" taille={14} />{te.voir}</a>
                    <span style={{ position: 'relative' }}>
                      <button type="button" aria-label={te.plusActions} aria-expanded={menu === ev.id} onClick={() => setMenu(m => m === ev.id ? null : ev.id)} style={{ ...btn(false, false), padding: '6px 10px' }}>
                        <Icone nom="autre" taille={16} />
                      </button>
                      {menu === ev.id && (
                        <span style={{ position: 'absolute', left: 0, top: 'calc(100% + 4px)', zIndex: 5, minWidth: 210, background: 'var(--lb-surface, #FFFFFF)', border: '1px solid var(--lb-bord, #E8E0D0)', borderRadius: 'calc(12px * var(--lb-rayon, 1))', boxShadow: '0 10px 28px rgba(0,0,0,.14)', padding: 4, display: 'block' }}>
                          <button type="button" style={itemMenu} disabled={!!props.uneEnCours[ev.id]} onClick={() => { setMenu(null); props.basculerUne(ev.id, !!ev.mis_en_avant) }}>
                            <Icone nom="favori" taille={15} />{ev.mis_en_avant ? te.retirerUne : te.mettreUne}
                          </button>
                          {ev.statut !== 'retire' && (
                          <button type="button" style={itemMenu} onClick={() => { setMenu(null); props.basculerHorsLigne(ev) }}>
                            <Icone nom={ev.statut === 'hors_ligne' ? 'coche' : 'deconnexion'} taille={15} />{ev.statut === 'hors_ligne' ? te.remettreEnLigne : te.passerHorsLigne}
                          </button>
                          )}
                          <button type="button" style={{ ...itemMenu, color: 'var(--lb-accent, #C8431A)' }} onClick={() => { setMenu(null); props.supprimer(ev.id) }}>
                            <Icone nom="signaler" taille={15} />{te.supprimer}
                          </button>
                        </span>
                      )}
                    </span>
                  </div>
                </div>
              </div>
              {props.renduUne(ev)}
            </article>
          )
        })}
      </div>
    </div>
  )
}
