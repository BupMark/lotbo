'use client'

import ModalStatistiquesOrganisation from '../../../../../components/ModalStatistiquesOrganisation'
import { useDonneesGestion } from '../../../../../lib/organisation/contexteGestion'

export default function StatistiquesGestion() {
  const donnees = useDonneesGestion()
  if (!donnees) return null
  return <ModalStatistiquesOrganisation organisationId={donnees.org.id} integre />
}
