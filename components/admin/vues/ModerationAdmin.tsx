'use client'

// Admin › Modération : signalements, réclamations d'événement, réclamations d'organisation.
// Repris tels quels de AdminApp (découpage du 30 nov. 2026).

import type { Dispatch, SetStateAction } from 'react'
import { supabase } from '../../../lib/supabase'
import type { Signalement, Reclamation, ReclamationOrganisation } from '../typesAdmin'
import { type TextesAdmin, remplir } from '../../../lib/textesAdmin'

export function SignalementsAdmin({ signalements, evenements, traiterSignalement, ta, locale }: {
  ta: TextesAdmin
  locale: string
  signalements: Signalement[]
  evenements: { id: string; titre: string }[]
  traiterSignalement: (sig: Signalement, decision: 'maintenu' | 'retire') => void
}) {
  const tm = ta.moderationVue
  return (
    <div>
      {signalements.length === 0 ? (
        <p style={{ color: 'var(--lb-doux, #8C5A40)', textAlign: 'center', padding: 40 }}>{tm.aucunSignalement}</p>
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          {signalements.map(sig => {
            const evSig    = evenements.find(e => e.id === sig.evenement_id)
            const statut   = sig.statut || 'nouveau'
            const badgeCfg =
              statut === 'maintenu' ? { label: tm.maintenu, bg: '#8C5A40' } :
              statut === 'retire'   ? { label: tm.retire,   bg: '#8C5A40' } :
                                     { label: tm.nouveau,  bg: '#C8431A' }
            return (
              <div key={sig.id} style={{ background: 'var(--lb-surface, #FFFFFF)', border: '1px solid var(--lb-bord, #E8E0D0)', borderRadius: 'calc(14px * var(--lb-rayon, 1))', padding: 16 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 12, marginBottom: 8, flexWrap: 'wrap' }}>
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <a
                      href={`/evenement/${sig.evenement_id}`}
                      target="_blank"
                      style={{ color: 'var(--lb-accent, #C8431A)', fontSize: 'calc(14px * var(--lb-echelle, 1))', fontWeight: 'bold', textDecoration: 'none', display: 'block', marginBottom: 4 }}
                    >
                      {evSig?.titre ?? tm.evenementInconnu} ↗
                    </a>
                    <p style={{ color: 'var(--lb-accent, #C8431A)', fontSize: 'calc(13px * var(--lb-echelle, 1))' }}>{sig.raison}</p>
                    <p style={{ color: 'var(--lb-doux, #8C5A40)', fontSize: 'calc(11px * var(--lb-echelle, 1))', marginTop: 4 }}>
                      {new Date(sig.created_at).toLocaleDateString(locale, { day: '2-digit', month: '2-digit', year: 'numeric' })}
                      {' '}
                      {new Date(sig.created_at).toLocaleTimeString(locale, { hour: '2-digit', minute: '2-digit' })}
                    </p>
                  </div>
                  <span style={{ fontSize: 'calc(11px * var(--lb-echelle, 1))', padding: '2px 8px', borderRadius: 'calc(6px * var(--lb-rayon, 1))', background: badgeCfg.bg, color: 'white', flexShrink: 0, fontWeight: 'bold' }}>
                    {badgeCfg.label}
                  </span>
                </div>
                {statut === 'nouveau' && (
                  <div style={{ display: 'flex', gap: 8, marginTop: 8 }}>
                    <button
                      onClick={() => traiterSignalement(sig, 'maintenu')}
                      style={{ background: '#8C5A40', color: 'white', border: 'none', borderRadius: 'calc(8px * var(--lb-rayon, 1))', padding: '7px 14px', fontSize: 'calc(12px * var(--lb-echelle, 1))', fontWeight: 'bold', cursor: 'pointer' }}
                    >
                      {tm.maintenir}
                    </button>
                    <button
                      onClick={() => traiterSignalement(sig, 'retire')}
                      style={{ background: 'var(--lb-accent, #C8431A)', color: 'white', border: 'none', borderRadius: 'calc(8px * var(--lb-rayon, 1))', padding: '7px 14px', fontSize: 'calc(12px * var(--lb-echelle, 1))', fontWeight: 'bold', cursor: 'pointer' }}
                    >
                      {tm.retirer}
                    </button>
                  </div>
                )}
              </div>
            )
          })}
        </div>
      )}
    </div>
  )
}

export function ReclamationsAdmin({ reclamations, setReclamations, hiAuth, ta, locale }: {
  ta: TextesAdmin
  locale: string
  reclamations: Reclamation[]
  setReclamations: Dispatch<SetStateAction<Reclamation[]>>
  hiAuth: () => Record<string, string>
}) {
  const tm = ta.moderationVue
  return (
    <div>
      {reclamations.length === 0 ? (
        <p style={{ color: 'var(--lb-doux, #8C5A40)', textAlign: 'center', padding: 40 }}>{tm.aucuneReclamation}</p>
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          {reclamations.map(rec => {
            const statut = rec.statut || 'en_attente'
            const badgeCfg =
              statut === 'approuve' ? { label: tm.approuve, bg: '#8C5A40' } :
              statut === 'rejete'   ? { label: tm.rejete,   bg: '#8C5A40' } :
                                     { label: tm.enAttente, bg: '#D4A820' }
            return (
              <div key={rec.id} style={{ background: 'var(--lb-surface, #FFFFFF)', border: '1px solid var(--lb-bord, #E8E0D0)', borderRadius: 'calc(14px * var(--lb-rayon, 1))', padding: 16 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 12, marginBottom: 8, flexWrap: 'wrap' }}>
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <a
                      href={`/evenement/${rec.evenement_id}`}
                      target="_blank"
                      style={{ color: 'var(--lb-accent, #C8431A)', fontSize: 'calc(14px * var(--lb-echelle, 1))', fontWeight: 'bold', textDecoration: 'none', display: 'block', marginBottom: 4 }}
                    >
                      {rec.evenements?.titre ?? tm.evenementInconnu} ↗
                    </a>
                    <p style={{ color: 'var(--lb-texte, #1A1410)', fontSize: 'calc(13px * var(--lb-echelle, 1))', fontWeight: 'bold' }}>
                      {tm.reclamant} {rec.profiles?.nom ?? rec.reclamant_id.slice(0, 8)}
                    </p>
                    {rec.message && <p style={{ color: 'var(--lb-doux, #8C5A40)', fontSize: 'calc(12px * var(--lb-echelle, 1))', marginTop: 4, fontStyle: 'italic' }}>&laquo;&nbsp;{rec.message}&nbsp;&raquo;</p>}
                    <p style={{ color: 'var(--lb-doux, #8C5A40)', fontSize: 'calc(11px * var(--lb-echelle, 1))', marginTop: 4 }}>
                      {new Date(rec.created_at).toLocaleDateString(locale, { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' })}
                    </p>
                  </div>
                  <span style={{ fontSize: 'calc(11px * var(--lb-echelle, 1))', padding: '2px 8px', borderRadius: 'calc(6px * var(--lb-rayon, 1))', background: badgeCfg.bg, color: 'white', flexShrink: 0, fontWeight: 'bold' }}>
                    {badgeCfg.label}
                  </span>
                </div>
                {statut === 'en_attente' && (
                  <div style={{ display: 'flex', gap: 8, marginTop: 8 }}>
                    <button
                      onClick={async () => {
                        if (!confirm(remplir(tm.confirmerTransfert, { titre: rec.evenements?.titre ?? '' }))) return
                        await supabase.from('evenements').update({ user_id: rec.reclamant_id }).eq('id', rec.evenement_id)
                        await supabase.from('reclamations_evenements').update({ statut: 'approuve', traite_le: new Date().toISOString() }).eq('id', rec.id)
                        fetch('/api/admin/notifications', {
                          method: 'POST', headers: hiAuth(),
                          body: JSON.stringify({
                            user_id: rec.reclamant_id,
                            type: 'evenement_approuve',
                            titre: 'Réclamation approuvée !',
                            message: `Vous êtes maintenant propriétaire de "${rec.evenements?.titre}".`,
                            lien: `/evenement/${rec.evenement_id}`,
                          }),
                        }).catch(() => {})
                        setReclamations(prev => prev.map(r => r.id === rec.id ? { ...r, statut: 'approuve' } : r))
                      }}
                      style={{ background: '#8C5A40', color: 'white', border: 'none', borderRadius: 'calc(8px * var(--lb-rayon, 1))', padding: '7px 14px', fontSize: 'calc(12px * var(--lb-echelle, 1))', fontWeight: 'bold', cursor: 'pointer' }}
                    >
                      {tm.approuverTransfert}
                    </button>
                    <button
                      onClick={async () => {
                        await supabase.from('reclamations_evenements').update({ statut: 'rejete', traite_le: new Date().toISOString() }).eq('id', rec.id)
                        fetch('/api/admin/notifications', {
                          method: 'POST', headers: hiAuth(),
                          body: JSON.stringify({
                            user_id: rec.reclamant_id,
                            type: 'evenement_rejete',
                            titre: 'Réclamation non approuvée',
                            message: `Votre réclamation sur "${rec.evenements?.titre}" a été examinée et refusée.`,
                            lien: null,
                          }),
                        }).catch(() => {})
                        setReclamations(prev => prev.map(r => r.id === rec.id ? { ...r, statut: 'rejete' } : r))
                      }}
                      style={{ background: 'var(--lb-accent, #C8431A)', color: 'white', border: 'none', borderRadius: 'calc(8px * var(--lb-rayon, 1))', padding: '7px 14px', fontSize: 'calc(12px * var(--lb-echelle, 1))', fontWeight: 'bold', cursor: 'pointer' }}
                    >
                      {tm.rejeter}
                    </button>
                  </div>
                )}
              </div>
            )
          })}
        </div>
      )}
    </div>
  )
}

export function ReclamationsOrgAdmin({ reclamationsOrg, setReclamationsOrg, hiAuth, ta, locale }: {
  ta: TextesAdmin
  locale: string
  reclamationsOrg: ReclamationOrganisation[]
  setReclamationsOrg: Dispatch<SetStateAction<ReclamationOrganisation[]>>
  hiAuth: () => Record<string, string>
}) {
  const tm = ta.moderationVue
  return (
    <div>
      {reclamationsOrg.length === 0 ? (
        <p style={{ color: 'var(--lb-doux, #8C5A40)', textAlign: 'center', padding: 40 }}>{tm.aucuneReclamationOrg}</p>
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          {reclamationsOrg.map(rec => {
            const statut = rec.statut || 'en_attente'
            const badgeCfg =
              statut === 'approuve'              ? { label: tm.approuve, bg: '#8C5A40' } :
              statut === 'rejete'                ? { label: tm.rejete,   bg: '#8C5A40' } :
              statut === 'proprietaire_notifie'   ? { label: tm.proprietaireNotifie, bg: '#D4A820' } :
              statut === 'litige'                 ? { label: tm.litige, bg: '#C8431A' } :
                                                    { label: tm.enAttente, bg: '#D4A820' }
            const labelPreuve =
              rec.type_preuve === 'email_domaine'         ? tm.preuveEmail :
              rec.type_preuve === 'lien_page_officielle'  ? tm.preuveLien :
              rec.type_preuve === 'document'              ? tm.preuveDocument : rec.type_preuve
            return (
              <div key={rec.id} style={{ background: 'var(--lb-surface, #FFFFFF)', border: '1px solid var(--lb-bord, #E8E0D0)', borderRadius: 'calc(14px * var(--lb-rayon, 1))', padding: 16 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 12, marginBottom: 8, flexWrap: 'wrap' }}>
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <a
                      href={`/organisation/${rec.organisation_id}`}
                      target="_blank"
                      style={{ color: 'var(--lb-accent, #C8431A)', fontSize: 'calc(14px * var(--lb-echelle, 1))', fontWeight: 'bold', textDecoration: 'none', display: 'block', marginBottom: 4 }}
                    >
                      {rec.organisations?.nom ?? tm.organisationInconnue} ↗
                    </a>
                    <p style={{ color: 'var(--lb-texte, #1A1410)', fontSize: 'calc(13px * var(--lb-echelle, 1))', fontWeight: 'bold' }}>
                      {tm.reclamant} {rec.profiles?.nom ?? rec.reclamant_id.slice(0, 8)}
                    </p>
                    <p style={{ color: 'var(--lb-doux, #8C5A40)', fontSize: 'calc(12px * var(--lb-echelle, 1))', marginTop: 4 }}>
                      <strong>{labelPreuve} :</strong> {rec.preuve_texte}
                    </p>
                    {rec.message && <p style={{ color: 'var(--lb-doux, #8C5A40)', fontSize: 'calc(12px * var(--lb-echelle, 1))', marginTop: 4, fontStyle: 'italic' }}>&laquo;&nbsp;{rec.message}&nbsp;&raquo;</p>}
                    <p style={{ color: 'var(--lb-doux, #8C5A40)', fontSize: 'calc(11px * var(--lb-echelle, 1))', marginTop: 4 }}>
                      {new Date(rec.created_at).toLocaleDateString(locale, { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' })}
                    </p>
                  </div>
                  <span style={{ fontSize: 'calc(11px * var(--lb-echelle, 1))', padding: '2px 8px', borderRadius: 'calc(6px * var(--lb-rayon, 1))', background: badgeCfg.bg, color: 'white', flexShrink: 0, fontWeight: 'bold' }}>
                    {badgeCfg.label}
                  </span>
                </div>
                {statut === 'en_attente' && (
                  <div style={{ display: 'flex', gap: 8, marginTop: 8 }}>
                    <button
                      onClick={async () => {
                        if (!confirm(remplir(tm.confirmerPreuve, { nom: rec.organisations?.nom ?? '' }))) return
                        const { data: { session } } = await supabase.auth.getSession()
                        const res = await fetch('/api/organisation/reclamation/notifier-proprietaire', {
                          method: 'POST',
                          headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${session?.access_token}` },
                          body: JSON.stringify({ reclamation_id: rec.id }),
                        })
                        if (res.ok) {
                          setReclamationsOrg(prev => prev.map(r => r.id === rec.id ? { ...r, statut: 'proprietaire_notifie' } : r))
                        } else {
                          alert(tm.erreurNotification)
                        }
                      }}
                      style={{ background: '#8C5A40', color: 'white', border: 'none', borderRadius: 'calc(8px * var(--lb-rayon, 1))', padding: '7px 14px', fontSize: 'calc(12px * var(--lb-echelle, 1))', fontWeight: 'bold', cursor: 'pointer' }}
                    >
                      {tm.validerNotifier}
                    </button>
                    <button
                      onClick={async () => {
                        await supabase.from('reclamations_organisations').update({ statut: 'rejete', traite_le: new Date().toISOString() }).eq('id', rec.id)
                        fetch('/api/admin/notifications', {
                          method: 'POST', headers: hiAuth(),
                          body: JSON.stringify({
                            user_id: rec.reclamant_id,
                            type: 'organisation_rejete',
                            titre: 'Réclamation non approuvée',
                            message: `Votre réclamation sur "${rec.organisations?.nom}" a été examinée et refusée.`,
                            lien: null,
                          }),
                        }).catch(() => {})
                        setReclamationsOrg(prev => prev.map(r => r.id === rec.id ? { ...r, statut: 'rejete' } : r))
                      }}
                      style={{ background: 'var(--lb-accent, #C8431A)', color: 'white', border: 'none', borderRadius: 'calc(8px * var(--lb-rayon, 1))', padding: '7px 14px', fontSize: 'calc(12px * var(--lb-echelle, 1))', fontWeight: 'bold', cursor: 'pointer' }}
                    >
                      {tm.rejeter}
                    </button>
                  </div>
                )}
              </div>
            )
          })}
        </div>
      )}
    </div>
  )
}
