// Carte d'anniversaire LOTBO en image (next/og) — serveur uniquement.
// Formats : portrait 1080×1350 (réseaux), story 1080×1920, og 1200×630 (aperçu de lien).

import { ImageResponse } from 'next/og'
import { readFile } from 'node:fs/promises'
import { join } from 'node:path'
import { createClient } from '@supabase/supabase-js'
import type { Langue } from './i18n'
import {
  type StatsAnniversaire, TEXTES_ANNIV, remplirA, libellePalier, chiffresCarte, lignesNonContributeur,
  estContributeur, initiales, langueAnniv,
} from './textesAnniversaire'
import { libelleBadge } from './anniversaireLotbo'

export type FormatCarte = 'portrait' | 'story' | 'og'
export const TAILLES: Record<FormatCarte, { width: number; height: number }> = {
  portrait: { width: 1080, height: 1350 }, story: { width: 1080, height: 1920 }, og: { width: 1200, height: 630 },
}

// DM Sans (police de l'app, licence OFL) : regular + gras
let polices: Promise<{ name: string; data: Buffer; weight: 400 | 700; style: 'normal' }[]> | null = null
function chargerPolices() {
  polices ??= Promise.all([400, 700].map(async w => ({
    name: 'DM Sans', weight: w as 400 | 700, style: 'normal' as const,
    data: await readFile(join(process.cwd(), 'assets/fonts', `DMSans-${w}.woff`)),
  })))
  return polices
}

export interface Anniversaire { id: string; palier: string; langue: Langue; stats: StatsAnniversaire }

export async function chargerAnniversaire(id: string): Promise<Anniversaire | null> {
  if (!/^[0-9a-f-]{36}$/i.test(id) || !process.env.SUPABASE_SERVICE_ROLE_KEY) return null
  const admin = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY,
    { auth: { autoRefreshToken: false, persistSession: false } })
  const { data } = await admin.from('anniversaires_lotbo').select('id, palier, langue, stats').eq('id', id).maybeSingle()
  const a = data as { id: string; palier: string; langue: string; stats: StatsAnniversaire } | null
  if (!a || !a.stats || !('prenom' in a.stats)) return null
  return { id: a.id, palier: a.palier, langue: langueAnniv(a.langue), stats: a.stats }
}

/** Photo de profil en data URL (JPEG/PNG seulement) ; null si indisponible */
async function photoDataUrl(url: string | null): Promise<string | null> {
  if (!url) return null
  try {
    const r = await fetch(url, { signal: AbortSignal.timeout(6000) })
    const type = (r.headers.get('content-type') ?? '').split(';')[0]
    if (!r.ok || !['image/jpeg', 'image/png'].includes(type)) return null
    const octets = Buffer.from(await r.arrayBuffer())
    if (octets.length > 3 * 1024 * 1024) return null
    return `data:${type};base64,${octets.toString('base64')}`
  } catch { return null }
}

export async function imageCarte(a: Anniversaire, format: FormatCarte): Promise<ImageResponse> {
  const { width, height } = TAILLES[format]
  const t = TEXTES_ANNIV[a.langue]
  const s = a.stats
  const contrib = estContributeur(s)
  const photo = await photoDataUrl(s.photo_url)
  const k = format === 'og' ? 0.62 : 1                          // échelle des textes
  const clair = contrib ? '#F7F2E8' : '#1A1410'
  const doux = contrib ? 'rgba(247,242,232,.82)' : '#5C4A3E'
  const accent = contrib ? '#F7F2E8' : '#C8431A'
  const fond = contrib
    ? 'linear-gradient(160deg, #C8431A 0%, #8C3A18 45%, #1A1410 100%)'
    : 'linear-gradient(160deg, #F7F2E8 0%, #F1D9C6 55%, #E8865F 100%)'
  const taillePhoto = Math.round(180 * k)

  const avatar = photo
    // eslint-disable-next-line @next/next/no-img-element
    ? <img src={photo} width={taillePhoto} height={taillePhoto} style={{ borderRadius: taillePhoto, border: `${Math.round(8 * k)}px solid #F7F2E8`, objectFit: 'cover' }} />
    : <div style={{ width: taillePhoto, height: taillePhoto, borderRadius: taillePhoto, border: `${Math.round(8 * k)}px solid #F7F2E8`, background: contrib ? '#B98C6E' : '#C8431A', color: '#fff', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: Math.round(64 * k), fontWeight: 700 }}>{initiales(s.prenom)}</div>

  const titre = (
    <div style={{ display: 'flex', flexDirection: 'column' }}>
      <div style={{ fontSize: Math.round(42 * k), color: doux }}>{remplirA(t.fete, { prenom: s.prenom })}</div>
      <div style={{ fontSize: Math.round(170 * k), fontWeight: 700, lineHeight: 1, color: accent, letterSpacing: -2 }}>{libellePalier(a.palier, a.langue)}</div>
      <div style={{ fontSize: Math.round(42 * k), color: doux }}>{t.surLotbo}</div>
    </div>
  )

  const chiffres = contrib
    ? (
      <div style={{ display: 'flex', flexWrap: 'wrap', width: format === 'og' ? 560 : '100%' }}>
        {chiffresCarte(s, a.langue, libelleBadge(s.badge, a.langue)).map(c => (
          <div key={c.libelle} style={{ display: 'flex', flexDirection: 'column', width: '50%', marginBottom: Math.round(36 * k) }}>
            <div style={{ fontSize: Math.round((c.valeur.length > 9 ? 52 : 76) * k), fontWeight: 700, color: clair, lineHeight: 1.05, paddingRight: 16 }}>{c.valeur}</div>
            <div style={{ fontSize: Math.round(34 * k), color: doux }}>{c.libelle}</div>
          </div>
        ))}
      </div>
    )
    : (
      <div style={{ display: 'flex', flexDirection: 'column' }}>
        {lignesNonContributeur(s, a.langue).map(l => (
          <div key={l} style={{ fontSize: Math.round(44 * k), color: doux, marginBottom: Math.round(14 * k) }}>{l}</div>
        ))}
      </div>
    )

  const marque = <div style={{ fontSize: Math.round(48 * k), fontWeight: 700, color: accent, letterSpacing: 2 }}>LOTBO</div>
  const pied = <div style={{ fontSize: Math.round(32 * k), color: doux }}>{`${t.slogan} · lotbo.app`}</div>

  const contenu = format === 'og'
    ? (
      <div style={{ display: 'flex', width: '100%', height: '100%', padding: 56 }}>
        <div style={{ display: 'flex', flexDirection: 'column', justifyContent: 'space-between', width: 520 }}>
          <div style={{ display: 'flex', alignItems: 'center' }}>{avatar}<div style={{ display: 'flex', marginLeft: 24 }}>{marque}</div></div>
          {titre}
          {pied}
        </div>
        <div style={{ display: 'flex', alignItems: 'center', marginLeft: 40 }}>{chiffres}</div>
      </div>
    )
    : (
      <div style={{ display: 'flex', flexDirection: 'column', width: '100%', height: '100%', padding: format === 'story' ? '140px 90px 120px' : '80px 90px' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>{marque}{avatar}</div>
        <div style={{ display: 'flex', marginTop: format === 'story' ? 300 : 40, marginBottom: format === 'story' ? 120 : 60 }}>{titre}</div>
        {chiffres}
        <div style={{ display: 'flex', marginTop: 'auto' }}>{pied}</div>
      </div>
    )

  return new ImageResponse(
    <div style={{ display: 'flex', width: '100%', height: '100%', backgroundImage: fond, fontFamily: 'DM Sans' }}>{contenu}</div>,
    { width, height, fonts: await chargerPolices(), headers: { 'Cache-Control': 'public, max-age=86400' } },
  )
}
