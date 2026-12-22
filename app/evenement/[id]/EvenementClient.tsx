'use client'

import { useCallback, useEffect, useRef, useState, Suspense } from 'react'
import { supabase } from '../../../lib/supabase'
import { useParams, useRouter, useSearchParams } from 'next/navigation'
import CarteVisuelle from '../../../components/CarteVisuelle'
import { attributerPoints } from '../../../lib/points'
import { getEventImage } from '../../../lib/fallbackImages'
import { useLangue } from '../../../lib/useLangue'
import { lienPartenaire, partenaireDe } from '../../../lib/partenaires'
import { getTraductions, type Langue } from '../../../lib/i18n'
import { getSessionId } from '../../../lib/getSessionId'
import ModalCoOrganisateurs from '../../../components/ModalCoOrganisateurs'
import ModalStatistiques from '../../../components/ModalStatistiques'
import { Icone, LogoReseau } from '../../../components/IconesEvenement'
import { celebrerPremiereFois, toastAmbiantLoyita } from '../../../lib/celebrerAction'
import Icone3D from '../../../components/Icone3D'

const LOCALE_DATES: Record<string, string> = { fr: 'fr-FR', en: 'en-GB', es: 'es-ES', pt: 'pt-BR', ht: 'fr-FR' }

// Petit calendrier (mois en brique, jour en gros) à la place de l'emoji 📅
function MiniCalendrier({ date, langue, petit = false }: { date: string, langue: string, petit?: boolean }) {
  const d = jourEvenement(date)
  if (!date || isNaN(d.getTime())) return null
  const mois = d.toLocaleDateString(LOCALE_DATES[langue] ?? 'fr-FR', { month: 'short' })
  return (
    <span aria-hidden="true" style={{ display: 'inline-block', width: petit ? 34 : 42, borderRadius: petit ? 7 : 9, overflow: 'hidden', textAlign: 'center', flexShrink: 0, border: '1px solid var(--lb-bord, #E8E0D0)', background: 'var(--lb-surface, #FFFFFF)', boxShadow: petit ? '0 2px 6px rgba(0,0,0,0.18)' : 'none' }}>
      <span style={{ display: 'block', background: 'var(--lb-accent, #C8431A)', color: '#F7F2E8', fontSize: petit ? 8 : 9, fontWeight: 'bold', textTransform: 'uppercase', letterSpacing: '0.06em', padding: '2px 0' }}>{mois}</span>
      <span style={{ display: 'block', fontSize: petit ? 13 : 17, fontWeight: 800, color: 'var(--lb-texte, #1A1410)', padding: petit ? '1px 0 2px' : '2px 0 3px' }}>{d.getDate()}</span>
    </span>
  )
}

// Rond d'icône brique (menus « S'y rendre » et « Calendrier »)
const rondIcone: React.CSSProperties = { width: 30, height: 30, borderRadius: '50%', background: 'color-mix(in srgb, var(--lb-accent, #C8431A) 10%, transparent)', color: 'var(--lb-accent, #C8431A)', display: 'inline-flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }
const flecheMenu = <span style={{ marginLeft: 'auto', color: 'var(--lb-doux, #8C5A40)', display: 'inline-flex' }}><Icone nom="fleche" taille={16} /></span>
import { lancerConfettis, depuisElement } from '../../../lib/confettis'
import { uuidDansSegment, urlEvenement as lienEvenement, segmentEvenement } from '../../../lib/lienEvenement'
import { jourEvenement } from '../../../lib/dateEvenement'
import { EntreesRetrait, FeuilleRetrait } from '../../../components/evenement/RetraitEvenement'
import Link from 'next/link'
import { useSocialVisible } from '../../../components/social/useSocialVisible'
import { AvecMedaille } from '../../../components/social/MedailleAvatar'


// ── Helpers ───────────────────────────────────────────────────────────────────
const MOIS_PAR_LANGUE: Record<Langue, string[]> = {
  fr: ['janvier', 'février', 'mars', 'avril', 'mai', 'juin', 'juillet', 'août', 'septembre', 'octobre', 'novembre', 'décembre'],
  en: ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'],
  es: ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'],
  pt: ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'],
  ht: ['janvye', 'fevriye', 'mas', 'avril', 'me', 'jen', 'jiyè', 'out', 'septanm', 'oktòb', 'novanm', 'desanm'],
}
function formatDate(dateStr: string, langue: Langue = 'fr'): string {
  if (!dateStr) return dateStr
  const [year, month, day] = dateStr.split('-')
  const mois = MOIS_PAR_LANGUE[langue] || MOIS_PAR_LANGUE.fr
  return `${parseInt(day)} ${mois[parseInt(month) - 1]} ${year}`
}

function afficherPeriode(ev: { date?: string; date_fin?: string | null }, langue: Langue = 'fr'): string {
  if (ev.date_fin && ev.date_fin !== ev.date) return `${formatDate(ev.date || '', langue)} → ${formatDate(ev.date_fin, langue)}`
  return formatDate(ev.date || '', langue) || ev.date || ''
}

function estEnLigne(lieu: string): boolean {
  if (!lieu) return false
  const mots = ['en ligne', 'online', 'zoom', 'teams', 'meet', 'webinar', 'webinaire', 'virtuel', 'distanciel']
  return mots.some(m => lieu.toLowerCase().includes(m))
}

function adresseIncomplete(ev: { latitude?: number | null; longitude?: number | null }): boolean {
  return !ev.latitude || !ev.longitude
}

/**
 * Heure d'un événement : l'heure saisie est celle du lieu (fuseau de l'organisateur).
 * Si le visiteur est dans un autre fuseau, on calcule aussi son heure à lui.
 * Retourne { lieu: '19:00', visiteur: '20:00' | null }.
 */
function heuresFuseau(heure: string, fuseauOrganisateur: string, dateEvenement: string | undefined): { lieu: string, visiteur: string | null } {
  const [h, m] = (heure || '').split(':').map(Number)
  if (!Number.isFinite(h) || !Number.isFinite(m)) return { lieu: heure, visiteur: null }
  const lieu = `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`
  try {
    const fuseauVisiteur = Intl.DateTimeFormat().resolvedOptions().timeZone
    if (fuseauVisiteur === fuseauOrganisateur) return { lieu, visiteur: null }
    // Heure murale du lieu → instant UTC réel (heure d'été comprise), puis heure du visiteur
    const baseDate = dateEvenement ? new Date(dateEvenement + 'T00:00:00') : new Date()
    const utcGuess = new Date(Date.UTC(baseDate.getFullYear(), baseDate.getMonth(), baseDate.getDate(), h, m))
    const tzDate = new Date(utcGuess.toLocaleString('en-US', { timeZone: fuseauOrganisateur }))
    const instantReel = new Date(utcGuess.getTime() + (utcGuess.getTime() - tzDate.getTime()))
    const visiteur = new Intl.DateTimeFormat('fr-FR', { hour: '2-digit', minute: '2-digit', timeZone: fuseauVisiteur, hour12: false }).format(instantReel)
    return { lieu, visiteur: visiteur === lieu ? null : visiteur }
  } catch {
    return { lieu, visiteur: null }
  }
}

// ── Types ─────────────────────────────────────────────────────────────────────
interface Commentaire {
  id: string
  evenement_id: string
  auteur: string
  contenu: string
  created_at: string
  nb_likes: number
  parent_id: string | null
  user_id: string | null
  photo_url: string | null
  reponses?: Commentaire[]
  reactions?: Record<string, number>
}

interface UserProfile {
  id: string
  nom: string
  photo_url: string | null
  charte_contributeur: boolean
  charte_acceptee: boolean
}

interface Evenement {
  id: string
  titre: string
  lieu: string
  ville?: string | null
  image_focus_x?: number | null
  image_focus_y?: number | null
  date: string
  date_fin: string | null
  heure_debut: string | null
  heure_fin: string | null
  fuseau_organisateur: string | null
  categorie: string
  acces: string
  prix: string
  statut: string
  image_url: string | null
  latitude: number | null
  longitude: number | null
  description: string | null
  lien: string | null
  organisateur: string | null
  parent_id: string | null
  user_id: string | null
  organisation_id: string | null
  annule_at?: string | null
  annule_message?: string | null
  source?: string | null
}

const MOIS_HT_EV = ['janvye', 'fevriye', 'mas', 'avril', 'me', 'jen', 'jiyè', 'out', 'septanm', 'oktòb', 'novanm', 'desanm']

// ── E12 — 6 réactions ────────────────────────────────────────────────────────
const REACTIONS_DISPONIBLES = ['👍', '❤️', '😂', '😮', '🙏', '🔥']

const COMMENTS_PER_PAGE = 10

// ── Clic vers la billetterie / le lien en ligne (audit action 9, 20 déc. 2026) ──
function signalerClicSortant(evenementId: string, type: 'billetterie' | 'en_ligne') {
  try {
    const corps = JSON.stringify({ type, session_id: getSessionId() })
    const url = `/api/evenements/${evenementId}/clic`
    if (navigator.sendBeacon && navigator.sendBeacon(url, new Blob([corps], { type: 'application/json' }))) return
    void fetch(url, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: corps, keepalive: true }).catch(() => {})
  } catch {
    // Le comptage ne doit jamais bloquer le lien.
  }
}

// ── Obtenir ou créer session_id ───────────────────────────────────────────────

// ── Composant Réactions ───────────────────────────────────────────────────────
function ReactionBar({ commentaireId, reactionsInitiales }: {
  commentaireId: string
  reactionsInitiales: Record<string, number>
}) {
  const [reactions, setReactions]   = useState<Record<string, number>>(reactionsInitiales)
  const [mesReactions, setMesReactions] = useState<string[]>([])
  const sessionId = getSessionId()

  useEffect(() => {
    supabase.from('reactions')
      .select('emoji')
      .eq('commentaire_id', commentaireId)
      .eq('session_id', sessionId)
      .then(({ data }) => {
        setMesReactions((data || []).map((r: { emoji: string }) => r.emoji))
      })
  }, [commentaireId])

  const toggleReaction = async (emoji: string) => {
    const aReagi = mesReactions.includes(emoji)
    if (aReagi) {
      await supabase.from('reactions')
        .delete()
        .eq('commentaire_id', commentaireId)
        .eq('session_id', sessionId)
        .eq('emoji', emoji)
      setMesReactions(prev => prev.filter(e => e !== emoji))
      setReactions(prev => ({ ...prev, [emoji]: Math.max(0, (prev[emoji] || 1) - 1) }))
    } else {
      await supabase.from('reactions')
        .insert([{ commentaire_id: commentaireId, session_id: sessionId, emoji }])
      setMesReactions(prev => [...prev, emoji])
      setReactions(prev => ({ ...prev, [emoji]: (prev[emoji] || 0) + 1 }))
    }
  }

  return (
    <div style={{ display: 'flex', gap: 4, flexWrap: 'wrap', marginTop: 8 }}>
      {REACTIONS_DISPONIBLES.map(emoji => {
        const count   = reactions[emoji] || 0
        const aReagi  = mesReactions.includes(emoji)
        return (
          <button
            key={emoji}
            onClick={() => toggleReaction(emoji)}
            style={{
              display: 'flex', alignItems: 'center', gap: 3,
              padding: '3px 8px', borderRadius: 999, fontSize: 'calc(13px * var(--lb-echelle, 1))',
              border: aReagi ? '1px solid var(--lb-accent, #C8431A)' : '1px solid var(--lb-bord, #E8E0D0)',
              background: aReagi ? 'color-mix(in srgb, var(--lb-accent, #C8431A) 10%, transparent)' : 'color-mix(in srgb, var(--lb-surface, #FFFFFF) 50%, transparent)',
              cursor: 'pointer', transition: 'all 0.15s',
              color: aReagi ? 'var(--lb-accent, #C8431A)' : 'var(--lb-doux, #8C5A40)',
            }}
          >
            <span>{emoji}</span>
            {count > 0 && <span style={{ fontSize: 'calc(11px * var(--lb-echelle, 1))', fontWeight: 'bold' }}>{count}</span>}
          </button>
        )
      })}
    </div>
  )
}

// ── Formulaire commentaire / réponse ─────────────────────────────────────────
const ADMIN_UUID = 'ff21f2e0-135d-4996-9713-4a0e20c38fe1'

function CommentaireForm({
  evenementId,
  parentId,
  onNouveau,
  onCancel,
  placeholder,
  compact,
  userProfile,
  parentAuthorUserId,
  evenementTitre,
  evenementUserId,
  t,
}: {
  evenementId: string
  parentId?: string
  onNouveau: (c: Commentaire) => void
  onCancel?: () => void
  placeholder?: string
  compact?: boolean
  userProfile: UserProfile | null
  parentAuthorUserId?: string | null
  evenementTitre?: string
  evenementUserId?: string | null
  t: any
}) {
  const [contenu, setContenu] = useState('')
  const [loading, setLoading] = useState(false)
  const [envoye, setEnvoye]   = useState(false)

  if (!userProfile) {
    return (
      <div style={{
        background: 'color-mix(in srgb, var(--lb-accent, #C8431A) 4%, transparent)', border: '1px solid color-mix(in srgb, var(--lb-accent, #C8431A) 15%, transparent)',
        borderRadius: 'calc(12px * var(--lb-rayon, 1))', padding: compact ? '12px 16px' : '16px 20px',
        marginBottom: compact ? 0 : 24, display: 'flex', alignItems: 'center',
        justifyContent: 'space-between', gap: 12, flexWrap: 'wrap',
      }}>
        <span style={{ color: 'var(--lb-doux, #8C5A40)', fontSize: 'calc(13px * var(--lb-echelle, 1))' }}>
          {parentId ? t.evenement.connecteToiRepondre : t.evenement.connecteToiCommenter}
        </span>
        <a href="/login" style={{
          background: 'var(--lb-accent, #C8431A)', color: 'white', padding: '8px 16px',
          borderRadius: 'calc(8px * var(--lb-rayon, 1))', fontSize: 'calc(13px * var(--lb-echelle, 1))', fontWeight: 'bold', textDecoration: 'none', whiteSpace: 'nowrap',
        }}>
          {t.evenement.seConnecter}
        </a>
      </div>
    )
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!contenu.trim()) return
    setLoading(true)
    const { data, error } = await supabase.from('commentaires')
      .insert([{
        evenement_id: evenementId,
        auteur: userProfile.nom,
        contenu: contenu.trim(),
        parent_id: parentId || null,
        user_id: userProfile.id,
      }])
      .select().single()
    setLoading(false)
    if (!error && data) {
      const nouveau = { ...data as Commentaire, photo_url: userProfile.photo_url }
      onNouveau(nouveau)
      attributerPoints({
        user_id: userProfile.id,
        action: parentId ? 'repondre' : 'commenter',
        evenement_id: evenementId,
        type_role: 'utilisateur',
      })
      if (!parentId) {
        supabase.from('commentaires').select('id', { count: 'exact', head: true }).eq('user_id', userProfile.id)
          .then(({ count }) => {
            if (count === 1) celebrerPremiereFois('premier_commentaire')
            else toastAmbiantLoyita('commentaire_repete')
          })
      }
      // SEC E3 — le serveur vérifie le commentaire et décide qui notifier
      const { data: { session } } = await supabase.auth.getSession()
      if (session) {
        fetch('/api/notifier-utilisateur', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${session.access_token}` },
          body: JSON.stringify({ fait: 'commentaire', commentaire_id: (data as Commentaire).id }),
        }).catch(() => {})
      }
      setContenu('')
      setEnvoye(true)
      setTimeout(() => { setEnvoye(false); if (onCancel) onCancel() }, 2000)
    }
  }

  return (
    <form onSubmit={handleSubmit} style={{ marginBottom: compact ? 0 : 24 }}>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          {userProfile.photo_url
            ? <img src={userProfile.photo_url} alt="" style={{ width: 28, height: 28, borderRadius: '50%', objectFit: 'cover', flexShrink: 0 }} />
            : <div style={{ width: 28, height: 28, borderRadius: '50%', background: 'var(--lb-accent, #C8431A)', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 'calc(12px * var(--lb-echelle, 1))', fontWeight: 'bold', color: 'white', flexShrink: 0 }}>
                {userProfile.nom[0]?.toUpperCase()}
              </div>
          }
          <span style={{ fontSize: 'calc(13px * var(--lb-echelle, 1))', fontWeight: 'bold', color: 'var(--lb-texte, #1A1410)' }}>{userProfile.nom}</span>
        </div>
        <textarea
          value={contenu}
          onChange={e => setContenu(e.target.value)}
          placeholder={placeholder || t.evenement.placeholderCommentaire}
          maxLength={500}
          rows={compact ? 2 : 3}
          required
          style={{ background: 'var(--lb-surface, #FFFFFF)', border: '1px solid var(--lb-bord, #E8E0D0)', borderRadius: 'calc(10px * var(--lb-rayon, 1))', padding: compact ? '8px 12px' : '10px 14px', fontSize: 'calc(13px * var(--lb-echelle, 1))', color: 'var(--lb-texte, #1A1410)', outline: 'none', resize: 'vertical', fontFamily: 'inherit' }}
        />
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
          {envoye
            ? <p style={{ color: '#2D9E6B', fontSize: 'calc(13px * var(--lb-echelle, 1))' }}>✓ {parentId ? t.evenement.reponseAjoutee : t.evenement.commentaireAjoute}</p>
            : <div />
          }
          <div style={{ display: 'flex', gap: 8 }}>
            {onCancel && (
              <button type="button" onClick={onCancel} style={{ background: 'none', border: 'none', color: 'var(--lb-doux, #8C5A40)', fontSize: 'calc(13px * var(--lb-echelle, 1))', cursor: 'pointer', padding: '8px 12px' }}>
                {t.evenement.annuler}
              </button>
            )}
            <button type="submit" disabled={loading} style={{
              background: loading ? 'var(--lb-puce, #E8E0D0)' : 'var(--lb-accent, #C8431A)',
              color: '#F7F2E8', fontWeight: 'bold',
              padding: compact ? '8px 16px' : '10px 20px',
              borderRadius: 'calc(10px * var(--lb-rayon, 1))', border: 'none', fontSize: 'calc(13px * var(--lb-echelle, 1))',
              cursor: loading ? 'not-allowed' : 'pointer',
            }}>
              {loading ? '...' : parentId ? t.evenement.repondreBouton : t.evenement.commenterBouton}
            </button>
          </div>
        </div>
      </div>
    </form>
  )
}

// ── Carte commentaire individuel ──────────────────────────────────────────────
function CarteCommentaire({
  commentaire,
  evenementId,
  onNouvelleReponse,
  estReponse,
  userProfile,
  evenementTitre,
  t,
}: {
  commentaire: Commentaire
  evenementId: string
  onNouvelleReponse: (parentId: string, reponse: Commentaire) => void
  estReponse?: boolean
  userProfile: UserProfile | null
  evenementTitre?: string
  t: any
}) {
  const [showRepondre, setShowRepondre] = useState(false)
  // N° 16 : nom et photo mènent à la page du membre quand le social est ouvert
  const socialVisible = useSocialVisible()
  const lienMembre = socialVisible && commentaire.user_id ? `/membre/${commentaire.user_id}` : null

  return (
    <div style={{
      background: estReponse ? 'rgba(26,20,16,0.02)' : 'var(--lb-surface, #FFFFFF)',
      border: '1px solid var(--lb-bord, #E8E0D0)',
      borderRadius: 'calc(12px * var(--lb-rayon, 1))',
      padding: '14px 16px',
      marginLeft: estReponse ? 20 : 0,
      borderLeft: estReponse ? '3px solid color-mix(in srgb, var(--lb-accent, #C8431A) 30%, transparent)' : '1px solid var(--lb-bord, #E8E0D0)',
    }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 }}>
        {(() => {
          const contenu = <>
            <AvecMedaille userId={commentaire.user_id} taille={28}>
            {commentaire.photo_url
              ? <img src={commentaire.photo_url} alt="" style={{ width: 28, height: 28, borderRadius: '50%', objectFit: 'cover', flexShrink: 0 }} />
              : <div style={{ width: 28, height: 28, borderRadius: '50%', background: 'var(--lb-accent, #C8431A)', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 'calc(12px * var(--lb-echelle, 1))', fontWeight: 'bold', color: 'white', flexShrink: 0 }}>
                  {commentaire.auteur[0]?.toUpperCase()}
                </div>
            }
            </AvecMedaille>
            <span style={{ fontWeight: 'bold', fontSize: 'calc(13px * var(--lb-echelle, 1))', color: 'var(--lb-texte, #1A1410)' }}>{commentaire.auteur}</span>
          </>
          return lienMembre
            ? <Link href={lienMembre} style={{ display: 'flex', alignItems: 'center', gap: 8, textDecoration: 'none' }}>{contenu}</Link>
            : <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>{contenu}</div>
        })()}
        <span style={{ fontSize: 'calc(11px * var(--lb-echelle, 1))', color: 'var(--lb-doux, #8C5A40)' }}>
          {new Date(commentaire.created_at).toLocaleDateString('fr-FR', { day: 'numeric', month: 'short', year: 'numeric' })}
        </span>
      </div>
      <p style={{ fontSize: 'calc(13px * var(--lb-echelle, 1))', color: 'var(--lb-texte, #3D2B1F)', lineHeight: 1.6, marginBottom: 8 }}>{commentaire.contenu}</p>
      <ReactionBar
        commentaireId={commentaire.id}
        reactionsInitiales={commentaire.reactions || {}}
      />
      {!estReponse && (
        <div style={{ marginTop: 8 }}>
          {!showRepondre ? (
            <button
              onClick={() => setShowRepondre(true)}
              style={{ background: 'none', border: 'none', color: 'var(--lb-doux, #8C5A40)', fontSize: 'calc(12px * var(--lb-echelle, 1))', cursor: 'pointer', padding: '4px 0', display: 'flex', alignItems: 'center', gap: 4 }}
            >
              {t.evenement.repondreOuvrir}
              {commentaire.reponses && commentaire.reponses.length > 0 && (
                <span style={{ background: 'color-mix(in srgb, var(--lb-accent, #C8431A) 10%, transparent)', color: 'var(--lb-accent, #C8431A)', borderRadius: 999, padding: '1px 7px', fontSize: 'calc(11px * var(--lb-echelle, 1))', fontWeight: 'bold' }}>
                  {commentaire.reponses.length}
                </span>
              )}
            </button>
          ) : (
            <div style={{ marginTop: 10 }}>
              <CommentaireForm
                evenementId={evenementId}
                parentId={commentaire.id}
                userProfile={userProfile}
                parentAuthorUserId={commentaire.user_id}
                evenementTitre={evenementTitre}
                t={t}
                onNouveau={(reponse) => {
                  onNouvelleReponse(commentaire.id, reponse)
                  setShowRepondre(false)
                }}
                onCancel={() => setShowRepondre(false)}
                placeholder={t.evenement.placeholderRepondreA.replace('{nom}', commentaire.auteur)}
                compact
              />
            </div>
          )}
        </div>
      )}
      {!estReponse && commentaire.reponses && commentaire.reponses.length > 0 && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 8, marginTop: 12 }}>
          {commentaire.reponses.map(rep => (
            <CarteCommentaire
              key={rep.id}
              commentaire={rep}
              evenementId={evenementId}
              onNouvelleReponse={onNouvelleReponse}
              userProfile={userProfile}
              evenementTitre={evenementTitre}
              t={t}
              estReponse
            />
          ))}
        </div>
      )}
    </div>
  )
}

// ── Liste commentaires ────────────────────────────────────────────────────────
function CommentairesList({
  commentaires,
  evenementId,
  onNouvelleReponse,
  userProfile,
  evenementTitre,
  t,
}: {
  commentaires: Commentaire[]
  evenementId: string
  onNouvelleReponse: (parentId: string, reponse: Commentaire) => void
  userProfile: UserProfile | null
  evenementTitre?: string
  t: any
}) {
  const [tri, setTri]         = useState<'recent' | 'likes'>('recent')
  const [nbVisible, setNbVisible] = useState(COMMENTS_PER_PAGE)

  const racines = commentaires.filter(c => !c.parent_id)
  const tries = [...racines].sort((a, b) => {
    if (tri === 'likes') return (b.nb_likes || 0) - (a.nb_likes || 0)
    return new Date(b.created_at).getTime() - new Date(a.created_at).getTime()
  })
  const visibles = tries.slice(0, nbVisible)

  if (racines.length === 0) {
    return <p style={{ color: 'var(--lb-doux, #8C5A40)', fontSize: 'calc(13px * var(--lb-echelle, 1))', textAlign: 'center', padding: '16px 0' }}>{t.evenement.aucunCommentaire}</p>
  }

  return (
    <div>
      <div style={{ display: 'flex', gap: 8, marginBottom: 16 }}>
        {[{ key: 'recent', label: t.evenement.plusRecents }, { key: 'likes', label: t.evenement.plusLikes }].map(opt => (
          <button key={opt.key} onClick={() => setTri(opt.key as 'recent' | 'likes')} style={{
            padding: '5px 12px', borderRadius: 999, fontSize: 'calc(12px * var(--lb-echelle, 1))', fontWeight: 'bold',
            border: 'none', cursor: 'pointer',
            background: tri === opt.key ? 'color-mix(in srgb, var(--lb-accent, #C8431A) 15%, transparent)' : 'color-mix(in srgb, var(--lb-surface, #FFFFFF) 4%, transparent)',
            color: tri === opt.key ? 'var(--lb-accent, #C8431A)' : 'var(--lb-doux, #8C5A40)',
          }}>{opt.label}</button>
        ))}
        <span style={{ color: 'var(--lb-doux, #555)', fontSize: 'calc(12px * var(--lb-echelle, 1))', marginLeft: 'auto', alignSelf: 'center' }}>
          {racines.length} {racines.length > 1 ? t.evenement.commentairePluriel : t.evenement.commentaireSingulier}
        </span>
      </div>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
        {visibles.map(c => (
          <CarteCommentaire
            key={c.id}
            commentaire={c}
            evenementId={evenementId}
            onNouvelleReponse={onNouvelleReponse}
            userProfile={userProfile}
            evenementTitre={evenementTitre}
            t={t}
          />
        ))}
      </div>
      {nbVisible < racines.length && (
        <button onClick={() => setNbVisible(n => n + COMMENTS_PER_PAGE)} style={{
          width: '100%', marginTop: 16,
          background: 'color-mix(in srgb, var(--lb-surface, #FFFFFF) 4%, transparent)',
          border: '1px solid var(--lb-bord, #E8E0D0)', borderRadius: 'calc(10px * var(--lb-rayon, 1))',
          padding: '12px', fontSize: 'calc(13px * var(--lb-echelle, 1))', color: 'var(--lb-doux, #8C5A40)',
          cursor: 'pointer', fontWeight: 'bold',
        }}>
          {t.evenement.voirPlusRestants.replace('{n}', String(racines.length - nbVisible))}
        </button>
      )}
    </div>
  )
}

// ── Page principale ───────────────────────────────────────────────────────────
function EvenementPageInner({ idResolu }: { idResolu?: string }) {
  const { id: segmentUrl } = useParams()
  const id = idResolu || uuidDansSegment(segmentUrl) || ''
  const boutonSeraiLaRef = useRef<HTMLButtonElement>(null)
  const router   = useRouter()
  const searchParams = useSearchParams()
  const { langue } = useLangue()
  const t = getTraductions(langue)
  const [ev, setEv]                         = useState<Evenement | null>(null)
  const [loading, setLoading]               = useState(true)
  const [similaires, setSimilaires]         = useState<Evenement[]>([])
  const [occurrences, setOccurrences]       = useState<Evenement[]>([])
  const [signalementModal, setSignalementModal] = useState(false)
  const [raisonSignalement, setRaisonSignalement] = useState('')
  const [signalementEnvoye, setSignalementEnvoye] = useState(false)
  const [signalementConfirmation, setSignalementConfirmation] = useState(false)
  const [erreurSignalement, setErreurSignalement] = useState('')
  const [liked, setLiked]                   = useState(false)
  const [nbLikes, setNbLikes]               = useState(0)
  const [commentaires, setCommentaires]     = useState<Commentaire[]>([])
  const [isAdmin, setIsAdmin]               = useState(false)
  const [imageAuto, setImageAuto]           = useState<string | null>(null)
  const [imageAuteur, setImageAuteur]       = useState<string | null>(null)
  const [seraiLa, setSeraiLa]               = useState(false)
  const [nbParticipants, setNbParticipants] = useState(0)
  const [loadingParticipation, setLoadingParticipation] = useState(false)
  const [carteVisuelleouverte, setCarteVisuelleouverte] = useState(false)
  // « Créer ma carte » depuis une carte « Je serai là » d'Ansanm (19 déc. 2026) : ?carte=1 ouvre la carte visuelle
  const [carteDemandeeFermee, setCarteDemandeeFermee] = useState(false)
  const [expressionChoisie, setExpressionChoisie]       = useState('Je serai là')
  const [isConnected, setIsConnected]                   = useState(false)
  const [userProfile, setUserProfile]                   = useState<UserProfile | null>(null)
  const [propositionModal, setPropositionModal]         = useState(false)
  const [propositionEnvoyee, setPropositionEnvoyee]     = useState(false)
  const [propositionForm, setPropositionForm]           = useState({ champ_modifie: 'titre', ancienne_valeur: '', nouvelle_valeur: '' })
  const [propositionLat, setPropositionLat]             = useState<number>(ev?.latitude || 0)
  const [propositionLng, setPropositionLng]             = useState<number>(ev?.longitude || 0)
  const [propositionImageFile, setPropositionImageFile] = useState<File | null>(null)
  const [claimModal, setClaimModal]                     = useState(false)
  const [claimMessage, setClaimMessage]                 = useState('')
  const [claimEnvoye, setClaimEnvoye]                   = useState(false)
  const [claimLoading, setClaimLoading]                 = useState(false)
  const [roleOrg, setRoleOrg]                           = useState<string | null>(null)
  const [coOrganisateurs, setCoOrganisateurs]           = useState<{ type_cible: string; nom: string }[]>([])
  const [modalCoOrgOuvert, setModalCoOrgOuvert]         = useState(false)
  const [modalStatsOuvert, setModalStatsOuvert]         = useState(false)
  const [estCoOrganisateur, setEstCoOrganisateur]       = useState(false)
  const [isDesktop, setIsDesktop]                       = useState(false)
  const [menuPartage, setMenuPartage]                   = useState(false)
  const [menuGerer, setMenuGerer]                       = useState(false)
  const [feuilleRetrait, setFeuilleRetrait] = useState<'annuler' | 'retirer' | 'supprimer' | null>(null)
  const fermerFeuilleRetrait = useCallback(() => setFeuilleRetrait(null), [])
  const [lienCopie, setLienCopie]                       = useState(false)
  const [showNavMenu, setShowNavMenu]                   = useState(false)
  const [showCalMenu, setShowCalMenu]                   = useState(false)

  useEffect(() => {
    supabase.from('evenements').select('*').eq('id', id).eq('statut', 'approuve').single()
      .then(async ({ data }) => {
        if (data?.organisation_id) {
          const aujourdhuiCheck = new Date().toISOString().split('T')[0]
          const finReferenceCheck = data.date_fin ?? data.date_debut ?? data.date
          const estFutur = !finReferenceCheck || finReferenceCheck >= aujourdhuiCheck
          if (estFutur) {
            const { data: orgCheck } = await supabase
              .from('organisations')
              .select('suspendue')
              .eq('id', data.organisation_id)
              .maybeSingle()
            if (orgCheck?.suspendue) {
              setEv(null)
              return
            }
          }
        }
        setEv(data as Evenement)

        if (data) {
          const { data: coOrgs } = await supabase
            .from('evenement_co_organisateurs')
            .select('type_cible, user_id, organisation_id')
            .eq('evenement_id', data.id)

          if (coOrgs && coOrgs.length > 0) {
            const userIds = coOrgs.filter(c => c.user_id).map(c => c.user_id as string)
            const orgIds = coOrgs.filter(c => c.organisation_id).map(c => c.organisation_id as string)

            const [{ data: profilsData }, { data: orgsData }] = await Promise.all([
              userIds.length > 0
                ? supabase.from('profiles').select('id, nom').in('id', userIds)
                : Promise.resolve({ data: [] as { id: string; nom: string | null }[] }),
              orgIds.length > 0
                ? supabase.from('organisations').select('id, nom').in('id', orgIds)
                : Promise.resolve({ data: [] as { id: string; nom: string }[] }),
            ])

            setCoOrganisateurs(
              coOrgs.map(c => {
                if (c.type_cible === 'utilisateur') {
                  const p = (profilsData ?? []).find(p => p.id === c.user_id)
                  return { type_cible: c.type_cible, nom: p?.nom ?? 'Utilisateur' }
                } else {
                  const o = (orgsData ?? []).find(o => o.id === c.organisation_id)
                  return { type_cible: c.type_cible, nom: o?.nom ?? 'Organisation' }
                }
              }).filter(c => c.nom)
            )
          }
        }

        if (data && !data.image_url?.trim() && data.categorie) {
          fetch(`/api/unsplash?categorie=${encodeURIComponent(data.categorie)}&q=${encodeURIComponent(data.titre)}`)
            .then(r => r.json())
            .then(img => { if (img.url) { setImageAuto(img.url); setImageAuteur(img.author) } })
            .catch(() => {})
        }
        if (data) {
          const aujourd_hui = new Date().toISOString().split('T')[0]
          const { data: sims } = await supabase.from('evenements').select('*')
            .eq('categorie', data.categorie)
            .eq('statut', 'approuve')
            .neq('id', id)
            .gte('date', aujourd_hui)
            .order('date', { ascending: true })
            .limit(3)
          setSimilaires((sims as Evenement[]) || [])
          if (data?.est_recurrent) {
            const { data: occ } = await supabase.from('evenements')
              .select('id, titre, date, heure_debut, statut')
              .eq('parent_id', data.id)
              .eq('statut', 'approuve')
              .gte('date', aujourd_hui)
              .order('date', { ascending: true })
              .limit(8)
            setOccurrences((occ as Evenement[]) || [])
          }
          if (data?.parent_id) {
            const { data: parent } = await supabase.from('evenements')
              .select('id, titre, lieu, date, categorie, image_url')
              .eq('id', data.parent_id)
              .single()
            if (parent) {
              const autresSimilaires = ((sims as Evenement[]) || []).filter(s => s.id !== parent.id)
              setSimilaires([parent as Evenement, ...autresSimilaires].slice(0, 3))
            }
          }
          const { count } = await supabase.from('participations')
            .select('evenement_id', { count: 'exact', head: true }).eq('evenement_id', id)
          setNbParticipants(count || 0)
        }
        const { data: comms } = await supabase.from('commentaires').select('*')
          .eq('evenement_id', id).order('created_at', { ascending: false })
        if (comms) {
          const ids = comms.map((c: Commentaire) => c.id)
          const { data: reactions } = await supabase.from('reactions')
            .select('commentaire_id, emoji').in('commentaire_id', ids)
          const reactionsMap: Record<string, Record<string, number>> = {}
          if (reactions) {
            for (const r of reactions as { commentaire_id: string; emoji: string }[]) {
              if (!reactionsMap[r.commentaire_id]) reactionsMap[r.commentaire_id] = {}
              reactionsMap[r.commentaire_id][r.emoji] = (reactionsMap[r.commentaire_id][r.emoji] || 0) + 1
            }
          }
          const userIds = [...new Set(
            comms.map((c: Commentaire) => c.user_id).filter(Boolean) as string[]
          )]
          const photosMap: Record<string, string | null> = {}
          if (userIds.length > 0) {
            const { data: profils } = await supabase
              .from('profiles').select('id, photo_url').in('id', userIds)
            for (const p of (profils || []) as { id: string; photo_url: string | null }[]) {
              photosMap[p.id] = p.photo_url
            }
          }
          const tousLesCommentaires: Commentaire[] = comms.map((c: Commentaire) => ({
            ...c,
            reactions: reactionsMap[c.id] || {},
            photo_url: c.user_id ? (photosMap[c.user_id] ?? null) : null,
            reponses: [],
          }))
          const racines: Commentaire[] = []
          const map: Record<string, Commentaire> = {}
          tousLesCommentaires.forEach(c => { map[c.id] = c })
          tousLesCommentaires.forEach(c => {
            if (c.parent_id && map[c.parent_id]) {
              map[c.parent_id].reponses = map[c.parent_id].reponses || []
              map[c.parent_id].reponses!.push(c)
            } else if (!c.parent_id) {
              racines.push(c)
            }
          })
          setCommentaires(tousLesCommentaires)
        }
        setLoading(false)
      })
  }, [id])

  useEffect(() => {
    if (!id) return
    const likes = JSON.parse(localStorage.getItem('lotbo_likes') || '{}')
    supabase.auth.getSession().then(async ({ data: { session } }) => {
      if (session?.user?.id) {
        const { data: fav } = await supabase.from('favoris')
          .select('id').eq('evenement_id', id).eq('user_id', session.user.id).single()
        if (fav) setLiked(true)
      }
    })
    const count = JSON.parse(localStorage.getItem('lotbo_likes_count') || '{}')
    setLiked(!!likes[id as string])
    setNbLikes(count[id as string] || 0)
    const participations = JSON.parse(localStorage.getItem('lotbo_participations') || '{}')
    setSeraiLa(!!participations[id as string])
    supabase.auth.getSession().then(async ({ data: { session } }) => {
      setIsConnected(!!session?.user)
      if (session?.user?.id) {
        const { data: profil } = await supabase
          .from('profiles').select('id, nom, photo_url, charte_contributeur, charte_acceptee, role').eq('id', session.user.id).single()
        const role = profil?.role ?? session.user.user_metadata?.role
        setIsAdmin(role === 'admin' || role === 'admin_enqueteur')
        if (profil) {
          setUserProfile({
            id: profil.id,
            nom: profil.nom || session.user.user_metadata?.full_name || session.user.email || 'Anonyme',
            photo_url: profil.photo_url ?? null,
            charte_contributeur: !!profil.charte_contributeur,
            charte_acceptee: !!profil.charte_acceptee,
          })
        }
        const { data: evOrg } = await supabase
          .from('evenements').select('organisation_id').eq('id', id).single()
        if (evOrg?.organisation_id) {
          const { data: membre } = await supabase
            .from('organisation_membres')
            .select('role')
            .eq('org_id', evOrg.organisation_id)
            .eq('user_id', session.user.id)
            .maybeSingle()
          setRoleOrg(membre?.role ?? null)
        }

        const { data: coOrgDirect } = await supabase
          .from('evenement_co_organisateurs')
          .select('id')
          .eq('evenement_id', id)
          .eq('user_id', session.user.id)
          .maybeSingle()

        if (coOrgDirect) {
          setEstCoOrganisateur(true)
        } else {
          const { data: mesOrgs } = await supabase
            .from('organisation_membres')
            .select('org_id')
            .eq('user_id', session.user.id)
            .in('role', ['owner', 'admin'])

          if (mesOrgs && mesOrgs.length > 0) {
            const { data: coOrgViaOrg } = await supabase
              .from('evenement_co_organisateurs')
              .select('id')
              .eq('evenement_id', id)
              .in('organisation_id', mesOrgs.map(o => o.org_id))
              .maybeSingle()
            setEstCoOrganisateur(!!coOrgViaOrg)
          }
        }
      }
    })
    const expressions = JSON.parse(localStorage.getItem('lotbo_expressions') || '{}')
    if (expressions[id as string]) setExpressionChoisie(expressions[id as string])
  }, [id])

  useEffect(() => {
    const check = () => setIsDesktop(window.innerWidth >= 1024)
    check()
    window.addEventListener('resize', check)
    return () => window.removeEventListener('resize', check)
  }, [])

  useEffect(() => {
    if (!ev?.id) return
    const enregistrerVue = async () => {
      const { data: { session } } = await supabase.auth.getSession()
      fetch(`/api/evenements/${ev.id}/vue`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(session?.access_token ? { Authorization: `Bearer ${session.access_token}` } : {}),
        },
        body: JSON.stringify({ session_id: getSessionId() }),
      }).catch(() => {})
    }
    enregistrerVue()
  }, [ev?.id])
  useEffect(() => {
    if (!ev || !userProfile) return
    if (searchParams.get('ouvrirCorrection') === '1') {
      setPropositionForm({ champ_modifie: 'titre', ancienne_valeur: ev?.titre || '', nouvelle_valeur: '' })
      setPropositionModal(true)
      router.replace(`/evenement/${ev.id}`)
    }
  }, [ev, userProfile])

  const handleLike = async () => {
    if (!id) return
    const { data: { session } } = await supabase.auth.getSession()
    if (!session?.user?.id) { router.push('/login'); return }
    if (session?.user?.id) {
      const userId = session.user.id
      if (liked) {
        await supabase.from('favoris').delete().eq('evenement_id', id).eq('user_id', userId)
        setNbLikes(n => Math.max(0, n - 1))
      } else {
        await supabase.from('favoris').insert([{ evenement_id: id, user_id: userId }])
        setNbLikes(n => n + 1)
        attributerPoints({ user_id: userId, action: 'liker', evenement_id: id as string, type_role: 'utilisateur' })
        supabase.from('favoris').select('id', { count: 'exact', head: true }).eq('user_id', userId)
          .then(({ count }) => {
            if (count === 1) celebrerPremiereFois('premier_favori')
            else toastAmbiantLoyita('favori_repete')
          })
      }
    } else {
      const likes = JSON.parse(localStorage.getItem('lotbo_likes') || '{}')
      const count = JSON.parse(localStorage.getItem('lotbo_likes_count') || '{}')
      if (liked) { delete likes[id as string]; count[id as string] = Math.max(0, (count[id as string] || 1) - 1) }
      else { likes[id as string] = true; count[id as string] = (count[id as string] || 0) + 1 }
      localStorage.setItem('lotbo_likes', JSON.stringify(likes))
      localStorage.setItem('lotbo_likes_count', JSON.stringify(count))
      setNbLikes(count[id as string])
    }
    setLiked(!liked)
  }

  const handleSeraiLa = async () => {
    // Kit visuel : petite gerbe de confettis quand on dit « Je serai là »
    if (!seraiLa) lancerConfettis({ ...depuisElement(boutonSeraiLaRef.current), nombre: 28 })
    if (!id || loadingParticipation) return
    const { data: { session } } = await supabase.auth.getSession()
    if (!session?.user?.id) { router.push('/login'); return }
    setLoadingParticipation(true)
    const sessionId = getSessionId()
    const userId = session?.user?.id || null
    if (seraiLa) {
      const query = supabase.from('participations').delete().eq('evenement_id', id)
      if (userId) await query.eq('user_id', userId)
      else await query.eq('session_id', sessionId)
      setNbParticipants(n => Math.max(0, n - 1))
      setSeraiLa(false)
    } else {
      await supabase.from('participations').insert([{
        evenement_id: id, session_id: sessionId, user_id: userId || null,
      }])
      setNbParticipants(n => n + 1)
      setSeraiLa(true)
      if (userId) {
        attributerPoints({ user_id: userId, action: 'serai_la', evenement_id: id as string, type_role: 'utilisateur' })
      }
    }
    const participations = JSON.parse(localStorage.getItem('lotbo_participations') || '{}')
    if (seraiLa) delete participations[id as string]
    else participations[id as string] = true
    localStorage.setItem('lotbo_participations', JSON.stringify(participations))
    setLoadingParticipation(false)
  }

  const handleSignalement = async () => {
    if (!raisonSignalement || !ev) return
    setErreurSignalement('')
    const { data: { session } } = await supabase.auth.getSession()
    const { error } = await supabase.from('signalements').insert([{
      evenement_id: ev.id, raison: raisonSignalement, user_id: session?.user?.id ?? null,
    }])
    if (error) { setErreurSignalement('Une erreur est survenue. Réessaie plus tard.'); return }
    setSignalementEnvoye(true)
    setSignalementModal(false)
  }

  const handleNouvelleReponse = (parentId: string, reponse: Commentaire) => {
    setCommentaires(prev => prev.map(c => {
      if (c.id === parentId) return { ...c, reponses: [...(c.reponses || []), reponse] }
      return c
    }))
  }

  if (loading) return (
    <main style={{ minHeight: '100dvh', background: 'var(--lb-fond, #F7F2E8)' }} className="flex items-center justify-center">
      <p style={{ color: 'var(--lb-doux, #8C5A40)' }}>Chargement...</p>
    </main>
  )

  if (!ev) return (
    <main style={{ minHeight: '100dvh', background: 'var(--lb-fond, #F7F2E8)' }} className="flex items-center justify-center">
      <div style={{ textAlign: 'center' }}>
        <p style={{ color: 'var(--lb-doux, #8C5A40)', marginBottom: 16 }}>{t.evenement.evenementIntrouvable}</p>
        <button onClick={() => router.push('/')} style={{ background: 'var(--lb-accent, #C8431A)', color: '#F7F2E8', padding: '10px 20px', borderRadius: 999, border: 'none', cursor: 'pointer', fontSize: 'calc(14px * var(--lb-echelle, 1))' }}>{t.evenement.retour}</button>
      </div>
    </main>
  )

  const urlEvenement  = `${lienEvenement(ev.id, ev.titre)}?utm_source=share&utm_medium=whatsapp&utm_campaign=event`
  const texteWhatsapp = 'Découvre cet événement sur Lotbo : ' + ev.titre + ' — ' + urlEvenement
  const urlWhatsapp   = 'https://wa.me/?text=' + encodeURIComponent(texteWhatsapp)
  const urlFacebook   = 'https://www.facebook.com/sharer/sharer.php?u=' + encodeURIComponent(urlEvenement)
  const urlGoogleMaps = 'https://www.google.com/maps/dir/?api=1&destination=' + ev.latitude + ',' + ev.longitude
  const urlAppleMaps  = 'https://maps.apple.com/?daddr=' + ev.latitude + ',' + ev.longitude

  // FEAT-CALENDAR-ADD-1 — Helpers calendrier
  const buildCalendarDates = () => {
    const fuseau = ev.fuseau_organisateur || 'UTC'
    const dateStr = ev.date || ''
    const dateFinStr = ev.date_fin || dateStr
    const heureDebut = ev.heure_debut || '00:00'
    const heureFin = ev.heure_fin || heureDebut

    const toUTC = (date: string, heure: string, tz: string): string => {
      try {
        const iso = `${date}T${heure}:00`
        const d = new Date(iso)
        const formatter = new Intl.DateTimeFormat('en-US', {
          timeZone: tz,
          year: 'numeric', month: '2-digit', day: '2-digit',
          hour: '2-digit', minute: '2-digit', second: '2-digit',
          hour12: false,
        })
        const parts = formatter.formatToParts(d)
        const get = (type: string) => parts.find(p => p.type === type)?.value || '00'
        const localDate = new Date(`${get('year')}-${get('month')}-${get('day')}T${get('hour')}:${get('minute')}:${get('second')}`)
        const diff = d.getTime() - localDate.getTime()
        const utc = new Date(d.getTime() + diff)
        return utc.toISOString().replace(/[-:]/g, '').split('.')[0] + 'Z'
      } catch {
        return `${date.replace(/-/g, '')}T${heure.replace(':', '')}00Z`
      }
    }

    const dtStart = toUTC(dateStr, heureDebut, fuseau)
    const dtEnd   = toUTC(dateFinStr, heureFin, fuseau)
    return { dtStart, dtEnd }
  }

  const urlGoogleCalendar = (() => {
    const { dtStart, dtEnd } = buildCalendarDates()
    const params = new URLSearchParams({
      action: 'TEMPLATE',
      text:   ev.titre || '',
      dates:  `${dtStart}/${dtEnd}`,
      details: ev.description || '',
      location: ev.lieu || '',
    })
    return `https://calendar.google.com/calendar/render?${params.toString()}`
  })()

  const genererICS = () => {
    const { dtStart, dtEnd } = buildCalendarDates()
    const escape = (s: string) => (s || '').replace(/\n/g, '\\n').replace(/,/g, '\\,').replace(/;/g, '\\;')
    const uid = `${ev.id || Date.now()}@lotbo.app`
    const ics = [
      'BEGIN:VCALENDAR',
      'VERSION:2.0',
      'PRODID:-//LOTBO//FR',
      'CALSCALE:GREGORIAN',
      'METHOD:PUBLISH',
      'BEGIN:VEVENT',
      `UID:${uid}`,
      `DTSTAMP:${new Date().toISOString().replace(/[-:]/g, '').split('.')[0]}Z`,
      `DTSTART:${dtStart}`,
      `DTEND:${dtEnd}`,
      `SUMMARY:${escape(ev.titre)}`,
      `DESCRIPTION:${escape(ev.description || '')}`,
      `LOCATION:${escape(ev.lieu || '')}`,
      `URL:https://app.lotbo.app/evenement/${ev.id}`,
      'END:VEVENT',
      'END:VCALENDAR',
    ].join('\r\n')

    const blob = new Blob([ics], { type: 'text/calendar;charset=utf-8' })
    const url  = URL.createObjectURL(blob)
    const a    = document.createElement('a')
    a.href     = url
    a.download = `${(ev.titre || 'evenement').replace(/[^a-z0-9]/gi, '-').toLowerCase()}.ics`
    a.click()
    URL.revokeObjectURL(url)
  }
  const periodeAffichee = afficherPeriode(ev, langue)
  const estMultiJours   = ev.date_fin && ev.date_fin !== ev.date
  const enLigne         = estEnLigne(ev.lieu || '')
  const sansCoordonnes  = adresseIncomplete(ev)
  const partenaire      = partenaireDe(ev.source)

  const trackerPartage = async (canal: string) => {
    const { data: { session } } = await supabase.auth.getSession()
    fetch(`/api/evenements/${ev.id}/partage`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        ...(session?.access_token ? { Authorization: `Bearer ${session.access_token}` } : {}),
      },
      body: JSON.stringify({ session_id: getSessionId(), canal }),
    }).catch(() => {})
    toastAmbiantLoyita('partage')
  }

  // ── Ligne sociale (29 nov. 2026) : J'aime · Signaler · Corriger · Réclamer · Partager · Gérer ▾
  const peutModifier = !!ev && (userProfile?.id === ev.user_id || roleOrg === 'owner' || roleOrg === 'admin' || roleOrg === 'editeur')
  // Date d'annulation dans la langue de l'interface (mois créoles en HT)
  const dateAnnulation = (iso: string) => {
    const d = new Date(iso)
    if (langue === 'ht') return `${d.getDate()} ${MOIS_HT_EV[d.getMonth()]} ${d.getFullYear()}`
    const loc = { fr: 'fr-FR', en: 'en-GB', es: 'es-ES', pt: 'pt-BR' }[langue] ?? 'fr-FR'
    const txt = new Intl.DateTimeFormat(loc, { day: 'numeric', month: 'long', year: 'numeric' }).format(d)
    return langue === 'fr' ? txt.replace(/^1 /, '1er ') : txt
  }
  const peutGerer = peutModifier || estCoOrganisateur
  const textePartage = t.evenement.decouvreEvenementSur + ' ' + ev.titre
  const urlPartage = lienEvenement(ev.id, ev.titre)

  const inviterCoOrganisateur = async () => {
                    const email = window.prompt('Email de la personne à inviter (laisse vide pour générer un lien à partager) :')
                    if (email === null) return
                    const { data: { session } } = await supabase.auth.getSession()
                    if (!session) return
                    const res = await fetch(`/api/evenement/${ev.id}/inviter-co-organisateur`, {
                      method: 'POST',
                      headers: {
                        'Content-Type': 'application/json',
                        'Authorization': `Bearer ${session.access_token}`,
                      },
                      body: JSON.stringify({ type_cible: 'utilisateur', email: email.trim() || undefined }),
                    })
                    const json = await res.json() as { error?: string; lien?: string; cas?: string }
                    if (!res.ok) {
                      window.alert(json.error ?? 'Erreur lors de l\'invitation')
                      return
                    }
                    if (json.cas === 'email_envoye') {
                      window.alert('Invitation envoyée par email !')
                    } else if (json.lien) {
                      navigator.clipboard.writeText(json.lien).catch(() => {})
                      window.alert('Lien copié dans le presse-papier : ' + json.lien)
                    }
  }

  const partager = async () => {
    setMenuGerer(false)
    if (typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
      try {
        // Lien seul (titre + adresse) : Facebook, Messenger, iMessage… affichent alors la carte d'aperçu.
        // Un texte en plus est collé avec le lien en texte brut ; le partage est déjà compté par trackerPartage.
        await navigator.share({ title: ev.titre, url: urlPartage })
        trackerPartage('natif')
        return
      } catch {
        // annulé par l'utilisateur, ou partage indisponible : menu de secours
      }
    }
    setMenuPartage(m => !m)
  }

  const copierLien = async () => {
    try {
      await navigator.clipboard.writeText(urlPartage)
      setLienCopie(true)
      trackerPartage('lien')
      setTimeout(() => setLienCopie(false), 2000)
    } catch { /* presse-papier indisponible */ }
  }

  const boutonSocial = (actif = false): React.CSSProperties => ({
    display: 'inline-flex', alignItems: 'center', gap: 5,
    background: isDesktop ? (actif ? 'color-mix(in srgb, var(--lb-accent, #C8431A) 12%, transparent)' : 'white') : 'transparent',
    border: isDesktop ? (actif ? '1px solid var(--lb-accent, #C8431A)' : '1px solid var(--lb-bord, #E8E0D0)') : 'none',
    borderRadius: 999, padding: isDesktop ? '8px 13px' : '8px 11px', cursor: 'pointer',
    color: actif ? 'var(--lb-accent, #C8431A)' : 'var(--lb-doux, #5C4A3E)', fontSize: 'calc(13px * var(--lb-echelle, 1))', fontWeight: 'bold', whiteSpace: 'nowrap',
  })
  const ligneInfo: React.CSSProperties = { display: 'flex', alignItems: 'flex-start', gap: 10, fontSize: 'calc(15px * var(--lb-echelle, 1))', color: 'var(--lb-doux, #8C5A40)' }
  const iconeInfo: React.CSSProperties = { color: 'var(--lb-accent, #C8431A)', display: 'inline-flex', marginTop: 2 }
  const elementMenu: React.CSSProperties = {
    display: 'flex', alignItems: 'center', gap: 8, width: '100%', textAlign: 'left',
    background: 'none', border: 'none', padding: '9px 14px', fontSize: 'calc(13px * var(--lb-echelle, 1))', color: 'var(--lb-texte, #1A1410)',
    cursor: 'pointer', textDecoration: 'none',
  }
  const menuStyle: React.CSSProperties = {
    position: 'absolute', top: 'calc(100% + 6px)', right: 0, zIndex: 60, minWidth: 220,
    background: 'var(--lb-surface, #FFFFFF)', border: '1px solid var(--lb-bord, #E8E0D0)', borderRadius: 'calc(12px * var(--lb-rayon, 1))', padding: '4px 0',
    boxShadow: '0 10px 28px rgba(26,20,16,0.14)',
  }
  const reseaux: { nom: string, url: string, canal: string }[] = [
    { nom: 'WhatsApp', url: urlWhatsapp, canal: 'whatsapp' },
    { nom: 'Facebook', url: urlFacebook, canal: 'facebook' },
    { nom: 'X', url: 'https://twitter.com/intent/tweet?text=' + encodeURIComponent(textePartage) + '&url=' + encodeURIComponent(urlPartage), canal: 'x' },
    { nom: 'Telegram', url: 'https://t.me/share/url?url=' + encodeURIComponent(urlPartage) + '&text=' + encodeURIComponent(textePartage), canal: 'telegram' },
    { nom: 'LinkedIn', url: 'https://www.linkedin.com/sharing/share-offsite/?url=' + encodeURIComponent(urlPartage), canal: 'linkedin' },
    { nom: 'E-mail', url: 'mailto:?subject=' + encodeURIComponent(ev.titre) + '&body=' + encodeURIComponent(textePartage + ' ' + urlPartage), canal: 'email' },
  ]

  // Historique des modifications : réservé aux membres connectés (sinon passage par la connexion)
  const cheminHistorique = `/evenement/${segmentEvenement(ev.id, ev.titre)}/historique`
  const lienHistorique = userProfile ? cheminHistorique : `/login?redirect=${encodeURIComponent(cheminHistorique)}`

  // Menu « Gérer » : dans la barre du haut, à côté de « Mettre hors ligne » (maquette validée le 7 déc. 2026)
  const boutonGerer = peutGerer ? (
        <div style={{ position: 'relative', zIndex: menuGerer ? 61 : undefined }}>
          <button onClick={() => { setMenuPartage(false); setMenuGerer(m => !m) }} aria-expanded={menuGerer}
            style={{ display: 'inline-flex', alignItems: 'center', gap: 6, background: '#1A1410', border: '1px solid #1A1410', color: '#F7F2E8', borderRadius: 999, padding: '8px 14px', fontSize: 'calc(13px * var(--lb-echelle, 1))', fontWeight: 'bold', cursor: 'pointer', whiteSpace: 'nowrap' }}>
            <Icone nom="gerer" /><span>{t.evenement.gerer} ▾</span>
          </button>
          {menuGerer && (
            <div style={menuStyle}>
              {peutModifier && (
                <a href={`/evenement/${ev.id}/modifier`} style={elementMenu}><Icone nom="modifier" />{t.evenement.modifierEvenement}</a>
              )}
              {peutModifier && (
                <a href={`/ajouter?dupliquer=${ev.id}`} style={elementMenu}><Icone nom="dupliquer" />{t.evenement.dupliquerEvenement}</a>
              )}
              {peutModifier && (
                <button style={elementMenu} onClick={() => { setMenuGerer(false); inviterCoOrganisateur() }}><Icone nom="inviter" />{t.evenement.inviterCoOrganisateur}</button>
              )}
              {peutModifier && (
                <button style={elementMenu} onClick={() => { setMenuGerer(false); setModalCoOrgOuvert(true) }}><Icone nom="equipe" />{t.evenement.coOrganisateurs}</button>
              )}
              <button style={elementMenu} onClick={() => { setMenuGerer(false); setModalStatsOuvert(true) }}><Icone nom="stats" />{t.evenement.statistiques}</button>
              {peutModifier && (
                <EntreesRetrait evenementId={ev.id} annule={!!ev.annule_at} t={t.evenement.retrait} styleElement={elementMenu}
                  onFermerMenu={() => setMenuGerer(false)} onOuvrir={setFeuilleRetrait}
                  onRetabli={() => setEv(prev => prev ? { ...prev, annule_at: null, annule_message: null } : prev)} />
              )}
            </div>
          )}
        </div>
  ) : null

  const ligneSociale = (
    <div style={{ display: 'flex', alignItems: 'center', flexWrap: 'wrap', gap: isDesktop ? 8 : 2, marginBottom: isDesktop ? 0 : 12,
      ...(isDesktop ? {} : { borderTop: '1px solid var(--lb-bord, #E8DFD1)', borderBottom: '1px solid var(--lb-bord, #E8DFD1)', padding: '4px 0' }) }}>
      {(menuPartage || menuGerer) && (
        <div onClick={() => { setMenuPartage(false); setMenuGerer(false) }} style={{ position: 'fixed', inset: 0, zIndex: 50 }} />
      )}
      <button onClick={handleLike} style={boutonSocial(liked)} aria-pressed={liked}>
        <Icone nom="jaime" plein={liked} />
        <span>{isDesktop ? t.evenement.jaime : ''}{nbLikes > 0 ? ` ${nbLikes}` : ''}</span>
      </button>
      <button onClick={() => setSignalementModal(true)} style={boutonSocial()} title={t.evenement.signalerCourt}>
        <Icone nom="signaler" />{isDesktop && <span>{t.evenement.signalerCourt}</span>}
      </button>
      {userProfile && (
        <button onClick={() => {
            if (!userProfile?.charte_contributeur && !userProfile?.charte_acceptee) {
              window.location.href = `/contributeur/charte?redirect=/evenement/${ev.id}`
              return
            }
            setPropositionForm({ champ_modifie: 'titre', ancienne_valeur: ev?.titre || '', nouvelle_valeur: '' })
            setPropositionModal(true)
          }}
          style={boutonSocial()} title={t.evenement.corrigerCourt}>
          <Icone nom="corriger" />{isDesktop && <span>{t.evenement.corrigerCourt}</span>}
        </button>
      )}
      <Link href={lienHistorique} style={{ ...boutonSocial(), textDecoration: 'none' }} title={t.evenement.historique.onglet} aria-label={t.evenement.historique.onglet}>
        <Icone nom="historique" />
      </Link>
      {ev.user_id !== userProfile?.id && (
        <button onClick={() => { if (!userProfile) { window.location.href = '/login?redirect=/evenement/' + ev.id; return } setClaimModal(true) }}
          style={boutonSocial()} title={t.evenement.cestMonEvenement}>
          <Icone nom="reclamer" />{isDesktop && <span>{t.evenement.cestMonEvenement}</span>}
        </button>
      )}
      <div style={{ position: 'relative', zIndex: menuPartage ? 61 : undefined }}>
        <button onClick={partager} aria-expanded={menuPartage}
          style={{ ...boutonSocial(), background: 'var(--lb-accent, #C8431A)', border: '1px solid var(--lb-accent, #C8431A)', color: 'white' }}>
          <Icone nom="partager" />
          <span>{t.evenement.partager}</span>
        </button>
        {menuPartage && (
          <div style={{ ...menuStyle, right: isDesktop ? 0 : undefined, left: isDesktop ? undefined : 0 }}>
            {reseaux.map(r => (
              <a key={r.canal} href={r.url} target="_blank" rel="noopener noreferrer" style={elementMenu}
                onClick={() => { trackerPartage(r.canal); setMenuPartage(false) }}>
                {r.canal === 'email' ? <Icone nom="email" /> : <LogoReseau reseau={r.canal as 'whatsapp' | 'facebook' | 'x' | 'telegram' | 'linkedin'} />}{r.nom}</a>
            ))}
            <button style={elementMenu} onClick={copierLien}><Icone nom="lien" />{lienCopie ? `✓ ${t.evenement.lienCopie}` : t.evenement.copierLien}</button>
            {seraiLa && (
              <button style={elementMenu} onClick={() => { setMenuPartage(false); setCarteVisuelleouverte(true) }}><Icone nom="carte" />{t.evenement.creerCarteVisuelle}</button>
            )}
          </div>
        )}
      </div>
    </div>
  )

  return (
    <main style={{ minHeight: '100dvh', background: 'var(--lb-fond, #F7F2E8)', color: 'var(--lb-texte, #1A1410)' }}>

      <FeuilleRetrait key={feuilleRetrait ?? 'fermee'} feuille={feuilleRetrait} evenementId={ev.id} titre={ev.titre} t={t.evenement.retrait}
        onFermer={fermerFeuilleRetrait}
        onAnnule={message => { setFeuilleRetrait(null); setEv(prev => prev ? { ...prev, annule_at: new Date().toISOString(), annule_message: message } : prev) }}
        onParti={() => { setFeuilleRetrait(null); router.push('/') }} />

      {(carteVisuelleouverte || (seraiLa && !carteDemandeeFermee && searchParams.get('carte') === '1')) && (
        <CarteVisuelle
          evenement={{ id: ev.id, titre: ev.titre, lieu: ev.lieu, date: ev.date, date_fin: ev.date_fin ?? undefined, image_url: ev.image_url ?? undefined }}
          expression={expressionChoisie}
          onClose={() => { setCarteVisuelleouverte(false); setCarteDemandeeFermee(true) }}
        />
      )}

      {propositionModal && (
        <>
          <div onClick={() => { setPropositionModal(false); setPropositionEnvoyee(false) }}
            style={{ position: 'fixed', inset: 0, zIndex: 50, background: 'rgba(0,0,0,0.7)', backdropFilter: 'blur(4px)' }} />
          <div style={{ position: 'fixed', bottom: 0, left: 0, right: 0, zIndex: 51, background: 'var(--lb-fond, #F7F2E8)', borderTop: '1px solid var(--lb-bord, #E8E0D0)', borderRadius: '20px 20px 0 0', padding: '24px 20px 40px' }}>
            <h3 style={{ color: 'var(--lb-texte, #1A1410)', fontSize: 'calc(16px * var(--lb-echelle, 1))', fontWeight: 'bold', marginBottom: 4 }}>{t.evenement.proposition.titre}</h3>
            <p style={{ color: 'var(--lb-doux, #8C5A40)', fontSize: 'calc(12px * var(--lb-echelle, 1))', marginBottom: 20, lineHeight: 1.5 }}>
              {t.evenement.proposition.description}
            </p>
            {propositionEnvoyee ? (
              <div style={{ textAlign: 'center', padding: '24px 0' }}>
                <span style={{ ...rondIcone, width: 52, height: 52, marginBottom: 12 }}><Icone nom="coche" taille={26} /></span>
                <p style={{ color: 'var(--lb-texte, #1A1410)', fontWeight: 'bold', fontSize: 'calc(15px * var(--lb-echelle, 1))', marginBottom: 6 }}>{t.evenement.proposition.envoyee}</p>
                <p style={{ color: 'var(--lb-doux, #8C5A40)', fontSize: 'calc(13px * var(--lb-echelle, 1))', marginBottom: 20 }}>{t.evenement.proposition.merci}</p>
                <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                  <button onClick={() => { setPropositionEnvoyee(false); setPropositionForm({ champ_modifie: 'titre', ancienne_valeur: ev?.titre || '', nouvelle_valeur: '' }) }}
                    style={{ background: 'var(--lb-accent, #C8431A)', color: '#F7F2E8', border: 'none', borderRadius: 'calc(10px * var(--lb-rayon, 1))', padding: '12px', fontSize: 'calc(14px * var(--lb-echelle, 1))', fontWeight: 'bold', cursor: 'pointer', width: '100%' }}>
                    {t.evenement.proposition.proposerAutre}
                  </button>
                  <button onClick={() => { setPropositionModal(false); setPropositionEnvoyee(false) }}
                    style={{ background: 'transparent', color: 'var(--lb-doux, #8C5A40)', border: 'none', fontSize: 'calc(13px * var(--lb-echelle, 1))', cursor: 'pointer', padding: '6px' }}>
                    {t.evenement.fermer}
                  </button>
                </div>
              </div>
            ) : (
              <>
                <div style={{ marginBottom: 14 }}>
                  <label style={{ color: 'var(--lb-doux, #8C5A40)', fontSize: 'calc(12px * var(--lb-echelle, 1))', marginBottom: 6, display: 'block' }}>{t.evenement.proposition.champAModifier}</label>
                  <select value={propositionForm.champ_modifie}
                    onChange={e => {
                      const champ = e.target.value
                      const valeurs: Record<string, string> = {
                        titre: ev?.titre || '', lieu: ev?.lieu || '', date: ev?.date || '',
                        date_fin: ev?.date_fin || '',
                        description: ev?.description || '', lien: ev?.lien || '',
                        emplacement_pin: `${ev?.latitude?.toFixed(5) || '?'}, ${ev?.longitude?.toFixed(5) || '?'}`,
                        categorie: ev?.categorie || '',
                        heure: `${ev?.heure_debut || '?'} → ${ev?.heure_fin || '?'}`,
                        prix_acces: `${ev?.prix || '?'} · ${ev?.acces || '?'}`,
                        image: ev?.image_url ? 'Image existante' : 'Aucune image',
                      }
                      setPropositionForm(f => ({ ...f, champ_modifie: champ, ancienne_valeur: valeurs[champ] || '', nouvelle_valeur: '' }))
                      if (champ === 'emplacement_pin') { setPropositionLat(ev?.latitude || 0); setPropositionLng(ev?.longitude || 0) }
                      if (champ === 'image') setPropositionImageFile(null)
                    }}
                    style={{ background: 'var(--lb-surface, #FFFFFF)', border: '1px solid var(--lb-bord, #E8E0D0)', borderRadius: 'calc(10px * var(--lb-rayon, 1))', padding: '10px 14px', color: 'var(--lb-texte, #1A1410)', fontSize: 'calc(14px * var(--lb-echelle, 1))', width: '100%' }}>
                    <option value="titre">{t.evenement.proposition.champTitre}</option>
                    <option value="lieu">{t.evenement.proposition.champLieu}</option>
                    <option value="date">{t.evenement.proposition.champDate}</option>
                    <option value="date_fin">{t.evenement.proposition.champDateFin}</option>
                    <option value="description">{t.evenement.proposition.champDescription}</option>
                    <option value="lien">{t.evenement.proposition.champLien}</option>
                    <option value="emplacement_pin">{t.evenement.proposition.champEmplacementPin}</option>
                    <option value="image">{t.evenement.proposition.champImage}</option>
                    <option value="categorie">{t.evenement.proposition.champCategorie}</option>
                    <option value="heure">{t.evenement.proposition.champHeure}</option>
                    <option value="prix_acces">{t.evenement.proposition.champPrixAcces}</option>
                  </select>
                </div>
                <div style={{ marginBottom: 14 }}>
                  <label style={{ color: 'var(--lb-doux, #8C5A40)', fontSize: 'calc(12px * var(--lb-echelle, 1))', marginBottom: 6, display: 'block' }}>{t.evenement.proposition.valeurActuelle}</label>
                  <div style={{ background: 'rgba(26,20,16,0.04)', border: '1px solid var(--lb-bord, #E8E0D0)', borderRadius: 'calc(10px * var(--lb-rayon, 1))', padding: '10px 14px', color: 'var(--lb-doux, #8C5A40)', fontSize: 'calc(13px * var(--lb-echelle, 1))' }}>
                    {propositionForm.ancienne_valeur || t.evenement.proposition.vide}
                  </div>
                </div>
                <div style={{ marginBottom: 20 }}>
                  <label style={{ color: 'var(--lb-doux, #8C5A40)', fontSize: 'calc(12px * var(--lb-echelle, 1))', marginBottom: 6, display: 'block' }}>{t.evenement.proposition.valeurCorrigee}</label>
                  {propositionForm.champ_modifie === 'description' ? (
                    <textarea value={propositionForm.nouvelle_valeur}
                      onChange={e => setPropositionForm(f => ({ ...f, nouvelle_valeur: e.target.value }))}
                      placeholder={t.evenement.proposition.placeholderNouvelleValeur} rows={4}
                      style={{ background: 'var(--lb-surface, #FFFFFF)', border: '1px solid var(--lb-bord, #E8E0D0)', borderRadius: 'calc(10px * var(--lb-rayon, 1))', padding: '10px 14px', color: 'var(--lb-texte, #1A1410)', fontSize: 'calc(14px * var(--lb-echelle, 1))', width: '100%', resize: 'vertical', fontFamily: 'inherit' }} />
                  ) : propositionForm.champ_modifie === 'emplacement_pin' ? (
                    <div>
                      <p style={{ fontSize: 'calc(12px * var(--lb-echelle, 1))', color: 'var(--lb-doux, #8C5A40)', marginBottom: 8 }}>
                        {t.evenement.proposition.coordonneesActuelles} {ev?.latitude?.toFixed(5)}, {ev?.longitude?.toFixed(5)}
                      </p>
                      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8, marginBottom: 8 }}>
                        <div>
                          <label style={{ fontSize: 'calc(11px * var(--lb-echelle, 1))', color: 'var(--lb-doux, #8C5A40)', display: 'block', marginBottom: 4 }}>{t.evenement.proposition.latitude}</label>
                          <input type="number" step="0.00001" value={propositionLat}
                            onChange={e => { setPropositionLat(parseFloat(e.target.value)); setPropositionForm(f => ({ ...f, nouvelle_valeur: `${e.target.value},${propositionLng}` })) }}
                            style={{ width: '100%', background: 'var(--lb-surface, #FFFFFF)', border: '1px solid var(--lb-bord, #E8E0D0)', borderRadius: 'calc(8px * var(--lb-rayon, 1))', padding: '8px 10px', fontSize: 'calc(13px * var(--lb-echelle, 1))', boxSizing: 'border-box' as const }} />
                        </div>
                        <div>
                          <label style={{ fontSize: 'calc(11px * var(--lb-echelle, 1))', color: 'var(--lb-doux, #8C5A40)', display: 'block', marginBottom: 4 }}>{t.evenement.proposition.longitude}</label>
                          <input type="number" step="0.00001" value={propositionLng}
                            onChange={e => { setPropositionLng(parseFloat(e.target.value)); setPropositionForm(f => ({ ...f, nouvelle_valeur: `${propositionLat},${e.target.value}` })) }}
                            style={{ width: '100%', background: 'var(--lb-surface, #FFFFFF)', border: '1px solid var(--lb-bord, #E8E0D0)', borderRadius: 'calc(8px * var(--lb-rayon, 1))', padding: '8px 10px', fontSize: 'calc(13px * var(--lb-echelle, 1))', boxSizing: 'border-box' as const }} />
                        </div>
                      </div>
                      <p style={{ fontSize: 'calc(11px * var(--lb-echelle, 1))', color: 'var(--lb-doux, #8C5A40)', fontStyle: 'italic' }}>
                        {t.evenement.proposition.aideCoordonnees}
                      </p>
                    </div>
                  ) : propositionForm.champ_modifie === 'image' ? (
                    <div>
                      <label style={{ display: 'block', background: 'var(--lb-surface, #FFFFFF)', border: '1px dashed var(--lb-accent, #C8431A)', borderRadius: 'calc(10px * var(--lb-rayon, 1))', padding: '12px 16px', cursor: 'pointer', fontSize: 'calc(13px * var(--lb-echelle, 1))', color: 'var(--lb-accent, #C8431A)', fontWeight: 'bold', textAlign: 'center' as const }}>
                        <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}><Icone nom="appareil" taille={16} />{propositionImageFile ? propositionImageFile.name : t.evenement.proposition.choisirNouvelleImage}</span>
                        <input type="file" accept="image/jpeg,image/png,image/webp" style={{ display: 'none' }}
                          onChange={e => { const file = e.target.files?.[0]; if (!file) return; setPropositionImageFile(file); setPropositionForm(f => ({ ...f, nouvelle_valeur: file.name })) }} />
                      </label>
                      {propositionImageFile && <p style={{ fontSize: 'calc(11px * var(--lb-echelle, 1))', color: '#2D9E6B', marginTop: 6 }}>{t.evenement.proposition.imageSelectionnee} {propositionImageFile.name}</p>}
                    </div>
                  ) : propositionForm.champ_modifie === 'categorie' ? (
                    <select value={propositionForm.nouvelle_valeur}
                      onChange={e => setPropositionForm(f => ({ ...f, nouvelle_valeur: e.target.value }))}
                      style={{ width: '100%', background: 'var(--lb-surface, #FFFFFF)', border: '1px solid var(--lb-bord, #E8E0D0)', borderRadius: 'calc(8px * var(--lb-rayon, 1))', padding: '10px 12px', fontSize: 'calc(13px * var(--lb-echelle, 1))', color: 'var(--lb-texte, #1A1410)' }}>
                      <option value="">{t.evenement.proposition.choisirCategorie}</option>
                      <option value="Festival">{t.evenement.proposition.catFestival}</option>
                      <option value="Concert/Spectacle">{t.evenement.proposition.catConcert}</option>
                      <option value="Conférence/Formation">{t.evenement.proposition.catConference}</option>
                      <option value="Foire/Exposition">{t.evenement.proposition.catFoire}</option>
                      <option value="Tournoi/Compétition">{t.evenement.proposition.catTournoi}</option>
                      <option value="Célébration communautaire">{t.evenement.proposition.catCelebration}</option>
                      <option value="Culte/Assemblée">{t.evenement.proposition.catCulte}</option>
                      <option value="Autre">{t.evenement.proposition.catAutre}</option>
                    </select>
                  ) : propositionForm.champ_modifie === 'heure' ? (
                    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
                      <div>
                        <label style={{ fontSize: 'calc(11px * var(--lb-echelle, 1))', color: 'var(--lb-doux, #8C5A40)', display: 'block', marginBottom: 4 }}>{t.evenement.proposition.heureDebut}</label>
                        <input type="time"
                          onChange={e => setPropositionForm(f => ({ ...f, nouvelle_valeur: `début:${e.target.value}${f.nouvelle_valeur.includes('fin:') ? ' ' + f.nouvelle_valeur.substring(f.nouvelle_valeur.indexOf('fin:')) : ''}` }))}
                          style={{ width: '100%', background: 'var(--lb-surface, #FFFFFF)', border: '1px solid var(--lb-bord, #E8E0D0)', borderRadius: 'calc(8px * var(--lb-rayon, 1))', padding: '8px 10px', fontSize: 'calc(13px * var(--lb-echelle, 1))', boxSizing: 'border-box' as const }} />
                      </div>
                      <div>
                        <label style={{ fontSize: 'calc(11px * var(--lb-echelle, 1))', color: 'var(--lb-doux, #8C5A40)', display: 'block', marginBottom: 4 }}>{t.evenement.proposition.heureFin}</label>
                        <input type="time"
                          onChange={e => setPropositionForm(f => ({ ...f, nouvelle_valeur: f.nouvelle_valeur.replace(/ fin:.*$/, '') + ` fin:${e.target.value}` }))}
                          style={{ width: '100%', background: 'var(--lb-surface, #FFFFFF)', border: '1px solid var(--lb-bord, #E8E0D0)', borderRadius: 'calc(8px * var(--lb-rayon, 1))', padding: '8px 10px', fontSize: 'calc(13px * var(--lb-echelle, 1))', boxSizing: 'border-box' as const }} />
                      </div>
                    </div>
                  ) : propositionForm.champ_modifie === 'prix_acces' ? (
                    <div style={{ display: 'flex', flexDirection: 'column' as const, gap: 8 }}>
                      <div style={{ display: 'flex', gap: 8 }}>
                        {(['gratuit', 'payant'] as const).map(p => (
                          <button key={p} type="button"
                            onClick={() => setPropositionForm(f => ({ ...f, nouvelle_valeur: f.nouvelle_valeur.includes('prix:') ? f.nouvelle_valeur.replace(/prix:\w+/, `prix:${p}`) : `prix:${p} ${f.nouvelle_valeur}`.trim() }))}
                            style={{ flex: 1, padding: '10px 0', borderRadius: 'calc(8px * var(--lb-rayon, 1))', fontSize: 'calc(13px * var(--lb-echelle, 1))', fontWeight: 'bold', cursor: 'pointer', background: propositionForm.nouvelle_valeur.includes(`prix:${p}`) ? 'var(--lb-accent, #C8431A)' : 'var(--lb-surface, #FFFFFF)', color: propositionForm.nouvelle_valeur.includes(`prix:${p}`) ? 'white' : 'var(--lb-doux, #8C5A40)', border: `1px solid ${propositionForm.nouvelle_valeur.includes(`prix:${p}`) ? 'var(--lb-accent, #C8431A)' : 'var(--lb-bord, #E8E0D0)'}` }}>
                            {p === 'gratuit' ? t.evenement.proposition.gratuit : t.evenement.proposition.payant}
                          </button>
                        ))}
                      </div>
                      <div style={{ display: 'flex', gap: 8 }}>
                        {(['public', 'prive'] as const).map(a => (
                          <button key={a} type="button"
                            onClick={() => setPropositionForm(f => ({ ...f, nouvelle_valeur: f.nouvelle_valeur.includes('acces:') ? f.nouvelle_valeur.replace(/acces:\w+/, `acces:${a}`) : `${f.nouvelle_valeur} acces:${a}`.trim() }))}
                            style={{ flex: 1, padding: '10px 0', borderRadius: 'calc(8px * var(--lb-rayon, 1))', fontSize: 'calc(13px * var(--lb-echelle, 1))', fontWeight: 'bold', cursor: 'pointer', background: propositionForm.nouvelle_valeur.includes(`acces:${a}`) ? '#1A1410' : 'var(--lb-surface, #FFFFFF)', color: propositionForm.nouvelle_valeur.includes(`acces:${a}`) ? 'white' : 'var(--lb-doux, #8C5A40)', border: `1px solid ${propositionForm.nouvelle_valeur.includes(`acces:${a}`) ? '#1A1410' : 'var(--lb-bord, #E8E0D0)'}` }}>
                            {a === 'public' ? t.evenement.proposition.public : t.evenement.proposition.prive}
                          </button>
                        ))}
                      </div>
                    </div>
                  ) : (
                    <input type={propositionForm.champ_modifie === 'date' ? 'date' : 'text'}
                      value={propositionForm.nouvelle_valeur}
                      onChange={e => setPropositionForm(f => ({ ...f, nouvelle_valeur: e.target.value }))}
                      placeholder="Nouvelle valeur..."
                      style={{ background: 'var(--lb-surface, #FFFFFF)', border: '1px solid var(--lb-bord, #E8E0D0)', borderRadius: 'calc(10px * var(--lb-rayon, 1))', padding: '10px 14px', color: 'var(--lb-texte, #1A1410)', fontSize: 'calc(14px * var(--lb-echelle, 1))', width: '100%' }} />
                  )}
                </div>
                <button
                  disabled={!propositionForm.nouvelle_valeur.trim()}
                  onClick={async () => {
                    if (!ev || !userProfile) return
                    const { data: propData, error } = await supabase.from('propositions_modifications').insert([{
                      evenement_id: ev.id, proposant_id: userProfile.id,
                      champ_modifie: propositionForm.champ_modifie,
                      ancienne_valeur: propositionForm.ancienne_valeur || null,
                      nouvelle_valeur: propositionForm.nouvelle_valeur.trim(),
                      statut: 'en_attente',
                    }]).select('id').single()
                    if (!error && propData) {
                      setPropositionEnvoyee(true)
                      const { data: { session } } = await supabase.auth.getSession()
                      fetch('/api/notifier-admin-action', {
                        method: 'POST',
                        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${session?.access_token}` },
                        body: JSON.stringify({ kind: 'proposition', record_id: propData.id }),
                      }).catch(() => {})
                      setTimeout(() => { setPropositionModal(false); setPropositionEnvoyee(false) }, 3000)
                    }
                  }}
                  style={{
                    width: '100%', padding: '13px',
                    background: propositionForm.nouvelle_valeur.trim() ? 'var(--lb-accent, #C8431A)' : 'rgba(26,20,16,0.1)',
                    color: propositionForm.nouvelle_valeur.trim() ? '#F7F2E8' : 'var(--lb-doux, #8C5A40)',
                    border: 'none', borderRadius: 'calc(10px * var(--lb-rayon, 1))', fontSize: 'calc(14px * var(--lb-echelle, 1))', fontWeight: 'bold',
                    cursor: propositionForm.nouvelle_valeur.trim() ? 'pointer' : 'not-allowed',
                  }}>
                  {t.evenement.envoyerProposition}
                </button>
              </>
            )}
          </div>
        </>
      )}

      {signalementModal && (
        <>
          <div onClick={() => { setSignalementModal(false); setSignalementConfirmation(false); setRaisonSignalement(''); setErreurSignalement('') }}
            style={{ position: 'fixed', inset: 0, zIndex: 50, background: 'rgba(0,0,0,0.7)', backdropFilter: 'blur(4px)' }} />
          <div style={{ position: 'fixed', bottom: 0, left: 0, right: 0, zIndex: 51, background: 'var(--lb-fond, #F7F2E8)', borderTop: '1px solid var(--lb-bord, #E8E0D0)', borderRadius: '20px 20px 0 0', padding: '24px 20px 40px' }}>
            <h3 style={{ color: 'var(--lb-texte, #1A1410)', fontSize: 'calc(16px * var(--lb-echelle, 1))', fontWeight: 'bold', marginBottom: 16 }}>{t.evenement.signaler}</h3>
            {!signalementConfirmation ? (
              <>
                <div style={{ display: 'flex', flexDirection: 'column', gap: 8, marginBottom: 16 }}>
                  {[
                    { code: 'info_incorrecte',    label: t.evenement.raisonInfoIncorrecte },
                    { code: 'annule_non_maj',     label: t.evenement.raisonAnnuleNonMaj },
                    { code: 'contenu_dangereux',  label: t.evenement.raisonContenuDangereux },
                    { code: 'spam_doublon',       label: t.evenement.raisonSpamDoublon },
                  ].map(r => (
                    <button key={r.code} onClick={() => setRaisonSignalement(r.code)} style={{
                      padding: '12px 16px', borderRadius: 'calc(10px * var(--lb-rayon, 1))', fontSize: 'calc(14px * var(--lb-echelle, 1))', textAlign: 'left', cursor: 'pointer',
                      background: raisonSignalement === r.code ? 'color-mix(in srgb, var(--lb-accent, #C8431A) 15%, transparent)' : 'var(--lb-surface, #FFFFFF)',
                      border: raisonSignalement === r.code ? '1px solid var(--lb-accent, #C8431A)' : '1px solid var(--lb-bord, #E8E0D0)',
                      color: 'var(--lb-texte, #1A1410)',
                    }}>{r.label}</button>
                  ))}
                </div>
                <button onClick={() => setSignalementConfirmation(true)} disabled={!raisonSignalement}
                  style={{ width: '100%', padding: '13px', background: raisonSignalement ? 'var(--lb-accent, #C8431A)' : 'color-mix(in srgb, var(--lb-surface, #FFFFFF) 4%, transparent)', color: raisonSignalement ? '#F7F2E8' : 'var(--lb-doux, #555)', border: 'none', borderRadius: 'calc(10px * var(--lb-rayon, 1))', fontSize: 'calc(14px * var(--lb-echelle, 1))', fontWeight: 'bold', cursor: raisonSignalement ? 'pointer' : 'not-allowed' }}>
                  {t.evenement.envoyerSignalement}
                </button>
              </>
            ) : (
              <>
                <p style={{ color: 'var(--lb-texte, #1A1410)', fontSize: 'calc(14px * var(--lb-echelle, 1))', lineHeight: 1.6, marginBottom: 20 }}>
                  {t.evenement.confirmerSignalementPour} <strong style={{ color: 'var(--lb-accent, #C8431A)' }}>{
                    ({ info_incorrecte: t.evenement.raisonInfoIncorrecte, annule_non_maj: t.evenement.raisonAnnuleNonMaj, contenu_dangereux: t.evenement.raisonContenuDangereux, spam_doublon: t.evenement.raisonSpamDoublon } as Record<string, string>)[raisonSignalement] || raisonSignalement
                  }</strong> ?
                </p>
                {erreurSignalement && (
                  <p style={{ color: 'var(--lb-accent, #C8431A)', fontSize: 'calc(13px * var(--lb-echelle, 1))', background: 'color-mix(in srgb, var(--lb-accent, #C8431A) 8%, transparent)', border: '1px solid color-mix(in srgb, var(--lb-accent, #C8431A) 20%, transparent)', borderRadius: 'calc(8px * var(--lb-rayon, 1))', padding: '10px 14px', marginBottom: 16 }}>
                    {erreurSignalement}
                  </p>
                )}
                <div style={{ display: 'flex', gap: 10 }}>
                  <button onClick={() => { setSignalementConfirmation(false); setErreurSignalement('') }}
                    style={{ flex: 1, background: 'var(--lb-surface, #FFFFFF)', border: '1px solid var(--lb-bord, #E8E0D0)', color: 'var(--lb-doux, #8C5A40)', borderRadius: 'calc(10px * var(--lb-rayon, 1))', padding: '12px', fontSize: 'calc(14px * var(--lb-echelle, 1))', cursor: 'pointer', fontWeight: 'bold' }}>{t.evenement.annuler}</button>
                  <button onClick={handleSignalement}
                    style={{ flex: 2, background: 'var(--lb-accent, #C8431A)', color: '#F7F2E8', border: 'none', borderRadius: 'calc(10px * var(--lb-rayon, 1))', padding: '12px', fontSize: 'calc(14px * var(--lb-echelle, 1))', cursor: 'pointer', fontWeight: 'bold' }}>{t.evenement.confirmerSignalement}</button>
                </div>
              </>
            )}
          </div>
        </>
      )}

      {claimModal && (
        <>
          <div onClick={() => { setClaimModal(false); setClaimEnvoye(false); setClaimMessage('') }}
            style={{ position: 'fixed', inset: 0, zIndex: 50, background: 'rgba(0,0,0,0.7)', backdropFilter: 'blur(4px)' }} />
          <div style={{ position: 'fixed', bottom: 0, left: 0, right: 0, zIndex: 51, background: 'var(--lb-fond, #F7F2E8)', borderTop: '1px solid var(--lb-bord, #E8E0D0)', borderRadius: '20px 20px 0 0', padding: '24px 20px 40px' }}>
            <h3 style={{ color: 'var(--lb-texte, #1A1410)', fontSize: 'calc(16px * var(--lb-echelle, 1))', fontWeight: 'bold', marginBottom: 4 }}>{t.evenement.cestMonEvenement}</h3>
            <p style={{ color: 'var(--lb-doux, #8C5A40)', fontSize: 'calc(12px * var(--lb-echelle, 1))', marginBottom: 20, lineHeight: 1.5 }}>
              {t.evenement.claimDescription}
            </p>
            {claimEnvoye ? (
              <div style={{ textAlign: 'center', padding: '24px 0' }}>
                <span style={{ ...rondIcone, width: 52, height: 52, marginBottom: 12 }}><Icone nom="coche" taille={26} /></span>
                <p style={{ color: 'var(--lb-texte, #1A1410)', fontWeight: 'bold', fontSize: 'calc(15px * var(--lb-echelle, 1))', marginBottom: 6 }}>{t.evenement.demandeEnvoyee}</p>
                <p style={{ color: 'var(--lb-doux, #8C5A40)', fontSize: 'calc(13px * var(--lb-echelle, 1))', marginBottom: 20 }}>{t.evenement.claimMerci}</p>
                <button onClick={() => { setClaimModal(false); setClaimEnvoye(false) }}
                  style={{ background: 'var(--lb-accent, #C8431A)', color: '#F7F2E8', border: 'none', borderRadius: 'calc(10px * var(--lb-rayon, 1))', padding: '12px 24px', fontSize: 'calc(14px * var(--lb-echelle, 1))', fontWeight: 'bold', cursor: 'pointer' }}>
                  {t.evenement.fermer}
                </button>
              </div>
            ) : (
              <>
                <div style={{ marginBottom: 20 }}>
                  <label style={{ color: 'var(--lb-doux, #8C5A40)', fontSize: 'calc(12px * var(--lb-echelle, 1))', marginBottom: 6, display: 'block' }}>{t.evenement.expliquePourquoi}</label>
                  <textarea value={claimMessage} onChange={e => setClaimMessage(e.target.value)}
                    placeholder={t.evenement.placeholderClaim}
                    rows={3} maxLength={300}
                    style={{ background: 'var(--lb-surface, #FFFFFF)', border: '1px solid var(--lb-bord, #E8E0D0)', borderRadius: 'calc(10px * var(--lb-rayon, 1))', padding: '10px 14px', color: 'var(--lb-texte, #1A1410)', fontSize: 'calc(14px * var(--lb-echelle, 1))', width: '100%', resize: 'vertical', fontFamily: 'inherit' }} />
                </div>
                <button disabled={claimLoading}
                  onClick={async () => {
                    if (!userProfile) return
                    setClaimLoading(true)
                    const { data: recData, error } = await supabase.from('reclamations_evenements').insert([{
                      evenement_id: ev.id, reclamant_id: userProfile.id,
                      message: claimMessage.trim() || null, statut: 'en_attente',
                    }]).select('id').single()
                    if (!error && recData) {
                      const { data: { session } } = await supabase.auth.getSession()
                      fetch('/api/notifier-admin-action', {
                        method: 'POST',
                        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${session?.access_token}` },
                        body: JSON.stringify({ kind: 'reclamation', record_id: recData.id }),
                      }).catch(() => {})
                      setClaimEnvoye(true)
                    }
                    setClaimLoading(false)
                  }}
                  style={{ width: '100%', padding: '13px', background: claimLoading ? 'rgba(26,20,16,0.1)' : 'var(--lb-accent, #C8431A)', color: claimLoading ? 'var(--lb-doux, #8C5A40)' : '#F7F2E8', border: 'none', borderRadius: 'calc(10px * var(--lb-rayon, 1))', fontSize: 'calc(14px * var(--lb-echelle, 1))', fontWeight: 'bold', cursor: claimLoading ? 'not-allowed' : 'pointer' }}>
                  {claimLoading ? '...' : t.evenement.envoyerReclamation}
                </button>
              </>
            )}
          </div>
        </>
      )}

      <div style={{ maxWidth: isDesktop ? 1200 : '100%', margin: '0 auto', display: isDesktop ? 'grid' : 'block', gridTemplateColumns: isDesktop ? 'minmax(0, 5fr) minmax(0, 6fr)' : undefined, gap: isDesktop ? 40 : undefined, padding: isDesktop ? '32px 24px 0' : undefined, alignItems: 'start' }}>

        {/* Colonne gauche — image puis carte (29 nov. 2026 : plus d'image pleine hauteur) */}
        <div style={{ position: isDesktop ? 'sticky' : 'static', top: isDesktop ? 24 : undefined, display: 'flex', flexDirection: 'column', gap: 14 }}>
          <div style={{ position: 'relative', height: isDesktop ? 360 : 300, overflow: 'hidden', borderRadius: isDesktop ? 16 : 0, background: 'var(--lb-puce, #E9E1D2)' }}>
            {!isDesktop && (
              <button onClick={() => router.push('/')} aria-label="Retour"
                style={{ position: 'absolute', top: 12, left: 12, zIndex: 2, width: 36, height: 36, borderRadius: '50%', border: 'none', background: 'rgba(26,20,16,0.55)', color: 'white', fontSize: 'calc(18px * var(--lb-echelle, 1))', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                ←
              </button>
            )}
            <img src={ev.image_url || imageAuto || getEventImage(null, ev.categorie)} alt={ev.titre}
              style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block', filter: ev.annule_at ? 'grayscale(.85) brightness(.85)' : undefined,
                objectPosition: ev.image_url ? `${ev.image_focus_x ?? 50}% ${ev.image_focus_y ?? 50}%` : undefined }} />
            {ev.annule_at && (
              <span style={{ position: 'absolute', top: 14, right: 14, zIndex: 2, background: '#B3261E', color: '#fff', fontWeight: 800, fontSize: 'calc(12px * var(--lb-echelle, 1))', letterSpacing: '.08em', borderRadius: 'calc(8px * var(--lb-rayon, 1))', padding: '6px 10px', display: 'inline-flex', gap: 6, alignItems: 'center' }}>
                <Icone nom="calendrierBarre" taille={14} />{t.evenement.retrait.badge}
              </span>
            )}
            {!ev.image_url && imageAuteur && (
              <p style={{ position: 'absolute', bottom: 6, right: 10, fontSize: 'calc(10px * var(--lb-echelle, 1))', color: 'rgba(255,255,255,0.7)', margin: 0 }}>
                Photo: {imageAuteur} / Unsplash
              </p>
            )}
          </div>
          {isDesktop && !enLigne && ev.latitude && ev.longitude && process.env.NEXT_PUBLIC_MAPBOX_TOKEN && (
            <div style={{ position: 'relative', height: 200, borderRadius: 'calc(16px * var(--lb-rayon, 1))', overflow: 'hidden', background: 'var(--lb-puce, #E9E1D2)' }}>
              <a href={`/?lat=${Number(ev.latitude).toFixed(5)}&lng=${Number(ev.longitude).toFixed(5)}&zoom=15`} aria-label={ev.lieu || ''}>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img alt="" loading="lazy" style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block' }}
                  src={`https://api.mapbox.com/styles/v1/mapbox/streets-v12/static/pin-l+C8431A(${Number(ev.longitude).toFixed(5)},${Number(ev.latitude).toFixed(5)})/${Number(ev.longitude).toFixed(5)},${Number(ev.latitude).toFixed(5)},14,0/640x400@2x?access_token=${process.env.NEXT_PUBLIC_MAPBOX_TOKEN}`} />
              </a>
              <a href={urlGoogleMaps} target="_blank" rel="noopener noreferrer"
                style={{ position: 'absolute', right: 10, bottom: 10, background: 'var(--lb-fond, #F7F2E8)', color: 'var(--lb-accent, #C8431A)', fontSize: 'calc(12px * var(--lb-echelle, 1))', fontWeight: 'bold', padding: '5px 12px', borderRadius: 'calc(14px * var(--lb-rayon, 1))', textDecoration: 'none' }}>
                {t.evenement.itineraire} →
              </a>
            </div>
          )}
        </div>

        {/* Colonne droite — Contenu */}
        <div style={{ padding: isDesktop ? '0 0 80px' : '12px 12px 64px', maxWidth: isDesktop ? '100%' : 680, margin: isDesktop ? 0 : '0 auto', minWidth: 0, overflowWrap: 'anywhere' }}>

          <div style={{ display: isDesktop || isAdmin || peutGerer ? 'flex' : 'none', justifyContent: 'space-between', alignItems: 'center', gap: 8, marginBottom: isDesktop ? 24 : 10 }}>
            {isDesktop ? (
              <button onClick={() => router.push('/')} style={{ background: 'none', border: 'none', color: 'var(--lb-doux, #8C5A40)', fontSize: 'calc(13px * var(--lb-echelle, 1))', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: 6, padding: 0 }}>
                ← Retour à la carte
              </button>
            ) : (
              <span style={{ color: 'var(--lb-doux, #8C5A40)', fontSize: 'calc(12px * var(--lb-echelle, 1))' }}>{peutGerer ? t.evenement.tuGeres : ''}</span>
            )}
            <span style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
            {boutonGerer}
            {isAdmin && (
              <button onClick={async () => {
                if (ev.parent_id) {
                  const choix = window.confirm('Mettre hors ligne toutes les occurrences futures ?\n\nOK = Toutes les occurrences\nAnnuler = Seulement cet événement')
                  if (choix) {
                    await supabase.from('evenements').update({ statut: 'hors_ligne' }).eq('parent_id', ev.parent_id)
                    await supabase.from('evenements').update({ statut: 'hors_ligne' }).eq('id', ev.parent_id)
                  } else {
                    await supabase.from('evenements').update({ statut: 'hors_ligne' }).eq('id', ev.id)
                  }
                } else {
                  if (!confirm('Mettre cet événement hors ligne ?')) return
                  await supabase.from('evenements').update({ statut: 'hors_ligne' }).eq('id', ev.id)
                }
                alert('Événement(s) mis hors ligne ✓')
                router.push('/')
              }} style={{ background: 'rgba(212,168,32,0.15)', border: '1px solid rgba(212,168,32,0.4)', color: '#D4A820', borderRadius: 'calc(8px * var(--lb-rayon, 1))', padding: '6px 12px', fontSize: 'calc(12px * var(--lb-echelle, 1))', fontWeight: 'bold', cursor: 'pointer', display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                <Icone nom="horsLigne" taille={15} />Mettre hors ligne
              </button>
            )}
            </span>
          </div>

          <h1 style={{ fontSize: isDesktop ? 36 : 22, fontWeight: 'bold', marginBottom: isDesktop ? 16 : 8, fontFamily: isDesktop ? 'serif' : 'inherit', fontStyle: isDesktop ? 'italic' : 'normal', color: 'var(--lb-texte, #1A1410)', lineHeight: 1.2, textDecoration: ev.annule_at ? 'line-through' : undefined, textDecorationColor: 'rgba(179,38,30,.6)' }}>{ev.titre}</h1>
          {ev.annule_at && (
            <div style={{ marginBottom: 16 }}>
              <div style={{ background: 'var(--lb-puce, #FBEAE7)', border: '1px solid var(--lb-bord, #F0C6BF)', borderRadius: 'calc(12px * var(--lb-rayon, 1))', padding: '10px 12px', fontSize: 'calc(14px * var(--lb-echelle, 1))', color: 'var(--lb-doux, #7A1F17)', lineHeight: 1.45, display: 'flex', gap: 9 }}>
                <span style={{ display: 'inline-flex', marginTop: 1 }}><Icone nom="info" taille={18} /></span>
                <span>{t.evenement.retrait.bandeau.replace('{date}', dateAnnulation(ev.annule_at))}</span>
              </div>
              {ev.annule_message && (
                <div style={{ background: 'var(--lb-surface, #fff)', border: '1px solid var(--lb-bord, #E8E0D0)', borderRadius: 'calc(12px * var(--lb-rayon, 1))', padding: '10px 12px', fontSize: 'calc(14px * var(--lb-echelle, 1))', color: 'var(--lb-doux, #3B2E25)', lineHeight: 1.45, marginTop: 8, whiteSpace: 'pre-wrap' }}>
                  <b style={{ display: 'block', fontSize: 'calc(12px * var(--lb-echelle, 1))', color: 'var(--lb-doux, #8C5A40)', marginBottom: 3 }}>{t.evenement.retrait.messageOrga}</b>{ev.annule_message}
                </div>
              )}
            </div>
          )}
          {!isDesktop && ligneSociale}

          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginBottom: 24 }}>
            <span style={{ background: 'color-mix(in srgb, var(--lb-accent, #C8431A) 15%, transparent)', color: 'var(--lb-accent, #C8431A)', padding: '4px 12px', borderRadius: 999, fontSize: 'calc(13px * var(--lb-echelle, 1))', fontWeight: 'bold' }}>{ev.categorie}</span>
            {enLigne && <span style={{ background: 'rgba(45,158,107,0.15)', color: '#2D9E6B', padding: '4px 12px', borderRadius: 999, fontSize: 'calc(13px * var(--lb-echelle, 1))', fontWeight: 'bold', display: 'inline-flex', alignItems: 'center', gap: 5 }}><Icone nom="enLigne" taille={15} />En ligne</span>}
            {estMultiJours && <span style={{ background: 'rgba(212,168,32,0.15)', color: '#D4A820', padding: '4px 12px', borderRadius: 999, fontSize: 'calc(13px * var(--lb-echelle, 1))', fontWeight: 'bold', display: 'inline-flex', alignItems: 'center', gap: 5 }}><Icone nom="date" taille={15} />Multi-jours</span>}
            <span style={{ background: 'rgba(26,20,16,0.04)', color: 'var(--lb-doux, #8C5A40)', padding: '4px 12px', borderRadius: 999, fontSize: 'calc(13px * var(--lb-echelle, 1))' }}>{ev.acces || 'public'}</span>
            <span style={{ background: 'rgba(26,20,16,0.04)', color: 'var(--lb-doux, #8C5A40)', padding: '4px 12px', borderRadius: 999, fontSize: 'calc(13px * var(--lb-echelle, 1))' }}>{ev.prix || 'gratuit'}</span>
            {nbParticipants > 0 && (
              <span style={{ background: 'color-mix(in srgb, var(--lb-accent, #C8431A) 10%, transparent)', color: 'var(--lb-accent, #C8431A)', padding: '4px 12px', borderRadius: 999, fontSize: 'calc(13px * var(--lb-echelle, 1))', fontWeight: 'bold', display: 'inline-flex', alignItems: 'center', gap: 5 }}>
                <Icone3D nom="serai-la" taille={18} />{nbParticipants} {nbParticipants === 1 ? 'personne sera là' : 'personnes seront là'}
              </span>
            )}
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: isDesktop ? 10 : 6, marginBottom: isDesktop ? 32 : 14 }}>
            {enLigne ? (
              <div style={ligneInfo}><span style={iconeInfo}><Icone nom="enLigne" /></span><span style={{ color: 'var(--lb-texte, #1A1410)', fontWeight: 'bold' }}>{ev.lieu}</span></div>
            ) : sansCoordonnes ? (
              <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
                <div style={ligneInfo}><span style={iconeInfo}><Icone nom="lieu" /></span><span style={{ color: 'var(--lb-texte, #1A1410)', fontWeight: 'bold' }}>{ev.lieu || ev.ville ? <LieuAvecVille lieu={ev.lieu} ville={ev.ville} /> : 'Lieu à confirmer'}</span></div>
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4, background: 'color-mix(in srgb, var(--lb-accent, #C8431A) 8%, transparent)', color: 'var(--lb-doux, #8C5A40)', border: '1px solid color-mix(in srgb, var(--lb-accent, #C8431A) 20%, transparent)', padding: '2px 10px', borderRadius: 999, fontSize: 'calc(11px * var(--lb-echelle, 1))', fontWeight: 'bold' }}><Icone nom="lieu" taille={12} />{t.evenement.adresseNonCommuniquee}</span>
              </div>
            ) : (
              <div style={ligneInfo}><span style={iconeInfo}><Icone nom="lieu" /></span><span style={{ color: 'var(--lb-texte, #1A1410)', fontWeight: 'bold' }}><LieuAvecVille lieu={ev.lieu} ville={ev.ville} /></span></div>
            )}
            <div style={ligneInfo}><span style={iconeInfo}><Icone nom="date" /></span><span style={{ color: 'var(--lb-texte, #1A1410)' }}>{periodeAffichee}</span></div>
            {ev.heure_debut && (() => {
              const fuseau = ev.fuseau_organisateur || 'America/Port-au-Prince'
              const debut = heuresFuseau(ev.heure_debut, fuseau, ev.date)
              const fin = ev.heure_fin ? heuresFuseau(ev.heure_fin, fuseau, ev.date) : null
              const ou = ev.ville ? t.evenement.heureDe.replace('{ville}', ev.ville) : t.evenement.heureLocale
              return (
                <div style={ligneInfo}>
                  <span style={iconeInfo}><Icone nom="heure" /></span>
                  <div>
                    <span style={{ color: 'var(--lb-texte, #1A1410)' }}>{debut.lieu}{fin ? ` → ${fin.lieu}` : ''}</span>
                    {debut.visiteur && <span style={{ color: 'var(--lb-doux, #8C5A40)', fontSize: 'calc(13px * var(--lb-echelle, 1))' }}> · {ou}</span>}
                    {debut.visiteur && (
                      <p style={{ color: 'var(--lb-doux, #8C5A40)', fontSize: 'calc(13px * var(--lb-echelle, 1))', margin: '2px 0 0' }}>
                        {t.evenement.pourToi.replace('{heure}', `${debut.visiteur}${fin?.visiteur ? ` → ${fin.visiteur}` : ''}`)}
                      </p>
                    )}
                  </div>
                </div>
              )
            })()}
            {ev.organisateur && <div style={ligneInfo}><span style={iconeInfo}><Icone nom="organisateur" /></span><span style={{ color: 'var(--lb-texte, #1A1410)' }}>{ev.organisateur}</span></div>}
            {partenaire && (
              <div style={ligneInfo}>
                <span style={iconeInfo}><Icone nom="lien" /></span>
                <span style={{ color: 'var(--lb-texte, #1A1410)' }}>
                  Source : <a href={lienPartenaire(ev.lien || partenaire.site)} target="_blank" rel="noopener noreferrer" onClick={() => signalerClicSortant(ev.id, 'billetterie')} style={{ color: 'var(--lb-accent, #C8431A)', fontWeight: 'bold' }}>{partenaire.nom}</a>
                </span>
              </div>
            )}
            {coOrganisateurs.length > 0 && (
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, marginTop: 6 }}>
                {coOrganisateurs.map((c, i) => (
                  <span key={i} style={{ display: 'inline-flex', alignItems: 'center', gap: 6, background: 'var(--lb-surface, #FFFFFF)', border: '1px solid var(--lb-bord, #E8E0D0)', color: 'var(--lb-doux, #8C5A40)', borderRadius: 999, padding: '4px 12px', fontSize: 'calc(12px * var(--lb-echelle, 1))' }}>
                    <span style={{ color: 'var(--lb-accent, #C8431A)', display: 'inline-flex' }}><Icone nom="coOrganise" taille={14} /></span>{t.evenement.coOrganisePar} <b style={{ color: 'var(--lb-texte, #1A1410)' }}>{c.nom}</b>
                  </span>
                ))}
              </div>
            )}

            {/* ── FEAT-MAPS-NAVIGATE-1 — Bouton S'y rendre avec choix Google Maps / Apple Plans ── */}
            {!enLigne && !sansCoordonnes && ev.latitude && ev.longitude && (
              <div style={{ display: 'flex', gap: 8, marginBottom: isDesktop ? 24 : 14 }}>
                <div style={{ position: 'relative', flex: 1 }}>
                  <button
                    onClick={() => setShowNavMenu(v => !v)}
                    style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 8, width: '100%', background: 'var(--lb-surface, #FFFFFF)', border: '1px solid var(--lb-bord, #E8E0D0)', borderRadius: 999, padding: '10px 12px', color: 'var(--lb-texte, #1A1410)', fontSize: 'calc(14px * var(--lb-echelle, 1))', fontWeight: 'bold', cursor: 'pointer', whiteSpace: 'nowrap' }}
                  >
                    <span style={{ color: 'var(--lb-accent, #C8431A)', display: 'inline-flex' }}><Icone nom="lieu" /></span>
                    <span>{t.evenement.syRendre}</span>
                    <span style={{ fontSize: 'calc(10px * var(--lb-echelle, 1))', color: 'var(--lb-doux, #8C5A40)' }}>{showNavMenu ? '▲' : '▼'}</span>
                  </button>
                  {showNavMenu && (
                    <div style={{ position: 'absolute', top: '100%', left: 0, right: 0, zIndex: 10, background: 'var(--lb-surface, #FFFFFF)', border: '1px solid var(--lb-bord, #E8E0D0)', borderRadius: 'calc(12px * var(--lb-rayon, 1))', marginTop: 4, overflow: 'hidden', boxShadow: '0 4px 16px rgba(0,0,0,0.08)' }}>
                      <a
                        href={urlGoogleMaps}
                        target="_blank"
                        onClick={() => setShowNavMenu(false)}
                        style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '14px 16px', textDecoration: 'none', color: 'var(--lb-texte, #1A1410)', fontSize: 'calc(14px * var(--lb-echelle, 1))', fontWeight: 'bold', borderBottom: '1px solid var(--lb-bord, #E8E0D0)' }}
                      >
                        <span style={rondIcone}><Icone nom="plan" taille={16} /></span>Google Maps{flecheMenu}
                      </a>
                      <a
                        href={urlAppleMaps}
                        target="_blank"
                        onClick={() => setShowNavMenu(false)}
                        style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '14px 16px', textDecoration: 'none', color: 'var(--lb-texte, #1A1410)', fontSize: 'calc(14px * var(--lb-echelle, 1))', fontWeight: 'bold' }}
                      >
                        <span style={rondIcone}><Icone nom="boussole" taille={16} /></span>{t.evenement.plansApple}{flecheMenu}
                      </a>
                    </div>
                  )}
                </div>

                {/* Bouton Ajouter au calendrier */}
                <div style={{ position: 'relative', flex: 1 }}>
                  <button
                    onClick={() => setShowCalMenu(v => !v)}
                    style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 8, width: '100%', background: 'var(--lb-surface, #FFFFFF)', border: '1px solid var(--lb-bord, #E8E0D0)', borderRadius: 999, padding: '10px 12px', color: 'var(--lb-texte, #1A1410)', fontSize: 'calc(14px * var(--lb-echelle, 1))', fontWeight: 'bold', cursor: 'pointer', whiteSpace: 'nowrap' }}
                  >
                    <span style={{ color: 'var(--lb-accent, #C8431A)', display: 'inline-flex' }}><Icone nom="date" /></span>
                    <span>{t.evenement.calendrier}</span>
                    <span style={{ fontSize: 'calc(10px * var(--lb-echelle, 1))', color: 'var(--lb-doux, #8C5A40)' }}>{showCalMenu ? '▲' : '▼'}</span>
                  </button>
                  {showCalMenu && (
                    <div style={{ position: 'absolute', top: '100%', left: 0, right: 0, zIndex: 10, background: 'var(--lb-surface, #FFFFFF)', border: '1px solid var(--lb-bord, #E8E0D0)', borderRadius: 'calc(12px * var(--lb-rayon, 1))', marginTop: 4, overflow: 'hidden', boxShadow: '0 4px 16px rgba(0,0,0,0.08)' }}>
                      <a
                        href={urlGoogleCalendar}
                        target="_blank"
                        onClick={() => setShowCalMenu(false)}
                        style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '14px 16px', textDecoration: 'none', color: 'var(--lb-texte, #1A1410)', fontSize: 'calc(14px * var(--lb-echelle, 1))', fontWeight: 'bold', borderBottom: '1px solid var(--lb-bord, #E8E0D0)' }}
                      >
                        <span style={rondIcone}><Icone nom="date" taille={16} /></span>{t.evenement.googleCalendar}{flecheMenu}
                      </a>
                      <button
                        onClick={() => { genererICS(); setShowCalMenu(false) }}
                        style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '14px 16px', background: 'none', border: 'none', color: 'var(--lb-texte, #1A1410)', fontSize: 'calc(14px * var(--lb-echelle, 1))', fontWeight: 'bold', cursor: 'pointer', width: '100%', textAlign: 'left' }}
                      >
                        <span style={rondIcone}><Icone nom="telecharger" taille={16} /></span>{t.evenement.appleOutlook}{flecheMenu}
                      </button>
                    </div>
                  )}
                </div>
              </div>
            )}

            {enLigne && ev.lien && (
              <a href={ev.lien} target="_blank" rel="noopener noreferrer" onClick={() => signalerClicSortant(ev.id, 'en_ligne')} style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 8, background: 'rgba(45,158,107,0.1)', border: '1px solid rgba(45,158,107,0.3)', borderRadius: 'calc(12px * var(--lb-rayon, 1))', padding: '12px 16px', textDecoration: 'none', color: '#2D9E6B', fontSize: 'calc(14px * var(--lb-echelle, 1))', fontWeight: 'bold' }}>
                <Icone nom="enLigne" taille={20} />{t.evenement.rejoindreEnLigne}
              </a>
            )}
          </div>

          {ev.description && (
            <div style={{ background: 'var(--lb-surface, #FFFFFF)', border: '1px solid var(--lb-bord, #E8E0D0)', borderRadius: 'calc(16px * var(--lb-rayon, 1))', padding: 24, marginBottom: 24 }}>
              <h2 style={{ fontSize: 'calc(16px * var(--lb-echelle, 1))', fontWeight: 'bold', marginBottom: 12, color: 'var(--lb-texte, #1A1410)' }}>{t.evenement.aPropos}</h2>
              <p style={{ color: 'var(--lb-texte, #3D2B1F)', lineHeight: 1.7, fontSize: 'calc(14px * var(--lb-echelle, 1))', whiteSpace: 'pre-wrap' }}>{ev.description}</p>
            </div>
          )}

          <Link href={lienHistorique}
            style={{ display: 'inline-flex', alignItems: 'center', gap: 6, marginBottom: 20, color: 'var(--lb-doux, #8C5A40)', fontSize: 'calc(13px * var(--lb-echelle, 1))', fontWeight: 'bold', textDecoration: 'underline', textUnderlineOffset: 3 }}>
            <Icone nom="historique" taille={15} />{t.evenement.historique.lienFiche}
          </Link>

          {ev.lien && !enLigne && (
            <a href={partenaire ? lienPartenaire(ev.lien) : ev.lien} target="_blank" rel="noopener noreferrer" onClick={() => signalerClicSortant(ev.id, 'billetterie')} style={{ display: 'block', width: '100%', textAlign: 'center', background: 'var(--lb-accent, #C8431A)', color: '#F7F2E8', fontWeight: 'bold', padding: '14px', borderRadius: 'calc(12px * var(--lb-rayon, 1))', marginBottom: 12, textDecoration: 'none', fontSize: 'calc(15px * var(--lb-echelle, 1))' }}>
              {partenaire ? t.evenement.reserverSur.replace('{source}', partenaire.nom) : 'Plus de détails →'}
            </a>
          )}

          <div style={{ marginBottom: 16 }}>
            <button ref={boutonSeraiLaRef} onClick={handleSeraiLa} disabled={loadingParticipation || !!ev.annule_at} style={{
              opacity: ev.annule_at ? 0.45 : 1,
              width: '100%', padding: '16px', borderRadius: 'calc(12px * var(--lb-rayon, 1))',
              border: seraiLa ? '2px solid var(--lb-accent, #C8431A)' : '2px solid rgba(26,20,16,0.2)',
              background: seraiLa ? 'color-mix(in srgb, var(--lb-accent, #C8431A) 15%, transparent)' : 'rgba(26,20,16,0.04)',
              color: seraiLa ? 'var(--lb-accent, #C8431A)' : 'var(--lb-texte, #1A1410)',
              fontSize: 'calc(16px * var(--lb-echelle, 1))', fontWeight: 'bold', cursor: loadingParticipation ? 'not-allowed' : 'pointer',
              display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 10, transition: 'all 0.2s',
            }}>
              <Icone3D nom="serai-la" taille={26} anime={seraiLa} key={String(seraiLa)} />
              <span>{seraiLa ? `${expressionChoisie.replace(/^🙋\s*/u, '')} ✓` : t.evenement.jeSeraiLa}</span>
              {nbParticipants > 0 && (
                <span style={{ background: seraiLa ? 'var(--lb-accent, #C8431A)' : 'color-mix(in srgb, var(--lb-surface, #FFFFFF) 10%, transparent)', color: seraiLa ? 'white' : 'var(--lb-doux, #8C5A40)', padding: '2px 10px', borderRadius: 999, fontSize: 'calc(13px * var(--lb-echelle, 1))' }}>
                  {nbParticipants}
                </span>
              )}
            </button>
            {seraiLa && (
              <button onClick={() => setCarteVisuelleouverte(true)} style={{
                width: '100%', marginTop: 8, padding: '11px',
                background: 'var(--lb-surface, #FFFFFF)', border: '1px solid var(--lb-bord, #E8E0D0)',
                borderRadius: 'calc(10px * var(--lb-rayon, 1))', color: 'var(--lb-doux, #8C5A40)', fontSize: 'calc(13px * var(--lb-echelle, 1))', cursor: 'pointer',
                display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 8,
              }}>
                {t.evenement.creerCarteVisuelle}
              </button>
            )}
          </div>

          <div style={{ marginBottom: 32 }}>
            {isDesktop && ligneSociale}
            {modalCoOrgOuvert && ev && (
              <ModalCoOrganisateurs evenementId={ev.id} onClose={() => setModalCoOrgOuvert(false)} />
            )}
            {modalStatsOuvert && ev && (
              <ModalStatistiques evenementId={ev.id} onClose={() => setModalStatsOuvert(false)} />
            )}
          </div>

          <div style={{ height: 1, background: 'var(--lb-puce, #E8E0D0)', marginBottom: 32 }} />

          <div style={{ marginBottom: 48 }}>
            <h2 style={{ fontSize: 'calc(18px * var(--lb-echelle, 1))', fontWeight: 'bold', marginBottom: 20, color: 'var(--lb-texte, #1A1410)' }}>{t.evenement.commentaires}</h2>
            <CommentaireForm
              evenementId={ev.id}
              userProfile={userProfile}
              evenementTitre={ev.titre}
              evenementUserId={ev.user_id}
              onNouveau={(c) => setCommentaires(prev => [{ ...c, reponses: [], reactions: {} }, ...prev])}
              t={t}
            />
            <CommentairesList
              commentaires={commentaires}
              evenementId={ev.id}
              onNouvelleReponse={handleNouvelleReponse}
              userProfile={userProfile}
              evenementTitre={ev.titre}
              t={t}
            />
          </div>

          {ev.parent_id && similaires.length > 0 && (
            <div style={{ marginBottom: 24 }}>
              <a href={'/evenement/' + similaires[0].id} style={{
                display: 'flex', alignItems: 'center', gap: 8,
                background: 'color-mix(in srgb, var(--lb-accent, #C8431A) 8%, transparent)', border: '1px solid color-mix(in srgb, var(--lb-accent, #C8431A) 20%, transparent)',
                borderRadius: 'calc(12px * var(--lb-rayon, 1))', padding: '12px 16px', textDecoration: 'none', color: 'var(--lb-accent, #C8431A)',
                fontSize: 'calc(13px * var(--lb-echelle, 1))', fontWeight: 'bold',
              }}>
                <Icone nom="repeter" taille={16} />{t.evenement.voirSerie} : {similaires[0].titre}
              </a>
            </div>
          )}

          {occurrences.length > 0 && (
            <div style={{ marginBottom: 32 }}>
              <h2 style={{ fontSize: 'calc(18px * var(--lb-echelle, 1))', fontWeight: 'bold', marginBottom: 16, color: 'var(--lb-texte, #1A1410)', display: 'flex', alignItems: 'center', gap: 8 }}><span style={{ ...rondIcone, width: 26, height: 26, borderRadius: 'calc(8px * var(--lb-rayon, 1))' }}><Icone nom="repeter" taille={15} /></span>{t.evenement.prochainesDates}</h2>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                {occurrences.map(occ => (
                  <a key={occ.id} href={'/evenement/' + occ.id} style={{
                    display: 'flex', alignItems: 'center', justifyContent: 'space-between',
                    background: 'var(--lb-surface, #FFFFFF)', border: '1px solid var(--lb-bord, #E8E0D0)',
                    borderRadius: 'calc(10px * var(--lb-rayon, 1))', padding: '12px 16px', textDecoration: 'none', color: 'var(--lb-texte, #1A1410)',
                  }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                      <MiniCalendrier date={occ.date} langue={langue} />
                      <div>
                        <p style={{ fontWeight: 'bold', fontSize: 'calc(13px * var(--lb-echelle, 1))', color: 'var(--lb-texte, #1A1410)' }}>
                          {jourEvenement(occ.date).toLocaleDateString(LOCALE_DATES[langue] ?? 'fr-FR', { weekday: 'long', day: 'numeric', month: 'long' })}
                        </p>
                        {occ.heure_debut && <p style={{ color: 'var(--lb-doux, #8C5A40)', fontSize: 'calc(12px * var(--lb-echelle, 1))', display: 'flex', alignItems: 'center', gap: 4, marginTop: 2 }}><Icone nom="heure" taille={12} />{occ.heure_debut}</p>}
                      </div>
                    </div>
                    <span style={{ color: 'var(--lb-accent, #C8431A)', display: 'inline-flex' }}><Icone nom="fleche" taille={16} /></span>
                  </a>
                ))}
              </div>
            </div>
          )}

          {!isConnected && (
            <div style={{ background: '#1A1410', borderRadius: 'calc(16px * var(--lb-rayon, 1))', padding: '20px 16px', marginBottom: 24 }}>
              <p style={{ color: '#F7F2E8', fontSize: 'calc(15px * var(--lb-echelle, 1))', fontWeight: 'bold', marginBottom: 6 }}>{t.evenement.connecteToiTitre2}</p>
              <p style={{ color: 'rgba(247,242,232,0.65)', fontSize: 'calc(13px * var(--lb-echelle, 1))', lineHeight: 1.5, marginBottom: 16 }}>
                {t.evenement.connecteToiDesc2.split('{jeSeraisLa}')[0]}<strong style={{ color: '#F7F2E8' }}>{t.evenement.jeSeraiLaCourt}</strong>{t.evenement.connecteToiDesc2.split('{jeSeraisLa}')[1]}
              </p>
              <div style={{ display: 'flex', gap: 10 }}>
                <a href="/login" style={{ flex: 1, background: 'color-mix(in srgb, var(--lb-surface, #FFFFFF) 10%, transparent)', color: '#F7F2E8', borderRadius: 999, padding: '10px 0', fontSize: 'calc(13px * var(--lb-echelle, 1))', fontWeight: 'bold', textAlign: 'center', textDecoration: 'none' }}>
                  {t.evenement.seConnecter}
                </a>
                <a href="/login?mode=inscription" style={{ flex: 1, background: 'var(--lb-accent, #C8431A)', color: '#F7F2E8', borderRadius: 999, padding: '10px 0', fontSize: 'calc(13px * var(--lb-echelle, 1))', fontWeight: 'bold', textAlign: 'center', textDecoration: 'none' }}>
                  {t.evenement.creerCompte}
                </a>
              </div>
            </div>
          )}

          {similaires.length > 0 && (
            <div>
              <h2 style={{ fontSize: 'calc(18px * var(--lb-echelle, 1))', fontWeight: 'bold', marginBottom: 16, color: 'var(--lb-texte, #1A1410)' }}>{t.evenement.similaires}</h2>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
                {similaires.map(sim => (
                  <a href={'/evenement/' + sim.id} key={sim.id} style={{ display: 'flex', gap: 12, background: 'var(--lb-surface, #FFFFFF)', border: '1px solid var(--lb-bord, #E8E0D0)', borderRadius: 'calc(12px * var(--lb-rayon, 1))', padding: 12, textDecoration: 'none', color: 'var(--lb-texte, #1A1410)' }}>
                    <div style={{ position: 'relative', width: 64, height: 64, flexShrink: 0 }}>
                      <img src={getEventImage(sim.image_url, sim.categorie)} alt={sim.titre}
                        style={{ width: 64, height: 64, objectFit: 'cover', borderRadius: 'calc(8px * var(--lb-rayon, 1))', display: 'block', background: 'var(--lb-puce, #E8E0D0)' }}
                        onError={(e) => { if (sim.image_url) { (e.target as HTMLImageElement).style.visibility = 'hidden'; return; } const img = e.target as HTMLImageElement; const fb = getEventImage(null, sim.categorie); if (img.src !== fb) img.src = fb; else img.style.visibility = 'hidden' }} />
                      <span style={{ position: 'absolute', left: -6, bottom: -6 }}><MiniCalendrier date={sim.date || ''} langue={langue} petit /></span>
                    </div>
                    <div style={{ flex: 1, minWidth: 0 }}>
                      <p style={{ fontWeight: 'bold', fontSize: 'calc(14px * var(--lb-echelle, 1))', marginBottom: 4, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{sim.titre}</p>
                      <p style={{ color: 'var(--lb-doux, #8C5A40)', fontSize: 'calc(12px * var(--lb-echelle, 1))', marginBottom: 2, display: 'flex', alignItems: 'center', gap: 4 }}><Icone nom={estEnLigne(sim.lieu || '') ? 'enLigne' : 'lieu'} taille={13} />{sim.lieu}</p>
                      <p style={{ color: 'var(--lb-doux, #8C5A40)', fontSize: 'calc(12px * var(--lb-echelle, 1))', marginBottom: 6, display: 'flex', alignItems: 'center', gap: 4 }}><Icone nom="date" taille={13} />{afficherPeriode(sim, langue)}</p>
                      <span style={{ background: 'color-mix(in srgb, var(--lb-accent, #C8431A) 12%, transparent)', color: 'var(--lb-accent, #C8431A)', padding: '2px 8px', borderRadius: 999, fontSize: 'calc(11px * var(--lb-echelle, 1))', fontWeight: 'bold' }}>{sim.categorie}</span>
                    </div>
                  </a>
                ))}
              </div>
            </div>
          )}

        </div>{/* fin colonne droite */}
      </div>{/* fin grid 2 colonnes */}
    </main>
  )
}

/** Lieu avec la ville cliquable vers sa page (/ville/[nom]) */
function LieuAvecVille({ lieu, ville }: { lieu: string | null | undefined; ville: string | null | undefined }) {
  const lien = (v: string) => (
    <a href={`/ville/${encodeURIComponent(v)}`} style={{ color: 'var(--lb-accent, #C8431A)', fontWeight: 'bold', textDecoration: 'underline', textDecorationThickness: 1, textUnderlineOffset: 3 }}>{v}</a>
  )
  if (!ville) return <>{lieu}</>
  if (!lieu) return lien(ville)
  const i = lieu.toLocaleLowerCase().lastIndexOf(ville.toLocaleLowerCase())
  if (i >= 0) return <>{lieu.slice(0, i)}{lien(lieu.slice(i, i + ville.length))}{lieu.slice(i + ville.length)}</>
  return <>{lieu}, {lien(ville)}</>
}

export default function EvenementPage({ idResolu }: { idResolu?: string }) {
  return (
    <Suspense fallback={null}>
      <EvenementPageInner idResolu={idResolu} />
    </Suspense>
  )
}