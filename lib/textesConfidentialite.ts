// Politique de confidentialité v3 (1er déc. 2026), 5 langues.
// FR validé par Handgod le 1er déc. 2026 ; HT à valider avant publication.
// Ne jamais nommer l'assistant autrement que « Assistant IA LOTBO » (marque non déposée).
import type { Langue } from './i18n'

export type BlocConfidentialite =
  | { type: 'p'; texte: string }
  | { type: 'liste'; items: string[] }
  | { type: 'definitions'; items: { titre: string; texte: string }[] }

export interface SectionConfidentialite {
  titre: string
  blocs: BlocConfidentialite[]
}

export interface TextesConfidentialite {
  retour: string
  surtitre: string
  titre: string
  miseAJour: string
  intro: string
  sommaire: string
  sections: SectionConfidentialite[]
  contactTitre: string
  contactAdresse: string
}

export const EMAIL_CONFIDENTIALITE = 'privacy@lotbo.app'

const ADRESSE = 'Bup Mark Ltd · Office 12, Initial Business Centre, Wilson Business Park, Manchester, M40 8WN, UK'

export const TEXTES_CONFIDENTIALITE: Record<Langue, TextesConfidentialite> = {
  // ─────────────────────────────────────────────────────────────── FR
  fr: {
    retour: 'Retour',
    surtitre: 'Confidentialité',
    titre: 'Politique de confidentialité',
    miseAJour: 'Mise à jour : 2 décembre 2026 · version 3.1',
    intro: "Cette politique explique comment LOTBO, un produit de Bup Mark Ltd (société enregistrée en Angleterre et au pays de Galles, n° 15840780), collecte, utilise et protège tes données personnelles, et comment exercer tes droits.",
    sommaire: 'Sommaire',
    contactTitre: 'Une question sur tes données ?',
    contactAdresse: ADRESSE,
    sections: [
      { titre: 'Qui sommes-nous', blocs: [
        { type: 'p', texte: "LOTBO est une plateforme mondiale de découverte d'événements locaux, née en Haïti le 5 mai 2026, accessible sur lotbo.app, app.lotbo.app et dans les applications iOS et Android." },
        { type: 'p', texte: 'Responsable du traitement : Bup Mark Ltd, numéro d’entreprise 15840780, Office 12, Initial Business Centre, Wilson Business Park, Manchester, M40 8WN, Royaume-Uni.' },
        { type: 'p', texte: 'Contact pour toute question sur tes données : privacy@lotbo.app.' },
      ] },
      { titre: 'Données que nous collectons', blocs: [
        { type: 'definitions', items: [
          { titre: 'Compte', texte: "Adresse e-mail et mot de passe (chiffré), ou identifiant de connexion si tu utilises Google, Facebook ou Apple. Ton nom, ta photo, ta langue et, si tu choisis de les donner, ton genre et ta date de naissance, avec leurs réglages de visibilité." },
          { titre: 'Consentements et préférences', texte: "Acceptation des conditions et des chartes, choix concernant la newsletter, les alertes, les notifications et la mesure d'audience, avec leur date." },
          { titre: 'Activité sur LOTBO', texte: "Événements que tu ajoutes (titre, lieu, dates, description, photo), corrections proposées, commentaires (publics), réactions aux commentaires (liées à un identifiant de ton navigateur), favoris, participations (« Je serai là »), villes et organisations suivies, signalements, points et badges." },
          { titre: 'Organisations', texte: 'Pour les comptes qui gèrent une organisation : nom, logo, description, contacts publics, membres et rôles.' },
          { titre: 'Localisation', texte: "Ta position n'est utilisée que si tu l'acceptes dans ton navigateur ou ton téléphone, pour centrer la carte et te proposer des événements proches. Elle n'est pas conservée." },
          { titre: 'Notifications', texte: "Si tu actives les notifications, l'adresse technique d'abonnement de ton navigateur." },
          { titre: "Programme d'enquêteurs terrain", texte: 'Pour les personnes qui y participent : nom complet, nom affiché, ville, e-mail, WhatsApp, photo (si acceptée), genre, signature du consentement, adresse IP et navigateur au moment de la signature.' },
          { titre: 'Soutiens fondateurs', texte: 'Si tu as soutenu LOTBO, ton e-mail et la référence de ton paiement. Le paiement lui-même est traité par Stripe ; nous ne voyons jamais tes données de carte.' },
          { titre: 'Données techniques', texte: 'Journaux de connexion standards (adresse IP, navigateur, pages visitées) conservés par nos hébergeurs.' },
        ] },
      ] },
      { titre: 'Comment nous utilisons tes données', blocs: [
        { type: 'liste', items: [
          'Faire fonctionner ton compte et afficher publiquement les événements, commentaires et contributions que tu publies.',
          'Modérer les contenus et traiter les signalements.',
          "T'envoyer les e-mails liés à ton compte (confirmation, sécurité, réponse à tes demandes, relances d'organisation).",
          "Si tu l'as accepté : la newsletter du lundi, les alertes d'événements, les e-mails d'anniversaire et de classement des villes. Chaque e-mail contient un lien pour ne plus le recevoir.",
          "Si tu l'as accepté : mesurer l'audience pour améliorer LOTBO.",
          'Calculer les classements, points et badges.',
        ] },
        { type: 'p', texte: "Base légale : l'exécution du service que tu as demandé, ton consentement pour la newsletter, les e-mails promotionnels, la mesure d'audience et la localisation, et notre intérêt légitime pour la sécurité et la modération." },
      ] },
      { titre: 'Intelligence artificielle', blocs: [
        { type: 'p', texte: "LOTBO utilise l'IA de Google (Vertex AI, modèle Gemini) pour trois fonctions :" },
        { type: 'definitions', items: [
          { titre: 'Scan & Publie', texte: "Lire l'affiche que tu photographies et préremplir le formulaire. Avant toute réponse, l'IA a pour consigne de ne pas reprendre les numéros de téléphone ni les adresses e-mail de particuliers." },
          { titre: 'Assistant IA LOTBO', texte: 'Répondre à tes questions sur les événements. Il peut faire une recherche sur le web.' },
          { titre: 'Agent de collecte (administration)', texte: "L'agent de collecte LOTBO, réservé à l'administration de la plateforme, traite temporairement des images, PDF et textes soumis par l'équipe administrative pour en extraire des informations événementielles. Les fichiers sources sont supprimés dans les 72 heures suivant leur traitement. Les données personnelles détectées (numéros de téléphone, noms de personnes) sont masquées automatiquement et ne sont pas stockées." },
        ] },
        { type: 'p', texte: "Les images et les messages sont envoyés à Google depuis nos serveurs, jamais directement depuis ton appareil. Google s'engage contractuellement à ne pas les utiliser pour entraîner ses modèles. Quand l'IA fait une recherche sur le web, Google conserve la requête et la réponse pendant 30 jours pour faire fonctionner et corriger ce service. L'IA peut se tromper : vérifie toujours une information importante auprès de l'organisateur." },
      ] },
      { titre: 'Sous-traitants', blocs: [
        { type: 'p', texte: 'Nous ne vendons jamais tes données. Nous les confions seulement aux prestataires nécessaires au fonctionnement de LOTBO :' },
        { type: 'definitions', items: [
          { titre: 'Supabase', texte: 'Base de données, comptes et stockage des images.' },
          { titre: 'Vercel', texte: "Hébergement de l'application." },
          { titre: 'Brevo', texte: 'Envoi des e-mails et de la newsletter.' },
          { titre: 'Google Cloud Vertex AI (Gemini), région mondiale', texte: "Le traitement peut avoir lieu dans tout pays où Google Cloud opère. Analyse des images envoyées via Scan & Publie et des messages adressés à l'Assistant IA LOTBO, depuis nos serveurs uniquement. Google s'engage contractuellement à ne pas utiliser ces données pour entraîner ses modèles. Quand l'IA fait une recherche sur le web, Google conserve la requête et la réponse pendant 30 jours pour faire fonctionner et corriger ce service. Les transferts hors de l'UE et du Royaume-Uni sont encadrés par les clauses contractuelles types de l'avenant relatif au traitement des données de Google Cloud (accepté le 1er décembre 2026)." },
          { titre: 'Google Places API', texte: "Vérification et complétion de l'adresse ou du lieu saisi lors de l'ajout d'un événement. Seul le texte de l'adresse est transmis, depuis nos serveurs. Même cadre contractuel." },
          { titre: 'Mapbox', texte: 'Affichage de la carte (ton navigateur charge la carte depuis Mapbox).' },
          { titre: 'Amplitude', texte: "Mesure d'audience, seulement si tu l'acceptes." },
          { titre: 'Meta', texte: "Pixel Meta pour mesurer nos campagnes, seulement si tu acceptes la mesure d'audience." },
          { titre: 'Google, Facebook, Apple', texte: 'Connexion à ton compte, seulement si tu choisis ce mode de connexion.' },
          { titre: 'Stripe', texte: 'Paiement des soutiens fondateurs.' },
        ] },
      ] },
      { titre: 'Conservation', blocs: [
        { type: 'liste', items: [
          'Compte : tant qu’il est actif. Après une demande de suppression, 30 jours de délai pour changer d’avis, puis suppression définitive.',
          'Événements publiés : tant qu’ils sont utiles à la découverte, sauf suppression sur demande ou par la modération.',
          'Commentaires : jusqu’à leur suppression ou à celle de ton compte.',
          'Activités du fil Ansanm : 90 jours.',
          'Newsletter : jusqu’à ta désinscription.',
          'Abonnements aux notifications : jusqu’à ce que ton navigateur retire l’autorisation.',
          "Journal des actions de l'équipe d'administration (sécurité) : 12 mois.",
          "Recherches web de l'IA chez Google : 30 jours.",
        ] },
      ] },
      { titre: 'Tes droits', blocs: [
        { type: 'p', texte: "Selon le RGPD et les lois applicables, tu peux demander l'accès à tes données, leur correction, leur effacement, leur portabilité, t'opposer à un traitement ou retirer un consentement à tout moment. Tu peux aussi supprimer ton compte et modifier tes préférences e-mail depuis ton profil." },
        { type: 'p', texte: "Pour exercer ces droits : privacy@lotbo.app. Nous répondons sous 30 jours. Tu peux aussi saisir l'autorité de protection des données de ton pays (au Royaume-Uni : l'ICO)." },
      ] },
      { titre: "Cookies et mesure d'audience", blocs: [
        { type: 'p', texte: "LOTBO dépose des cookies et données de navigateur strictement nécessaires (session de connexion, langue, préférences). La mesure d'audience (Amplitude) et le Pixel Meta ne se chargent que si tu les acceptes dans le bandeau prévu à cet effet ; tu peux changer d'avis à tout moment dans ton profil." },
      ] },
      { titre: 'Sécurité', blocs: [
        { type: 'p', texte: "Données hébergées chez Supabase et Vercel, chiffrées en transit (HTTPS) et au repos. Mots de passe jamais stockés en clair. Accès aux données limité par des règles de sécurité en base (RLS) et réservé, pour l'équipe, aux personnes qui en ont besoin." },
      ] },
      { titre: 'Droit applicable', blocs: [
        { type: 'p', texte: "Cette politique est régie par le droit d'Angleterre et du pays de Galles, dans le respect du RGPD du Royaume-Uni et, pour les personnes situées dans l'Union européenne, du RGPD européen. Nous t'informerons de toute modification importante." },
      ] },
    ],
  },

  // ─────────────────────────────────────────────────────────────── EN
  en: {
    retour: 'Back',
    surtitre: 'Privacy',
    titre: 'Privacy policy',
    miseAJour: 'Updated: 2 December 2026 · version 3.1',
    intro: 'This policy explains how LOTBO, a product of Bup Mark Ltd (a company registered in England and Wales, no. 15840780), collects, uses and protects your personal data, and how to exercise your rights.',
    sommaire: 'Contents',
    contactTitre: 'A question about your data?',
    contactAdresse: ADRESSE,
    sections: [
      { titre: 'Who we are', blocs: [
        { type: 'p', texte: 'LOTBO is a worldwide platform for discovering local events, born in Haiti on 5 May 2026, available at lotbo.app, app.lotbo.app and in the iOS and Android apps.' },
        { type: 'p', texte: 'Data controller: Bup Mark Ltd, company number 15840780, Office 12, Initial Business Centre, Wilson Business Park, Manchester, M40 8WN, United Kingdom.' },
        { type: 'p', texte: 'Contact for any question about your data: privacy@lotbo.app.' },
      ] },
      { titre: 'Data we collect', blocs: [
        { type: 'definitions', items: [
          { titre: 'Account', texte: 'Email address and password (encrypted), or your sign-in identifier if you use Google, Facebook or Apple. Your name, photo, language and, if you choose to give them, your gender and date of birth, with their visibility settings.' },
          { titre: 'Consents and preferences', texte: 'Acceptance of the terms and charters, your choices about the newsletter, alerts, notifications and audience measurement, with their date.' },
          { titre: 'Activity on LOTBO', texte: 'Events you add (title, venue, dates, description, photo), suggested corrections, comments (public), reactions to comments (linked to an identifier of your browser), favourites, attendance (“I’ll be there”), cities and organisations you follow, reports, points and badges.' },
          { titre: 'Organisations', texte: 'For accounts that manage an organisation: name, logo, description, public contacts, members and roles.' },
          { titre: 'Location', texte: 'Your position is only used if you allow it in your browser or phone, to centre the map and suggest nearby events. It is not stored.' },
          { titre: 'Notifications', texte: 'If you turn on notifications, the technical subscription address of your browser.' },
          { titre: 'Field surveyor programme', texte: 'For participants: full name, display name, city, email, WhatsApp, photo (if accepted), gender, consent signature, IP address and browser at the time of signing.' },
          { titre: 'Founding supporters', texte: 'If you supported LOTBO, your email and your payment reference. The payment itself is handled by Stripe; we never see your card details.' },
          { titre: 'Technical data', texte: 'Standard connection logs (IP address, browser, pages visited) kept by our hosting providers.' },
        ] },
      ] },
      { titre: 'How we use your data', blocs: [
        { type: 'liste', items: [
          'Run your account and publicly display the events, comments and contributions you publish.',
          'Moderate content and handle reports.',
          'Send you emails related to your account (confirmation, security, replies to your requests, organisation reminders).',
          'If you agreed: the Monday newsletter, event alerts, birthday and city ranking emails. Every email contains a link to stop receiving it.',
          'If you agreed: measure audience to improve LOTBO.',
          'Calculate rankings, points and badges.',
        ] },
        { type: 'p', texte: 'Legal basis: performance of the service you requested, your consent for the newsletter, promotional emails, audience measurement and location, and our legitimate interest in security and moderation.' },
      ] },
      { titre: 'Artificial intelligence', blocs: [
        { type: 'p', texte: 'LOTBO uses Google’s AI (Vertex AI, Gemini model) for three features:' },
        { type: 'definitions', items: [
          { titre: 'Scan & Publie', texte: 'Read the poster you photograph and pre-fill the form. Before any answer, the AI is instructed not to repeat phone numbers or email addresses of private individuals.' },
          { titre: 'LOTBO AI Assistant', texte: 'Answer your questions about events. It can search the web.' },
          { titre: 'Collection agent (administration)', texte: 'The LOTBO collection agent, reserved for the administration of the platform, temporarily processes images, PDFs and texts submitted by the administrative team in order to extract event information. Source files are deleted within 72 hours after processing. Personal data detected (phone numbers, names of people) is masked automatically and is not stored.' },
        ] },
        { type: 'p', texte: 'Images and messages are sent to Google from our servers, never directly from your device. Google contractually commits not to use them to train its models. When the AI searches the web, Google keeps the query and the answer for 30 days to run and debug that service. The AI can make mistakes: always check important information with the organiser.' },
      ] },
      { titre: 'Processors', blocs: [
        { type: 'p', texte: 'We never sell your data. We only entrust it to the providers LOTBO needs to work:' },
        { type: 'definitions', items: [
          { titre: 'Supabase', texte: 'Database, accounts and image storage.' },
          { titre: 'Vercel', texte: 'Application hosting.' },
          { titre: 'Brevo', texte: 'Sending emails and the newsletter.' },
          { titre: 'Google Cloud Vertex AI (Gemini), global region', texte: 'Processing may take place in any country where Google Cloud operates. Analysis of images sent through Scan & Publie and of messages sent to the LOTBO AI Assistant, from our servers only. Google contractually commits not to use this data to train its models. When the AI searches the web, Google keeps the query and the answer for 30 days to run and debug that service. Transfers outside the EU and the UK are covered by the standard contractual clauses of the Google Cloud Data Processing Addendum (accepted on 1 December 2026).' },
          { titre: 'Google Places API', texte: 'Checking and completing the address or venue entered when adding an event. Only the address text is sent, from our servers. Same contractual framework.' },
          { titre: 'Mapbox', texte: 'Map display (your browser loads the map from Mapbox).' },
          { titre: 'Amplitude', texte: 'Audience measurement, only if you agree.' },
          { titre: 'Meta', texte: 'Meta Pixel to measure our campaigns, only if you agree to audience measurement.' },
          { titre: 'Google, Facebook, Apple', texte: 'Signing in to your account, only if you choose that sign-in method.' },
          { titre: 'Stripe', texte: 'Payments from founding supporters.' },
        ] },
      ] },
      { titre: 'Retention', blocs: [
        { type: 'liste', items: [
          'Account: as long as it is active. After a deletion request, 30 days to change your mind, then permanent deletion.',
          'Published events: as long as they are useful for discovery, unless deleted on request or by moderation.',
          'Comments: until they or your account are deleted.',
          'Ansanm feed activity: 90 days.',
          'Newsletter: until you unsubscribe.',
          'Notification subscriptions: until your browser withdraws permission.',
          'Log of administration team actions (security): 12 months.',
          'AI web searches at Google: 30 days.',
        ] },
      ] },
      { titre: 'Your rights', blocs: [
        { type: 'p', texte: 'Under the GDPR and applicable laws, you can request access to your data, its correction, erasure or portability, object to processing, or withdraw a consent at any time. You can also delete your account and change your email preferences from your profile.' },
        { type: 'p', texte: 'To exercise these rights: privacy@lotbo.app. We reply within 30 days. You can also complain to the data protection authority of your country (in the United Kingdom: the ICO).' },
      ] },
      { titre: 'Cookies and audience measurement', blocs: [
        { type: 'p', texte: 'LOTBO sets strictly necessary cookies and browser data (sign-in session, language, preferences). Audience measurement (Amplitude) and the Meta Pixel only load if you accept them in the banner provided; you can change your mind at any time in your profile.' },
      ] },
      { titre: 'Security', blocs: [
        { type: 'p', texte: 'Data hosted by Supabase and Vercel, encrypted in transit (HTTPS) and at rest. Passwords are never stored in plain text. Access to data is limited by database security rules (RLS) and, for the team, restricted to people who need it.' },
      ] },
      { titre: 'Applicable law', blocs: [
        { type: 'p', texte: 'This policy is governed by the law of England and Wales, in compliance with the UK GDPR and, for people located in the European Union, the EU GDPR. We will inform you of any significant change.' },
      ] },
    ],
  },

  // ─────────────────────────────────────────────────────────────── ES
  es: {
    retour: 'Volver',
    surtitre: 'Privacidad',
    titre: 'Política de privacidad',
    miseAJour: 'Actualización: 2 de diciembre de 2026 · versión 3.1',
    intro: 'Esta política explica cómo LOTBO, un producto de Bup Mark Ltd (sociedad registrada en Inglaterra y Gales, n.º 15840780), recoge, usa y protege tus datos personales, y cómo ejercer tus derechos.',
    sommaire: 'Índice',
    contactTitre: '¿Una pregunta sobre tus datos?',
    contactAdresse: ADRESSE,
    sections: [
      { titre: 'Quiénes somos', blocs: [
        { type: 'p', texte: 'LOTBO es una plataforma mundial para descubrir eventos locales, nacida en Haití el 5 de mayo de 2026, disponible en lotbo.app, app.lotbo.app y en las aplicaciones iOS y Android.' },
        { type: 'p', texte: 'Responsable del tratamiento: Bup Mark Ltd, número de empresa 15840780, Office 12, Initial Business Centre, Wilson Business Park, Manchester, M40 8WN, Reino Unido.' },
        { type: 'p', texte: 'Contacto para cualquier pregunta sobre tus datos: privacy@lotbo.app.' },
      ] },
      { titre: 'Datos que recogemos', blocs: [
        { type: 'definitions', items: [
          { titre: 'Cuenta', texte: 'Correo electrónico y contraseña (cifrada), o tu identificador de acceso si usas Google, Facebook o Apple. Tu nombre, foto, idioma y, si decides darlos, tu género y fecha de nacimiento, con sus ajustes de visibilidad.' },
          { titre: 'Consentimientos y preferencias', texte: 'Aceptación de las condiciones y cartas, tus elecciones sobre el boletín, las alertas, las notificaciones y la medición de audiencia, con su fecha.' },
          { titre: 'Actividad en LOTBO', texte: 'Eventos que añades (título, lugar, fechas, descripción, foto), correcciones propuestas, comentarios (públicos), reacciones a comentarios (vinculadas a un identificador de tu navegador), favoritos, asistencias («Estaré allí»), ciudades y organizaciones que sigues, denuncias, puntos e insignias.' },
          { titre: 'Organizaciones', texte: 'Para las cuentas que gestionan una organización: nombre, logo, descripción, contactos públicos, miembros y roles.' },
          { titre: 'Ubicación', texte: 'Tu posición solo se usa si la autorizas en tu navegador o teléfono, para centrar el mapa y proponerte eventos cercanos. No se conserva.' },
          { titre: 'Notificaciones', texte: 'Si activas las notificaciones, la dirección técnica de suscripción de tu navegador.' },
          { titre: 'Programa de encuestadores de campo', texte: 'Para quienes participan: nombre completo, nombre mostrado, ciudad, correo, WhatsApp, foto (si se acepta), género, firma del consentimiento, dirección IP y navegador en el momento de la firma.' },
          { titre: 'Apoyos fundadores', texte: 'Si apoyaste a LOTBO, tu correo y la referencia de tu pago. El pago en sí lo procesa Stripe; nunca vemos los datos de tu tarjeta.' },
          { titre: 'Datos técnicos', texte: 'Registros de conexión estándar (dirección IP, navegador, páginas visitadas) conservados por nuestros proveedores de alojamiento.' },
        ] },
      ] },
      { titre: 'Cómo usamos tus datos', blocs: [
        { type: 'liste', items: [
          'Hacer funcionar tu cuenta y mostrar públicamente los eventos, comentarios y contribuciones que publicas.',
          'Moderar los contenidos y tratar las denuncias.',
          'Enviarte los correos relacionados con tu cuenta (confirmación, seguridad, respuestas a tus solicitudes, recordatorios de organización).',
          'Si lo aceptaste: el boletín de los lunes, las alertas de eventos, los correos de aniversario y de clasificación de ciudades. Cada correo contiene un enlace para dejar de recibirlo.',
          'Si lo aceptaste: medir la audiencia para mejorar LOTBO.',
          'Calcular clasificaciones, puntos e insignias.',
        ] },
        { type: 'p', texte: 'Base legal: la ejecución del servicio que solicitaste, tu consentimiento para el boletín, los correos promocionales, la medición de audiencia y la ubicación, y nuestro interés legítimo en la seguridad y la moderación.' },
      ] },
      { titre: 'Inteligencia artificial', blocs: [
        { type: 'p', texte: 'LOTBO usa la IA de Google (Vertex AI, modelo Gemini) para tres funciones:' },
        { type: 'definitions', items: [
          { titre: 'Scan & Publie', texte: 'Leer el cartel que fotografías y rellenar previamente el formulario. Antes de cualquier respuesta, la IA tiene la instrucción de no reproducir números de teléfono ni correos de particulares.' },
          { titre: 'Asistente IA de LOTBO', texte: 'Responder a tus preguntas sobre los eventos. Puede hacer búsquedas en la web.' },
          { titre: 'Agente de recopilación (administración)', texte: 'El agente de recopilación de LOTBO, reservado a la administración de la plataforma, trata temporalmente imágenes, PDF y textos enviados por el equipo de administración para extraer información sobre eventos. Los archivos de origen se eliminan en las 72 horas siguientes a su tratamiento. Los datos personales detectados (números de teléfono, nombres de personas) se ocultan automáticamente y no se almacenan.' },
        ] },
        { type: 'p', texte: 'Las imágenes y los mensajes se envían a Google desde nuestros servidores, nunca directamente desde tu dispositivo. Google se compromete contractualmente a no usarlos para entrenar sus modelos. Cuando la IA hace una búsqueda en la web, Google conserva la consulta y la respuesta durante 30 días para hacer funcionar y depurar ese servicio. La IA puede equivocarse: verifica siempre una información importante con el organizador.' },
      ] },
      { titre: 'Encargados del tratamiento', blocs: [
        { type: 'p', texte: 'Nunca vendemos tus datos. Solo los confiamos a los proveedores necesarios para el funcionamiento de LOTBO:' },
        { type: 'definitions', items: [
          { titre: 'Supabase', texte: 'Base de datos, cuentas y almacenamiento de imágenes.' },
          { titre: 'Vercel', texte: 'Alojamiento de la aplicación.' },
          { titre: 'Brevo', texte: 'Envío de correos y del boletín.' },
          { titre: 'Google Cloud Vertex AI (Gemini), región global', texte: 'El tratamiento puede realizarse en cualquier país donde opera Google Cloud. Análisis de las imágenes enviadas mediante Scan & Publie y de los mensajes dirigidos al Asistente IA de LOTBO, únicamente desde nuestros servidores. Google se compromete contractualmente a no usar estos datos para entrenar sus modelos. Cuando la IA hace una búsqueda en la web, Google conserva la consulta y la respuesta durante 30 días para hacer funcionar y depurar ese servicio. Las transferencias fuera de la UE y del Reino Unido están cubiertas por las cláusulas contractuales tipo del Anexo de Tratamiento de Datos de Google Cloud (aceptado el 1 de diciembre de 2026).' },
          { titre: 'Google Places API', texte: 'Verificación y completado de la dirección o del lugar introducido al añadir un evento. Solo se transmite el texto de la dirección, desde nuestros servidores. Mismo marco contractual.' },
          { titre: 'Mapbox', texte: 'Visualización del mapa (tu navegador carga el mapa desde Mapbox).' },
          { titre: 'Amplitude', texte: 'Medición de audiencia, solo si la aceptas.' },
          { titre: 'Meta', texte: 'Píxel de Meta para medir nuestras campañas, solo si aceptas la medición de audiencia.' },
          { titre: 'Google, Facebook, Apple', texte: 'Acceso a tu cuenta, solo si eliges ese modo de conexión.' },
          { titre: 'Stripe', texte: 'Pago de los apoyos fundadores.' },
        ] },
      ] },
      { titre: 'Conservación', blocs: [
        { type: 'liste', items: [
          'Cuenta: mientras esté activa. Tras una solicitud de eliminación, 30 días para cambiar de opinión y luego eliminación definitiva.',
          'Eventos publicados: mientras sean útiles para el descubrimiento, salvo eliminación a petición o por moderación.',
          'Comentarios: hasta que se eliminen o se elimine tu cuenta.',
          'Actividad del muro Ansanm: 90 días.',
          'Boletín: hasta que te des de baja.',
          'Suscripciones a notificaciones: hasta que tu navegador retire la autorización.',
          'Registro de acciones del equipo de administración (seguridad): 12 meses.',
          'Búsquedas web de la IA en Google: 30 días.',
        ] },
      ] },
      { titre: 'Tus derechos', blocs: [
        { type: 'p', texte: 'Según el RGPD y las leyes aplicables, puedes solicitar el acceso a tus datos, su corrección, supresión o portabilidad, oponerte a un tratamiento o retirar un consentimiento en cualquier momento. También puedes eliminar tu cuenta y cambiar tus preferencias de correo desde tu perfil.' },
        { type: 'p', texte: 'Para ejercer estos derechos: privacy@lotbo.app. Respondemos en un plazo de 30 días. También puedes presentar una reclamación ante la autoridad de protección de datos de tu país (en el Reino Unido: la ICO).' },
      ] },
      { titre: 'Cookies y medición de audiencia', blocs: [
        { type: 'p', texte: 'LOTBO usa cookies y datos de navegador estrictamente necesarios (sesión de acceso, idioma, preferencias). La medición de audiencia (Amplitude) y el Píxel de Meta solo se cargan si los aceptas en el aviso previsto para ello; puedes cambiar de opinión en cualquier momento en tu perfil.' },
      ] },
      { titre: 'Seguridad', blocs: [
        { type: 'p', texte: 'Datos alojados en Supabase y Vercel, cifrados en tránsito (HTTPS) y en reposo. Las contraseñas nunca se guardan en claro. El acceso a los datos está limitado por reglas de seguridad en la base (RLS) y, para el equipo, reservado a las personas que lo necesitan.' },
      ] },
      { titre: 'Ley aplicable', blocs: [
        { type: 'p', texte: 'Esta política se rige por la ley de Inglaterra y Gales, respetando el RGPD del Reino Unido y, para las personas situadas en la Unión Europea, el RGPD europeo. Te informaremos de cualquier cambio importante.' },
      ] },
    ],
  },

  // ─────────────────────────────────────────────────────────────── PT (Brasil)
  pt: {
    retour: 'Voltar',
    surtitre: 'Privacidade',
    titre: 'Política de privacidade',
    miseAJour: 'Atualização: 2 de dezembro de 2026 · versão 3.1',
    intro: 'Esta política explica como a LOTBO, um produto da Bup Mark Ltd (empresa registrada na Inglaterra e no País de Gales, nº 15840780), coleta, usa e protege seus dados pessoais, e como exercer seus direitos.',
    sommaire: 'Sumário',
    contactTitre: 'Uma dúvida sobre seus dados?',
    contactAdresse: ADRESSE,
    sections: [
      { titre: 'Quem somos', blocs: [
        { type: 'p', texte: 'A LOTBO é uma plataforma mundial de descoberta de eventos locais, nascida no Haiti em 5 de maio de 2026, disponível em lotbo.app, app.lotbo.app e nos aplicativos iOS e Android.' },
        { type: 'p', texte: 'Controlador dos dados: Bup Mark Ltd, número da empresa 15840780, Office 12, Initial Business Centre, Wilson Business Park, Manchester, M40 8WN, Reino Unido.' },
        { type: 'p', texte: 'Contato para qualquer dúvida sobre seus dados: privacy@lotbo.app.' },
      ] },
      { titre: 'Dados que coletamos', blocs: [
        { type: 'definitions', items: [
          { titre: 'Conta', texte: 'E-mail e senha (criptografada), ou seu identificador de login se você usa Google, Facebook ou Apple. Seu nome, foto, idioma e, se você decidir informá-los, seu gênero e data de nascimento, com as configurações de visibilidade.' },
          { titre: 'Consentimentos e preferências', texte: 'Aceite dos termos e das cartas, suas escolhas sobre a newsletter, os alertas, as notificações e a medição de audiência, com a data.' },
          { titre: 'Atividade na LOTBO', texte: 'Eventos que você adiciona (título, local, datas, descrição, foto), correções sugeridas, comentários (públicos), reações a comentários (ligadas a um identificador do seu navegador), favoritos, presenças («Estarei lá»), cidades e organizações que você segue, denúncias, pontos e selos.' },
          { titre: 'Organizações', texte: 'Para as contas que gerenciam uma organização: nome, logo, descrição, contatos públicos, membros e funções.' },
          { titre: 'Localização', texte: 'Sua posição só é usada se você permitir no navegador ou no celular, para centralizar o mapa e sugerir eventos próximos. Ela não é armazenada.' },
          { titre: 'Notificações', texte: 'Se você ativar as notificações, o endereço técnico de inscrição do seu navegador.' },
          { titre: 'Programa de pesquisadores de campo', texte: 'Para quem participa: nome completo, nome exibido, cidade, e-mail, WhatsApp, foto (se aceita), gênero, assinatura do consentimento, endereço IP e navegador no momento da assinatura.' },
          { titre: 'Apoiadores fundadores', texte: 'Se você apoiou a LOTBO, seu e-mail e a referência do seu pagamento. O pagamento em si é processado pela Stripe; nunca vemos os dados do seu cartão.' },
          { titre: 'Dados técnicos', texte: 'Registros de conexão padrão (endereço IP, navegador, páginas visitadas) mantidos pelos nossos provedores de hospedagem.' },
        ] },
      ] },
      { titre: 'Como usamos seus dados', blocs: [
        { type: 'liste', items: [
          'Fazer sua conta funcionar e exibir publicamente os eventos, comentários e contribuições que você publica.',
          'Moderar os conteúdos e tratar as denúncias.',
          'Enviar os e-mails ligados à sua conta (confirmação, segurança, respostas às suas solicitações, lembretes de organização).',
          'Se você aceitou: a newsletter de segunda-feira, os alertas de eventos, os e-mails de aniversário e de ranking das cidades. Cada e-mail traz um link para deixar de recebê-lo.',
          'Se você aceitou: medir a audiência para melhorar a LOTBO.',
          'Calcular rankings, pontos e selos.',
        ] },
        { type: 'p', texte: 'Base legal: a execução do serviço que você pediu, seu consentimento para a newsletter, os e-mails promocionais, a medição de audiência e a localização, e nosso interesse legítimo em segurança e moderação.' },
      ] },
      { titre: 'Inteligência artificial', blocs: [
        { type: 'p', texte: 'A LOTBO usa a IA do Google (Vertex AI, modelo Gemini) para três funções:' },
        { type: 'definitions', items: [
          { titre: 'Scan & Publie', texte: 'Ler o cartaz que você fotografa e preencher o formulário com antecedência. Antes de qualquer resposta, a IA tem a instrução de não reproduzir números de telefone nem e-mails de pessoas físicas.' },
          { titre: 'Assistente de IA da LOTBO', texte: 'Responder às suas perguntas sobre os eventos. Ele pode fazer pesquisas na web.' },
          { titre: 'Agente de coleta (administração)', texte: 'O agente de coleta da LOTBO, reservado à administração da plataforma, trata temporariamente imagens, PDFs e textos enviados pela equipe administrativa para extrair informações sobre eventos. Os arquivos de origem são excluídos em até 72 horas após o tratamento. Os dados pessoais detectados (números de telefone, nomes de pessoas) são ocultados automaticamente e não são armazenados.' },
        ] },
        { type: 'p', texte: 'As imagens e as mensagens são enviadas ao Google a partir dos nossos servidores, nunca diretamente do seu aparelho. O Google se compromete contratualmente a não usá-las para treinar seus modelos. Quando a IA faz uma pesquisa na web, o Google guarda a consulta e a resposta por 30 dias para operar e depurar esse serviço. A IA pode errar: confirme sempre uma informação importante com o organizador.' },
      ] },
      { titre: 'Operadores', blocs: [
        { type: 'p', texte: 'Nunca vendemos seus dados. Só os confiamos aos prestadores necessários ao funcionamento da LOTBO:' },
        { type: 'definitions', items: [
          { titre: 'Supabase', texte: 'Banco de dados, contas e armazenamento das imagens.' },
          { titre: 'Vercel', texte: 'Hospedagem do aplicativo.' },
          { titre: 'Brevo', texte: 'Envio dos e-mails e da newsletter.' },
          { titre: 'Google Cloud Vertex AI (Gemini), região global', texte: 'O tratamento pode ocorrer em qualquer país onde o Google Cloud opera. Análise das imagens enviadas pelo Scan & Publie e das mensagens dirigidas ao Assistente de IA da LOTBO, somente a partir dos nossos servidores. O Google se compromete contratualmente a não usar esses dados para treinar seus modelos. Quando a IA faz uma pesquisa na web, o Google guarda a consulta e a resposta por 30 dias para operar e depurar esse serviço. As transferências para fora da UE e do Reino Unido são cobertas pelas cláusulas contratuais-padrão do Adendo de Tratamento de Dados do Google Cloud (aceito em 1º de dezembro de 2026).' },
          { titre: 'Google Places API', texte: 'Verificação e preenchimento do endereço ou local informado ao adicionar um evento. Somente o texto do endereço é transmitido, a partir dos nossos servidores. Mesmo quadro contratual.' },
          { titre: 'Mapbox', texte: 'Exibição do mapa (seu navegador carrega o mapa a partir da Mapbox).' },
          { titre: 'Amplitude', texte: 'Medição de audiência, somente se você aceitar.' },
          { titre: 'Meta', texte: 'Pixel da Meta para medir nossas campanhas, somente se você aceitar a medição de audiência.' },
          { titre: 'Google, Facebook, Apple', texte: 'Login na sua conta, somente se você escolher esse modo de acesso.' },
          { titre: 'Stripe', texte: 'Pagamento dos apoiadores fundadores.' },
        ] },
      ] },
      { titre: 'Conservação', blocs: [
        { type: 'liste', items: [
          'Conta: enquanto estiver ativa. Após um pedido de exclusão, 30 dias para mudar de ideia e, depois, exclusão definitiva.',
          'Eventos publicados: enquanto forem úteis para a descoberta, salvo exclusão a pedido ou pela moderação.',
          'Comentários: até serem excluídos ou até a exclusão da sua conta.',
          'Atividades do mural Ansanm: 90 dias.',
          'Newsletter: até você cancelar a inscrição.',
          'Inscrições em notificações: até seu navegador retirar a permissão.',
          'Registro das ações da equipe de administração (segurança): 12 meses.',
          'Pesquisas na web da IA no Google: 30 dias.',
        ] },
      ] },
      { titre: 'Seus direitos', blocs: [
        { type: 'p', texte: 'De acordo com o RGPD e as leis aplicáveis, você pode pedir acesso aos seus dados, correção, exclusão ou portabilidade, se opor a um tratamento ou retirar um consentimento a qualquer momento. Você também pode excluir sua conta e mudar suas preferências de e-mail no seu perfil.' },
        { type: 'p', texte: 'Para exercer esses direitos: privacy@lotbo.app. Respondemos em até 30 dias. Você também pode reclamar à autoridade de proteção de dados do seu país (no Reino Unido: o ICO).' },
      ] },
      { titre: 'Cookies e medição de audiência', blocs: [
        { type: 'p', texte: 'A LOTBO usa cookies e dados de navegador estritamente necessários (sessão de login, idioma, preferências). A medição de audiência (Amplitude) e o Pixel da Meta só são carregados se você os aceitar no aviso previsto para isso; você pode mudar de ideia a qualquer momento no seu perfil.' },
      ] },
      { titre: 'Segurança', blocs: [
        { type: 'p', texte: 'Dados hospedados na Supabase e na Vercel, criptografados em trânsito (HTTPS) e em repouso. As senhas nunca são armazenadas em texto simples. O acesso aos dados é limitado por regras de segurança no banco (RLS) e, para a equipe, reservado às pessoas que precisam dele.' },
      ] },
      { titre: 'Lei aplicável', blocs: [
        { type: 'p', texte: 'Esta política é regida pela lei da Inglaterra e do País de Gales, respeitando o RGPD do Reino Unido e, para pessoas localizadas na União Europeia, o RGPD europeu. Informaremos você sobre qualquer mudança importante.' },
      ] },
    ],
  },

  // ─────────────────────────────────────────────────────────────── HT (à valider)
  ht: {
    retour: 'Retounen',
    surtitre: 'Konfidansyalite',
    titre: 'Politik konfidansyalite',
    miseAJour: 'Mizajou : 2 desanm 2026 · vèsyon 3.1',
    intro: 'Politik sa a eksplike kijan LOTBO, yon pwodui Bup Mark Ltd (konpayi anrejistre nan Angletè ak Pei Gal, nimewo 15840780), ranmase, itilize epi pwoteje done pèsonèl ou, ak kijan ou ka egzèse dwa ou yo.',
    sommaire: 'Sa ki ladan l',
    contactTitre: 'Ou gen yon kesyon sou done ou ?',
    contactAdresse: ADRESSE,
    sections: [
      { titre: 'Kiyès nou ye', blocs: [
        { type: 'p', texte: 'LOTBO se yon platfòm mondyal pou dekouvri evènman lokal, ki fèt ann Ayiti 5 me 2026. Ou ka jwenn li sou lotbo.app, app.lotbo.app ak nan aplikasyon iOS ak Android yo.' },
        { type: 'p', texte: 'Responsab tretman done yo : Bup Mark Ltd, nimewo konpayi 15840780, Office 12, Initial Business Centre, Wilson Business Park, Manchester, M40 8WN, Wayòm Ini.' },
        { type: 'p', texte: 'Pou nenpòt kesyon sou done ou : privacy@lotbo.app.' },
      ] },
      { titre: 'Done nou ranmase', blocs: [
        { type: 'definitions', items: [
          { titre: 'Kont', texte: 'Adrès imèl ak modpas ou (chifre), oswa idantifyan koneksyon an si w itilize Google, Facebook oswa Apple. Non ou, foto ou, lang ou epi, si w chwazi bay yo, sèks ou ak dat nesans ou, ansanm ak paramèt vizibilite yo.' },
          { titre: 'Konsantman ak preferans', texte: 'Akseptasyon kondisyon yo ak chat yo, chwa ou sou nouvèl la (newsletter), alèt yo, notifikasyon yo ak mezi odyans lan, ak dat yo.' },
          { titre: 'Aktivite sou LOTBO', texte: 'Evènman ou ajoute (tit, kote, dat, deskripsyon, foto), koreksyon ou pwopoze, kòmantè (piblik), reyaksyon sou kòmantè (ki mare ak yon idantifyan navigatè ou), favori, patisipasyon (« M ap la »), vil ak òganizasyon ou swiv, siyalman, pwen ak badj.' },
          { titre: 'Òganizasyon', texte: 'Pou kont ki jere yon òganizasyon : non, logo, deskripsyon, kontak piblik, manm ak wòl yo.' },
          { titre: 'Lokalizasyon', texte: 'Nou itilize pozisyon ou sèlman si w aksepte sa nan navigatè oswa telefòn ou, pou santre kat la epi pwopoze w evènman ki tou pre. Nou pa kenbe l.' },
          { titre: 'Notifikasyon', texte: 'Si w aktive notifikasyon yo, adrès teknik abònman navigatè ou.' },
          { titre: 'Pwogram anketè sou teren', texte: 'Pou moun ki patisipe : non konplè, non ki parèt, vil, imèl, WhatsApp, foto (si w aksepte), sèks, siyati konsantman an, adrès IP ak navigatè a nan moman siyati a.' },
          { titre: 'Sipòtè fondatè', texte: 'Si w te sipòte LOTBO, imèl ou ak referans peman ou. Se Stripe ki trete peman an menm ; nou pa janm wè done kat ou.' },
          { titre: 'Done teknik', texte: 'Jounal koneksyon nòmal (adrès IP, navigatè, paj ou vizite) ke ebèjè nou yo kenbe.' },
        ] },
      ] },
      { titre: 'Kijan nou itilize done ou', blocs: [
        { type: 'liste', items: [
          'Fè kont ou mache epi afiche piblikman evènman, kòmantè ak kontribisyon ou pibliye.',
          'Modere kontni yo epi trete siyalman yo.',
          'Voye w imèl ki gen rapò ak kont ou (konfimasyon, sekirite, repons a demann ou, rapèl pou òganizasyon).',
          'Si w aksepte : nouvèl lendi a, alèt evènman yo, imèl anivèsè ak klasman vil yo. Chak imèl gen yon lyen pou w sispann resevwa l.',
          'Si w aksepte : mezire odyans lan pou amelyore LOTBO.',
          'Kalkile klasman, pwen ak badj yo.',
        ] },
        { type: 'p', texte: 'Baz legal : egzekisyon sèvis ou mande a, konsantman ou pou nouvèl la, imèl pwomosyon yo, mezi odyans lan ak lokalizasyon an, ak enterè lejitim nou pou sekirite ak moderasyon.' },
      ] },
      { titre: 'Entèlijans atifisyèl', blocs: [
        { type: 'p', texte: 'LOTBO itilize IA Google (Vertex AI, modèl Gemini) pou twa fonksyon :' },
        { type: 'definitions', items: [
          { titre: 'Scan & Publie', texte: 'Li afich ou pran foto a epi ranpli fòmilè a davans. Anvan tout repons, IA a resevwa konsiy pou l pa repete nimewo telefòn ni adrès imèl moun prive.' },
          { titre: 'Asistan IA LOTBO', texte: 'Reponn kesyon ou sou evènman yo. Li ka fè rechèch sou entènèt.' },
          { titre: 'Ajan kolèkt (administrasyon)', texte: 'Ajan kolèkt LOTBO a, ki rezève pou administrasyon platfòm nan, trete pou yon ti tan imaj, PDF ak tèks ekip administrasyon an voye, pou l rale enfòmasyon sou evènman yo. Fichye sous yo efase nan 72 èdtan apre tretman an. Done pèsonèl li detekte (nimewo telefòn, non moun) kache otomatikman epi yo pa estoke.' },
        ] },
        { type: 'p', texte: 'Imaj ak mesaj yo ale kote Google depi sèvè nou yo, pa janm dirèkteman depi aparèy ou. Google angaje l nan kontra a pou l pa sèvi ak yo pou antrene modèl li yo. Lè IA a fè yon rechèch sou entènèt, Google kenbe rechèch la ak repons lan pandan 30 jou pou fè sèvis la mache epi korije l. IA a ka twonpe l : toujou verifye yon enfòmasyon enpòtan ak òganizatè a.' },
      ] },
      { titre: 'Soutretan', blocs: [
        { type: 'p', texte: 'Nou pa janm vann done ou. Nou konfye yo sèlman bay founisè ki nesesè pou LOTBO mache :' },
        { type: 'definitions', items: [
          { titre: 'Supabase', texte: 'Baz done, kont ak estokaj imaj yo.' },
          { titre: 'Vercel', texte: 'Ebèjman aplikasyon an.' },
          { titre: 'Brevo', texte: 'Voye imèl ak nouvèl la.' },
          { titre: 'Google Cloud Vertex AI (Gemini), rejyon mondyal', texte: 'Tretman an ka fèt nan nenpòt peyi kote Google Cloud travay. Li analize imaj yo voye nan Scan & Publie ak mesaj yo voye bay Asistan IA LOTBO, sèlman depi sèvè nou yo. Google angaje l nan kontra a pou l pa sèvi ak done sa yo pou antrene modèl li yo. Lè IA a fè yon rechèch sou entènèt, Google kenbe rechèch la ak repons lan pandan 30 jou pou fè sèvis la mache epi korije l. Transfè andeyò Inyon Ewopeyen ak Wayòm Ini yo kouvri pa kloz kontra estanda ki nan avnan sou tretman done Google Cloud la (aksepte 1ye desanm 2026).' },
          { titre: 'Google Places API', texte: 'Verifikasyon ak konplete adrès oswa kote yo antre lè yo ajoute yon evènman. Se sèlman tèks adrès la ki voye, depi sèvè nou yo. Menm kad kontra a.' },
          { titre: 'Mapbox', texte: 'Afichaj kat la (navigatè ou chaje kat la depi Mapbox).' },
          { titre: 'Amplitude', texte: 'Mezi odyans, sèlman si w aksepte.' },
          { titre: 'Meta', texte: 'Pixel Meta pou mezire kanpay nou yo, sèlman si w aksepte mezi odyans lan.' },
          { titre: 'Google, Facebook, Apple', texte: 'Koneksyon nan kont ou, sèlman si w chwazi mòd koneksyon sa a.' },
          { titre: 'Stripe', texte: 'Peman sipòtè fondatè yo.' },
        ] },
      ] },
      { titre: 'Konsèvasyon', blocs: [
        { type: 'liste', items: [
          'Kont : toutotan li aktif. Apre yon demann pou efase l, ou gen 30 jou pou w chanje lide, apre sa nou efase l nèt.',
          'Evènman ki pibliye : toutotan yo itil pou dekouvèt, sof si yo efase sou demann oswa pa moderasyon.',
          'Kòmantè : jiskaske yo efase oswa jiskaske kont ou efase.',
          'Aktivite nan fil Ansanm : 90 jou.',
          'Nouvèl la : jiskaske w dezabòne.',
          'Abònman notifikasyon : jiskaske navigatè ou retire otorizasyon an.',
          'Jounal aksyon ekip administrasyon an (sekirite) : 12 mwa.',
          'Rechèch sou entènèt IA a kote Google : 30 jou.',
        ] },
      ] },
      { titre: 'Dwa ou yo', blocs: [
        { type: 'p', texte: 'Dapre RGPD ak lwa ki aplikab yo, ou ka mande pou w wè done ou, korije yo, efase yo, resevwa yo nan yon fòma ou ka itilize yon lòt kote, opoze w a yon tretman oswa retire yon konsantman nenpòt lè. Ou ka efase kont ou epi chanje preferans imèl ou nan pwofil ou.' },
        { type: 'p', texte: 'Pou egzèse dwa sa yo : privacy@lotbo.app. Nou reponn nan 30 jou. Ou ka pote plent tou bay otorite pwoteksyon done peyi ou (nan Wayòm Ini : ICO).' },
      ] },
      { titre: 'Cookies ak mezi odyans', blocs: [
        { type: 'p', texte: 'LOTBO mete cookies ak done navigatè ki nesesè sèlman (sesyon koneksyon, lang, preferans). Mezi odyans lan (Amplitude) ak Pixel Meta a chaje sèlman si w aksepte yo nan bando ki fèt pou sa a ; ou ka chanje lide nenpòt lè nan pwofil ou.' },
      ] },
      { titre: 'Sekirite', blocs: [
        { type: 'p', texte: 'Done yo ebèje kote Supabase ak Vercel, yo chifre pandan transfè (HTTPS) ak lè yo estoke. Nou pa janm kenbe modpas an klè. Aksè a done yo limite pa règ sekirite nan baz done a (RLS) epi, pou ekip la, se sèlman moun ki bezwen yo ki ka wè yo.' },
      ] },
      { titre: 'Lwa ki aplikab', blocs: [
        { type: 'p', texte: 'Se lwa Angletè ak Pei Gal ki gouvène politik sa a, nan respè RGPD Wayòm Ini a epi, pou moun ki nan Inyon Ewopeyen, RGPD ewopeyen an. N ap enfòme w si gen nenpòt chanjman enpòtan.' },
      ] },
    ],
  },
}
