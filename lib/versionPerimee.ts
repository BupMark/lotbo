// Page ouverte pendant une mise en ligne : le navigateur demande un fichier de l'ancienne
// version, déjà supprimé (404). Relancer le rendu ne sert à rien, il faut recharger la page.
// On le fait tout seul, trois fois au plus : la nouvelle version met quelques secondes à
// arriver partout (constaté le 22 déc. 2026, encore visible 17 s après la mise en ligne).
//
// Deux moments :
//  - pendant le premier chargement : SCRIPT_VERSION_PERIMEE, dans le <head> (React n'est pas
//    encore là, la page resterait figée) ;
//  - plus tard, quand une page d'erreur s'affiche : lib/useVersionPerimee.ts.

const CLE = 'lotbo_version_perimee'
const DELAIS_MS = [1000, 5000, 12000]
const OUBLI_MS = 120_000   // après deux minutes, on repart de zéro

declare global {
  interface Window { __lotboRecharge?: boolean }   // rechargement déjà programmé par le script du <head>
}

export function estVersionPerimee(erreur: Error): boolean {
  return erreur.name === 'ChunkLoadError'
    || /failed to load chunk|loading (css )?chunk .* failed|dynamically imported module|importing a module script failed/i.test(erreur.message)
}

function essaisRecents(): number {
  const [nb, le] = (sessionStorage.getItem(CLE) ?? '').split('|').map(Number)
  return nb > 0 && Date.now() - le < OUBLI_MS ? nb : 0
}

/** Délai avant le prochain rechargement ; null s'il ne faut pas (ou plus) recharger tout seul. */
export function prochainDelai(erreur: Error): number | null {
  if (typeof window === 'undefined' || !estVersionPerimee(erreur) || !navigator.onLine) return null
  try {
    return DELAIS_MS[essaisRecents()] ?? null
  } catch {
    return null   // stockage bloqué : sans compteur, on risquerait une boucle
  }
}

export function compterEtRecharger(): void {
  try {
    sessionStorage.setItem(CLE, `${essaisRecents() + 1}|${Date.now()}`)
  } catch {
    return
  }
  window.location.reload()
}

// Même règle que ci-dessus, en JavaScript simple. S'arrête à la fin du premier chargement :
// ensuite, un fichier préchargé en arrière-plan ne doit pas recharger la page (saisie perdue).
export const SCRIPT_VERSION_PERIMEE = `(function(){
var cle=${JSON.stringify(CLE)},delais=${JSON.stringify(DELAIS_MS)};
function surErreur(e){
  var c=e.target,u=c&&(c.tagName==='SCRIPT'?c.src:c.tagName==='LINK'&&c.rel==='stylesheet'?c.href:'');
  if(!u||u.indexOf('/_next/static/')<0||window.__lotboRecharge||!navigator.onLine)return;
  try{
    var p=(sessionStorage.getItem(cle)||'').split('|').map(Number);
    var n=p[0]>0&&Date.now()-p[1]<${OUBLI_MS}?p[0]:0;
    if(delais[n]===undefined)return;
    sessionStorage.setItem(cle,(n+1)+'|'+Date.now());
    window.__lotboRecharge=true;
    setTimeout(function(){location.reload()},delais[n]);
  }catch(x){}
}
addEventListener('error',surErreur,true);
addEventListener('load',function(){removeEventListener('error',surErreur,true)});
})()`
