'use client'

// « Partager sur Ansanm » (maquette validée le 19 déc. 2026, écrans 1 et 3).
// Bloc posé dans la fenêtre de palier et dans la carte « Je serai là » : le membre choisit le public
// à chaque partage (« Mes abonnés » / « Tout Ansanm »), publie, change le public ou retire sa carte.
// Invisible tant que l'interrupteur « social_leger » est fermé, et pour un profil privé.

import { useEffect, useState } from 'react'
import { Icone } from '../IconesEvenement'
import { useSocialVisible } from '../social/useSocialVisible'
import { entetesSociaux, remplirTexte } from '../social/OutilsSociaux'
import { useLangue } from '../../lib/useLangue'
import { getTraductions } from '../../lib/i18n'
import {
  PUBLIC_PAR_DEFAUT, type ExpressionAnsanm, type MonPartage, type PublicPartage, type TypePartage,
} from '../../lib/partagesAnsanm'

interface TextesPartage {
  titre: string; titreSeraiLa: string; tous: string; tousAide: string; abonnes: string; abonnesAide: string; recommande: string
  aidePalier: string; aideSeraiLa: string; publier: string; publie: string; retirer: string; changerPublic: string; voirFil: string
  expressionLibre: string; prive: string; erreur: string; publicAbonnes: string; publicTous: string
}

type Props = { type: TypePartage; anniversaireId?: string; evenementId?: string; expression?: ExpressionAnsanm | null; theme?: 'clair' | 'blanc' }

export default function PartagerSurAnsanm({ type, anniversaireId, evenementId, expression = null, theme = 'clair' }: Props) {
  const socialVisible = useSocialVisible()
  const { langue } = useLangue()
  const t = getTraductions(langue).social.partage as TextesPartage
  const tRestreint = (getTraductions(langue).social.membre as { restreint: string }).restreint
  const [charge, setCharge] = useState(false)
  const [prive, setPrive] = useState(false)
  const [mien, setMien] = useState<MonPartage | null>(null)
  const [publicChoisi, setPublicChoisi] = useState<PublicPartage>(PUBLIC_PAR_DEFAUT[type])
  const [envoi, setEnvoi] = useState(false)
  const [erreur, setErreur] = useState<string | null>(null)
  const cible = type === 'palier' ? anniversaireId : evenementId

  useEffect(() => {
    if (!socialVisible || !cible) return
    let actif = true
    void (async () => {
      const cle = type === 'palier' ? 'anniversaire_id' : 'evenement_id'
      const r = await fetch(`/api/ansanm/partages?${cle}=${encodeURIComponent(cible)}`, { headers: await entetesSociaux() }).catch(() => null)
      const d = r?.ok ? await r.json() as { partage: MonPartage | null; prive: boolean; peut: boolean } : null
      if (!actif || !d?.peut) return
      setPrive(d.prive); setMien(d.partage); if (d.partage) setPublicChoisi(d.partage.public)
      setCharge(true)
    })()
    return () => { actif = false }
  }, [socialVisible, cible, type])

  if (!socialVisible || !cible || !charge) return null
  if (prive) return <p style={{ fontSize: 12, color: '#8C5A40', margin: 0 }}>{t.prive}</p>

  const sansExpression = type === 'serai_la' && !expression
  const libellePublic = (p: PublicPartage) => p === 'tous' ? t.publicTous : t.publicAbonnes

  const appeler = async (methode: 'POST' | 'PATCH' | 'DELETE', pub: PublicPartage) => {
    if (envoi) return
    setEnvoi(true); setErreur(null)
    const url = methode === 'POST' ? '/api/ansanm/partages' : `/api/ansanm/partages/${mien?.id ?? ''}`
    const corps = methode === 'POST'
      ? { type, public: pub, ...(type === 'palier' ? { anniversaire_id: anniversaireId } : { evenement_id: evenementId, expression }) }
      : methode === 'PATCH' ? { public: pub } : undefined
    const r = await fetch(url, { method: methode, headers: await entetesSociaux(), body: corps ? JSON.stringify(corps) : undefined }).catch(() => null)
    const d = r ? await r.json().catch(() => null) as { partage?: MonPartage; error?: string } | null : null
    if (r?.ok) setMien(methode === 'DELETE' ? null : d?.partage ?? null)
    else setErreur(d?.error === 'RESTREINT' ? tRestreint : d?.error === 'PRIVE' ? t.prive : t.erreur)
    setEnvoi(false)
  }

  const choisir = (p: PublicPartage) => {
    setPublicChoisi(p)
    if (mien && mien.public !== p) void appeler('PATCH', p)
  }

  const choix = (p: PublicPartage) => {
    const actif = publicChoisi === p
    const recommande = p === PUBLIC_PAR_DEFAUT[type] && type === 'serai_la'
    return (
      <button key={p} type="button" role="radio" aria-checked={actif} onClick={() => choisir(p)} disabled={envoi}
        style={{
          display: 'flex', gap: 8, alignItems: 'flex-start', textAlign: 'left', cursor: 'pointer', font: 'inherit',
          background: actif ? '#FBEDE7' : '#fff', border: `1.5px solid ${actif ? '#C8431A' : '#E8E0D0'}`, borderRadius: 12, padding: 10, color: '#1A1410',
        }}>
        <span aria-hidden="true" style={{ width: 16, height: 16, borderRadius: '50%', flex: 'none', marginTop: 1, boxSizing: 'border-box', border: actif ? '5px solid #C8431A' : '2px solid #C9B79F' }} />
        <span style={{ fontSize: 12, lineHeight: 1.35 }}>
          <b style={{ display: 'flex', alignItems: 'center', gap: 4, fontSize: 13, marginBottom: 2 }}>
            <Icone nom={p === 'tous' ? 'globe' : 'cadenas'} taille={12} />{p === 'tous' ? t.tous : t.abonnes}
          </b>
          {recommande ? t.recommande : p === 'tous' ? t.tousAide : t.abonnesAide}
        </span>
      </button>
    )
  }

  const ordre: PublicPartage[] = type === 'palier' ? ['tous', 'abonnes'] : ['abonnes', 'tous']
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 10, ...(theme === 'blanc' ? { background: '#fff', border: '1px solid #E8E0D0', borderRadius: 14, padding: 14 } : {}) }}>
      <p style={{ margin: 0, fontSize: 14, fontWeight: 700, color: '#1A1410', display: 'flex', alignItems: 'center', gap: 8 }}>
        <span style={{ color: '#C8431A', display: 'inline-flex' }}><Icone nom="equipe" taille={18} /></span>
        {mien ? remplirTexte(t.publie, { public: libellePublic(mien.public) }) : type === 'palier' ? t.titre : t.titreSeraiLa}
      </p>
      {sansExpression ? (
        <p style={{ margin: 0, fontSize: 12, color: '#8C5A40', background: '#F1E6DC', borderRadius: 10, padding: '8px 10px', lineHeight: 1.4, display: 'flex', gap: 6 }}>
          <Icone nom="info" taille={14} />{t.expressionLibre}
        </p>
      ) : (
        <>
          <div role="radiogroup" aria-label={mien ? t.changerPublic : t.titre} style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
            {ordre.map(choix)}
          </div>
          {!mien && <p style={{ margin: 0, fontSize: 12, color: '#8C5A40', lineHeight: 1.45 }}>{type === 'palier' ? t.aidePalier : t.aideSeraiLa}</p>}
          {mien ? (
            <div style={{ display: 'flex', gap: 8 }}>
              <a href="/ansanm" style={{ flex: 1, textAlign: 'center', background: '#fff', border: '1px solid #E8E0D0', borderRadius: 12, padding: 10, fontSize: 13, fontWeight: 700, color: '#1A1410', textDecoration: 'none' }}>{t.voirFil}</a>
              <button type="button" onClick={() => void appeler('DELETE', publicChoisi)} disabled={envoi}
                style={{ flex: 1, background: '#fff', border: '1px solid #E8E0D0', borderRadius: 12, padding: 10, fontSize: 13, fontWeight: 700, color: '#C8431A', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 6 }}>
                <Icone nom="corbeille" taille={14} />{t.retirer}</button>
            </div>
          ) : (
            <button type="button" onClick={() => void appeler('POST', publicChoisi)} disabled={envoi}
              style={{ background: '#C8431A', color: '#fff', border: 'none', borderRadius: 12, padding: 12, fontWeight: 700, fontSize: 14, cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 8, opacity: envoi ? 0.7 : 1 }}>
              <Icone nom="partager" taille={16} />{t.publier}</button>
          )}
        </>
      )}
      {erreur && <p role="alert" style={{ margin: 0, fontSize: 12, color: '#b42828' }}>{erreur}</p>}
    </div>
  )
}
