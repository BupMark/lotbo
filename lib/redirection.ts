// SEC E6 — N'accepte comme destination de redirection qu'un chemin interne
// à l'app (« /profil », « /evenement/123?x=1 »). Tout le reste — URL
// absolue, « //site », « /\site », « @site », « javascript: » — devient « / ».
// Empêche la redirection vers un site pirate après connexion et
// l'exécution de script via ?redirect=javascript:…

export function cheminInterne(valeur: string | null | undefined, defaut = '/'): string {
  if (!valeur) return defaut
  const v = valeur.trim()
  if (v.length > 500) return defaut
  if (!v.startsWith('/')) return defaut
  if (v.startsWith('//') || v.startsWith('/\\')) return defaut
  // Caractères de contrôle (tabulation, retour ligne) : contournements connus
  for (let i = 0; i < v.length; i++) {
    if (v.charCodeAt(i) < 0x20) return defaut
  }
  if (v.includes('\\')) return defaut
  return v
}
