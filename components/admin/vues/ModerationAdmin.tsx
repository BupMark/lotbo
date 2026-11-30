'use client'

// Admin › Modération : signalements, réclamations d'événement, réclamations d'organisation.
// Repris tels quels de AdminApp (découpage du 30 nov. 2026).

import type { Dispatch, SetStateAction } from 'react'
import { supabase } from '../../../lib/supabase'
import type { Signalement, Reclamation, ReclamationOrganisation } from '../typesAdmin'

export function SignalementsAdmin({ signalements, evenements, traiterSignalement }: {
  signalements: Signalement[]
  evenements: { id: string; titre: string }[]
  traiterSignalement: (sig: Signalement, decision: 'maintenu' | 'retire') => void
}) {
  return (
    <div>
      {signalements.length === 0 ? (
        <p style={{ color: '#8C5A40', textAlign: 'center', padding: 40 }}>Aucun signalement pour l&apos;instant.</p>
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          {signalements.map(sig => {
            const evSig    = evenements.find(e => e.id === sig.evenement_id)
            const statut   = sig.statut || 'nouveau'
            const badgeCfg =
              statut === 'maintenu' ? { label: 'Maintenu', bg: '#8C5A40' } :
              statut === 'retire'   ? { label: 'Retiré',   bg: '#8C5A40' } :
                                     { label: 'Nouveau',  bg: '#C8431A' }
            return (
              <div key={sig.id} style={{ background: 'white', border: '1px solid #E8E0D0', borderRadius: 14, padding: 16 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 12, marginBottom: 8, flexWrap: 'wrap' }}>
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <a
                      href={`/evenement/${sig.evenement_id}`}
                      target="_blank"
                      style={{ color: '#C8431A', fontSize: 14, fontWeight: 'bold', textDecoration: 'none', display: 'block', marginBottom: 4 }}
                    >
                      {evSig?.titre ?? 'Événement inconnu'} ↗
                    </a>
                    <p style={{ color: '#C8431A', fontSize: 13 }}>{sig.raison}</p>
                    <p style={{ color: '#8C5A40', fontSize: 11, marginTop: 4 }}>
                      {new Date(sig.created_at).toLocaleDateString('fr-FR', { day: '2-digit', month: '2-digit', year: 'numeric' })}
                      {' '}
                      {new Date(sig.created_at).toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' })}
                    </p>
                  </div>
                  <span style={{ fontSize: 11, padding: '2px 8px', borderRadius: 6, background: badgeCfg.bg, color: 'white', flexShrink: 0, fontWeight: 'bold' }}>
                    {badgeCfg.label}
                  </span>
                </div>
                {statut === 'nouveau' && (
                  <div style={{ display: 'flex', gap: 8, marginTop: 8 }}>
                    <button
                      onClick={() => traiterSignalement(sig, 'maintenu')}
                      style={{ background: '#8C5A40', color: 'white', border: 'none', borderRadius: 8, padding: '7px 14px', fontSize: 12, fontWeight: 'bold', cursor: 'pointer' }}
                    >
                      Maintenir l&apos;événement
                    </button>
                    <button
                      onClick={() => traiterSignalement(sig, 'retire')}
                      style={{ background: '#C8431A', color: 'white', border: 'none', borderRadius: 8, padding: '7px 14px', fontSize: 12, fontWeight: 'bold', cursor: 'pointer' }}
                    >
                      Retirer l&apos;événement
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

export function ReclamationsAdmin({ reclamations, setReclamations, hiAuth }: {
  reclamations: Reclamation[]
  setReclamations: Dispatch<SetStateAction<Reclamation[]>>
  hiAuth: () => Record<string, string>
}) {
  return (
    <div>
      {reclamations.length === 0 ? (
        <p style={{ color: '#8C5A40', textAlign: 'center', padding: 40 }}>Aucune réclamation pour l&apos;instant.</p>
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          {reclamations.map(rec => {
            const statut = rec.statut || 'en_attente'
            const badgeCfg =
              statut === 'approuve' ? { label: 'Approuvé', bg: '#8C5A40' } :
              statut === 'rejete'   ? { label: 'Rejeté',   bg: '#8C5A40' } :
                                     { label: 'En attente', bg: '#D4A820' }
            return (
              <div key={rec.id} style={{ background: 'white', border: '1px solid #E8E0D0', borderRadius: 14, padding: 16 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 12, marginBottom: 8, flexWrap: 'wrap' }}>
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <a
                      href={`/evenement/${rec.evenement_id}`}
                      target="_blank"
                      style={{ color: '#C8431A', fontSize: 14, fontWeight: 'bold', textDecoration: 'none', display: 'block', marginBottom: 4 }}
                    >
                      {rec.evenements?.titre ?? 'Événement inconnu'} ↗
                    </a>
                    <p style={{ color: '#1A1410', fontSize: 13, fontWeight: 'bold' }}>
                      Réclamant : {rec.profiles?.nom ?? rec.reclamant_id.slice(0, 8)}
                    </p>
                    {rec.message && <p style={{ color: '#8C5A40', fontSize: 12, marginTop: 4, fontStyle: 'italic' }}>&laquo;&nbsp;{rec.message}&nbsp;&raquo;</p>}
                    <p style={{ color: '#8C5A40', fontSize: 11, marginTop: 4 }}>
                      {new Date(rec.created_at).toLocaleDateString('fr-FR', { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' })}
                    </p>
                  </div>
                  <span style={{ fontSize: 11, padding: '2px 8px', borderRadius: 6, background: badgeCfg.bg, color: 'white', flexShrink: 0, fontWeight: 'bold' }}>
                    {badgeCfg.label}
                  </span>
                </div>
                {statut === 'en_attente' && (
                  <div style={{ display: 'flex', gap: 8, marginTop: 8 }}>
                    <button
                      onClick={async () => {
                        if (!confirm(`Transférer la propriété de "${rec.evenements?.titre}" à ce reclamant ?`)) return
                        await supabase.from('evenements').update({ user_id: rec.reclamant_id }).eq('id', rec.evenement_id)
                        await supabase.from('reclamations_evenements').update({ statut: 'approuve', traite_le: new Date().toISOString() }).eq('id', rec.id)
                        fetch('/api/admin/notifications', {
                          method: 'POST', headers: hiAuth(),
                          body: JSON.stringify({
                            user_id: rec.reclamant_id,
                            type: 'evenement_approuve',
                            titre: '🔑 Réclamation approuvée !',
                            message: `Vous êtes maintenant propriétaire de "${rec.evenements?.titre}".`,
                            lien: `/evenement/${rec.evenement_id}`,
                          }),
                        }).catch(() => {})
                        setReclamations(prev => prev.map(r => r.id === rec.id ? { ...r, statut: 'approuve' } : r))
                      }}
                      style={{ background: '#8C5A40', color: 'white', border: 'none', borderRadius: 8, padding: '7px 14px', fontSize: 12, fontWeight: 'bold', cursor: 'pointer' }}
                    >
                      Approuver — transférer propriété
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
                      style={{ background: '#C8431A', color: 'white', border: 'none', borderRadius: 8, padding: '7px 14px', fontSize: 12, fontWeight: 'bold', cursor: 'pointer' }}
                    >
                      Rejeter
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

export function ReclamationsOrgAdmin({ reclamationsOrg, setReclamationsOrg, hiAuth }: {
  reclamationsOrg: ReclamationOrganisation[]
  setReclamationsOrg: Dispatch<SetStateAction<ReclamationOrganisation[]>>
  hiAuth: () => Record<string, string>
}) {
  return (
    <div>
      {reclamationsOrg.length === 0 ? (
        <p style={{ color: '#8C5A40', textAlign: 'center', padding: 40 }}>Aucune réclamation d&apos;organisation pour l&apos;instant.</p>
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          {reclamationsOrg.map(rec => {
            const statut = rec.statut || 'en_attente'
            const badgeCfg =
              statut === 'approuve'              ? { label: 'Approuvé', bg: '#8C5A40' } :
              statut === 'rejete'                ? { label: 'Rejeté',   bg: '#8C5A40' } :
              statut === 'proprietaire_notifie'   ? { label: 'Propriétaire notifié', bg: '#D4A820' } :
              statut === 'litige'                 ? { label: 'Litige', bg: '#C8431A' } :
                                                    { label: 'En attente', bg: '#D4A820' }
            const labelPreuve =
              rec.type_preuve === 'email_domaine'         ? 'Email domaine officiel' :
              rec.type_preuve === 'lien_page_officielle'  ? 'Lien page officielle' :
              rec.type_preuve === 'document'              ? 'Document officiel' : rec.type_preuve
            return (
              <div key={rec.id} style={{ background: 'white', border: '1px solid #E8E0D0', borderRadius: 14, padding: 16 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 12, marginBottom: 8, flexWrap: 'wrap' }}>
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <a
                      href={`/organisation/${rec.organisation_id}`}
                      target="_blank"
                      style={{ color: '#C8431A', fontSize: 14, fontWeight: 'bold', textDecoration: 'none', display: 'block', marginBottom: 4 }}
                    >
                      {rec.organisations?.nom ?? 'Organisation inconnue'} ↗
                    </a>
                    <p style={{ color: '#1A1410', fontSize: 13, fontWeight: 'bold' }}>
                      Réclamant : {rec.profiles?.nom ?? rec.reclamant_id.slice(0, 8)}
                    </p>
                    <p style={{ color: '#8C5A40', fontSize: 12, marginTop: 4 }}>
                      <strong>{labelPreuve} :</strong> {rec.preuve_texte}
                    </p>
                    {rec.message && <p style={{ color: '#8C5A40', fontSize: 12, marginTop: 4, fontStyle: 'italic' }}>&laquo;&nbsp;{rec.message}&nbsp;&raquo;</p>}
                    <p style={{ color: '#8C5A40', fontSize: 11, marginTop: 4 }}>
                      {new Date(rec.created_at).toLocaleDateString('fr-FR', { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' })}
                    </p>
                  </div>
                  <span style={{ fontSize: 11, padding: '2px 8px', borderRadius: 6, background: badgeCfg.bg, color: 'white', flexShrink: 0, fontWeight: 'bold' }}>
                    {badgeCfg.label}
                  </span>
                </div>
                {statut === 'en_attente' && (
                  <div style={{ display: 'flex', gap: 8, marginTop: 8 }}>
                    <button
                      onClick={async () => {
                        if (!confirm(`Valider la preuve pour "${rec.organisations?.nom}" et notifier le propriétaire actuel ? Il aura 5 jours ouvrés pour répondre.`)) return
                        const { data: { session } } = await supabase.auth.getSession()
                        const res = await fetch('/api/organisation/reclamation/notifier-proprietaire', {
                          method: 'POST',
                          headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${session?.access_token}` },
                          body: JSON.stringify({ reclamation_id: rec.id }),
                        })
                        if (res.ok) {
                          setReclamationsOrg(prev => prev.map(r => r.id === rec.id ? { ...r, statut: 'proprietaire_notifie' } : r))
                        } else {
                          alert('Erreur lors de la notification du propriétaire.')
                        }
                      }}
                      style={{ background: '#8C5A40', color: 'white', border: 'none', borderRadius: 8, padding: '7px 14px', fontSize: 12, fontWeight: 'bold', cursor: 'pointer' }}
                    >
                      Valider — notifier le propriétaire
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
                      style={{ background: '#C8431A', color: 'white', border: 'none', borderRadius: 8, padding: '7px 14px', fontSize: 12, fontWeight: 'bold', cursor: 'pointer' }}
                    >
                      Rejeter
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
