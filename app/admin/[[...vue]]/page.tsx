import type { Metadata } from 'next'
import AdminApp from '../../../components/admin/AdminApp'
import { metaPrivee } from '../../../lib/seo'

export const metadata: Metadata = metaPrivee('Administration')

// Une seule application admin pour toutes les adresses /admin/… :
// la vue affichée est lue dans l'adresse (voir components/admin/vuesAdmin.ts).
export default function PageAdmin() {
  return <AdminApp />
}
