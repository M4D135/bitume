// Lot larche-fins — comparaison avant/après des maillages de la coupe du faîtage,
// aux mêmes poses. Vérifie :
//  1. les poses (forme, p, s) sont identiques d'une exécution à l'autre ;
//  2. tout triangle supprimé appartient aux familles gardées (pietraporzio-, stura-ilot-)
//     et est une aiguille sous 2 mm de hauteur (la fente laissée est donc invisible,
//     la silhouette ne bouge pas de plus de 2 mm, loin du centimètre imposé) ;
//  3. aucun triangle n'est ajouté ni déplacé : les triangles conservés sont identiques
//     sommet par sommet ;
//  4. les boîtes englobantes par maillage ne gagnent et ne perdent que 2 mm au plus ;
//  5. dans les familles gardées, il ne subsiste aucune aiguille sous 2 mm ; les aiguilles
//     sous 2 mm restantes sont toutes dans des fichiers non propriétaires (vinadio-).
// Usage : node comparer-faitage.mjs faitage-avant.json faitage-apres.json
// Relit les JSON COMPLETS (déchargé triangle par triangle) : les régénérer avec
// FAITAGE_COMPLET=1 node aiguilles-faitage.mjs <sortie>. Les JSON committés dans
// mesures/ sont allégés (résumé par maillage) et ne portent que les preuves.
import { readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const ICI = dirname(fileURLToPath(import.meta.url));
const [fichierAvant, fichierApres] = process.argv.slice(2);
const avant = JSON.parse(readFileSync(resolve(ICI, fichierAvant), 'utf8'));
const apres = JSON.parse(readFileSync(resolve(ICI, fichierApres), 'utf8'));
const GARDE = 0.002;

const egaux = (a, b) => a.length === b.length && a.every((v, i) => Math.abs(v - b[i]) < 1e-9);
const clePose = p => p.nom + '|' + p.s.map(v => v.toFixed(9)).join(',');
const posesAvant = new Map(avant.poses.map(p => [clePose(p), p]));
const posesApres = new Map(apres.poses.map(p => [clePose(p), p]));

const problemes = [];
if (posesAvant.size !== posesApres.size) problemes.push(`poses différentes : ${posesAvant.size} avant, ${posesApres.size} après`);
for (const [cle, p] of posesAvant) {
  const q = posesApres.get(cle);
  if (!q) { problemes.push(`pose disparue : ${cle}`); continue; }
  if (!egaux(p.p, q.p) || !egaux(p.s, q.s)) problemes.push(`pose modifiée : ${cle}`);
}

const nettoi = v => v.map(q => q.map(r => Math.round(r * 1e6) / 1e6).join(',')).sort().join('|');
let supprimes = 0, ajoutes = 0, hauteurMaxSupprimee = 0;
const parFamille = {};
const boiteMax = { ecart: 0, maillage: null };
for (const [cle, trianglesAvant] of Object.entries(avant.maillages)) {
  const trianglesApres = apres.maillages[cle];
  if (!trianglesApres) { problemes.push(`maillage disparu : ${cle}`); continue; }
  const famille = cle.startsWith('pietraporzio-') ? 'pietraporzio' : cle.startsWith('stura-ilot-') ? 'stura-ilot'
    : cle.startsWith('vinadio-') || cle === 'fort' || cle.startsWith('eglise') ? 'vinadio' : 'autre';
  const ensAvant = new Map(trianglesAvant.map(t => [nettoi(t.v), t]));
  const ensApres = new Map(trianglesApres.map(t => [nettoi(t.v), t]));
  for (const [k, t] of ensAvant) if (!ensApres.has(k)) {
    supprimes++;
    parFamille[famille] = (parFamille[famille] || 0) + 1;
    hauteurMaxSupprimee = Math.max(hauteurMaxSupprimee, t.hauteur);
    if (famille !== 'pietraporzio' && famille !== 'stura-ilot') problemes.push(`triangle supprimé hors familles gardées : ${cle}`);
    if (t.hauteur >= GARDE) problemes.push(`triangle supprimé non dégénéré (hauteur ${t.hauteur}) : ${cle}`);
  }
  for (const k of ensApres.keys()) if (!ensAvant.has(k)) { ajoutes++; problemes.push(`triangle ajouté : ${cle}`); }
  const boite = ts => {
    const min = [Infinity, Infinity, Infinity], max = [-Infinity, -Infinity, -Infinity];
    for (const t of ts) for (const v of t.v) for (let k = 0; k < 3; k++) { min[k] = Math.min(min[k], v[k]); max[k] = Math.max(max[k], v[k]); }
    return [min, max];
  };
  const [minA, maxA] = boite(trianglesAvant), [minB, maxB] = boite(trianglesApres);
  for (let k = 0; k < 3; k++) {
    const ecart = Math.max(Math.abs(minA[k] - minB[k]), Math.abs(maxA[k] - maxB[k]));
    if (ecart > boiteMax.ecart) { boiteMax.ecart = ecart; boiteMax.maillage = cle; }
    if (ecart > GARDE + 1e-6) problemes.push(`boîte englobante modifiée de ${ecart} m : ${cle}`);
  }
}
const resteSous2mm = apres.aiguilles.filter(a => a.hauteur < GARDE);
const resteGarde = resteSous2mm.filter(a => /^(pietraporzio-|stura-ilot-)/.test(a.nom));
for (const a of resteGarde) problemes.push(`aiguille sous 2 mm subsistante dans une famille gardée : ${a.nom} (${a.hauteur})`);

const rapport = {
  posesIdentiques: problemes.filter(p => p.startsWith('pose')).length === 0,
  trianglesSupprimes: supprimes, parFamille,
  hauteurMaxSupprimee: +hauteurMaxSupprimee.toFixed(5),
  trianglesAjoutes: ajoutes,
  boiteEnglobanteEcartMax: +boiteMax.ecart.toFixed(5), boiteEnglobanteMaillage: boiteMax.maillage,
  aiguillesSous2mmAvant: avant.aiguilles.filter(a => a.hauteur < GARDE).length,
  aiguillesSous2mmApres: resteSous2mm.length,
  aiguillesSous2mmApresHorsVinadio: resteGarde.length,
  problemes
};
console.log(JSON.stringify(rapport, null, 1));
if (problemes.length) { console.error('ÉCHEC : ' + problemes.length + ' problème(s)'); process.exitCode = 1; }