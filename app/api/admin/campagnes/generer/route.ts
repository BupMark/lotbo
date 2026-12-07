import { NextResponse } from 'next/server'
import { verifierAdmin } from '../../../../../lib/adminAuth'
import { analyserTexteIA, IaIndisponibleError } from '../../../../../lib/ia'
import {
  CIBLAGES, TONS_CAMPAGNE, TYPES_CAMPAGNE, lireTextesGeneres, promptCampagne,
  type Ciblage, type DemandeTexteIA, type TonCampagne, type TypeCampagne,
} from '../../../../../lib/campagnesAnsanm'

// Campagnes Ansanm : « Écrire avec l'IA » (7 déc. 2026).
// POST { sujet, idee, ton, type, ciblage, … } → { textes: { fr|en|es|pt|ht: { titre, description, bouton } } }
// Rien n'est enregistré ici : l'admin relit, corrige, puis accepte dans le formulaire.

const MAX_PAR_HEURE = 20
const usages = new Map<string, number[]>() // limite indicative par instance (protège le budget IA)

function chaine(v: unknown, max: number): string {
  return typeof v === 'string' ? v.trim().slice(0, max) : ''
}
function liste(v: unknown): string[] {
  return Array.isArray(v) ? v.filter((x): x is string => typeof x === 'string').map(x => x.trim()).filter(Boolean).slice(0, 30) : []
}
function parmi<T extends string>(v: unknown, valeurs: readonly T[], defaut: T): T {
  return typeof v === 'string' && (valeurs as readonly string[]).includes(v) ? v as T : defaut
}

export async function POST(request: Request) {
  const acces = await verifierAdmin(request)
  if (!acces.ok) return NextResponse.json({ error: 'Non autorisé' }, { status: 401 })

  const maintenant = Date.now()
  const recents = (usages.get(acces.userId) ?? []).filter(t => maintenant - t < 3_600_000)
  if (recents.length >= MAX_PAR_HEURE) return NextResponse.json({ error: 'LIMITE' }, { status: 429 })

  const corps: unknown = await request.json().catch(() => null)
  const b = (typeof corps === 'object' && corps !== null ? corps : {}) as Record<string, unknown>
  const demande: DemandeTexteIA = {
    sujet: chaine(b.sujet, 200),
    idee: chaine(b.idee, 400),
    ton: parmi<TonCampagne>(b.ton, TONS_CAMPAGNE, 'chaleureux'),
    type: parmi<TypeCampagne>(b.type, TYPES_CAMPAGNE, 'grand_evenement'),
    ciblage: parmi<Ciblage>(b.ciblage, CIBLAGES, 'monde'),
    ciblage_pays: liste(b.ciblage_pays),
    ciblage_villes: liste(b.ciblage_villes),
    filtre_ville: chaine(b.filtre_ville, 120) || null,
    filtre_categorie: chaine(b.filtre_categorie, 60) || null,
    filtre_mot_cle: chaine(b.filtre_mot_cle, 120) || null,
    lien: chaine(b.lien, 500) || null,
  }
  if (!demande.sujet) return NextResponse.json({ error: 'SUJET' }, { status: 400 })

  recents.push(maintenant)
  usages.set(acces.userId, recents)

  try {
    const brut = await analyserTexteIA(promptCampagne(demande), '')
    const textes = lireTextesGeneres(brut)
    if (!textes) return NextResponse.json({ error: 'REPONSE' }, { status: 502 })
    return NextResponse.json({ textes })
  } catch (e) {
    if (e instanceof IaIndisponibleError) return NextResponse.json({ error: 'IA_INDISPONIBLE' }, { status: 503 })
    console.error('[campagnes/generer]', e instanceof Error ? e.message : 'erreur')
    return NextResponse.json({ error: 'REPONSE' }, { status: 502 })
  }
}
