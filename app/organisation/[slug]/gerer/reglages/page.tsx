'use client'

import ModifierOrganisation from '../../modifier/page'
import PageParametresOrg from '../../parametres/page'
import { useDonneesGestion } from '../../../../../lib/organisation/contexteGestion'

// Réglages = profil de l'organisation (owner et admin) + visibilité (owner)
export default function ReglagesGestion() {
  const donnees = useDonneesGestion()
  if (!donnees) return null
  return (
    <>
      <ModifierOrganisation />
      {donnees.role === 'owner' && <PageParametresOrg />}
    </>
  )
}
