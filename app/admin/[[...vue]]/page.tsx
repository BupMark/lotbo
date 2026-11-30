import AdminApp from '../../../components/admin/AdminApp'

// Une seule application admin pour toutes les adresses /admin/… :
// la vue affichée est lue dans l'adresse (voir components/admin/vuesAdmin.ts).
export default function PageAdmin() {
  return <AdminApp />
}
