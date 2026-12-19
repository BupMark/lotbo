'use client'

import { useState, useEffect, Suspense } from 'react'
import { supabase } from '../../../lib/supabase'
import { useRouter, useSearchParams } from 'next/navigation'
import { cheminInterne } from '../../../lib/redirection'
import { Icone } from '../../../components/IconesEvenement'

function CharteContributeurInner() {
  const router = useRouter()
  const searchParams = useSearchParams()
  const redirectBrut = searchParams.get('redirect')
  const redirectTo = redirectBrut ? cheminInterne(redirectBrut, '/ajouter') : null
  const [loading, setLoading] = useState(false)
  const [accepted, setAccepted] = useState(false)
  const [user, setUser] = useState<any>(null)
  const [dejaAcceptee, setDejaAcceptee] = useState(false)

  useEffect(() => {
    supabase.auth.getSession().then(async ({ data: { session } }) => {
      if (!session) { router.push('/login'); return }
      setUser(session.user)

      const { data: profile } = await supabase
        .from('profiles')
        .select('charte_acceptee, role')
        .eq('id', session.user.id)
        .single()

      if (profile?.charte_acceptee) setDejaAcceptee(true)
    })
  }, [])

  const handleAccepter = async () => {
    if (!accepted || !user) return
    setLoading(true)

    // Upsert profil avec charte acceptée — ne jamais écraser un rôle
    // existant plus élevé (admin, admin_enqueteur) : ce flux ne doit
    // que PROMOUVOIR vers contributeur, jamais rétrograder un admin
    const now = new Date().toISOString()
    const { data: profilActuel } = await supabase
      .from('profiles')
      .select('role')
      .eq('id', user.id)
      .single()
    const rolesProteges = ['admin', 'admin_enqueteur']
    const nouveauRole = profilActuel?.role && rolesProteges.includes(profilActuel.role)
      ? profilActuel.role
      : 'contributeur'
    const { error } = await supabase.from('profiles').upsert({
      id: user.id,
      role: nouveauRole,
      charte_acceptee:       true,
      charte_acceptee_le:    now,
      charte_contributeur:   true,
      charte_contributeur_at: now,
      onboarding_role:       'contributeur',
      updated_at:            now,
    })

    if (!error) {
      const { data: raRow } = await supabase
        .from('profiles')
        .select('roles_actifs')
        .eq('id', user.id)
        .single()
      const rolesActifs: string[] = (raRow as any)?.roles_actifs || []
      if (!rolesActifs.includes('contributeur')) {
        await supabase.from('profiles').update({
          roles_actifs: [...rolesActifs, 'contributeur'],
          updated_at: now,
        }).eq('id', user.id)
      }
    }

    setLoading(false)
    if (!error) {
      const destination = redirectTo
        ? `${redirectTo}${redirectTo.includes('?') ? '&' : '?'}ouvrirCorrection=1`
        : '/ajouter?contributeur=1'
      router.push(destination)
    } else {
      alert('Erreur: ' + error.message)
    }
  }

  if (dejaAcceptee) {
    return (
      <main style={{ minHeight: '100dvh', background: 'var(--lb-fond, #F7F2E8)', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '24px 16px' }}>
        <div style={{ textAlign: 'center', maxWidth: 480 }}>
          <div style={{ fontSize: 'calc(48px * var(--lb-echelle, 1))', marginBottom: 16 }}><Icone nom="coche" taille={48} /></div>
          <h1 style={{ color: 'var(--lb-texte, #1A1410)', fontSize: 'calc(22px * var(--lb-echelle, 1))', fontWeight: 'bold', marginBottom: 8 }}>Charte déjà acceptée</h1>
          <p style={{ color: 'var(--lb-doux, #8C5A40)', fontSize: 'calc(14px * var(--lb-echelle, 1))', marginBottom: 24 }}>Tu es déjà Contributeur LOTBO. Tu peux publier des événements directement.</p>
          <a href={redirectTo || '/ajouter'} style={{ background: 'var(--lb-accent, #C8431A)', color: 'white', padding: '12px 24px', borderRadius: 'calc(10px * var(--lb-rayon, 1))', fontSize: 'calc(14px * var(--lb-echelle, 1))', fontWeight: 'bold', textDecoration: 'none' }}>
            + Ajouter un événement
          </a>
        </div>
      </main>
    )
  }

  return (
    <main style={{ minHeight: '100dvh', background: 'var(--lb-fond, #F7F2E8)', padding: '32px 16px' }}>
      <div style={{ maxWidth: 640, margin: '0 auto' }}>

        <div style={{ marginBottom: 32 }}>
          <a href="/" style={{ color: 'var(--lb-doux, #8C5A40)', fontSize: 'calc(13px * var(--lb-echelle, 1))', textDecoration: 'none' }}>← Retour</a>
          <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginTop: 16, marginBottom: 8 }}>
            <span style={{ fontSize: 'calc(32px * var(--lb-echelle, 1))' }}><Icone nom="palier" taille={32} /></span>
            <h1 style={{ color: 'var(--lb-texte, #1A1410)', fontSize: 'calc(24px * var(--lb-echelle, 1))', fontWeight: 'bold' }}>Charte Contributeur LOTBO</h1>
          </div>
          <p style={{ color: 'var(--lb-doux, #8C5A40)', fontSize: 'calc(14px * var(--lb-echelle, 1))', lineHeight: 1.6 }}>
            En tant que Contributeur, tu peux publier des événements directement sur la carte sans validation préalable. Cette responsabilité exige le respect de la présente charte.
          </p>
        </div>

        <div style={{ background: 'color-mix(in srgb, var(--lb-accent, #C8431A) 8%, transparent)', border: '1px solid color-mix(in srgb, var(--lb-accent, #C8431A) 20%, transparent)', borderRadius: 'calc(12px * var(--lb-rayon, 1))', padding: '16px 20px', marginBottom: 24, display: 'flex', alignItems: 'center', gap: 12 }}>
          <span style={{ fontSize: 'calc(28px * var(--lb-echelle, 1))' }}><Icone nom="badge" taille={28} /></span>
          <div>
            <p style={{ color: 'var(--lb-accent, #C8431A)', fontWeight: 'bold', fontSize: 'calc(14px * var(--lb-echelle, 1))' }}>Badge Contributeur LOTBO</p>
            <p style={{ color: 'var(--lb-doux, #8C5A40)', fontSize: 'calc(12px * var(--lb-echelle, 1))' }}>Visible sur ton profil public après acceptation</p>
          </div>
        </div>

        <div style={{ background: 'var(--lb-surface, #FFFFFF)', border: '1px solid var(--lb-bord, #E8E0D0)', borderRadius: 'calc(16px * var(--lb-rayon, 1))', padding: '24px', marginBottom: 24, display: 'flex', flexDirection: 'column', gap: 20 }}>

          <section>
            <h2 style={{ color: 'var(--lb-texte, #1A1410)', fontSize: 'calc(16px * var(--lb-echelle, 1))', fontWeight: 'bold', marginBottom: 12 }}>1. Engagement qualité</h2>
            <ul style={{ color: 'var(--lb-doux, #8C5A40)', fontSize: 'calc(14px * var(--lb-echelle, 1))', lineHeight: 1.8, paddingLeft: 20 }}>
              <li>Je publie uniquement des événements réels, vérifiables et à venir</li>
              <li>Les informations (lieu, date, heure) sont exactes au moment de la publication</li>
              <li>Je mets à jour ou supprime les événements annulés dès que possible</li>
              <li>Les photos utilisées respectent les droits d'auteur</li>
            </ul>
          </section>

          <div style={{ height: 1, background: 'var(--lb-puce, #E8E0D0)' }} />

          <section>
            <h2 style={{ color: 'var(--lb-texte, #1A1410)', fontSize: 'calc(16px * var(--lb-echelle, 1))', fontWeight: 'bold', marginBottom: 12 }}>2. Contenus interdits</h2>
            <ul style={{ color: 'var(--lb-doux, #8C5A40)', fontSize: 'calc(14px * var(--lb-echelle, 1))', lineHeight: 1.8, paddingLeft: 20 }}>
              <li>Contenu adulte, violent, haineux ou discriminatoire</li>
              <li>Publicité déguisée ou spam</li>
              <li>Événements fictifs ou trompeurs</li>
              <li>Contenu portant atteinte à des droits d'auteur</li>
              <li>Activités illégales ou non autorisées</li>
            </ul>
          </section>

          <div style={{ height: 1, background: 'var(--lb-puce, #E8E0D0)' }} />

          <section>
            <h2 style={{ color: 'var(--lb-texte, #1A1410)', fontSize: 'calc(16px * var(--lb-echelle, 1))', fontWeight: 'bold', marginBottom: 12 }}>3. Non-représentation officielle</h2>
            <p style={{ color: 'var(--lb-doux, #8C5A40)', fontSize: 'calc(14px * var(--lb-echelle, 1))', lineHeight: 1.7 }}>
              Le statut de Contributeur ne constitue <strong>pas</strong> un emploi, un mandat ou une représentation officielle de LOTBO ou de Bup Mark Ltd. Le Contributeur agit en son nom propre et assume la responsabilité exclusive des événements qu'il publie.
            </p>
          </section>

          <div style={{ height: 1, background: 'var(--lb-puce, #E8E0D0)' }} />

          <section>
            <h2 style={{ color: 'var(--lb-texte, #1A1410)', fontSize: 'calc(16px * var(--lb-echelle, 1))', fontWeight: 'bold', marginBottom: 12 }}>4. Sanctions</h2>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
              {[
                { niveau: '1', label: 'Avertissement', desc: 'Notification + correction demandée', color: '#D4A820' },
                { niveau: '2', label: 'Suspension 7 jours', desc: 'Après 2 avertissements ou violation grave', color: 'var(--lb-accent, #C8431A)' },
                { niveau: '3', label: 'Bannissement définitif', desc: 'Violation répétée ou fraude avérée', color: 'var(--lb-doux, #8C5A40)' },
              ].map(s => (
                <div key={s.niveau} style={{ display: 'flex', gap: 12, alignItems: 'flex-start', padding: '10px 14px', background: 'var(--lb-fond, #F7F2E8)', borderRadius: 'calc(8px * var(--lb-rayon, 1))' }}>
                  <span style={{ color: s.color, fontWeight: 'bold', fontSize: 'calc(13px * var(--lb-echelle, 1))', flexShrink: 0 }}>Niveau {s.niveau}</span>
                  <div>
                    <p style={{ color: 'var(--lb-texte, #1A1410)', fontSize: 'calc(13px * var(--lb-echelle, 1))', fontWeight: 'bold' }}>{s.label}</p>
                    <p style={{ color: 'var(--lb-doux, #8C5A40)', fontSize: 'calc(12px * var(--lb-echelle, 1))' }}>{s.desc}</p>
                  </div>
                </div>
              ))}
            </div>
          </section>

          <div style={{ height: 1, background: 'var(--lb-puce, #E8E0D0)' }} />

          <section>
            <h2 style={{ color: 'var(--lb-texte, #1A1410)', fontSize: 'calc(16px * var(--lb-echelle, 1))', fontWeight: 'bold', marginBottom: 8 }}>5. Transfert de propriété</h2>
            <p style={{ color: 'var(--lb-doux, #8C5A40)', fontSize: 'calc(14px * var(--lb-echelle, 1))', lineHeight: 1.7 }}>
              Si l&apos;organisateur réel d&apos;un événement que tu as soumis en réclame la propriété et fournit des preuves suffisantes, la propriété lui est transférée. Tu reçois une notification. Suite à ce transfert, le droit de réclamation sur cet événement appartient désormais exclusivement à l&apos;organisateur — tu ne peux plus formuler de nouvelle réclamation valide sur ce même événement. Tes points de gamification sont conservés.
            </p>
          </section>

          <div style={{ height: 1, background: 'var(--lb-puce, #E8E0D0)' }} />

          <section>
            <h2 style={{ color: 'var(--lb-texte, #1A1410)', fontSize: 'calc(16px * var(--lb-echelle, 1))', fontWeight: 'bold', marginBottom: 8 }}>6. Droits LOTBO</h2>
            <p style={{ color: 'var(--lb-doux, #8C5A40)', fontSize: 'calc(14px * var(--lb-echelle, 1))', lineHeight: 1.7 }}>
              LOTBO se réserve le droit de modifier, masquer ou supprimer tout événement sans préavis, et de révoquer le statut Contributeur à tout moment en cas de non-respect de cette charte.
            </p>
          </section>

        </div>

        <div style={{ background: 'var(--lb-surface, #FFFFFF)', border: '1px solid var(--lb-bord, #E8E0D0)', borderRadius: 'calc(12px * var(--lb-rayon, 1))', padding: '20px', marginBottom: 24 }}>
          <button type="button" onClick={() => setAccepted(!accepted)} style={{
            display: 'flex', alignItems: 'flex-start', gap: 12, background: 'none', border: 'none', cursor: 'pointer', textAlign: 'left', width: '100%'
          }}>
            <div style={{
              width: 22, height: 22, borderRadius: 'calc(6px * var(--lb-rayon, 1))', flexShrink: 0, marginTop: 2,
              border: accepted ? 'none' : '2px solid var(--lb-bord, #E8E0D0)',
              background: accepted ? 'var(--lb-accent, #C8431A)' : 'var(--lb-surface, #FFFFFF)',
              display: 'flex', alignItems: 'center', justifyContent: 'center'
            }}>
              {accepted && <span style={{ color: 'white', fontSize: 'calc(14px * var(--lb-echelle, 1))' }}>✓</span>}
            </div>
            <p style={{ color: 'var(--lb-texte, #1A1410)', fontSize: 'calc(14px * var(--lb-echelle, 1))', lineHeight: 1.6 }}>
              J'ai lu et j'accepte la Charte Contributeur LOTBO. Je comprends que je ne suis pas employé ni représentant officiel de LOTBO ou Bup Mark Ltd, et que je suis seul responsable des événements que je publie.
            </p>
          </button>
        </div>

        <button
          onClick={handleAccepter}
          disabled={!accepted || loading}
          style={{
            width: '100%', padding: '14px', borderRadius: 'calc(10px * var(--lb-rayon, 1))',
            background: accepted ? 'var(--lb-accent, #C8431A)' : 'var(--lb-puce, #E8E0D0)',
            color: accepted ? 'white' : 'var(--lb-doux, #8C5A40)',
            border: 'none', fontSize: 'calc(15px * var(--lb-echelle, 1))', fontWeight: 'bold',
            cursor: accepted ? 'pointer' : 'not-allowed'
          }}>
          {loading ? 'Activation...' : 'Devenir Contributeur LOTBO'}
        </button>

        <p style={{ color: 'var(--lb-doux, #8C5A40)', fontSize: 'calc(11px * var(--lb-echelle, 1))', textAlign: 'center', marginTop: 12 }}>
          Entité légale : Bup Mark Ltd · n° 15840780 · Manchester, UK
        </p>

      </div>
    </main>
  )
}

export default function CharteContributeur() {
  return (
    <Suspense fallback={null}>
      <CharteContributeurInner />
    </Suspense>
  )
}
