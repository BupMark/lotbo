'use client'

// « Votre équipe » : le responsable invite ses collègues et retire leur accès.
// Les membres ne voient pas cette section (droits contrôlés par /api/partenaire/equipe).

import { useState } from 'react'
import { EQUIPE_MAX, type MembreEquipe } from '../../lib/espacePartenaires'
import { supabase } from '../../lib/supabase'
import { remplir } from '../../lib/textesAdmin'
import type fr from '../../app/messages/fr.json'

type Action = 'inviter' | 'renvoyer' | 'retirer'

export default function EquipePartenaire({ source, equipe, apercu, domaine, t, onChange }: {
  source: string; equipe: MembreEquipe[]; apercu: boolean; domaine: string
  t: typeof fr.partenaire.gestionEquipe; onChange: (equipe: MembreEquipe[]) => void
}) {
  const [email, setEmail] = useState('')
  const [occupe, setOccupe] = useState(false)
  const [message, setMessage] = useState<{ texte: string; erreur: boolean } | null>(null)
  const complet = equipe.length >= EQUIPE_MAX

  const agir = async (action: Action, adresse: string) => {
    if (occupe) return
    setOccupe(true)
    setMessage(null)
    const { data } = await supabase.auth.getSession()
    const res = await fetch('/api/partenaire/equipe', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${data.session?.access_token ?? ''}` },
      body: JSON.stringify({ source, action, email: adresse }),
    }).catch(() => null)
    const json = await res?.json().catch(() => null) as { code?: string; equipe?: MembreEquipe[]; emailEnvoye?: boolean } | null | undefined
    setOccupe(false)
    if (!res?.ok || !json?.equipe) {
      setMessage({ texte: (t.erreurs as Record<string, string>)[json?.code ?? ''] ?? t.erreurs.erreur, erreur: true })
      return
    }
    onChange(json.equipe)
    if (action === 'inviter') setEmail('')
    const sansEmail = json.emailEnvoye === false
    setMessage({ texte: sansEmail ? t.emailNonEnvoye : remplir(action === 'retirer' ? t.accesRetire : t.invitationEnvoyee, { email: adresse }), erreur: sansEmail })
  }

  return (
    <section className="pt-section">
      <div className="pt-section-t"><h2>{t.titre}</h2></div>
      <p className="pt-doux">{t.aide}</p>
      <div className="pt-carte pt-equipe-carte">
        <ul>
          {equipe.map(m => (
            <li key={m.email}>
              <span className="pt-equipe-qui"><b>{m.email}</b><span>{[m.moi ? t.vous : '', t.roles[m.role], m.venue ? '' : t.pasEncoreVenue].filter(Boolean).join(' · ')}</span></span>
              {!apercu && m.role === 'membre' && (
                <span className="pt-equipe-actions">
                  {!m.venue && <button type="button" className="pt-lien" disabled={occupe} aria-label={remplir(t.renvoyerAria, { email: m.email })} onClick={() => { void agir('renvoyer', m.email) }}>{t.renvoyer}</button>}
                  <button type="button" className="pt-lien" disabled={occupe} aria-label={remplir(t.retirerAria, { email: m.email })} onClick={() => { void agir('retirer', m.email) }}>{t.retirer}</button>
                </span>
              )}
            </li>
          ))}
        </ul>
        {!apercu && (complet ? <p className="pt-doux">{t.erreurs.complet}</p> : (
          <form onSubmit={e => { e.preventDefault(); void agir('inviter', email.trim().toLowerCase()) }}>
            <label htmlFor="pt-collegue">{t.adresse}</label>
            <div>
              <input id="pt-collegue" type="email" required maxLength={254} autoComplete="off" value={email} onChange={e => setEmail(e.target.value)} placeholder={`contact@${domaine}`} />
              <button type="submit" className="pt-btn pt-btn-plein" disabled={occupe}>{t.inviter}</button>
            </div>
          </form>
        ))}
        <p role="status" className={message ? (message.erreur ? 'pt-erreur' : 'pt-info') : 'pt-lecteur'}>{message?.texte}</p>
      </div>
    </section>
  )
}
