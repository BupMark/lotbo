'use client'

export const dynamic = 'force-dynamic'

import { estAdminEnquetes } from '../../lib/accesEnquete'
import { useCallback, useEffect, useState, Suspense } from 'react'
import { supabase } from '../../lib/supabase'
import { getEventImage } from '../../lib/fallbackImages'
import { useRouter, useSearchParams } from 'next/navigation'
import CarteBadge from '../../components/CarteBadge'
import { calculerNiveau } from '../../lib/points'
import { identifyUser } from '../../lib/amplitude'
import { getTraductions } from '../../lib/i18n'
import { useLangue } from '../../lib/useLangue'
import { usePushPermission } from '../../lib/usePushPermission'
import PrePermissionModal from '../../components/PrePermissionModal'
import NotifCloche from '../../components/NotifCloche'
import CompteurAnime from '../../components/CompteurAnime'
import { Icone } from '../../components/IconesEvenement'
import LienGererCookies from '../../components/LienGererCookies'
import EcranReglages, { type NotifReglage, type PatchReglages, type TexteReglages } from '../../components/reglages/EcranReglages'
import { enregistrerApparence, nettoyerApparence, CLE_APPARENCE } from '../../lib/apparence'
import CarteSoutenir from '../../components/soutien/CarteSoutenir'

// Retire l'émoji de tête d'un libellé (« ⚙️ Admin » → « Admin »)
const sansEmoji = (txt: string) => txt.replace(/^[^\p{L}\p{N}]+/u, '')

type Onglet = 'apercu' | 'evenements' | 'badges' | 'favoris' | 'parrainage' | 'parametres'
// Rubriques du rail du profil (5 déc. 2026, tableau de bord comme l'admin)
type NomIconeProfil = Parameters<typeof Icone>[0]['nom']
// « Organisations » quitte le profil : il est sous la ligne avec Admin (7 déc. 2026)
const RUBRIQUES_PROFIL: { id: Onglet; icone: NomIconeProfil }[] = [
  { id: 'apercu', icone: 'stats' },
  { id: 'evenements', icone: 'date' },
  { id: 'badges', icone: 'badge' },
  { id: 'favoris', icone: 'favori' },
  { id: 'parrainage', icone: 'inviter' },
  { id: 'parametres', icone: 'gerer' },
]

const CSS_PROFIL = `
.pf{min-height:100dvh;background:var(--lb-fond, #F7F2E8);color:var(--lb-texte, #1A1410)}
.pf-rail{display:none}
.pf-haut{position:sticky;top:0;z-index:40;height:56px;background:#1A1410;color:#F7F2E8;display:flex;align-items:center;gap:8px;padding:0 12px}
.pf-menu{display:inline-flex;align-items:center;justify-content:center;width:44px;height:44px;margin-left:-8px;background:none;border:none;color:#F7F2E8;cursor:pointer}
.pf-titre{flex:1;min-width:0;font-weight:700;font-size:calc(16px * var(--lb-echelle, 1));overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.pf-deco{display:inline-flex;align-items:center;justify-content:center;width:40px;height:40px;background:none;border:none;color:#C9B79F;cursor:pointer}
.pf-contenu{padding:18px 16px 110px;max-width:760px;margin:0 auto}
.pf-deux{display:grid;grid-template-columns:minmax(0,1fr);gap:16px;margin-top:18px}
.pf-av{width:34px;height:34px;border-radius:50%;object-fit:cover;flex:none;background:var(--lb-accent, #C8431A);color:#fff;display:inline-flex;align-items:center;justify-content:center;font-weight:700;font-size:calc(13px * var(--lb-echelle, 1))}
.pf-nom{font-weight:700;font-size:calc(15px * var(--lb-echelle, 1));min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.pf-liste{display:grid;grid-template-columns:minmax(0,1fr);column-gap:28px}
.pf-cartes{display:grid;grid-template-columns:minmax(0,1fr);gap:12px}
.pf-reglages{display:flex;flex-direction:column;gap:24px}
.pf-tm-moi{display:flex;align-items:center;gap:12px;padding:4px 10px 14px;color:#F7F2E8;border-bottom:1px solid rgba(255,255,255,.08);margin-bottom:8px}
@media (min-width:900px){
  .pf-rail{display:flex;flex-direction:column;position:fixed;top:0;bottom:0;left:0;z-index:60;width:56px;background:#1A1410;overflow:hidden;transition:width .18s ease,box-shadow .18s ease}
  .pf-rail:hover,.pf-rail:focus-within{width:220px;box-shadow:8px 0 24px rgba(0,0,0,.25)}
  .pf-rail-moi{height:60px;flex:none;display:flex;align-items:center;gap:12px;padding:0 11px;color:#F7F2E8;white-space:nowrap;border-bottom:1px solid rgba(255,255,255,.08);margin-bottom:6px}
  .pf-it{display:flex;align-items:center;gap:14px;height:44px;flex:none;padding:0 18px;color:#C9B79F;font:inherit;font-size:calc(14px * var(--lb-echelle, 1));font-weight:600;white-space:nowrap;text-decoration:none;background:none;border:none;cursor:pointer;text-align:left;width:100%}
  .pf-it:hover{color:#F7F2E8;background:color-mix(in srgb, var(--lb-surface, #FFFFFF) 5%, transparent)}
  .pf-it.on{color:#F7F2E8;background:color-mix(in srgb, var(--lb-accent, #C8431A) 28%, transparent);box-shadow:inset 3px 0 var(--lb-accent, #C8431A)}
  .pf-it svg{flex:none}
  .pf-lb{opacity:0;transition:opacity .12s}
  .pf-rail:hover .pf-lb,.pf-rail:focus-within .pf-lb{opacity:1}
  .pf-rail-bas{margin-top:auto;border-top:1px solid rgba(255,255,255,.08);padding:6px 0 70px}
  .pf-droite{margin-left:56px}
  .pf-menu{display:none}
  .pf-haut{padding:0 28px}
  .pf-contenu{padding:28px 40px 110px;max-width:1180px;margin:0}
  .pf-deux{grid-template-columns:minmax(0,1fr) minmax(0,1fr);align-items:start}
  .pf-liste{grid-template-columns:minmax(0,1fr) minmax(0,1fr)}
  .pf-cartes{grid-template-columns:repeat(auto-fill,minmax(320px,1fr))}
  .pf-reglages{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr);align-items:start}
}
@media (prefers-reduced-motion:reduce){.pf-rail,.pf-lb{transition:none}}
`

// Événement de « Mes événements » (champs utilisés par la liste paginée)
interface EvMien {
  id: string
  titre: string | null
  lieu: string | null
  ville?: string | null
  statut: string
  created_at: string
  date?: string | null
  date_debut?: string | null
  image_url: string | null
  categorie: string
  image_focus_x?: number | null
  image_focus_y?: number | null
  soumis_en_tant_que?: string | null
}
import { BADGES_CONTRIBUTEUR, BADGES_ORGANISATEUR } from '../../lib/badges'
import ProfilSocial from '../../components/social/ProfilSocial'
import CocheVerifie from '../../components/social/CocheVerifie'
import { entetesSociaux } from '../../components/social/OutilsSociaux'
import EnteteProfil, { type PastilleProfil, type RubriqueProfil } from '../../components/profil/EnteteProfil'
import { IconeSociale, type NomIconeSociale } from '../../components/social/IconesSociales'
import { villePrincipale } from '../../lib/social'
import RechercheVilleSuivre from '../../components/RechercheVilleSuivre'
import Icone3D, { type NomIcone3D } from '../../components/Icone3D'
import CollectionBadges from '../../components/CollectionBadges'
import MedailleVillesOuvertes from '../../components/MedailleVillesOuvertes'
import FeuilleVillesOuvertes from '../../components/profil/FeuilleVillesOuvertes'
import { villesOuvertesDe, type VilleOuverte } from '../../lib/villesOuvertes'
import BrouillonsPersonnels from '../../components/profil/BrouillonsPersonnels'
import ApercuProfil from '../../components/profil/ApercuProfil'
import ParrainageFilleuls from '../../components/profil/ParrainageFilleuls'
import TiroirMobile from '../../components/TiroirMobile'
import { NOM_PALIER, estPalierSupporteur, type PalierSupporteur } from '../../lib/supporteurs'
import { CarteSupporteur, MedailleSupporteur } from '../../components/social/CarteSupporteur'

// ── Système de badges ─────────────────────────────────────────────────────────
const PALIERS_ANCIENNETE = [
  { id: 'mois1',  mois: 1 },
  { id: 'mois3',  mois: 3 },
  { id: 'mois6',  mois: 6 },
  { id: 'mois12', mois: 12 },
  { id: 'mois24', mois: 24 },
  { id: 'mois60', mois: 60 },
]

function getBadgeActuel(nb: number, badges: typeof BADGES_CONTRIBUTEUR) {
  const obtenus = badges.filter(b => nb >= b.seuil)
  return obtenus[obtenus.length - 1] || null
}

function getProchainBadge(nb: number, badges: typeof BADGES_CONTRIBUTEUR) {
  return badges.find(b => nb < b.seuil) || null
}

function ProfilInner() {
  const router = useRouter()
  const searchParams = useSearchParams()
  const tabParam = searchParams.get('tab')
  const [user, setUser] = useState<any>(null)
  const [evenements, setEvenements] = useState<any[]>([])
  // Liste « Mes événements » (29 nov. 2026) : tri, statut, recherche, pagination
  const [triEv, setTriEv]           = useState<'recents' | 'anciens' | 'aVenir' | 'passes'>('recents')
  const [statutEv, setStatutEv]     = useState<'tous' | 'approuve' | 'en_attente' | 'rejete' | 'hors_ligne' | 'brouillon'>('tous')
  const [rechercheEv, setRechercheEv] = useState('')
  const [parPage, setParPage]       = useState(20)
  const [pageEv, setPageEv]         = useState(0)
  const [profile, setProfile] = useState<any>(null)
  const [loading, setLoading] = useState(true)
  const [nomInput, setNomInput] = useState('')
  // Coche « compte vérifié » (interrupteur compte_verifie, fermé : « Bientôt disponible »)
  const [etatVerifie, setEtatVerifie] = useState<{ visible: boolean; active: boolean; verifie: boolean } | null>(null)
  useEffect(() => {
    if (!user?.id) return
    let actif = true
    void (async () => {
      const r = await fetch('/api/compte-verifie', { headers: await entetesSociaux() }).catch(() => null)
      if (actif && r?.ok) setEtatVerifie(await r.json() as { visible: boolean; active: boolean; verifie: boolean })
    })()
    return () => { actif = false }
  }, [user?.id])
  const [photoUrl, setPhotoUrl] = useState<string | null>(null)
  const [badgeSelectionne, setBadgeSelectionne] = useState<{ emoji: string; label: string; desc: string; id: string } | null>(null)
  // Badge « Premier à publier » (19 déc. 2026) : villes dont le membre a publié le premier événement
  const [villesOuvertes, setVillesOuvertes] = useState<VilleOuverte[]>([])
  const [feuilleVilles, setFeuilleVilles]   = useState(false)
  const [uploadingPhoto, setUploadingPhoto] = useState(false)
  const [onglet, setOnglet]         = useState<Onglet>(tabParam === 'favoris' || tabParam === 'badges' || tabParam === 'parametres' || tabParam === 'evenements' || tabParam === 'parrainage' ? tabParam : 'apercu')
  const [tiroir, setTiroir]         = useState(false)
  const fermerTiroir = useCallback(() => setTiroir(false), [])
  const choisirRubrique = (r: Onglet) => {
    setOnglet(r)
    try { window.history.replaceState(null, '', r === 'apercu' ? '/profil' : `/profil?tab=${r}`) } catch { /* sans effet */ }
    window.scrollTo({ top: 0 })
  }
  const [favorisEvs, setFavorisEvs] = useState<any[]>([])
  const [rangGlobal, setRangGlobal] = useState<number | null>(null)
  const [ecartRang, setEcartRang] = useState<{ points: number; rang: number } | null>(null)
  const [ongletBadges, setOngletBadges] = useState<'contributeur' | 'organisateur'>('contributeur')
  const [pointsReel, setPointsReel] = useState<number>(0)
  const [nbFilleuls, setNbFilleuls] = useState<number>(0)
  const [pointsReferral, setPointsReferral] = useState<number>(0)
  const [lienCopie, setLienCopie] = useState(false)
  const [dateNaissance, setDateNaissance] = useState<string>('')
  const [anniversairePublic, setAnniversairePublic] = useState<boolean>(false)
  const [savingBirthday, setSavingBirthday] = useState(false)
  const [birthdaySaved, setBirthdaySaved]   = useState(false)
  const [genre, setGenre]                           = useState<string>('non_precise')
  const [anniversaireVisibilite, setAnniversaireVisibilite] = useState<string>('mois')
  const [savingParams, setSavingParams]             = useState(false)
  const [paramsSaved, setParamsSaved]               = useState(false)
  const [consentNewsletter, setConsentNewsletter] = useState(false)
  const [consentAlertes, setConsentAlertes]       = useState(false)
  const [consentPush, setConsentPush]             = useState(false)
  const { modalOuvert, contexteModal, proposerPermission, activerPermission, enregistrerRefusModal } = usePushPermission(user?.id ?? null)
  const [notifNouveauxEvenements, setNotifNouveauxEvenements] = useState(true)
  const [notifCommentaires, setNotifCommentaires]             = useState(true)
  const [notifCorrections, setNotifCorrections]               = useState(true)
  const [notifOrganisation, setNotifOrganisation]             = useState(true)
  const [notifScanPublie, setNotifScanPublie]                 = useState(true)
  const [notifEvenementModifie, setNotifEvenementModifie]     = useState(true)
  const [showDeleteModal, setShowDeleteModal] = useState(false)
  const [suppressionDemandeeAt, setSuppressionDemandeeAt] = useState<string | null>(null)
  const [annulantSuppression, setAnnulantSuppression] = useState(false)
  const [deleteConfirmText, setDeleteConfirmText] = useState('')
  const [deletingAccount, setDeletingAccount] = useState(false)
  const [palierSupporteur, setPalierSupporteur] = useState<PalierSupporteur | null>(null)
  const [espacePartenaire, setEspacePartenaire] = useState(false)
  const [enqueteurData, setEnqueteurData] = useState<{ ficheCycle: number, objectifFiches: number, ficheTotal: number } | null>(null)
  const [editingObjectif, setEditingObjectif] = useState(false)
  const [nouvelObjectif, setNouvelObjectif] = useState('')
  const [savingObjectif, setSavingObjectif] = useState(false)
  const [candidatureStatut, setCandidatureStatut] = useState<'en_attente' | 'valide' | 'rejete' | null>(null)
  const [deleteError, setDeleteError] = useState<string | null>(null)
  const [isDesktop, setIsDesktop] = useState(false)
  const { langue, setLangue } = useLangue()
  const t = getTraductions(langue)
  const sauvegarderObjectif = async () => {
    const val = parseInt(nouvelObjectif, 10)
    if (!val || val < 1) return
    setSavingObjectif(true)
    try {
      const { data: { session } } = await supabase.auth.getSession()
      const res = await fetch('/api/enqueteur/definir-objectif', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${session?.access_token}` },
        body: JSON.stringify({ objectif_fiches: val }),
      })
      const data = await res.json()
      if (data.success) {
        setEnqueteurData(prev => prev ? { ...prev, objectifFiches: val } : prev)
        setEditingObjectif(false)
      } else {
        alert('Erreur : ' + (data.error || 'inconnue'))
      }
    } catch {
      alert('Erreur lors de la sauvegarde')
    }
    setSavingObjectif(false)
  }
  useEffect(() => {
    const check = () => setIsDesktop(window.innerWidth >= 1024)
    check()
    window.addEventListener('resize', check)
    return () => window.removeEventListener('resize', check)
  }, [])

  useEffect(() => {
    supabase.auth.getSession().then(async ({ data }) => {
      if (!data.session) { router.push('/login'); return }
      setUser(data.session.user)

      // SEC lot 4 — données privées lues via mon_profil() (sa propre ligne uniquement)
      const { data: prof } = await supabase
        .rpc('mon_profil')
        .select('role, charte_acceptee, points_total, points_utilisateur, points_organisateur, niveau, nom, photo_url, date_naissance, anniversaire_public, genre, anniversaire_visibilite, langue_preference, referral_code, parrain_id, consent_analytics, consent_newsletter, consent_alertes, consent_push, suppression_demandee_at, notif_nouveaux_evenements, notif_commentaires, notif_corrections, notif_organisation, notif_scan_publie, notif_evenement_modifie')
        .single()
      // roles_actifs optionnel — requiert migration DB
      const { data: raRow, error: raErr } = await supabase
        .from('profiles').select('roles_actifs').eq('id', data.session.user.id).single()

      // FEAT-ENQUETEUR-LIAISON-COMPTE-1 — tentative de liaison automatique (idempotent,
      // best-effort) avant de charger les données enquêteur, pour rattraper une candidature
      // validée après création de compte sans que la liaison ait eu lieu au signup/login.
      try {
        const liaisonRes = await fetch('/api/enqueteur/lier-compte', {
          headers: { Authorization: `Bearer ${data.session.access_token}` },
        })
        const liaison = await liaisonRes.json()
        setCandidatureStatut(liaison.statutCandidature ?? null)
      } catch { /* non bloquant */ }

      // Supporteurs Fondateurs : relie le compte à son soutien (même e-mail) et lit son palier
      try {
        const supRes = await fetch('/api/supporter/lier', {
          headers: { Authorization: `Bearer ${data.session.access_token}` },
        })
        const sup = await supRes.json()
        setPalierSupporteur(estPalierSupporteur(sup.palier) ? sup.palier : null)
      } catch { /* non bloquant */ }

      // Partenaires invités (MokiliEvent…) : lien vers leur espace, sans retarder la page
      void fetch('/api/partenaire/acces', { headers: { Authorization: `Bearer ${data.session.access_token}` } })
        .then(r => r.json()).then((r: { espace?: boolean }) => setEspacePartenaire(r.espace === true)).catch(() => { /* non bloquant */ })

      const { data: enqRow } = await supabase
        .from('enqueteurs')
        .select('fiches_cycle, objectif_fiches, fiches_total')
        .eq('user_id', data.session.user.id)
        .eq('statut', 'actif')
        .maybeSingle()
      setEnqueteurData(enqRow ? { ficheCycle: enqRow.fiches_cycle, objectifFiches: enqRow.objectif_fiches, ficheTotal: enqRow.fiches_total } : null)

      // Points depuis DB uniquement — le recalcul depuis transactions appartient aux routes API (service role)
      const pointsReel = prof?.points_total || 0
      const niveauReel = calculerNiveau(pointsReel)
      setPointsReel(pointsReel)

      // Rang global depuis /api/classement (source de vérité transactions_points)
      const classementRes = await fetch('/api/classement')
      const classementJson = classementRes.ok ? await classementRes.json() : { membres: [] }
      const membres = classementJson.membres || []
      const posIdx = membres.findIndex((m: { id: string }) => m.id === data.session.user.id)
      setRangGlobal(posIdx !== -1 ? posIdx + 1 : membres.length + 1)
      // Écart avec le rang juste au-dessus (onglet Badges)
      const rangMoi = posIdx !== -1 ? posIdx : membres.filter((m: { points_total: number }) => m.points_total > pointsReel).length
      const devant = rangMoi > 0 ? membres[rangMoi - 1] as { points_total: number } | undefined : undefined
      setEcartRang(devant ? { points: Math.max(1, devant.points_total - pointsReel + 1), rang: rangMoi } : null)

      setProfile({
        ...prof,
        roles_actifs:  raErr ? null : (raRow?.roles_actifs ?? null),
        points_total:  pointsReel,
        niveau:        niveauReel,
      })
      identifyUser(data.session.user.id, prof?.consent_analytics ?? true, {
        role:         prof?.role,
        niveau:       niveauReel,
        points_total: pointsReel,
      })
      if (prof?.nom) setNomInput(prof.nom)
      if (prof?.photo_url) setPhotoUrl(prof.photo_url)
      if (prof?.date_naissance) setDateNaissance(prof.date_naissance)
      setAnniversairePublic(prof?.anniversaire_public ?? false)
      if (prof?.genre) setGenre(prof.genre)
      if (prof?.anniversaire_visibilite) setAnniversaireVisibilite(prof.anniversaire_visibilite)
      setConsentNewsletter(prof?.consent_newsletter ?? false)
      setSuppressionDemandeeAt(prof?.suppression_demandee_at ?? null)
      setConsentAlertes(prof?.consent_alertes ?? false)
      setConsentPush(prof?.consent_push ?? false)
      setNotifNouveauxEvenements(prof?.notif_nouveaux_evenements ?? true)
      setNotifCommentaires(prof?.notif_commentaires ?? true)
      setNotifCorrections(prof?.notif_corrections ?? true)
      setNotifOrganisation(prof?.notif_organisation ?? true)
      setNotifScanPublie(prof?.notif_scan_publie ?? true)
      setNotifEvenementModifie(prof?.notif_evenement_modifie ?? true)
      // Écran Réglages : un nouvel appareil reprend l'apparence gardée dans le profil (colonne facultative)
      if (!localStorage.getItem(CLE_APPARENCE)) {
        supabase.from('profiles').select('preferences_apparence').eq('id', data.session.user.id).maybeSingle()
          .then(({ data: pa, error }) => { if (!error && pa?.preferences_apparence) enregistrerApparence(nettoyerApparence(pa.preferences_apparence)) })
      }

      const { data: evs } = await supabase
        .from('evenements')
        .select('*')
        .eq('user_id', data.session.user.id)
        .order('created_at', { ascending: false })
        .limit(2000)
      setEvenements(evs || [])

      void villesOuvertesDe(supabase, data.session.user.id).then(v => {
        setVillesOuvertes(v)
        if (v.length && new URLSearchParams(window.location.search).get('badge') === 'premier_en_ville') setFeuilleVilles(true)
      })

      const { data: favs } = await supabase
        .from('favoris')
        .select('evenements(*)')
        .eq('user_id', data.session.user.id)
        .order('created_at', { ascending: false })
      setFavorisEvs(favs?.map((f: any) => f.evenements).filter(Boolean) || [])

      const { count: filleulsCount } = await supabase
        .from('profiles')
        .select('id', { count: 'exact', head: true })
        .eq('parrain_id', data.session.user.id)
      setNbFilleuls(filleulsCount || 0)

      const { data: txsRef } = await supabase
        .from('transactions_points')
        .select('points')
        .eq('user_id', data.session.user.id)
        .eq('type', 'referral')
      setPointsReferral((txsRef || []).reduce((s: number, t: { points: number }) => s + (t.points || 0), 0))

      setLoading(false)
    })
  }, [])

  // Rafraîchit la liste "Mes événements" au retour sur l'onglet — évite
  // d'afficher une version obsolète après une modification ailleurs dans l'app
  useEffect(() => {
    const rechargerMesEvenements = () => {
      if (!user?.id) return
      supabase
        .from('evenements')
        .select('*')
        .eq('user_id', user.id)
        .order('created_at', { ascending: false })
        .limit(2000)
        .then(({ data }) => setEvenements(data || []))
    }
    const onVisible = () => { if (document.visibilityState === 'visible') rechargerMesEvenements() }
    document.addEventListener('visibilitychange', onVisible)
    return () => document.removeEventListener('visibilitychange', onVisible)
  }, [user])

  const handleLogout = async () => {
    await supabase.auth.signOut()
    router.push('/')
  }

  const enregistrerNom = async (nom: string) => {
    if (!nom.trim() || !user) return
    await supabase.from('profiles').upsert({ id: user.id, nom: nom.trim(), updated_at: new Date().toISOString() })
    setProfile((p: any) => ({ ...p, nom: nom.trim() }))
    setNomInput(nom.trim())
  }

  const handleUploadPhoto = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (!file || !user) return
    if (file.size > 2 * 1024 * 1024) { alert('Photo max 2MB'); return }
    setUploadingPhoto(true)
    const ext = file.name.split('.').pop()
    const path = `avatars/${user.id}.${ext}`
    const { data: uploadData, error } = await supabase.storage.from('evenements').upload(path, file, { upsert: true })
    if (!error && uploadData) {
      const { data: urlData } = supabase.storage.from('evenements').getPublicUrl(path)
      const url = `${urlData.publicUrl}?v=${Date.now()}`
      await supabase.from('profiles').upsert({ id: user.id, photo_url: url, updated_at: new Date().toISOString() })
      setPhotoUrl(url)
    }
    setUploadingPhoto(false)
  }

  const handleSaveBirthday = async () => {
    if (!user) return
    setSavingBirthday(true)
    await supabase.from('profiles').update({
      date_naissance: dateNaissance || null,
      anniversaire_public: anniversairePublic,
      updated_at: new Date().toISOString(),
    }).eq('id', user.id)
    setSavingBirthday(false)
    setBirthdaySaved(true)
    setTimeout(() => setBirthdaySaved(false), 3000)
  }

  const handleDeleteAccount = async () => {
    if (deleteConfirmText !== 'SUPPRIMER' || !user) return
    setDeletingAccount(true)
    setDeleteError(null)
    try {
      const { data: sessionData } = await supabase.auth.getSession()
      const token = sessionData.session?.access_token
      if (!token) {
        setDeleteError(t.profil.modalSuppression.erreurSession)
        setDeletingAccount(false)
        return
      }
      const res = await fetch('/api/compte/supprimer', {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}` },
      })
      const json = await res.json()
      if (!res.ok) {
        if (json.error === 'SEUL_ADMIN_ORGANISATION') {
          setDeleteError(t.profil.modalSuppression.erreurSeulAdmin)
        } else {
          setDeleteError(t.profil.modalSuppression.erreurGenerale)
        }
        setDeletingAccount(false)
        return
      }
      if (json.mode === 'soft_delete') {
        setSuppressionDemandeeAt(new Date().toISOString())
        setDeleteConfirmText('')
      } else {
        await supabase.auth.signOut()
        router.push('/')
      }
    } catch (err) {
      setDeleteError(t.profil.modalSuppression.erreurGenerale)
      setDeletingAccount(false)
    }
  }

  const statutLabel = (statut: string) => {
    switch (statut) {
      case 'approuve': return { label: t.profil.evenements.statutApprouve, bg: 'color-mix(in srgb, var(--lb-accent, #C8431A) 15%, transparent)', color: 'var(--lb-accent, #C8431A)' }
      case 'hors_ligne': return { label: t.profil.evenements.statutHorsLigne, bg: 'rgba(100,100,100,0.15)', color: '#888' }
      case 'rejete': return { label: t.profil.evenements.statutRejete, bg: 'rgba(180,40,40,0.2)', color: '#e57373' }
      case 'en_attente': return { label: t.profil.evenements.statutEnAttente, bg: 'rgba(212,168,32,0.15)', color: '#D4A820' }
      default: return { label: statut, bg: 'rgba(26,20,16,0.06)', color: 'var(--lb-doux, #8C5A40)' }
    }
  }

  if (loading) return (
    <main style={{ minHeight: '100dvh', background: 'var(--lb-fond, #F7F2E8)' }} className="flex items-center justify-center">
      <p style={{ color: 'var(--lb-doux, #8C5A40)' }}>{t.profil.header.chargement}</p>
    </main>
  )

  const rolesActifs: string[] = profile?.roles_actifs?.length
    ? profile.roles_actifs
    : profile?.role ? [profile.role] : []

  const isAdmin = rolesActifs.includes('admin')
  // Même règle que la page visée : profiles.role seul ouvre Admin › Enquêteurs
  const accesEspaceEnqueteurs = estAdminEnquetes(profile?.role ?? null)
  const nbApprouves = evenements.filter(ev => ev.statut === 'approuve').length
  const nbEnAttente = evenements.filter(ev => ev.statut === 'en_attente').length
  const nbRejetes = evenements.filter(ev => ev.statut === 'rejete').length
  const nbTotal = evenements.length

  // Pays couverts
  const paysCouverts = new Set(evenements.filter(e => e.pays).map(e => e.pays)).size

  // Badges — calculés séparément par rôle de soumission
  const nbContrib = evenements.filter(e => e.soumis_en_tant_que === 'contributeur').length
  const nbOrga    = evenements.filter(e => e.soumis_en_tant_que === 'organisateur').length
  const badgeContribActuel = getBadgeActuel(nbContrib, BADGES_CONTRIBUTEUR)
  const badgesContributeurTraduits = BADGES_CONTRIBUTEUR.map(b => ({
    ...b,
    label: t.profil.badges.contributeur[b.id as keyof typeof t.profil.badges.contributeur]?.label ?? b.id,
    desc: t.profil.badges.contributeur[b.id as keyof typeof t.profil.badges.contributeur]?.desc,
  }))
  const badgesOrganisateurTraduits = BADGES_ORGANISATEUR.map(b => ({
    ...b,
    label: t.profil.badges.organisateur[b.id as keyof typeof t.profil.badges.organisateur]?.label ?? b.id,
    desc: t.profil.badges.organisateur[b.id as keyof typeof t.profil.badges.organisateur]?.desc,
  }))
  const hasPioneerScan = evenements.some((e: any) => e.source === 'scan_publie')
  const hasWikiBadge   = evenements.some((e: any) => e.source === 'wikimedia' && e.statut === 'approuve')

  const moisAnciennete = user?.created_at
    ? Math.floor((Date.now() - new Date(user.created_at).getTime()) / (1000 * 60 * 60 * 24 * 30.44))
    : 0

  const nomAffiche = profile?.nom || user?.email?.split('@')[0] || 'Utilisateur'
  // Badges obtenus pour l'Aperçu : les plus hauts d'abord (contributeur, organisateur, spéciaux) ; les deux derniers paliers de chaque grille en or
  const badgesApercu = [
    ...badgesContributeurTraduits.filter(b => nbContrib >= b.seuil).map((b, i, l) => ({ id: `c-${b.id}`, emoji: b.emoji, label: b.label, or: i >= l.length - 2, seuil: b.seuil })),
    ...badgesOrganisateurTraduits.filter(b => nbOrga >= b.seuil).map((b, i, l) => ({ id: `o-${b.id}`, emoji: b.emoji, label: b.label, or: i >= l.length - 2, seuil: b.seuil })),
  ].sort((a, b) => b.seuil - a.seuil).map(({ seuil: _s, ...b }) => b)
  if (hasPioneerScan) badgesApercu.unshift({ id: 'pioneer_scan', emoji: '📸', label: t.profil.badges.speciaux.pioneerScan.label, or: true })
  if (hasWikiBadge) badgesApercu.unshift({ id: 'contributeur_wikimedia', emoji: '🌐', label: t.profil.badges.speciaux.wikiContrib.label, or: false })
  if (villesOuvertes.length) badgesApercu.unshift({ id: 'premier_en_ville', emoji: '📍', label: t.profil.badges.speciaux.premierVille.label, or: true })
  // Prochain badge de contributeur pour l'Aperçu (libellé traduit, seuil précédent pour le pourcentage)
  const prochainDef = getProchainBadge(nbContrib, BADGES_CONTRIBUTEUR)
  const prochainBadgeApercu = prochainDef ? {
    label: badgesContributeurTraduits.find(b => b.id === prochainDef.id)?.label ?? prochainDef.label,
    seuil: prochainDef.seuil,
    seuilPrecedent: badgeContribActuel?.seuil ?? 0,
  } : null
  // En-tête (12 déc. 2026) : pastilles de rôle, 3 affichées puis « +N »
  const pastillesProfil: PastilleProfil[] = [
    ...(isAdmin ? [{ cle: 'admin', label: sansEmoji(t.profil.badgesRoles.admin), icone: 'admin' as const, couleur: '#9A7410', fond: 'rgba(212,168,32,0.15)' }] : []),
    ...(rolesActifs.includes('organisateur') || nbOrga > 0 ? [{ cle: 'organisateur', label: sansEmoji(t.profil.badgesRoles.organisateur), icone: 'trophee' as const, couleur: '#C8431A', fond: 'color-mix(in srgb, var(--lb-accent, #C8431A) 12%, transparent)' }] : []),
    ...(badgeContribActuel ? [{ cle: 'palier', label: t.profil.badges.contributeur[badgeContribActuel.id as keyof typeof t.profil.badges.contributeur]?.label ?? badgeContribActuel.id, icone: 'badge' as const, couleur: '#9A7410', fond: 'rgba(212,168,32,0.15)' }] : []),
    ...(rolesActifs.includes('contributeur_terrain') ? [{ cle: 'terrain', label: sansEmoji(t.profil.badgesRoles.contributeurTerrain), icone: 'lieu' as const, couleur: '#9A7410', fond: 'rgba(200,160,32,0.15)' }] : []),
    ...(rolesActifs.includes('contributeur') && !rolesActifs.includes('contributeur_terrain') && profile?.charte_acceptee ? [{ cle: 'engage', label: sansEmoji(t.profil.badgesRoles.engage), icone: 'palier' as const, couleur: '#9A7410', fond: 'rgba(212,168,32,0.15)' }] : []),
    ...(rolesActifs.includes('ambassadeur') ? [{ cle: 'ambassadeur', label: sansEmoji(t.profil.badgesRoles.ambassadeur), icone: 'nouveauMembre' as const, couleur: '#5C4A3E', fond: 'rgba(140,90,64,0.15)' }] : []),
    ...(palierSupporteur ? [{ cle: 'supporteur', label: `${t.profil.badgesRoles.supporteurFondateur} · ${NOM_PALIER[palierSupporteur]}`, icone: 'jaime' as const, couleur: '#C8431A', fond: 'color-mix(in srgb, var(--lb-accent, #C8431A) 12%, transparent)' }] : []),
    ...(enqueteurData ? [{ cle: 'enqueteur', label: sansEmoji(t.profil.badgesRoles.enqueteurTerrain), icone: 'cible' as const, couleur: 'var(--lb-brun, #8B4513)', fond: 'rgba(139,69,19,0.15)' }] : []),
  ]
  const recadrageTextes = {
    titre: t.organisation.v_recadrerTitre, glisser: t.organisation.v_recadrerGlisser, zoom: t.organisation.v_recadrerZoom,
    apercu: t.organisation.v_recadrerApercu, telephone: t.organisation.v_recadrerTelephone, ordinateur: t.organisation.v_recadrerOrdinateur,
    annuler: t.organisation.v_recadrerAnnuler, enregistrer: t.organisation.v_recadrerEnregistrer, erreur: t.organisation.v_recadrerErreur,
  }
  // Un chiffre de l'en-tête ouvre sa rubrique ; l'ancre éventuelle (abonnés, félicitations) est ensuite amenée à l'écran
  const allerRubrique = (r: RubriqueProfil, ancre?: string) => {
    choisirRubrique(r)
    // L'écran Réglages lit #social à l'ouverture : il s'ouvre sur Confidentialité, là où est le bloc social
    if (ancre === 'profil-social') { try { window.history.replaceState(null, '', `/profil?tab=${r}#social`) } catch { /* sans effet */ } }
    if (ancre) setTimeout(() => document.getElementById(ancre)?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 350)
  }
  const fournisseur = (user?.app_metadata?.provider as string | undefined) ?? 'email'
  // ── Écran Réglages (19 déc. 2026) : notifications et langue passent par la barre « Vérifier » ──
  const pn = t.profil.notifications
  const notifsReglages: NotifReglage[] = [
    { cle: 'newsletter', libelle: pn.newsletter, desc: pn.newsletterDesc },
    { cle: 'alertes', libelle: pn.alertes, desc: pn.alertesDesc },
    { cle: 'nouveaux_evenements', libelle: pn.nouveauxEvenements, desc: pn.nouveauxEvenementsDesc },
    { cle: 'commentaires', libelle: pn.commentaires, desc: pn.commentairesDesc },
    { cle: 'corrections', libelle: pn.corrections, desc: pn.correctionsDesc },
    { cle: 'organisation', libelle: pn.organisation, desc: pn.organisationDesc },
    { cle: 'scan_publie', libelle: pn.scanPublie, desc: pn.scanPublieDesc },
    { cle: 'evenement_modifie', libelle: pn.evenementModifie, desc: pn.evenementModifieDesc },
  ]
  const notifsBase: Record<string, boolean> = {
    newsletter: consentNewsletter, alertes: consentAlertes, nouveaux_evenements: notifNouveauxEvenements,
    commentaires: notifCommentaires, corrections: notifCorrections, organisation: notifOrganisation,
    scan_publie: notifScanPublie, evenement_modifie: notifEvenementModifie,
  }
  const colonnesNotifs: Record<string, { colonne: string; set: (v: boolean) => void }> = {
    newsletter: { colonne: 'consent_newsletter', set: setConsentNewsletter },
    alertes: { colonne: 'consent_alertes', set: setConsentAlertes },
    nouveaux_evenements: { colonne: 'notif_nouveaux_evenements', set: setNotifNouveauxEvenements },
    commentaires: { colonne: 'notif_commentaires', set: setNotifCommentaires },
    corrections: { colonne: 'notif_corrections', set: setNotifCorrections },
    organisation: { colonne: 'notif_organisation', set: setNotifOrganisation },
    scan_publie: { colonne: 'notif_scan_publie', set: setNotifScanPublie },
    evenement_modifie: { colonne: 'notif_evenement_modifie', set: setNotifEvenementModifie },
  }
  const enregistrerReglages = async (patch: PatchReglages): Promise<boolean> => {
    let ok = true
    if (patch.langue) await setLangue(patch.langue)
    if (user?.id && (patch.notifs || patch.apparence)) {
      const maj: Record<string, unknown> = { updated_at: new Date().toISOString() }
      Object.entries(patch.notifs ?? {}).forEach(([cle, v]) => { const c = colonnesNotifs[cle]; if (c) maj[c.colonne] = v })
      if (patch.notifs) {
        const { error } = await supabase.from('profiles').update(maj).eq('id', user.id)
        if (error) ok = false
      }
      // Apparence gardée aussi dans le profil (colonne facultative : sans elle, l'appareil la garde seul)
      if (patch.apparence) await supabase.from('profiles').update({ preferences_apparence: patch.apparence }).eq('id', user.id)
    }
    if (ok) Object.entries(patch.notifs ?? {}).forEach(([cle, v]) => colonnesNotifs[cle]?.set(v))
    return ok
  }

  const titreReglage = (icone: NomIconeSociale, texte: string, couleur = 'var(--lb-texte, #1A1410)') => (
    <span style={{ display: 'inline-flex', alignItems: 'center', gap: 8, color: couleur }}>
      <IconeSociale nom={icone} taille={18} style={{ color: couleur === 'var(--lb-texte, #1A1410)' ? 'var(--lb-accent, #C8431A)' : couleur }} />{texte}
    </span>
  )
  const initiales = nomAffiche.split(' ').map((n: string) => n[0]).join('').toUpperCase().slice(0, 2)

  return (
    <main style={{ minHeight: '100dvh', background: 'var(--lb-fond, #F7F2E8)', color: 'var(--lb-texte, #1A1410)' }}>
      {/* Même largeur que la vue liste des événements : pleine largeur, marges 32 px puis 48 px dès 1280 px */}
      <style>{CSS_PROFIL}</style>
      <div className="pf">
        {/* Rail (ordinateur), comme l'admin : icônes, déployé au survol */}
        <nav className="pf-rail" aria-label={t.profil.rubriques.menu}>
          <div className="pf-rail-moi">
            {photoUrl ? <img src={photoUrl} alt="" className="pf-av" /> : <span className="pf-av" aria-hidden="true">{initiales}</span>}
            <span className="pf-lb pf-nom">{nomAffiche}</span>
          </div>
          {RUBRIQUES_PROFIL.map(r => (
            <button key={r.id} type="button" className={`pf-it${onglet === r.id ? ' on' : ''}`} aria-current={onglet === r.id ? 'page' : undefined} aria-label={t.profil.rubriques[r.id]} onClick={() => choisirRubrique(r.id)}>
              <Icone nom={r.icone} taille={20} /><span className="pf-lb">{t.profil.rubriques[r.id]}</span>
            </button>
          ))}
          <div className="pf-rail-bas">
            <a href="/organisations#mes-organisations" className="pf-it" aria-label={t.profil.rubriques.organisations}><Icone nom="culture" taille={20} /><span className="pf-lb">{t.profil.rubriques.organisations}</span></a>
            {espacePartenaire && (
              <a href="/partenaire" className="pf-it" aria-label={t.partenaire.espace}><Icone nom="immeuble" taille={20} /><span className="pf-lb">{t.partenaire.espace}</span></a>
            )}
            {accesEspaceEnqueteurs && (
              <a href="/admin/enqueteurs/progression" className="pf-it" aria-label={t.admin.nav.rubriques.enqueteurs}><Icone nom="cible" taille={20} /><span className="pf-lb">{t.admin.nav.rubriques.enqueteurs}</span></a>
            )}
            {isAdmin && (
              <a href="/admin" className="pf-it" aria-label={sansEmoji(t.profil.header.admin)}><Icone nom="admin" taille={20} /><span className="pf-lb">{sansEmoji(t.profil.header.admin)}</span></a>
            )}
            <button type="button" className="pf-it" onClick={handleLogout} aria-label={t.profil.header.deconnexion}><Icone nom="deconnexion" taille={20} /><span className="pf-lb">{t.profil.header.deconnexion}</span></button>
          </div>
        </nav>

        <div className="pf-droite">
          {/* Barre du haut : ☰ sur mobile (tiroir comme Gmail), titre de la rubrique, cloche */}
          <header className="pf-haut">
            <button type="button" className="pf-menu" onClick={() => setTiroir(true)} aria-label={t.profil.rubriques.menu} aria-expanded={tiroir}>
              <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true"><path d="M4 6h16M4 12h16M4 18h16" /></svg>
            </button>
            <span className="pf-titre">{t.profil.rubriques[onglet]}</span>
            <NotifCloche userId={user?.id} />
            <button type="button" className="pf-deco" onClick={handleLogout} title={t.profil.header.deconnexion} aria-label={t.profil.header.deconnexion}><Icone nom="deconnexion" taille={18} /></button>
          </header>

          <div className="pf-contenu">
            {/* ── Aperçu (5 déc. 2026) ── */}
            {onglet === 'apercu' && (
              <>
                <ApercuProfil
                  t={t.profil.apercu}
                  statuts={t.organisation.gestion.statuts}
                  locale={langue === 'ht' ? 'fr' : langue}
                  nom={nomAffiche.split(' ')[0]}
                  publies={nbApprouves}
                  enAttente={nbEnAttente}
                  points={pointsReel ?? profile?.points_total ?? 0}
                  favoris={favorisEvs.length}
                  rang={rangGlobal}
                  nbContrib={nbContrib}
                  prochain={prochainBadgeApercu}
                  activites={evenements.slice(0, 3).map(e => ({ id: e.id, titre: e.titre, statut: e.statut }))}
                  badges={badgesApercu}
                  onVoirBadges={() => choisirRubrique('badges')}
                  entete={<>
            <EnteteProfil
              t={t.profil.entete}
              recadrage={recadrageTextes}
              locale={langue === 'ht' ? 'fr' : langue}
              userId={user?.id}
              nom={nomAffiche}
              nomEnregistre={profile?.nom ?? ''}
              photoUrl={photoUrl}
              envoiPhoto={uploadingPhoto}
              onPhoto={handleUploadPhoto}
              onNom={enregistrerNom}
              ville={villePrincipale(evenements.map(e => ({ ville: e.ville ?? null })))}
              inscritLe={user?.created_at ?? null}
              pastilles={pastillesProfil}
              nbPublies={nbApprouves}
              nbEnAttente={nbEnAttente}
              nbPays={paysCouverts}
              aContribue={nbTotal > 0}
              onRubrique={allerRubrique}
              coche={etatVerifie?.visible && etatVerifie.verifie ? t.social.verifie : null}
              medaille={palierSupporteur ? <MedailleSupporteur palier={palierSupporteur} titre={t.profil.badgesRoles.supporteurFondateur} /> : null}
            >
              {palierSupporteur && (
                <CarteSupporteur palier={palierSupporteur} titre={t.profil.badgesRoles.supporteurFondateur}
                  texte={t.profil.badgesRoles.supporteurAsoutenu} lien={t.profil.badgesRoles.supporteurVoirTous} />
              )}
              {(enqueteurData || candidatureStatut === 'en_attente' || candidatureStatut === 'valide') && (
                <div>
                  {enqueteurData && (
                    <div style={{ marginTop: 16, background: 'rgba(139,69,19,0.06)', borderRadius: 'calc(10px * var(--lb-rayon, 1))', padding: '12px 14px' }}>
                      <p style={{ color: 'var(--lb-brun, #8B4513)', fontSize: 'calc(12px * var(--lb-echelle, 1))', marginBottom: 6 }}>
                        {t.profil.enqueteur?.progressionCycle ?? 'Progression du cycle'} — {enqueteurData.ficheTotal} {t.profil.enqueteur?.fichesTotalLabel ?? 'fiches au total'}
                      </p>
                      <div style={{ background: 'rgba(26,20,16,0.06)', borderRadius: 999, height: 6, overflow: 'hidden' }}>
                        <div style={{
                          background: '#8B4513', height: '100%', borderRadius: 999,
                          width: `${Math.min(100, (enqueteurData.ficheCycle / enqueteurData.objectifFiches) * 100)}%`,
                          transition: 'width 0.5s ease'
                        }} />
                      </div>
                      <p style={{ color: 'var(--lb-doux, #8C5A40)', fontSize: 'calc(11px * var(--lb-echelle, 1))', marginTop: 6 }}>
                        {enqueteurData.ficheCycle} / {enqueteurData.objectifFiches}
                      </p>
                    </div>
                  )}
                  {enqueteurData && !editingObjectif && (
                    <button
                      onClick={() => { setNouvelObjectif(String(enqueteurData.objectifFiches)); setEditingObjectif(true) }}
                      style={{ marginTop: 8, background: 'none', border: 'none', color: 'var(--lb-brun, #8B4513)', fontSize: 'calc(11px * var(--lb-echelle, 1))', textDecoration: 'underline', cursor: 'pointer', padding: 0 }}
                    >
                      Modifier mon objectif
                    </button>
                  )}
                  {enqueteurData && editingObjectif && (
                    <div style={{ marginTop: 8, display: 'flex', gap: 8, alignItems: 'center' }}>
                      <input
                        type="number"
                        min={1}
                        value={nouvelObjectif}
                        onChange={e => setNouvelObjectif(e.target.value)}
                        style={{ width: 80, padding: '6px 10px', borderRadius: 'calc(6px * var(--lb-rayon, 1))', border: '1px solid var(--lb-bord, #E8E0D0)', fontSize: 'calc(13px * var(--lb-echelle, 1))' }}
                      />
                      <button onClick={sauvegarderObjectif} disabled={savingObjectif} style={{ background: 'var(--lb-accent, #C8431A)', color: 'white', border: 'none', borderRadius: 'calc(6px * var(--lb-rayon, 1))', padding: '6px 12px', fontSize: 'calc(12px * var(--lb-echelle, 1))', fontWeight: 'bold', cursor: savingObjectif ? 'not-allowed' : 'pointer' }}>
                        {savingObjectif ? '...' : 'Sauvegarder'}
                      </button>
                      <button onClick={() => setEditingObjectif(false)} style={{ background: 'none', border: 'none', color: 'var(--lb-doux, #8C5A40)', fontSize: 'calc(12px * var(--lb-echelle, 1))', cursor: 'pointer' }}>
                        Annuler
                      </button>
                    </div>
                  )}
                  {enqueteurData && (
                    <div style={{ display: 'flex', flexDirection: 'column', gap: 8, marginTop: 8 }}>
                      <a
                        href="https://lotbo.app/terrain"
                        target="_blank"
                        rel="noopener noreferrer"
                        style={{ display: 'inline-flex', alignItems: 'center', gap: 6, background: 'rgba(139,69,19,0.1)', color: 'var(--lb-brun, #8B4513)', border: '1px solid rgba(139,69,19,0.3)', borderRadius: 'calc(8px * var(--lb-rayon, 1))', padding: '8px 16px', fontSize: 'calc(13px * var(--lb-echelle, 1))', fontWeight: 'bold', textDecoration: 'none' }}
                      >
                        Remplir une fiche terrain →
                      </a>
                      <a
                        href="https://cwshefnimydmycttzish.supabase.co/storage/v1/object/public/guides-enqueteurs/guides/fr.pdf"
                        target="_blank"
                        rel="noopener noreferrer"
                        style={{ display: 'inline-flex', alignItems: 'center', gap: 6, background: 'rgba(139,69,19,0.1)', color: 'var(--lb-brun, #8B4513)', border: '1px solid rgba(139,69,19,0.3)', borderRadius: 'calc(8px * var(--lb-rayon, 1))', padding: '8px 16px', fontSize: 'calc(13px * var(--lb-echelle, 1))', fontWeight: 'bold', textDecoration: 'none' }}
                      >
                        Guide complet (PDF) →
                      </a>
                    </div>
                  )}
                  {/* FEAT-ENQUETEUR-LIAISON-COMPTE-1 — message candidature, uniquement si pas encore actif */}
                  {!enqueteurData && candidatureStatut === 'en_attente' && (
                    <div style={{ marginTop: 16, background: 'rgba(139,69,19,0.06)', borderRadius: 'calc(10px * var(--lb-rayon, 1))', padding: '12px 14px' }}>
                      <p style={{ color: 'var(--lb-brun, #8B4513)', fontSize: 'calc(12px * var(--lb-echelle, 1))' }}>
                        {t.profil.enqueteur?.candidatureEnAttente ?? "Ta candidature enquêteur est en cours d'examen."}
                      </p>
                    </div>
                  )}
                  {!enqueteurData && candidatureStatut === 'valide' && (
                    <div style={{ marginTop: 16, background: 'rgba(140,90,64,0.08)', borderRadius: 'calc(10px * var(--lb-rayon, 1))', padding: '12px 14px' }}>
                      <p style={{ color: 'var(--lb-doux, #5C4A3E)', fontSize: 'calc(12px * var(--lb-echelle, 1))' }}>
                        {t.profil.enqueteur?.candidatureValideeEnLiaison ?? 'Ta candidature est validée ! Reconnecte-toi pour activer ton badge.'}
                      </p>
                    </div>
                  )}
                </div>
              )}
            </EnteteProfil>

                  </>}
                />
              </>
            )}

            {/* ── Parrainage (5 déc. 2026) : lien, filleuls, statistiques ── */}
            {onglet === 'parrainage' && (
              <div className="pf-deux" style={{ marginTop: 0 }}>
                <div>
            {/* 🔗 Parrainage */}
            {profile?.referral_code && (
              <div style={{ background: 'var(--lb-surface, #FFFFFF)', border: '1px solid var(--lb-bord, #E8E0D0)', borderRadius: 'calc(16px * var(--lb-rayon, 1))', padding: 20, marginBottom: 24 }}>
                <h3 style={{ color: 'var(--lb-texte, #1A1410)', fontSize: 'calc(13px * var(--lb-echelle, 1))', fontWeight: 'bold', marginBottom: 12 }}>{titreReglage('lien', t.profil.parrainage.titre)}</h3>
                <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                  <div>
                    <label style={{ color: 'var(--lb-doux, #8C5A40)', fontSize: 'calc(12px * var(--lb-echelle, 1))', display: 'block', marginBottom: 4 }}>{t.profil.parrainage.tonLien}</label>
                    <div style={{ background: 'var(--lb-fond, #F7F2E8)', border: '1px solid var(--lb-bord, #E8E0D0)', borderRadius: 'calc(8px * var(--lb-rayon, 1))', padding: '8px 12px', fontSize: 'calc(12px * var(--lb-echelle, 1))', color: 'var(--lb-texte, #1A1410)', wordBreak: 'break-all' }}>
                      {`https://app.lotbo.app/login?mode=inscription&ref=${profile.referral_code}`}
                    </div>
                  </div>
                  <div style={{ display: 'flex', gap: 8 }}>
                    <button
                      onClick={async () => {
                        await navigator.clipboard.writeText(`https://app.lotbo.app/login?mode=inscription&ref=${profile.referral_code}`)
                        setLienCopie(true)
                        setTimeout(() => setLienCopie(false), 2000)
                      }}
                      style={{ flex: 1, background: lienCopie ? 'rgba(140,90,64,0.15)' : 'color-mix(in srgb, var(--lb-accent, #C8431A) 8%, transparent)', color: lienCopie ? 'var(--lb-doux, #5C4A3E)' : 'var(--lb-accent, #C8431A)', border: `1px solid ${lienCopie ? 'rgba(140,90,64,0.3)' : 'color-mix(in srgb, var(--lb-accent, #C8431A) 25%, transparent)'}`, borderRadius: 'calc(8px * var(--lb-rayon, 1))', padding: '8px', fontSize: 'calc(12px * var(--lb-echelle, 1))', fontWeight: 'bold', cursor: 'pointer' }}
                    >
                      {lienCopie ? t.profil.parrainage.copie : t.profil.parrainage.copierLien}
                    </button>
                    <a
                      href={`https://wa.me/?text=${encodeURIComponent(t.profil.parrainage.messageWhatsApp + ' https://app.lotbo.app/login?mode=inscription&ref=' + profile.referral_code)}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      style={{ flex: 1, display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 6, background: 'rgba(37,211,102,0.1)', color: '#25D366', border: '1px solid rgba(37,211,102,0.3)', borderRadius: 'calc(8px * var(--lb-rayon, 1))', padding: '8px', fontSize: 'calc(12px * var(--lb-echelle, 1))', fontWeight: 'bold', textDecoration: 'none' }}
                    >
                      {t.profil.parrainage.whatsapp}
                    </a>
                  </div>
                  <div style={{ display: 'flex', gap: 8, marginTop: 4 }}>
                    <div style={{ flex: 1, background: 'color-mix(in srgb, var(--lb-accent, #C8431A) 6%, transparent)', borderRadius: 'calc(8px * var(--lb-rayon, 1))', padding: '10px', textAlign: 'center' }}>
                      <p style={{ fontSize: 'calc(18px * var(--lb-echelle, 1))', fontWeight: 'bold', color: 'var(--lb-accent, #C8431A)' }}>{nbFilleuls}</p>
                      <p style={{ fontSize: 'calc(11px * var(--lb-echelle, 1))', color: 'var(--lb-doux, #8C5A40)', marginTop: 2 }}>{nbFilleuls > 1 ? t.profil.parrainage.personnesInscrites : t.profil.parrainage.personneInscrite} {nbFilleuls > 1 ? t.profil.parrainage.inscrites : t.profil.parrainage.inscrite}</p>
                    </div>
                    <div style={{ flex: 1, background: 'rgba(212,168,32,0.06)', borderRadius: 'calc(8px * var(--lb-rayon, 1))', padding: '10px', textAlign: 'center' }}>
                      <p style={{ fontSize: 'calc(18px * var(--lb-echelle, 1))', fontWeight: 'bold', color: '#D4A820' }}>{pointsReferral}</p>
                      <p style={{ fontSize: 'calc(11px * var(--lb-echelle, 1))', color: 'var(--lb-doux, #8C5A40)', marginTop: 2 }}>{t.profil.parrainage.ptsParrainage}</p>
                    </div>
                  </div>
                </div>
              </div>
            )}
                </div>
                <div>
                  {user?.id && <ParrainageFilleuls userId={user.id} t={t.profil.parrainagePage} locale={langue === 'ht' ? 'fr' : langue} />}
                </div>
              </div>
            )}



            {/* ── Onglet Événements ── */}
            {onglet === 'evenements' && (
              <>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 }}>
                  <h2 style={{ fontSize: 'calc(16px * var(--lb-echelle, 1))', fontWeight: 'bold', color: 'var(--lb-texte, #1A1410)' }}>{t.profil.evenements.titre}</h2>
                  <a href="/ajouter" style={{ background: 'var(--lb-accent, #C8431A)', color: '#F7F2E8', padding: '8px 16px', borderRadius: 999, fontSize: 'calc(13px * var(--lb-echelle, 1))', fontWeight: 'bold', textDecoration: 'none' }}>{t.profil.evenements.ajouter}</a>
                </div>

                {evenements.length === 0 ? (
                  <div style={{ background: 'var(--lb-surface, #FFFFFF)', border: '1px solid var(--lb-bord, #E8E0D0)', borderRadius: 'calc(16px * var(--lb-rayon, 1))', padding: 48, textAlign: 'center' }}>
                    <p style={{ color: 'var(--lb-doux, #8C5A40)', marginBottom: 20, fontSize: 'calc(14px * var(--lb-echelle, 1))' }}>{t.profil.evenements.videTitre}</p>
                    <a href="/ajouter" style={{ background: 'var(--lb-accent, #C8431A)', color: '#F7F2E8', padding: '12px 24px', borderRadius: 999, fontSize: 'calc(14px * var(--lb-echelle, 1))', fontWeight: 'bold', textDecoration: 'none' }}>
                      {t.profil.evenements.videBouton}
                    </a>
                  </div>
                ) : (() => {
                  const te = t.profil.liste
                  const aujourdhui = new Date().toISOString().slice(0, 10)
                  const dateEv = (ev: EvMien) => String(ev.date_debut || ev.date || '').slice(0, 10)
                  const q = rechercheEv.trim().toLowerCase()
                  let liste = (evenements as EvMien[]).filter((ev: EvMien) =>
                    (statutEv === 'tous' || ev.statut === statutEv) &&
                    (!q || `${ev.titre || ''} ${ev.lieu || ''} ${ev.ville || ''}`.toLowerCase().includes(q)))
                  if (triEv === 'anciens') liste = [...liste].sort((a: EvMien, b: EvMien) => String(a.created_at).localeCompare(String(b.created_at)))
                  if (triEv === 'aVenir') liste = liste.filter((ev: EvMien) => dateEv(ev) >= aujourdhui).sort((a: EvMien, b: EvMien) => dateEv(a).localeCompare(dateEv(b)))
                  if (triEv === 'passes') liste = liste.filter((ev: EvMien) => dateEv(ev) < aujourdhui).sort((a: EvMien, b: EvMien) => dateEv(b).localeCompare(dateEv(a)))
                  const total = liste.length
                  const nbPages = Math.max(1, Math.ceil(total / parPage))
                  const page = Math.min(pageEv, nbPages - 1)
                  const tranche = liste.slice(page * parPage, page * parPage + parPage)
                  const loc = langue === 'ht' ? 'fr-FR' : ({ fr: 'fr-FR', en: 'en-GB', es: 'es-ES', pt: 'pt-BR' } as Record<string, string>)[langue] || 'fr-FR'
                  const dateCourte = (d: string) => {
                    const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(d)
                    if (!m) return d
                    return new Intl.DateTimeFormat(loc, { weekday: 'short', day: 'numeric', month: 'short', year: m[1] === aujourdhui.slice(0, 4) ? undefined : 'numeric' })
                      .format(new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3])))
                  }
                  const fleche = (c: string) => `url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='12' height='12' viewBox='0 0 24 24' fill='none' stroke='${encodeURIComponent(c)}' stroke-width='2.4' stroke-linecap='round' stroke-linejoin='round'%3E%3Cpath d='M6 9l6 6l6-6'/%3E%3C/svg%3E")`
                  const selStyle: React.CSSProperties = { appearance: 'none', WebkitAppearance: 'none', background: `var(--lb-surface, #FFFFFF) ${fleche('#8C5A40')} no-repeat right 14px center`, border: '1px solid var(--lb-bord, #E0D5C4)', borderRadius: 999, padding: '7px 36px 7px 14px', fontSize: 'calc(12px * var(--lb-echelle, 1))', color: 'var(--lb-doux, #5C4A3E)', cursor: 'pointer', maxWidth: '100%' }
                  const pbStyle = (actif: boolean): React.CSSProperties => ({ background: 'var(--lb-surface, #FFFFFF)', border: '1px solid var(--lb-bord, #E0D5C4)', borderRadius: 999, padding: '7px 13px', fontSize: 'calc(12px * var(--lb-echelle, 1))', color: actif ? 'var(--lb-doux, #5C4A3E)' : '#C9B79F', cursor: actif ? 'pointer' : 'default' })
                  return (
                    <>
                      <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', alignItems: 'center', marginBottom: 6 }}>
                        <select value={triEv} onChange={e => { setTriEv(e.target.value as typeof triEv); setPageEv(0) }} aria-label={te.tri} style={{ ...selStyle, background: `#1A1410 ${fleche('var(--lb-fond, #F7F2E8)')} no-repeat right 14px center`, color: '#F7F2E8', borderColor: '#1A1410' }}>
                          <option value="recents">{te.recents}</option>
                          <option value="anciens">{te.anciens}</option>
                          <option value="aVenir">{te.aVenir}</option>
                          <option value="passes">{te.passes}</option>
                        </select>
                        <select value={statutEv} onChange={e => { setStatutEv(e.target.value as typeof statutEv); setPageEv(0) }} aria-label={te.statut} style={selStyle}>
                          <option value="tous">{te.tousStatuts}</option>
                          <option value="approuve">{t.profil.evenements.statutApprouve}</option>
                          <option value="en_attente">{t.profil.evenements.statutEnAttente}</option>
                          <option value="rejete">{t.profil.evenements.statutRejete}</option>
                          <option value="hors_ligne">{t.profil.evenements.statutHorsLigne}</option>
                          <option value="brouillon">{t.organisation.gestion.brouillons}</option>
                        </select>
                        <label style={{ flex: '1 1 160px', display: 'flex', alignItems: 'center', gap: 6, background: 'var(--lb-surface, #FFFFFF)', border: '1px solid var(--lb-bord, #E0D5C4)', borderRadius: 999, padding: '6px 12px', color: 'var(--lb-doux, #8C5A40)' }}>
                          <Icone nom="recherche" taille={15} />
                          <input value={rechercheEv} onChange={e => { setRechercheEv(e.target.value); setPageEv(0) }} placeholder={te.recherche}
                            style={{ border: 'none', outline: 'none', background: 'transparent', fontSize: 'calc(12px * var(--lb-echelle, 1))', color: 'var(--lb-texte, #1A1410)', minWidth: 0, flex: 1 }} />
                        </label>
                        <select value={parPage} onChange={e => { setParPage(Number(e.target.value)); setPageEv(0) }} aria-label={te.parPage} style={selStyle}>
                          {[20, 30, 50, 100].map(n => <option key={n} value={n}>{te.nParPage.replace('{n}', String(n))}</option>)}
                        </select>
                      </div>

                      {statutEv === 'brouillon' ? (
                        <BrouillonsPersonnels />
                      ) : tranche.length === 0 ? (
                        <p style={{ color: 'var(--lb-doux, #8C5A40)', fontSize: 'calc(13px * var(--lb-echelle, 1))', padding: '24px 0', textAlign: 'center' }}>{te.aucun}</p>
                      ) : (
                        <div className="pf-liste">
                          {tranche.map((ev: EvMien) => {
                            const s = statutLabel(ev.statut)
                            return (
                              <a key={ev.id} href={'/evenement/' + ev.id} style={{ display: 'flex', gap: 12, alignItems: 'center', padding: '10px 0', borderBottom: '1px solid var(--lb-bord, #EFE7DA)', textDecoration: 'none' }}>
                                <img src={getEventImage(ev.image_url, ev.categorie)} alt="" loading="lazy"
                                  style={{ width: isDesktop ? 56 : 52, height: isDesktop ? 56 : 52, objectFit: 'cover', borderRadius: 'calc(10px * var(--lb-rayon, 1))', flexShrink: 0,
                                    objectPosition: ev.image_url ? `${ev.image_focus_x ?? 50}% ${ev.image_focus_y ?? 50}%` : undefined }}
                                  onError={(e) => { if (ev.image_url) { (e.target as HTMLImageElement).src = getEventImage(null, ev.categorie) } }} />
                                <div style={{ flex: 1, minWidth: 0 }}>
                                  <p style={{ fontWeight: 'bold', fontSize: 'calc(14px * var(--lb-echelle, 1))', color: 'var(--lb-texte, #1A1410)', margin: 0, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{ev.titre}</p>
                                  <p style={{ color: 'var(--lb-doux, #8C5A40)', fontSize: 'calc(12px * var(--lb-echelle, 1))', margin: '2px 0 0', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                                    {ev.lieu}{dateEv(ev) ? ` · ${dateCourte(dateEv(ev))}` : ''}
                                  </p>
                                  {!isDesktop && (
                                    <div style={{ display: 'flex', gap: 5, marginTop: 4 }}>
                                      <span style={{ background: s.bg, color: s.color, padding: '1px 7px', borderRadius: 999, fontSize: 'calc(10px * var(--lb-echelle, 1))' }}>{s.label}</span>
                                      {ev.soumis_en_tant_que === 'contributeur' && <span style={{ background: 'var(--lb-puce, #FAF0D2)', color: 'var(--lb-doux, #7A5A0A)', padding: '1px 7px', borderRadius: 999, fontSize: 'calc(10px * var(--lb-echelle, 1))' }}>{t.profil.evenements.repere.replace(/^[^\p{L}]+/u, '')}</span>}
                                    </div>
                                  )}
                                </div>
                                {isDesktop && (
                                  <div style={{ display: 'flex', gap: 5, flexShrink: 0 }}>
                                    {ev.categorie && <span style={{ background: 'var(--lb-puce, #FBE7DE)', color: 'var(--lb-doux, #8C3A18)', padding: '2px 8px', borderRadius: 999, fontSize: 'calc(11px * var(--lb-echelle, 1))' }}>{ev.categorie}</span>}
                                    <span style={{ background: s.bg, color: s.color, padding: '2px 8px', borderRadius: 999, fontSize: 'calc(11px * var(--lb-echelle, 1))' }}>{s.label}</span>
                                    {ev.soumis_en_tant_que === 'contributeur' && <span style={{ background: 'var(--lb-puce, #FAF0D2)', color: 'var(--lb-doux, #7A5A0A)', padding: '2px 8px', borderRadius: 999, fontSize: 'calc(11px * var(--lb-echelle, 1))' }}>{t.profil.evenements.repere.replace(/^[^\p{L}]+/u, '')}</span>}
                                  </div>
                                )}
                              </a>
                            )
                          })}
                        </div>
                      )}

                      {total > parPage && (
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: 12, fontSize: 'calc(12px * var(--lb-echelle, 1))', color: 'var(--lb-doux, #8C5A40)' }}>
                          <button type="button" disabled={page === 0} onClick={() => setPageEv(page - 1)} style={pbStyle(page > 0)}>← {isDesktop ? te.precedents : ''}</button>
                          <span><b style={{ color: 'var(--lb-texte, #1A1410)' }}>{page * parPage + 1}–{Math.min(total, page * parPage + parPage)}</b> {te.sur} {total.toLocaleString('fr-FR').replace(/\u202f/g, '\u00a0')}</span>
                          <button type="button" disabled={page >= nbPages - 1} onClick={() => setPageEv(page + 1)} style={pbStyle(page < nbPages - 1)}>{isDesktop ? te.suivants : ''} →</button>
                        </div>
                      )}
                    </>
                  )
                })()}
              </>
            )}

            {/* ── Onglet Badges & Stats ── */}
            {onglet === 'badges' && (() => {
              const tv = t.profil.badges.vitrine
              const nbF = (n: number) => n.toLocaleString(langue === 'en' ? 'en-GB' : langue === 'es' ? 'es-ES' : langue === 'pt' ? 'pt-BR' : 'fr-FR')
              const acc = (n: number, f: string[]) => `${n > 1 ? f[1] : f[0]}`
              const chiffres: { icone: NomIcone3D; val: number; label: string }[] = [
                { icone: 'calendrier', val: nbTotal, label: acc(nbTotal, tv.sCrees) },
                { icone: 'etoile', val: nbApprouves, label: acc(nbApprouves, tv.sApprouves) },
                { icone: 'scan', val: nbContrib, label: acc(nbContrib, tv.sContrib) },
                { icone: 'lieu', val: paysCouverts, label: acc(paysCouverts, tv.sPays) },
              ]
              const estContrib = ongletBadges === 'contributeur'
              const listeBadges = estContrib ? badgesContributeurTraduits : badgesOrganisateurTraduits
              const nbBadges = estContrib ? nbContrib : nbApprouves
              const nbObtenus = listeBadges.filter(b => nbBadges >= b.seuil).length
              const LIB_PALIERS: Record<number, string> = { 1: tv.p1, 3: tv.p3, 6: tv.p6, 12: tv.p12, 24: tv.p24, 60: tv.p60 }
              const idxAtteint = PALIERS_ANCIENNETE.filter(p => moisAnciennete >= p.mois).length - 1
              const suivant = PALIERS_ANCIENNETE[idxAtteint + 1] ?? null
              const precedentMois = idxAtteint >= 0 ? PALIERS_ANCIENNETE[idxAtteint].mois : 0
              const avance = suivant ? (idxAtteint + Math.min(1, (moisAnciennete - precedentMois) / (suivant.mois - precedentMois))) / (PALIERS_ANCIENNETE.length - 1) : 1
              const titreCarte: React.CSSProperties = { color: 'var(--lb-texte, #1A1410)', fontSize: 'calc(15px * var(--lb-echelle, 1))', fontWeight: 'bold', margin: 0 }
              return (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
                <style>{`.pb-haut{display:grid;grid-template-columns:1fr;gap:12px}@media (min-width:900px){.pb-haut{grid-template-columns:minmax(0,1fr) minmax(0,1fr)}}.pb-bas{display:grid;grid-template-columns:1fr;gap:16px}@media (min-width:900px){.pb-bas{grid-template-columns:minmax(0,1fr) minmax(0,1.3fr)}}`}</style>

                <div className="pb-haut">
                  {/* Mon classement */}
                  <a href="/classement" className="l-carte-celeb" style={{ display: 'flex', gap: 14, alignItems: 'center', padding: 16, textDecoration: 'none' }}>
                    <Icone3D nom="trophee" taille={54} />
                    <div style={{ flex: 1, minWidth: 0 }}>
                      <p style={{ margin: 0, fontSize: 'calc(11px * var(--lb-echelle, 1))', letterSpacing: '.06em', opacity: 0.85, textTransform: 'uppercase' }}>{tv.monClassement}</p>
                      <p style={{ margin: '2px 0', fontSize: 'calc(26px * var(--lb-echelle, 1))', fontWeight: 'bold', lineHeight: 1.1 }}>
                        {rangGlobal !== null ? `n° ${nbF(rangGlobal)}` : '—'} <span style={{ fontSize: 'calc(14px * var(--lb-echelle, 1))', fontWeight: 400, opacity: 0.85 }}>· {nbF(pointsReel ?? profile?.points_total ?? 0)} pts</span>
                      </p>
                      <p style={{ margin: 0, fontSize: 'calc(12px * var(--lb-echelle, 1))', opacity: 0.9 }}>
                        {rangGlobal === 1 ? tv.enTete : ecartRang ? tv.plusQue.replace('{n}', nbF(ecartRang.points)).replace('{r}', nbF(ecartRang.rang)) : ''}
                      </p>
                    </div>
                    <span style={{ background: 'var(--lb-fond, #F7F2E8)', color: 'var(--lb-accent, #C8431A)', borderRadius: 999, padding: '7px 12px', fontSize: 'calc(12px * var(--lb-echelle, 1))', fontWeight: 'bold', flex: 'none' }}>{tv.voir} →</span>
                  </a>
                  {/* Chiffres */}
                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
                    {chiffres.map(c => (
                      <div key={c.icone} className="l-carte" style={{ padding: '10px 12px', display: 'flex', gap: 10, alignItems: 'center' }}>
                        <Icone3D nom={c.icone} taille={32} />
                        <div style={{ minWidth: 0 }}>
                          <p style={{ margin: 0, fontSize: 'calc(20px * var(--lb-echelle, 1))', fontWeight: 'bold', color: 'var(--lb-texte, #1A1410)', lineHeight: 1.1 }}>{nbF(c.val)}</p>
                          <p style={{ margin: 0, fontSize: 'calc(12px * var(--lb-echelle, 1))', color: 'var(--lb-doux, #8C5A40)' }}>{c.label}</p>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>

                {/* Collection */}
                <div className="l-carte" style={{ padding: 16 }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 12, flexWrap: 'wrap', marginBottom: 14 }}>
                    <p style={titreCarte}>{tv.collection} <span style={{ color: 'var(--lb-doux, #8C5A40)', fontWeight: 400, fontSize: 'calc(13px * var(--lb-echelle, 1))' }}>· {tv.obtenus.replace('{n}', String(nbObtenus)).replace('{total}', String(listeBadges.length))}</span></p>
                    <div role="tablist" style={{ display: 'flex', gap: 6, marginLeft: 'auto' }}>
                      {(['contributeur', 'organisateur'] as const).map(o => (
                        <button key={o} type="button" role="tab" aria-selected={ongletBadges === o} onClick={() => setOngletBadges(o)}
                          className={ongletBadges === o ? 'l-pastille on' : 'l-pastille'} style={{ paddingLeft: 13 }}>
                          {o === 'contributeur' ? tv.ongletContrib : tv.ongletOrga}
                        </button>
                      ))}
                    </div>
                  </div>
                  <CollectionBadges
                    badges={listeBadges}
                    nb={nbBadges}
                    labelProchain={t.profil.badges.prochainBadge}
                    texteRestant={estContrib
                      ? (n) => n > 1 ? t.profil.badges.encoreContributionsPluriel.replace('{n}', String(n)) : t.profil.badges.encoreContributions.replace('{n}', String(n))
                      : (n) => n > 1 ? t.profil.badges.encoreEvenementsPluriel.replace('{n}', String(n)) : t.profil.badges.encoreEvenements.replace('{n}', String(n))}
                    onChoisir={(b) => setBadgeSelectionne({ id: b.id, emoji: b.emoji, label: b.label, desc: b.desc ?? '' })}
                    textes={{ aide: tv.aideCollection, tousObtenus: tv.tousObtenus }}
                  />
                </div>

                <div className="pb-bas">
                  {/* Badges spéciaux */}
                  {(hasPioneerScan || hasWikiBadge || villesOuvertes.length > 0) && (
                    <div className="l-carte" style={{ padding: 16 }}>
                      <p style={{ ...titreCarte, marginBottom: 12 }}>{t.profil.badges.titreSpeciaux}</p>
                      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 14 }}>
                        {villesOuvertes.length > 0 && (
                          <button type="button" onClick={() => setFeuilleVilles(true)} title={t.profil.badges.speciaux.premierVille.desc}
                            style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 5, width: 96, background: 'none', border: 'none', padding: 0, cursor: 'pointer', font: 'inherit' }}>
                            <MedailleVillesOuvertes nb={villesOuvertes.length} />
                            <span style={{ fontSize: 'calc(12px * var(--lb-echelle, 1))', fontWeight: 'bold', color: 'var(--lb-texte, #1A1410)', textAlign: 'center', lineHeight: 1.25 }}>
                              {t.profil.badges.speciaux.premierVille.label} · {villesOuvertes.length > 1
                                ? t.profil.badges.speciaux.premierVille.villes.replace('{n}', String(villesOuvertes.length))
                                : t.profil.badges.speciaux.premierVille.ville1}
                            </span>
                          </button>
                        )}
                        {[
                          hasPioneerScan && { id: 'pioneer_scan', emoji: '📸', label: t.profil.badges.speciaux.pioneerScan.label, desc: t.profil.badges.speciaux.pioneerScan.desc, fond: 'radial-gradient(circle at 30% 25%,#FFF3C4,#E9C85A 50%,#B8901C)' },
                          hasWikiBadge && { id: 'contributeur_wikimedia', emoji: '🌐', label: t.profil.badges.speciaux.wikiContrib.label, desc: t.profil.badges.speciaux.wikiContrib.desc, fond: 'radial-gradient(circle at 30% 25%,#F3E9DF,#B89A84 50%,#8C5A40)' },
                        ].filter((b): b is { id: string; emoji: string; label: string; desc: string; fond: string } => !!b).map(b => (
                          <button key={b.id} type="button" onClick={() => setBadgeSelectionne({ id: b.id, emoji: b.emoji, label: b.label, desc: b.desc })} title={b.desc}
                            style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 5, width: 96, background: 'none', border: 'none', padding: 0, cursor: 'pointer', font: 'inherit' }}>
                            <span style={{ width: 62, height: 62, borderRadius: '50%', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 'calc(28px * var(--lb-echelle, 1))', background: b.fond, boxShadow: 'inset 0 2px 0 rgba(255,255,255,.5), 0 6px 14px rgba(26,20,16,.2)' }}>{b.emoji}</span>
                            <span style={{ fontSize: 'calc(12px * var(--lb-echelle, 1))', fontWeight: 'bold', color: 'var(--lb-texte, #1A1410)', textAlign: 'center', lineHeight: 1.25 }}>{b.label}</span>
                          </button>
                        ))}
                      </div>
                    </div>
                  )}

                  {/* Ancienneté */}
                  <div className="l-carte" style={{ padding: 16, gridColumn: hasPioneerScan || hasWikiBadge || villesOuvertes.length > 0 ? undefined : '1 / -1' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 14 }}>
                      <Icone3D nom="gateau" taille={30} />
                      <p style={titreCarte}>{tv.ancienneteTitre.replace('{n}', String(moisAnciennete))}</p>
                    </div>
                    <div style={{ position: 'relative', margin: '0 10px', height: 46 }}>
                      <div style={{ position: 'absolute', left: 0, right: 0, top: 9, height: 4, borderRadius: 'calc(4px * var(--lb-rayon, 1))', background: 'var(--lb-puce, #EADCCB)' }} />
                      <div style={{ position: 'absolute', left: 0, width: `${Math.max(0, avance) * 100}%`, top: 9, height: 4, borderRadius: 'calc(4px * var(--lb-rayon, 1))', background: 'linear-gradient(90deg,#E8865F,var(--lb-accent, #C8431A))' }} />
                      {PALIERS_ANCIENNETE.map((pl, i) => {
                        const ok = moisAnciennete >= pl.mois
                        return (
                          <span key={pl.id} style={{ position: 'absolute', left: `${(i / (PALIERS_ANCIENNETE.length - 1)) * 100}%`, transform: 'translateX(-50%)', top: 0, textAlign: 'center', fontSize: 'calc(11px * var(--lb-echelle, 1))', color: ok ? 'var(--lb-texte, #1A1410)' : '#8C7A6A', fontWeight: ok ? 700 : 400, whiteSpace: 'nowrap' }}>
                            <i style={{ display: 'block', width: 22, height: 22, borderRadius: '50%', margin: '0 auto 3px', background: ok ? 'var(--lb-accent, #C8431A)' : 'var(--lb-puce, #EADCCB)', border: '3px solid var(--lb-bord, #F7F2E8)', boxSizing: 'border-box', boxShadow: ok ? '0 2px 6px color-mix(in srgb, var(--lb-accent, #C8431A) 35%, transparent)' : 'none' }} />
                            {LIB_PALIERS[pl.mois]}
                          </span>
                        )
                      })}
                    </div>
                    <p style={{ fontSize: 'calc(13px * var(--lb-echelle, 1))', color: 'var(--lb-doux, #5C4A3E)', margin: '10px 0 0' }}>
                      {suivant
                        ? `${(suivant.mois - moisAnciennete <= 1 ? tv.prochainPalier1 : tv.prochainPalier).replace('{palier}', LIB_PALIERS[suivant.mois]).replace('{n}', String(suivant.mois - moisAnciennete))} ${tv.anniv}`
                        : tv.tousPaliers}
                    </p>
                  </div>
                </div>
              </div>
              )
            })()}

            {/* ── Onglet Favoris ── */}
            {/* ── Onglet Paramètres ── */}
            {onglet === 'parametres' && (
              <EcranReglages
                t={t.reglages as TexteReglages}
                tAppareil={t.profil.reglagesAppareil}
                langue={langue}
                notifs={notifsReglages}
                notifsBase={notifsBase}
                enregistrerServeur={enregistrerReglages}
                pages={{
                  compte: (
                    <div className="pf-reglages">
            {/* 🎂 Anniversaire */}
            <div style={{ background: 'var(--lb-surface, #FFFFFF)', border: '1px solid var(--lb-bord, #E8E0D0)', borderRadius: 'calc(16px * var(--lb-rayon, 1))', padding: 20, marginBottom: 24 }}>
              <h3 style={{ color: 'var(--lb-texte, #1A1410)', fontSize: 'calc(13px * var(--lb-echelle, 1))', fontWeight: 'bold', marginBottom: 12 }}>{titreReglage('gateau', t.anniversaire.titre)}</h3>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                <div>
                  <label style={{ color: 'var(--lb-doux, #8C5A40)', fontSize: 'calc(12px * var(--lb-echelle, 1))', display: 'block', marginBottom: 4 }}>{t.anniversaire.date_naissance}</label>
                  <input
                    type="date"
                    value={dateNaissance}
                    onChange={e => setDateNaissance(e.target.value)}
                    style={{ width: '100%', background: 'var(--lb-surface, #FFFFFF)', border: '1px solid var(--lb-bord, #E8E0D0)', borderRadius: 'calc(8px * var(--lb-rayon, 1))', padding: '8px 12px', color: 'var(--lb-texte, #1A1410)', fontSize: 'calc(14px * var(--lb-echelle, 1))', outline: 'none', boxSizing: 'border-box' }}
                  />
                </div>
                <label style={{ display: 'flex', alignItems: 'center', gap: 8, cursor: 'pointer' }}>
                  <input
                    type="checkbox"
                    checked={anniversairePublic}
                    onChange={e => setAnniversairePublic(e.target.checked)}
                    style={{ accentColor: '#C8431A', width: 16, height: 16, flexShrink: 0 }}
                  />
                  <span style={{ color: 'var(--lb-doux, #8C5A40)', fontSize: 'calc(12px * var(--lb-echelle, 1))' }}>{t.anniversaire.anniversaire_public}</span>
                </label>
                <button
                  onClick={handleSaveBirthday}
                  disabled={savingBirthday}
                  style={{ background: 'var(--lb-accent, #C8431A)', color: 'white', border: 'none', borderRadius: 'calc(8px * var(--lb-rayon, 1))', padding: '8px 16px', fontSize: 'calc(13px * var(--lb-echelle, 1))', fontWeight: 'bold', cursor: 'pointer', opacity: savingBirthday ? 0.7 : 1 }}
                >
                  {savingBirthday ? t.anniversaire.enregistrement : t.anniversaire.enregistrer}
                </button>
                {birthdaySaved && (
                  <p style={{ color: 'var(--lb-doux, #5C4A3E)', fontSize: 'calc(12px * var(--lb-echelle, 1))', fontWeight: 'bold', marginTop: 6 }}>
                    {t.anniversaire.dateEnregistree}
                  </p>
                )}
              </div>
            </div>
                {/* Infos perso */}
                <div style={{ background: 'var(--lb-surface, #FFFFFF)', borderRadius: 'calc(16px * var(--lb-rayon, 1))', padding: 20, border: '1px solid var(--lb-bord, #E8E0D0)' }}>
                  <h3 style={{ fontSize: 'calc(14px * var(--lb-echelle, 1))', fontWeight: 'bold', color: 'var(--lb-texte, #1A1410)', marginBottom: 16 }}>{titreReglage('utilisateur', t.profil.parametres.compteTitre)}</h3>
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
                    <div>
                      <label style={{ fontSize: 'calc(12px * var(--lb-echelle, 1))', color: 'var(--lb-doux, #8C5A40)', display: 'block', marginBottom: 4 }}>{t.profil.parametres.nomAffiche}</label>
                      <input value={nomInput} onChange={e => setNomInput(e.target.value)}
                        style={{ width: '100%', background: 'var(--lb-fond, #F7F2E8)', border: '1px solid var(--lb-bord, #E8E0D0)', borderRadius: 'calc(10px * var(--lb-rayon, 1))', padding: '10px 14px', fontSize: 'calc(14px * var(--lb-echelle, 1))', color: 'var(--lb-texte, #1A1410)', outline: 'none' }} />
                    </div>
                    {/* Coche « compte vérifié » (12 déc. 2026) : construite, réservée au futur plan payant. « Bientôt disponible » en attendant. */}
                    {(() => {
                      const pv = t.profil.parametres
                      const obtenu = !!(etatVerifie?.visible && etatVerifie.verifie)
                      return (
                        <div style={{ display: 'flex', gap: 10, alignItems: 'flex-start', border: '1px solid var(--lb-bord, #EFE6D8)', borderRadius: 'calc(12px * var(--lb-rayon, 1))', padding: '11px 12px', background: obtenu ? 'var(--lb-puce, #FBF1E6)' : 'var(--lb-surface, #fff)' }}>
                          <span style={{ filter: obtenu ? 'none' : 'grayscale(1)', opacity: obtenu ? 1 : 0.5, display: 'inline-flex', marginTop: 1 }}>
                            <CocheVerifie libelle={pv.verifieTitre} taille={20} />
                          </span>
                          <div style={{ flex: 1, minWidth: 0 }}>
                            <p style={{ margin: 0, display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap', fontSize: 'calc(13px * var(--lb-echelle, 1))', fontWeight: 700, color: 'var(--lb-texte, #1A1410)' }}>
                              {pv.verifieTitre}
                              {!obtenu && !etatVerifie?.active && (
                                <span style={{ fontSize: 'calc(10px * var(--lb-echelle, 1))', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '.04em', background: 'var(--lb-puce, #EFE6D6)', color: 'var(--lb-doux, #8C5A40)', borderRadius: 999, padding: '2px 8px' }}>{pv.verifieBientot}</span>
                              )}
                            </p>
                            <p style={{ margin: '3px 0 0', fontSize: 'calc(12px * var(--lb-echelle, 1))', lineHeight: 1.45, color: 'var(--lb-doux, #5C4A3E)' }}>
                              {obtenu ? pv.verifieObtenu : etatVerifie?.active ? pv.verifieEquipe : pv.verifieTexte}
                            </p>
                          </div>
                        </div>
                      )
                    })()}
                    <button onClick={async () => {
                      if (!user?.id || !nomInput.trim()) return
                      await supabase.from('profiles').update({ nom: nomInput.trim(), updated_at: new Date().toISOString() }).eq('id', user.id)
                    }} style={{ background: 'var(--lb-accent, #C8431A)', color: 'white', border: 'none', borderRadius: 'calc(10px * var(--lb-rayon, 1))', padding: '10px', fontSize: 'calc(13px * var(--lb-echelle, 1))', fontWeight: 'bold', cursor: 'pointer' }}>
                      {t.profil.parametres.enregistrerNom}
                    </button>
                  </div>
                </div>
                {/* Préférences */}
                <div style={{ background: 'var(--lb-surface, #FFFFFF)', borderRadius: 'calc(16px * var(--lb-rayon, 1))', padding: 20, border: '1px solid var(--lb-bord, #E8E0D0)' }}>
                  <h3 style={{ fontSize: 'calc(14px * var(--lb-echelle, 1))', fontWeight: 'bold', color: 'var(--lb-texte, #1A1410)', marginBottom: 16 }}>{titreReglage('reglages', t.profil.parametres.preferencesTitre)}</h3>
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>

                    {/* Genre */}
                    <div>
                      <label style={{ fontSize: 'calc(12px * var(--lb-echelle, 1))', color: 'var(--lb-doux, #8C5A40)', display: 'block', marginBottom: 8 }}>{t.profil.parametres.genre}</label>
                      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
                        {[
                          { val: 'masculin', label: t.profil.parametres.genreMasculin },
                          { val: 'feminin', label: t.profil.parametres.genreFeminin },
                          { val: 'neutre', label: t.profil.parametres.genreNeutre },
                          { val: 'non_precise', label: t.profil.parametres.genreNonPrecise },
                        ].map(g => (
                          <button key={g.val} onClick={() => setGenre(g.val)}
                            style={{ padding: '7px 14px', borderRadius: 999, fontSize: 'calc(13px * var(--lb-echelle, 1))', border: 'none', cursor: 'pointer', background: genre === g.val ? 'var(--lb-accent, #C8431A)' : 'var(--lb-puce, #F0EBE3)', color: genre === g.val ? 'white' : 'var(--lb-doux, #8C5A40)', fontWeight: genre === g.val ? 'bold' : 'normal' }}>
                            {g.label}
                          </button>
                        ))}
                      </div>
                    </div>

                    {/* Visibilité anniversaire */}
                    <div>
                      <label style={{ fontSize: 'calc(12px * var(--lb-echelle, 1))', color: 'var(--lb-doux, #8C5A40)', display: 'block', marginBottom: 8 }}>{t.profil.parametres.afficherAnniversaire}</label>
                      <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                        {[
                          { val: 'mois', label: 'Mois uniquement (15 mai)' },
                          { val: 'annee', label: 'Année uniquement (1990)' },
                          { val: 'complet', label: 'Date complète (15 mai 1990)' },
                        ].map(v => (
                          <button key={v.val} onClick={() => setAnniversaireVisibilite(v.val)}
                            style={{ padding: '7px 14px', borderRadius: 999, fontSize: 'calc(12px * var(--lb-echelle, 1))', border: 'none', cursor: 'pointer', background: anniversaireVisibilite === v.val ? 'var(--lb-accent, #C8431A)' : 'var(--lb-puce, #F0EBE3)', color: anniversaireVisibilite === v.val ? 'white' : 'var(--lb-doux, #8C5A40)' }}>
                            {v.val === 'mois' ? t.profil.parametres.moisUniquement : v.val === 'annee' ? t.profil.parametres.anneeUniquement : t.profil.parametres.dateComplete}
                          </button>
                        ))}
                      </div>
                    </div>

                    {/* Bouton sauvegarder */}
                    <button onClick={async () => {
                      if (!user?.id) return
                      setSavingParams(true)
                      await supabase.from('profiles').update({
                        genre,
                        anniversaire_visibilite: anniversaireVisibilite,
                        updated_at: new Date().toISOString(),
                      }).eq('id', user.id)
                      setSavingParams(false)
                      setParamsSaved(true)
                      setTimeout(() => setParamsSaved(false), 3000)
                    }} disabled={savingParams}
                      style={{ background: 'var(--lb-accent, #C8431A)', color: 'white', border: 'none', borderRadius: 'calc(10px * var(--lb-rayon, 1))', padding: '12px', fontSize: 'calc(14px * var(--lb-echelle, 1))', fontWeight: 'bold', cursor: 'pointer' }}>
                      {savingParams ? t.anniversaire.enregistrement : t.profil.parametres.enregistrerPreferences}
                    </button>
                    {paramsSaved && <p style={{ color: 'var(--lb-doux, #5C4A3E)', fontSize: 'calc(12px * var(--lb-echelle, 1))', fontWeight: 'bold', textAlign: 'center' }}>{t.profil.parametres.preferencesEnregistrees}</p>}
                  </div>
                </div>
                {/* Soutenir LOTBO (13 déc. 2026) : seulement dans un navigateur, jamais dans les apps des boutiques */}
                <CarteSoutenir variante="profil" langue={langue} t={t.soutien} />
                    </div>
                  ),
                  securite: (
                    <div className="pf-reglages">
                      <div style={{ background: 'var(--lb-surface, #FFFFFF)', borderRadius: 'calc(16px * var(--lb-rayon, 1))', padding: 20, border: '1px solid var(--lb-bord, #E8E0D0)' }}>
                        <h3 style={{ fontSize: 'calc(14px * var(--lb-echelle, 1))', fontWeight: 'bold', color: 'var(--lb-texte, #1A1410)', marginBottom: 16 }}>{titreReglage('cadenas', t.reglages.connexionTitre)}</h3>
                    {/* E-mail (retiré de l'en-tête le 12 déc. 2026), mot de passe et mode de connexion */}
                    <div style={{ border: '1px solid var(--lb-bord, #EFE6D8)', borderRadius: 'calc(12px * var(--lb-rayon, 1))', overflow: 'hidden' }}>
                      {[
                        { cle: 'email', icone: 'mail' as const, label: t.profil.parametres.email, valeur: <span style={{ fontWeight: 700 }}>{user?.email?.replace(/(.{2}).*(@.*)/, '$1•••$2')}</span> },
                        ...(fournisseur === 'email' ? [{ cle: 'mdp', icone: 'cle' as const, label: t.profil.parametres.motDePasse, valeur: <a href="/mot-de-passe-oublie" style={{ color: 'var(--lb-accent, #C8431A)', fontWeight: 700, textDecoration: 'none' }}>{t.profil.parametres.modifierMdp}</a> }] : []),
                        { cle: 'connexion', icone: 'cadenas' as const, label: t.profil.parametres.connexion, valeur: <span style={{ fontWeight: 700 }}>{fournisseur === 'email' ? t.profil.parametres.connexionEmail : fournisseur.charAt(0).toUpperCase() + fournisseur.slice(1)}</span> },
                      ].map((l, i) => (
                        <div key={l.cle} style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '11px 12px', borderTop: i ? '1px solid var(--lb-bord, #EFE6D8)' : 'none', fontSize: 'calc(13px * var(--lb-echelle, 1))', color: 'var(--lb-texte, #1A1410)' }}>
                          <IconeSociale nom={l.icone} taille={16} style={{ color: 'var(--lb-doux, #8C5A40)' }} />
                          <span style={{ color: 'var(--lb-doux, #8C5A40)', flex: 1 }}>{l.label}</span>
                          <span style={{ minWidth: 0, overflowWrap: 'anywhere', textAlign: 'right' }}>{l.valeur}</span>
                        </div>
                      ))}
                    </div>
                    <p style={{ fontSize: 'calc(11px * var(--lb-echelle, 1))', color: 'var(--lb-doux, #8C5A40)', marginTop: -4 }}>{t.profil.parametres.emailNonModifiable}</p>
                      </div>
                {suppressionDemandeeAt && (
                  <div style={{ background: 'rgba(180,40,40,0.08)', border: '1px solid rgba(180,40,40,0.3)', borderRadius: 'calc(16px * var(--lb-rayon, 1))', padding: 20 }}>
                    <h3 style={{ fontSize: 'calc(14px * var(--lb-echelle, 1))', fontWeight: 'bold', color: 'var(--lb-erreur, #b42828)', marginBottom: 8 }}>
                      {titreReglage('horloge', t.profil.parametres.suppressionEnCours, '#b42828')}
                    </h3>
                    <p style={{ fontSize: 'calc(13px * var(--lb-echelle, 1))', color: 'var(--lb-doux, #8C5A40)', lineHeight: 1.6, marginBottom: 16 }}>
                      Votre demande de suppression a été enregistrée le{' '}
                      {new Date(suppressionDemandeeAt).toLocaleDateString('fr-FR')}.
                      Votre compte sera définitivement supprimé le{' '}
                      {new Date(new Date(suppressionDemandeeAt).getTime() + 30 * 24 * 60 * 60 * 1000).toLocaleDateString('fr-FR')}.
                    </p>
                    <button
                      onClick={async () => {
                        setAnnulantSuppression(true)
                        const { data: { session } } = await supabase.auth.getSession()
                        const res = await fetch('/api/compte/annuler-suppression', {
                          method: 'POST',
                          headers: { Authorization: `Bearer ${session?.access_token}` },
                        })
                        if (res.ok) setSuppressionDemandeeAt(null)
                        setAnnulantSuppression(false)
                      }}
                      disabled={annulantSuppression}
                      style={{ background: 'var(--lb-surface, #FFFFFF)', border: '1px solid #b42828', color: 'var(--lb-erreur, #b42828)', borderRadius: 'calc(10px * var(--lb-rayon, 1))', padding: '10px 16px', fontSize: 'calc(13px * var(--lb-echelle, 1))', fontWeight: 'bold', cursor: 'pointer' }}
                    >
                      {annulantSuppression ? 'Annulation...' : '↩ Annuler la suppression'}
                    </button>
                  </div>
                )}
                {/* ⚠️ Zone de danger */}
                <div style={{ background: 'var(--lb-surface, #FFFFFF)', borderRadius: 'calc(16px * var(--lb-rayon, 1))', padding: 20, border: '1px solid rgba(180,40,40,0.3)' }}>
                  <h3 style={{ fontSize: 'calc(14px * var(--lb-echelle, 1))', fontWeight: 'bold', color: 'var(--lb-erreur, #b42828)', marginBottom: 8 }}>{titreReglage('alerte', t.profil.parametres.zoneDanger, '#b42828')}</h3>
                  <p style={{ fontSize: 'calc(13px * var(--lb-echelle, 1))', color: 'var(--lb-doux, #8C5A40)', marginBottom: 16 }}>
                    {t.profil.parametres.zoneDangerTexte}
                  </p>
                  <button
                    onClick={() => { setShowDeleteModal(true); setDeleteConfirmText(''); setDeleteError(null) }}
                    style={{ background: 'rgba(180,40,40,0.1)', color: 'var(--lb-erreur, #b42828)', border: '1px solid rgba(180,40,40,0.3)', borderRadius: 'calc(10px * var(--lb-rayon, 1))', padding: '10px 16px', fontSize: 'calc(13px * var(--lb-echelle, 1))', fontWeight: 'bold', cursor: 'pointer' }}
                  >
                    {t.profil.parametres.supprimerCompte}
                  </button>
                </div>
                    </div>
                  ),
                  confidentialite: (
                    <div className="pf-reglages">
                {/* Confidentialité */}
                <div style={{ background: 'var(--lb-surface, #FFFFFF)', borderRadius: 'calc(16px * var(--lb-rayon, 1))', padding: 20, border: '1px solid var(--lb-bord, #E8E0D0)' }}>
                  <h3 style={{ fontSize: 'calc(14px * var(--lb-echelle, 1))', fontWeight: 'bold', color: 'var(--lb-texte, #1A1410)', marginBottom: 4 }}>{titreReglage('cadenas', t.profil.parametres.confidentialiteTitre)}</h3>
                  <p style={{ fontSize: 'calc(12px * var(--lb-echelle, 1))', color: 'var(--lb-doux, #8C5A40)', marginBottom: 16, lineHeight: 1.5 }}>
                    Contrôle ce que les autres membres peuvent voir de ton profil.
                  </p>
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
                    <label style={{ display: 'flex', alignItems: 'flex-start', gap: 10, cursor: 'pointer' }}>
                      <input
                        type="checkbox"
                        checked={profile?.anniversaire_public ?? false}
                        onChange={async e => {
                          if (!user?.id) return
                          await supabase.from('profiles').update({ anniversaire_public: e.target.checked, updated_at: new Date().toISOString() }).eq('id', user.id)
                          setProfile((p: any) => p ? { ...p, anniversaire_public: e.target.checked } : p)
                        }}
                        style={{ marginTop: 2, accentColor: '#C8431A', width: 16, height: 16, flexShrink: 0 }}
                      />
                      <span style={{ fontSize: 'calc(13px * var(--lb-echelle, 1))', color: 'var(--lb-texte, #1A1410)', lineHeight: 1.5 }}>
                        Afficher mon anniversaire sur mon profil public
                      </span>
                    </label>
                    <LienGererCookies variante="carte" />
                  </div>
                </div>
                {/* N° 16 : abonnés, félicitations et confidentialité sociale (interrupteur « social_leger ») */}
                <div id="profil-social" style={{ scrollMarginTop: 70 }}>
                <ProfilSocial t={t.social} locale={langue === 'ht' ? 'fr' : langue} userId={user?.id}
                  recadrage={{ titre: t.organisation.v_recadrerTitre, glisser: t.organisation.v_recadrerGlisser, zoom: t.organisation.v_recadrerZoom,
                    apercu: t.organisation.v_recadrerApercu, telephone: t.organisation.v_recadrerTelephone, ordinateur: t.organisation.v_recadrerOrdinateur,
                    annuler: t.organisation.v_recadrerAnnuler, enregistrer: t.organisation.v_recadrerEnregistrer, erreur: t.organisation.v_recadrerErreur }} />
                </div>
                    </div>
                  ),
                  notificationsSuite: (
                    <div style={{ background: 'var(--lb-surface, #FFFFFF)', borderRadius: 'calc(16px * var(--lb-rayon, 1))', padding: 20, border: '1px solid var(--lb-bord, #E8E0D0)' }}>
                      <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
                    <label style={{ display: 'flex', alignItems: 'flex-start', gap: 10, cursor: 'pointer' }}>
                      <input
                        type="checkbox"
                        checked={consentPush}
                        onChange={async e => {
                          const nouvelEtat = e.target.checked
                          setConsentPush(nouvelEtat)
                          if (user?.id) {
                            await supabase.from('profiles').update({ consent_push: nouvelEtat }).eq('id', user.id)
                          }
                          if (nouvelEtat) {
                            if (Notification.permission === 'granted') {
                              await activerPermission()
                            } else {
                              proposerPermission('Active les alertes pour ne rater aucun événement près de toi.')
                            }
                          }
                        }}
                        style={{ marginTop: 2, accentColor: '#C8431A', width: 16, height: 16, flexShrink: 0 }}
                      />
                      <div>
                        <p style={{ fontSize: 'calc(13px * var(--lb-echelle, 1))', color: 'var(--lb-texte, #1A1410)', fontWeight: 'bold', lineHeight: 1.4 }}>{t.profil.notifications.push}</p>
                        <p style={{ fontSize: 'calc(11px * var(--lb-echelle, 1))', color: 'var(--lb-doux, #8C5A40)', lineHeight: 1.4 }}>{t.profil.notifications.pushDesc}</p>
                      </div>
                    </label>

                    <div style={{ height: 1, background: 'var(--lb-puce, #F0E8DC)' }} />

                    <label style={{ display: 'flex', alignItems: 'flex-start', gap: 10, cursor: 'pointer' }}>
                      <input
                        type="checkbox"
                        checked={profile?.consent_analytics ?? true}
                        onChange={async e => {
                          if (!user?.id) return
                          await supabase.from('profiles').update({ consent_analytics: e.target.checked, updated_at: new Date().toISOString() }).eq('id', user.id)
                          setProfile((p: any) => p ? { ...p, consent_analytics: e.target.checked } : p)
                          if (!e.target.checked) {
                            const { resetAmplitudeUser } = await import('../../lib/amplitude')
                            resetAmplitudeUser()
                          }
                        }}
                        style={{ marginTop: 2, accentColor: '#C8431A', width: 16, height: 16, flexShrink: 0 }}
                      />
                      <div>
                        <p style={{ fontSize: 'calc(13px * var(--lb-echelle, 1))', color: 'var(--lb-texte, #1A1410)', fontWeight: 'bold', lineHeight: 1.4 }}>{t.profil.notifications.analyticsAnonymises}</p>
                        <p style={{ fontSize: 'calc(11px * var(--lb-echelle, 1))', color: 'var(--lb-doux, #8C5A40)', lineHeight: 1.4 }}>{t.profil.notifications.analyticsDesc}</p>
                      </div>
                    </label>
                      </div>
                    </div>
                  ),
                }}
              />
            )}

            {/* ── Onglet Favoris ── */}
            {onglet === 'favoris' && (
              <div>
                <h2 style={{ fontSize: 'calc(16px * var(--lb-echelle, 1))', fontWeight: 'bold', color: 'var(--lb-texte, #1A1410)', marginBottom: 16 }}>{t.profil.favoris.titre}</h2>
                {favorisEvs.length === 0 ? (
                  <div style={{ background: 'var(--lb-surface, #FFFFFF)', border: '1px solid var(--lb-bord, #E8E0D0)', borderRadius: 'calc(16px * var(--lb-rayon, 1))', padding: 48, textAlign: 'center' }}>
                    <p style={{ fontSize: 'calc(32px * var(--lb-echelle, 1))', marginBottom: 12 }}><Icone nom="favori" taille={32} /></p>
                    <p style={{ color: 'var(--lb-doux, #8C5A40)', fontSize: 'calc(14px * var(--lb-echelle, 1))' }}>{t.profil.favoris.vide}</p>
                    <a href="/" style={{ display: 'inline-block', marginTop: 20, background: 'var(--lb-accent, #C8431A)', color: 'white', borderRadius: 999, padding: '10px 24px', fontSize: 'calc(13px * var(--lb-echelle, 1))', fontWeight: 'bold', textDecoration: 'none' }}>{t.profil.favoris.explorer}</a>
                  </div>
                ) : (
                  <div className="pf-cartes">
                    {favorisEvs.map((ev: any) => (
                      <div key={ev.id} style={{ background: 'var(--lb-surface, #FFFFFF)', border: '1px solid var(--lb-bord, #E8E0D0)', borderRadius: 'calc(12px * var(--lb-rayon, 1))', padding: 14, display: 'flex', gap: 12, alignItems: 'flex-start' }}>
                        <img src={getEventImage(ev.image_url, ev.categorie)} alt={ev.titre} style={{ width: 60, height: 60, objectFit: 'cover', borderRadius: 'calc(8px * var(--lb-rayon, 1))', flexShrink: 0 }} onError={(e) => { if (ev.image_url) { (e.target as HTMLImageElement).style.display = 'none'; return; } const img = e.target as HTMLImageElement; const fb = getEventImage(null, ev.categorie); if (img.src !== fb) img.src = fb; else img.style.display = 'none' }} />
                        <div style={{ flex: 1, minWidth: 0 }}>
                          <p style={{ fontWeight: 'bold', fontSize: 'calc(14px * var(--lb-echelle, 1))', color: 'var(--lb-texte, #1A1410)', marginBottom: 3, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{ev.titre}</p>
                          <p style={{ color: 'var(--lb-doux, #8C5A40)', fontSize: 'calc(12px * var(--lb-echelle, 1))', marginBottom: 2 }}><Icone nom="lieu" taille={15} />{' '}{ev.lieu}</p>
                          <p style={{ color: 'var(--lb-doux, #8C5A40)', fontSize: 'calc(12px * var(--lb-echelle, 1))', marginBottom: 8 }}><Icone nom="date" taille={15} />{' '}{ev.date}</p>
                          <span style={{ background: 'color-mix(in srgb, var(--lb-accent, #C8431A) 15%, transparent)', color: 'var(--lb-accent, #C8431A)', padding: '2px 8px', borderRadius: 999, fontSize: 'calc(11px * var(--lb-echelle, 1))' }}>{ev.categorie}</span>
                        </div>
                        <a href={'/evenement/' + ev.id} style={{ color: 'var(--lb-doux, #8C5A40)', fontSize: 'calc(12px * var(--lb-echelle, 1))', textDecoration: 'none', flexShrink: 0, padding: '4px 8px' }}>{t.profil.evenements.voir}</a>
                      </div>
                    ))}
                  </div>
                )}
                {user?.id && <RechercheVilleSuivre userId={user.id} />}
              </div>
            )}
          </div>
        </div>

        <TiroirMobile ouvert={tiroir} onFermer={fermerTiroir} titre={t.profil.rubriques.menu}
          entete={<div className="pf-tm-moi">{photoUrl ? <img src={photoUrl} alt="" className="pf-av" /> : <span className="pf-av" aria-hidden="true">{initiales}</span>}<span className="pf-nom">{nomAffiche}</span></div>}>
          {RUBRIQUES_PROFIL.map(r => (
            <a key={r.id} href={`/profil?tab=${r.id}`} className={onglet === r.id ? 'on' : ''} aria-current={onglet === r.id ? 'page' : undefined}
              onClick={e => { e.preventDefault(); choisirRubrique(r.id); fermerTiroir() }}>
              <Icone nom={r.icone} taille={20} />{t.profil.rubriques[r.id]}
            </a>
          ))}
          <div className="tm-sep" />
          <a href="/organisations#mes-organisations" onClick={fermerTiroir}><Icone nom="culture" taille={20} />{t.profil.rubriques.organisations}</a>
          {espacePartenaire && <a href="/partenaire"><Icone nom="immeuble" taille={20} />{t.partenaire.espace}</a>}
          {accesEspaceEnqueteurs && <a href="/admin/enqueteurs/progression"><Icone nom="cible" taille={20} />{t.admin.nav.rubriques.enqueteurs}</a>}
          {isAdmin && <a href="/admin"><Icone nom="admin" taille={20} />{sansEmoji(t.profil.header.admin)}</a>}
        </TiroirMobile>
      </div>
      {feuilleVilles && villesOuvertes.length > 0 && (
        <FeuilleVillesOuvertes
          villes={villesOuvertes}
          textes={t.profil.badges.speciaux.premierVille}
          locale={{ fr: 'fr-FR', en: 'en-GB', es: 'es-ES', pt: 'pt-BR', ht: 'fr-HT' }[langue] ?? 'fr-FR'}
          onFermer={() => setFeuilleVilles(false)}
          onPartager={() => {
            const pv = t.profil.badges.speciaux.premierVille
            setFeuilleVilles(false)
            setBadgeSelectionne({ id: 'premier_en_ville', emoji: '📍', label: pv.label,
              desc: villesOuvertes.length > 1 ? pv.villes.replace('{n}', String(villesOuvertes.length)) : pv.ville1 })
          }}
        />
      )}
      {badgeSelectionne && (
        <CarteBadge
          badge={badgeSelectionne}
          nom={profile?.nom || nomAffiche}
          photoProfil={photoUrl}
          points={profile?.points_total || 0}
          onClose={() => setBadgeSelectionne(null)}
        />
      )}
      {showDeleteModal && (
        <div style={{ position: 'fixed', inset: 0, background: 'rgba(26,20,16,0.6)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 1000, padding: 16 }}>
          <div style={{ background: 'var(--lb-surface, #FFFFFF)', borderRadius: 'calc(16px * var(--lb-rayon, 1))', padding: 24, maxWidth: 420, width: '100%', boxSizing: 'border-box' }}>
            <h3 style={{ fontSize: 'calc(16px * var(--lb-echelle, 1))', fontWeight: 'bold', color: 'var(--lb-erreur, #b42828)', marginBottom: 12 }}>{t.profil.modalSuppression.titre}</h3>
            <p style={{ fontSize: 'calc(13px * var(--lb-echelle, 1))', color: 'var(--lb-doux, #8C5A40)', marginBottom: 16 }}>
              {t.profil.modalSuppression.texte}
            </p>
            <input
              value={deleteConfirmText}
              onChange={e => setDeleteConfirmText(e.target.value)}
              placeholder="SUPPRIMER"
              style={{ width: '100%', boxSizing: 'border-box', border: '1px solid var(--lb-bord, #E8E0D0)', borderRadius: 'calc(10px * var(--lb-rayon, 1))', padding: '10px 14px', fontSize: 'calc(14px * var(--lb-echelle, 1))', marginBottom: 12, outline: 'none' }}
            />
            {deleteError && <p style={{ color: 'var(--lb-erreur, #b42828)', fontSize: 'calc(12px * var(--lb-echelle, 1))', marginBottom: 12 }}>{deleteError}</p>}
            <div style={{ display: 'flex', gap: 10 }}>
              <button
                onClick={() => setShowDeleteModal(false)}
                disabled={deletingAccount}
                style={{ flex: 1, background: 'var(--lb-puce, #F0EBE3)', color: 'var(--lb-texte, #1A1410)', border: 'none', borderRadius: 'calc(10px * var(--lb-rayon, 1))', padding: '10px', fontSize: 'calc(13px * var(--lb-echelle, 1))', fontWeight: 'bold', cursor: 'pointer' }}
              >
                {t.profil.modalSuppression.annuler}
              </button>
              <button
                onClick={handleDeleteAccount}
                disabled={deleteConfirmText !== 'SUPPRIMER' || deletingAccount}
                style={{ flex: 1, background: deleteConfirmText === 'SUPPRIMER' ? '#b42828' : '#e0c0c0', color: 'white', border: 'none', borderRadius: 'calc(10px * var(--lb-rayon, 1))', padding: '10px', fontSize: 'calc(13px * var(--lb-echelle, 1))', fontWeight: 'bold', cursor: deleteConfirmText === 'SUPPRIMER' ? 'pointer' : 'not-allowed' }}
              >
                {deletingAccount ? t.profil.modalSuppression.suppression : t.profil.modalSuppression.confirmer}
              </button>
            </div>
          </div>
        </div>
      )}

      {modalOuvert && (
        <PrePermissionModal
          contexte={contexteModal}
          onActiver={async () => {
            const result = await activerPermission()
            if (result.statut !== 'accorde') setConsentPush(false)
          }}
          onPasMaintenant={() => {
            enregistrerRefusModal()
            setConsentPush(false)
          }}
        />
      )}
    </main>
  )
}
export default function Profil() {
  return <Suspense fallback={null}><ProfilInner /></Suspense>
}
