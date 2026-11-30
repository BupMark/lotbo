// url() CSS sûre pour les images distantes : guillemets + échappement.
// Sans guillemets, un nom de fichier Commons contenant des parenthèses
// (« Las_Vegas_(2019).jpg ») rend la règle invalide et l'image ne s'affiche pas.
export function cssUrl(u: string): string {
  return `url("${u.replace(/["\\\n\r]/g, c => encodeURIComponent(c))}")`
}
