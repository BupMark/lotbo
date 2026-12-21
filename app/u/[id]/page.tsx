'use client'
export const dynamic = 'force-dynamic'
import { useEffect } from 'react'
import { useParams } from 'next/navigation'
export default function DeeplinkProfil() {
  const params = useParams()
  const id = params?.id as string
  useEffect(() => {
    // N° 16 : le lien partagé ouvre la page publique du membre ; tant que le social est fermé,
    // /membre/… renvoie elle-même vers son propre profil (ancien comportement).
    if (id) window.location.replace(`/membre/${encodeURIComponent(id)}?utm_source=share&utm_medium=deeplink&utm_campaign=profile`)
  }, [id])
  return <div style={{ minHeight:'100dvh', background:'var(--lb-fond, #F7F2E8)', display:'flex', alignItems:'center', justifyContent:'center' }}><p style={{ color:'var(--lb-doux, #8C5A40)' }}>Chargement…</p></div>
}
