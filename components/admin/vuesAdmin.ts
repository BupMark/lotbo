// Espace admin — navigation à trois niveaux (Phase 2, 30 nov. 2026).
// Niveau 1 : rubriques (rail) · niveau 2 : vues de la rubrique (sous-menu) · niveau 3 : contenu.
// Chaque vue a son adresse : /admin/<rubrique>/<vue>.

import type { TextesAdmin } from '../../lib/textesAdmin'

export type OngletAdmin = 'accueil' | 'evenements' | 'signalements' | 'import' | 'utilisateurs' | 'reclamations'
  | 'reclamations_org' | 'candidatures' | 'propositions' | 'revision_geo' | 'organisations' | 'villes' | 'doublons' | 'scrapers' | 'parametres' | 'agent_deposer' | 'agent_file' | 'agent_taches' | 'audit_sources' | 'campagnes' | 'avis' | 'fonctionnalites' | 'comptabilite' | 'enq_progression' | 'enq_stats' | 'enq_fiches' | 'partenaires'
export type StatutVue = 'en_attente' | 'approuve' | 'en_cours' | 'archive' | 'rejete' | 'hors_ligne' | 'tous'
export type IconeRubrique = 'accueil' | 'date' | 'signaler' | 'equipe' | 'televerser' | 'culture' | 'lieu' | 'scan' | 'carte' | 'recu' | 'cible' | 'immeuble'
export type CleCompteur = 'enAttente' | 'approuves' | 'aVenir' | 'enCours' | 'archives' | 'horsLigne' | 'rejetes' | 'total' | 'revisionGeo' | 'propositions'
  | 'signalements' | 'reclamations' | 'reclamationsOrg' | 'membres' | 'candidatures' | 'fichesSansNom' | 'sources'
  | 'orgToutes' | 'orgVerifiees' | 'orgSansProprietaire' | 'orgSuspendues'
  | 'villesFiches' | 'villesSansFiche' | 'villesAVerifier' | 'doublons' | 'scrapersEchecs'
  | 'campagnesATraiter' | 'avisSignales' | 'agentPrets' | 'agentACompleter' | 'agentDoublons' | 'agentEchecs' | 'agentPublies' | 'agentEnCours' | 'agentATraiter' | 'agentATransferer' | 'agentScrapers' | 'agentVerifJuridique' | 'sourcesAFaire'

export interface VueAdmin {
  slug: string
  libelle: string
  onglet: OngletAdmin
  statut?: StatutVue
  filtre?: string          // filtre propre à la vue (ex. organisations vérifiées)
  groupe?: string          // intertitre affiché avant cette vue dans le sous-menu
  compteur?: CleCompteur
  pourEnqueteur?: boolean  // visible par le rôle admin_enqueteur
}

export interface RubriqueAdmin {
  id: string
  libelle: string
  libelleCourt: string     // barre du bas sur téléphone
  icone: IconeRubrique
  vues: VueAdmin[]
  pourEnqueteur?: boolean
  cachee?: boolean         // pas dans le rail (ex. Paramètres, ouvert depuis le profil)
  separee?: boolean        // isolée en bas du rail, sous un séparateur (ex. Agent de collecte)
  privee?: boolean         // visible par les seuls comptes autorisés (Comptabilité : le fondateur)
  compteurRail?: CleCompteur // pastille chiffrée sur l'entrée du rail
}

export const RUBRIQUES: RubriqueAdmin[] = [
  { id: '', libelle: 'Accueil', libelleCourt: 'Accueil', icone: 'accueil', vues: [], pourEnqueteur: true },
  {
    id: 'evenements', libelle: 'Événements', libelleCourt: 'Événements', icone: 'date', vues: [
      { slug: 'en-attente', libelle: 'En attente', onglet: 'evenements', statut: 'en_attente', compteur: 'enAttente' },
      { slug: 'approuves', libelle: 'À venir', onglet: 'evenements', statut: 'approuve', compteur: 'aVenir' },
      { slug: 'en-cours', libelle: 'En cours', onglet: 'evenements', statut: 'en_cours', compteur: 'enCours' },
      { slug: 'archives', libelle: 'Archivés', onglet: 'evenements', statut: 'archive', compteur: 'archives' },
      { slug: 'rejetes', libelle: 'Rejetés', onglet: 'evenements', statut: 'rejete', compteur: 'rejetes' },
      { slug: 'hors-ligne', libelle: 'Hors ligne', onglet: 'evenements', statut: 'hors_ligne', compteur: 'horsLigne' },
      { slug: 'tous', libelle: 'Tous', onglet: 'evenements', statut: 'tous', compteur: 'total' },
      { slug: 'revision-geo', libelle: 'Révision géo', onglet: 'revision_geo', groupe: 'Qualité', compteur: 'revisionGeo' },
      { slug: 'propositions', libelle: 'Propositions de modif.', onglet: 'propositions', compteur: 'propositions' },
      { slug: 'doublons', libelle: 'Doublons', onglet: 'doublons', compteur: 'doublons' },
    ],
  },
  {
    id: 'moderation', libelle: 'Modération', libelleCourt: 'Modération', icone: 'signaler', vues: [
      { slug: 'signalements', libelle: 'Signalements', onglet: 'signalements', compteur: 'signalements' },
      { slug: 'reclamations', libelle: "Réclamations d'événement", onglet: 'reclamations', compteur: 'reclamations' },
      { slug: 'reclamations-organisations', libelle: "Réclamations d'organisation", onglet: 'reclamations_org', compteur: 'reclamationsOrg' },
      { slug: 'avis', libelle: 'Avis', onglet: 'avis', compteur: 'avisSignales' },
    ],
  },
  {
    id: 'membres', libelle: 'Membres', libelleCourt: 'Membres', icone: 'equipe', vues: [
      { slug: 'utilisateurs', libelle: 'Utilisateurs', onglet: 'utilisateurs', compteur: 'membres' },
    ],
  },
  {
    // Programme enquêteurs terrain (22 déc. 2026) : ouvert à l'admin et à l'enquêteur admin
    id: 'enqueteurs', libelle: 'Enquêteurs', libelleCourt: 'Enquêteurs', icone: 'cible', pourEnqueteur: true, vues: [
      { slug: 'progression', libelle: 'Progression', onglet: 'enq_progression', pourEnqueteur: true },
      { slug: 'statistiques', libelle: 'Statistiques', onglet: 'enq_stats', pourEnqueteur: true },
      { slug: 'candidatures', libelle: 'Candidatures', onglet: 'candidatures', compteur: 'candidatures', pourEnqueteur: true },
      { slug: 'fiches-sans-nom', libelle: 'Fiches sans nom', onglet: 'enq_fiches', compteur: 'fichesSansNom', pourEnqueteur: true },
    ],
  },
  {
    id: 'organisations', libelle: 'Organisations', libelleCourt: 'Orgas', icone: 'culture', vues: [
      { slug: 'toutes', libelle: 'Toutes', onglet: 'organisations', filtre: 'toutes', compteur: 'orgToutes' },
      { slug: 'verifiees', libelle: 'Vérifiées', onglet: 'organisations', filtre: 'verifiees', compteur: 'orgVerifiees' },
      { slug: 'sans-proprietaire', libelle: 'Sans propriétaire', onglet: 'organisations', filtre: 'sans-proprietaire', compteur: 'orgSansProprietaire' },
      { slug: 'suspendues', libelle: 'Suspendues', onglet: 'organisations', filtre: 'suspendues', compteur: 'orgSuspendues' },
      { slug: 'reclamations', libelle: 'Réclamations', onglet: 'reclamations_org', groupe: 'Propriété', compteur: 'reclamationsOrg' },
    ],
  },
  {
    id: 'villes', libelle: 'Villes', libelleCourt: 'Villes', icone: 'lieu', vues: [
      { slug: 'fiches', libelle: 'Fiches', onglet: 'villes', filtre: 'fiches', compteur: 'villesFiches' },
      { slug: 'sans-fiche', libelle: 'Sans fiche', onglet: 'villes', filtre: 'sans-fiche', compteur: 'villesSansFiche' },
      { slug: 'a-verifier', libelle: 'À vérifier', onglet: 'villes', filtre: 'a-verifier', compteur: 'villesAVerifier' },
    ],
  },
  {
    // Campagnes visuelles d'Ansanm (n° 13, 7 déc. 2026)
    id: 'campagnes', libelle: 'Campagnes Ansanm', libelleCourt: 'Campagnes', icone: 'carte', compteurRail: 'campagnesATraiter', vues: [
      { slug: 'a-traiter', libelle: 'À traiter', onglet: 'campagnes', filtre: 'a-traiter', compteur: 'campagnesATraiter' },
      { slug: 'toutes', libelle: 'Toutes', onglet: 'campagnes', filtre: 'toutes' },
      { slug: 'en-cours', libelle: 'En cours', onglet: 'campagnes', filtre: 'en-cours' },
      { slug: 'programmees', libelle: 'Programmées', onglet: 'campagnes', filtre: 'programmees' },
      { slug: 'terminees', libelle: 'Terminées', onglet: 'campagnes', filtre: 'terminees' },
    ],
  },
  {
    id: 'import', libelle: 'Import et scrapers', libelleCourt: 'Import', icone: 'televerser', vues: [
      { slug: 'etat', libelle: 'État des scrapers', onglet: 'scrapers', compteur: 'scrapersEchecs' },
      { slug: 'sources', libelle: 'Sources et import', onglet: 'import', compteur: 'sources' },
      { slug: 'audit-sources', libelle: 'Audit des sources', onglet: 'audit_sources', compteur: 'sourcesAFaire' },
    ],
  },
  {
    // Plateformes partenaires (22 déc. 2026) : espaces, invitations et registre des retraits
    id: 'partenaires', libelle: 'Partenaires', libelleCourt: 'Partenaires', icone: 'immeuble', vues: [
      { slug: 'espaces', libelle: 'Espaces et retraits', onglet: 'partenaires' },
    ],
  },
  {
    // Comptabilité privée du fondateur (22 déc. 2026) : accès vérifié par la base (comptabilite_autorisee)
    id: 'comptabilite', libelle: 'Comptabilité', libelleCourt: 'Compta', icone: 'recu', privee: true, vues: [
      { slug: 'synthese', libelle: 'Synthèse', onglet: 'comptabilite', filtre: 'synthese' },
      { slug: 'recettes', libelle: 'Recettes', onglet: 'comptabilite', filtre: 'recettes' },
      { slug: 'depenses', libelle: 'Dépenses', onglet: 'comptabilite', filtre: 'depenses' },
      { slug: 'echeances', libelle: 'Échéances', onglet: 'comptabilite', filtre: 'echeances' },
      { slug: 'taches', libelle: 'Tâches', onglet: 'comptabilite', filtre: 'taches' },
      { slug: 'credits', libelle: 'Crédits', onglet: 'comptabilite', filtre: 'credits' },
    ],
  },
  {
    // Agent de collecte (1er déc. 2026) : espace séparé en bas du rail, sous-menu Extraction et Tâches
    id: 'agent', libelle: 'Agent de collecte', libelleCourt: 'Agent', icone: 'scan', separee: true, compteurRail: 'agentATraiter', vues: [
      { slug: 'deposer', libelle: 'Déposer', onglet: 'agent_deposer', groupe: 'Extraction', compteur: 'agentEnCours' },
      { slug: 'prets', libelle: 'Prêts', onglet: 'agent_file', filtre: 'pret', compteur: 'agentPrets' },
      { slug: 'a-completer', libelle: 'À compléter', onglet: 'agent_file', filtre: 'a_completer', compteur: 'agentACompleter' },
      { slug: 'doublons', libelle: 'Doublons', onglet: 'agent_file', filtre: 'doublon', compteur: 'agentDoublons' },
      { slug: 'echecs', libelle: 'Échecs', onglet: 'agent_file', filtre: 'echec', compteur: 'agentEchecs' },
      { slug: 'publies', libelle: 'Publiés', onglet: 'agent_file', filtre: 'publie', compteur: 'agentPublies' },
      { slug: 'a-transferer', libelle: 'À transférer', onglet: 'agent_taches', filtre: 'a_transferer', groupe: 'Tâches', compteur: 'agentATransferer' },
      { slug: 'scrapers-demandes', libelle: 'Scrapers demandés', onglet: 'agent_taches', filtre: 'scraper_demande', compteur: 'agentScrapers' },
      { slug: 'verif-juridique', libelle: 'Vérif. juridique', onglet: 'agent_taches', filtre: 'verif_juridique', compteur: 'agentVerifJuridique' },
      { slug: 'terminees', libelle: 'Terminées', onglet: 'agent_taches', filtre: 'terminee' },
    ],
  },
  {
    id: 'parametres', libelle: 'Paramètres admin', libelleCourt: 'Réglages', icone: 'accueil', cachee: true, pourEnqueteur: true, vues: [
      { slug: 'preferences', libelle: 'Préférences', onglet: 'parametres', pourEnqueteur: true },
      { slug: 'fonctionnalites', libelle: 'Fonctionnalités', onglet: 'fonctionnalites' },
    ],
  },
]

export function rubriquesPourRole(role: string | null): RubriqueAdmin[] {
  if (role !== 'admin_enqueteur') return RUBRIQUES
  return RUBRIQUES
    .filter(r => r.pourEnqueteur)
    .map(r => ({ ...r, vues: r.vues.filter(v => v.pourEnqueteur) }))
}

// Vues déplacées : les anciens liens (e-mails, page d'ouverture enregistrée) restent valables
const CHEMINS_DEPLACES: Record<string, string> = { 'membres/candidatures': 'enqueteurs/candidatures' }

/** « evenements/en-attente » → rubrique, vue. Une rubrique seule donne sa première vue (estRacine). */
export function resoudreChemin(chemin: string, role: string | null): { rubrique: RubriqueAdmin; vue: VueAdmin | null; estRacine: boolean } {
  const rubriques = rubriquesPourRole(role)
  const demande = chemin.replace(/^\/?admin\/?/, '').replace(/\/$/, '')
  const [idRubrique = '', slug = ''] = (CHEMINS_DEPLACES[demande] ?? demande).split('/').filter(Boolean).concat(['', '']).slice(0, 2)
  const rubrique = rubriques.find(r => r.id === idRubrique) ?? rubriques[0]
  if (rubrique.vues.length === 0) return { rubrique, vue: null, estRacine: false }
  const vue = rubrique.vues.find(v => v.slug === slug)
  return vue ? { rubrique, vue, estRacine: false } : { rubrique, vue: rubrique.vues[0], estRacine: true }
}

export function cheminDe(rubrique: RubriqueAdmin, vue?: VueAdmin): string {
  if (!rubrique.id) return '/admin'
  return vue ? `/admin/${rubrique.id}/${vue.slug}` : `/admin/${rubrique.id}`
}

/** Libellés traduits (section « admin.nav » des fichiers de langue), libellé français en secours */
export function libelleRubrique(r: RubriqueAdmin, ta: TextesAdmin, court = false): string {
  const cle = (r.id || 'accueil') as keyof TextesAdmin['nav']['rubriques']
  return (court ? ta.nav.rubriquesCourt[cle] : ta.nav.rubriques[cle]) ?? (court ? r.libelleCourt : r.libelle)
}
export function libelleVue(r: RubriqueAdmin, v: VueAdmin, ta: TextesAdmin): string {
  const vues = ta.nav.vues as Record<string, string>
  return vues[`${r.id}/${v.slug}`] ?? v.libelle
}
export function libelleGroupe(g: string, ta: TextesAdmin): string {
  return (ta.nav.groupes as Record<string, string>)[g] ?? g
}
