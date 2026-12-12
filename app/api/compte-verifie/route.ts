import { NextResponse } from 'next/server'
import { makeAdminClient, verifierUtilisateurConnecte } from '../../../lib/adminAuth'
import { fonctionnaliteVisible } from '../../../lib/fonctionnalites'

// Coche « compte vérifié » du membre connecté (12 déc. 2026), pour son profil privé.
// GET → { visible, active, verifie }. Interrupteur « compte_verifie » fermé : réservé au futur plan payant,
// le profil affiche « Bientôt disponible ». Les admins LOTBO voient la coche en aperçu.
export async function GET(request: Request) {
  const acces = await verifierUtilisateurConnecte(request)
  if (!acces.ok || !acces.userId) return NextResponse.json({ error: 'CONNEXION' }, { status: 401 })
  const db = makeAdminClient()
  const { visible, active } = await fonctionnaliteVisible(db, 'compte_verifie', acces.userId)
  let verifie = false
  if (visible) {
    const { data, error } = await db.from('profiles').select('verifie').eq('id', acces.userId).maybeSingle()
    verifie = !error && !!(data as { verifie: boolean | null } | null)?.verifie
  }
  return NextResponse.json({ visible, active, verifie }, { headers: { 'Cache-Control': 'private, no-store' } })
}
