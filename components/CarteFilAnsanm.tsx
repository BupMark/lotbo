'use client'

// Lignes du fil Ansanm hors « nouveaux événements » (29 nov. 2026) : carte
// compacte par type (icône au trait, titre, détail, étiquette). Photo du membre
// quand il est seul (« Jean fête 2 mois sur LOTBO »). Ville n° 1 : carte sombre
// avec la photo de la ville en filigrane, vers sa page.

import { cssUrl } from '../lib/cssUrl'
import { Icone } from './IconesEvenement'
import { getInitiales } from '../lib/classementUtils'
import { type CreditPhoto, texteCredit } from '../lib/creditCommons'

const MOIS_HT = ['janvye', 'fevriye', 'mas', 'avril', 'me', 'jen', 'jiyè', 'out', 'septanm', 'oktòb', 'novanm', 'desanm']

export interface PersonneFil { prenom: string, photo_url: string | null }

export interface EntreeFilAutre {
  type: string
  ville: string | null
  count: number
  libelle: string
  personnes?: PersonneFil[]
  details?: { palier: string | null, pays: string | null, nb_evenements: number | null, nb_villes?: number | null }
  derniere_activite?: string
  actuel?: boolean
}

export interface TextesFil {
  bienvenue: string
  badge: string
  souhaiteLui: string
  souhaiteLeur: string
  objectifAtteint: string
  voirVille: string
  villeDepuis: string
  villeLe: string
  villeActuelle: string
  premierVille: string
  villesOuvertes: string
  paliers: Record<string, string>
}

const STYLES: Record<string, { icone: Parameters<typeof Icone>[0]['nom'], fond: string, couleur: string }> = {
  nouveau_membre: { icone: 'nouveauMembre', fond: '#FBE7DE', couleur: '#C8431A' },
  badge_debloque: { icone: 'badge', fond: '#FAF0D2', couleur: '#9A7410' },
  palier_anciennete: { icone: 'palier', fond: '#F1E6DC', couleur: '#8C5A40' },
  anniversaire: { icone: 'gateau', fond: '#F9D9D0', couleur: '#C8431A' },
  objectif_enqueteur: { icone: 'cible', fond: '#E8EEF3', couleur: '#3E5A6A' },
  ville_top_changee: { icone: 'trophee', fond: '#C8431A', couleur: '#FFFFFF' },
  premier_en_ville: { icone: 'lieu', fond: '#FBE7DE', couleur: '#C8431A' },
}

function Avatar({ p, taille }: { p: PersonneFil, taille: number }) {
  return p.photo_url ? (
    // eslint-disable-next-line @next/next/no-img-element
    <img src={p.photo_url} alt="" style={{ width: taille, height: taille, borderRadius: '50%', objectFit: 'cover', border: '2px solid var(--lb-bord, #fff)', display: 'block' }} />
  ) : (
    <span style={{ width: taille, height: taille, borderRadius: '50%', background: '#8C5A40', color: '#fff', border: '2px solid var(--lb-bord, #fff)', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: Math.round(taille * 0.38), fontWeight: 'bold' }}>
      {getInitiales(p.prenom)}
    </span>
  )
}

export default function CarteFilAnsanm({ entree, href, photoVille, creditPhoto, libellePhoto, textes, locale = 'fr-FR' }: {
  entree: EntreeFilAutre, href: string | null, photoVille: string | null, creditPhoto?: CreditPhoto | null, libellePhoto?: string, textes: TextesFil, locale?: string
}) {
  const st = STYLES[entree.type] ?? { icone: 'badge' as const, fond: '#F1E6DC', couleur: '#8C5A40' }
  const personnes = entree.personnes ?? []
  const seul = personnes.length === 1 && entree.count === 1
  const sombre = entree.type === 'ville_top_changee'
  const chaude = entree.type === 'premier_en_ville' || entree.type === 'anniversaire'

  let detail: string | null = null
  let etiquette: string | null = null
  if (entree.type === 'nouveau_membre') etiquette = textes.bienvenue
  if (entree.type === 'badge_debloque') etiquette = textes.badge
  if (entree.type === 'palier_anciennete' && entree.details?.palier) etiquette = textes.paliers[entree.details.palier] ?? null
  if (entree.type === 'anniversaire') { detail = entree.count > 1 ? textes.souhaiteLeur : textes.souhaiteLui; etiquette = null }
  if (entree.type === 'objectif_enqueteur') detail = textes.objectifAtteint
  if (entree.type === 'premier_en_ville') {
    etiquette = textes.premierVille
    const nbVilles = entree.details?.nb_villes ?? 0
    if (entree.count === 1 && nbVilles > 1) detail = textes.villesOuvertes.replace('{n}', String(nbVilles))
  }
  if (sombre && entree.ville) detail = textes.voirVille.replace('{ville}', entree.ville)
  // Ville n° 1 : date pour distinguer l'actuelle des précédentes (7 déc. 2026)
  const passee = sombre && entree.actuel === false
  if (sombre && entree.derniere_activite) {
    const d = new Date(entree.derniere_activite)
    if (!Number.isNaN(d.getTime())) {
      const brute = new Intl.DateTimeFormat(locale, { day: 'numeric', month: 'long', year: 'numeric' }).format(d)
      // Français : « 1er décembre », pas « 1 décembre »
      // Créole : mois en créole (« 7 desanm 2026 »)
      const date = locale === 'fr-HT'
        ? `${d.getDate()} ${MOIS_HT[d.getMonth()]} ${d.getFullYear()}`
        : locale === 'fr-FR' ? brute.replace(/^1 /, '1er ') : brute
      const quand = (passee ? textes.villeLe : textes.villeDepuis).replace('{date}', date)
      detail = detail ? `${quand} · ${detail}` : quand
    }
    if (!passee) etiquette = textes.villeActuelle
  }

  const contenu = (
    <div className="cfa lb-apparait" style={{
      position: 'relative', overflow: 'hidden', display: 'flex', gap: 12, alignItems: 'center',
      // Cartes plus chaudes (19 déc. 2026) : crème teintée de la couleur du type au lieu du blanc
      background: sombre ? '#1A1410' : chaude ? 'linear-gradient(135deg,var(--lb-puce, #FFF1E4) 0%,var(--lb-puce, #FBD9C4) 100%)' : `linear-gradient(135deg,var(--lb-puce, #FFFBF5) 0%,${st.fond} 140%)`,
      border: `1px solid ${sombre ? '#1A1410' : chaude ? '#E8B79A' : 'var(--lb-bord, #EBD9C3)'}`,
      boxShadow: sombre ? undefined : '0 2px 8px color-mix(in srgb, var(--lb-accent, #C8431A) 7%, transparent)',
      borderRadius: 'calc(14px * var(--lb-rayon, 1))', padding: '10px 12px', color: sombre ? '#F7F2E8' : 'var(--lb-texte, #1A1410)',
      opacity: passee ? 0.72 : 1,
    }}>
      {sombre && photoVille && (
        <>
          <span style={{ position: 'absolute', inset: 0, backgroundImage: `${cssUrl(photoVille)}`, backgroundSize: 'cover', backgroundPosition: 'center', opacity: 0.35 }} />
          <span style={{ position: 'absolute', inset: 0, background: 'linear-gradient(90deg, rgba(26,20,16,.92) 35%, rgba(26,20,16,.55))' }} />
          {creditPhoto && (
            <span style={{ position: 'absolute', right: 8, bottom: 3, zIndex: 1, maxWidth: '60%', fontSize: 'calc(10px * var(--lb-echelle, 1))', color: '#C9B79F', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
              {libellePhoto ?? 'Photo'} : {texteCredit(creditPhoto) || 'Wikimedia Commons'} · Commons
            </span>
          )}
        </>
      )}
      <div style={{ position: 'relative', flex: 'none' }}>
        {seul ? (
          <>
            <Avatar p={personnes[0]} taille={44} />
            <span style={{ position: 'absolute', right: -4, bottom: -4, width: 20, height: 20, borderRadius: 'calc(7px * var(--lb-rayon, 1))', background: st.fond, color: st.couleur, display: 'flex', alignItems: 'center', justifyContent: 'center', border: '2px solid var(--lb-bord, #fff)' }}>
              <Icone nom={st.icone} taille={12} />
            </span>
          </>
        ) : (
          <span style={{ width: 40, height: 40, borderRadius: 'calc(12px * var(--lb-rayon, 1))', background: st.fond, color: st.couleur, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
            <Icone nom={st.icone} taille={20} />
          </span>
        )}
      </div>
      <div style={{ position: 'relative', minWidth: 0, flex: 1 }}>
        <p style={{ margin: 0, fontSize: 'calc(13px * var(--lb-echelle, 1))', fontWeight: 'bold', lineHeight: 1.35 }}>{entree.libelle}</p>
        {detail && <p style={{ margin: '2px 0 0', fontSize: 'calc(12px * var(--lb-echelle, 1))', color: sombre ? '#D9C9B0' : 'var(--lb-doux, #8C5A40)' }}>{detail}</p>}
        {!seul && personnes.length > 1 && (
          <div style={{ display: 'flex', marginTop: 6 }}>
            {personnes.map((p, i) => (
              <span key={i} style={{ marginLeft: i === 0 ? 0 : -7 }}><Avatar p={p} taille={24} /></span>
            ))}
          </div>
        )}
        {entree.type === 'objectif_enqueteur' && (
          <div style={{ background: 'var(--lb-puce, #F1EBE1)', borderRadius: 'calc(6px * var(--lb-rayon, 1))', height: 5, marginTop: 6, overflow: 'hidden' }}>
            <div style={{ width: '100%', height: '100%', background: 'var(--lb-accent, #C8431A)' }} />
          </div>
        )}
      </div>
      {etiquette && (
        <span style={{ position: 'relative', flex: 'none', fontSize: 'calc(11px * var(--lb-echelle, 1))', fontWeight: 'bold', padding: '3px 9px', borderRadius: 'calc(10px * var(--lb-rayon, 1))', background: chaude || sombre ? 'var(--lb-accent, #C8431A)' : st.fond, color: chaude || sombre ? '#fff' : st.couleur }}>
          {etiquette}
        </span>
      )}
      {sombre && <span style={{ position: 'relative', color: '#E8865F', fontSize: 'calc(18px * var(--lb-echelle, 1))' }}>→</span>}
    </div>
  )

  return href
    ? <a href={href} style={{ textDecoration: 'none', display: 'block' }}>{contenu}</a>
    : contenu
}
