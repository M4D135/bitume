// Lot vinadio-aiguilles — comparaison avant/après des maillages de la coupe du faîtage de
// Vinadio, aux mêmes poses (méthode du lot larche-fins, comparer-faitage.mjs, affinée).
//
// Échelle de la garde : dans batimentLocal, la garde mesure la hauteur 2·aire/plus grande
// arête en mètres monde avec l'échelle locale (largeur × montee × profondeur), comme dans
// src/pietraporzio.js. Pour les pans (toits), l'échelle de pose est exactement celle-ci
// (rive + montee) : toute aiguille supprimée y mesure < 2 mm et la fente est invisible —
// silhouette ≤ 2 mm. Pour les pignons, Vinadio les pose étirés dans la bande des murs
// (base → rive) et non à l'échelle de la montee comme à Pietraporzio : une aiguille de
// pignon supprimée peut mesurer plus de 2 mm à l'échelle de pose. Ces triangles sont
// coplanaires aux quads des murs du même maillage et contenus dans leur emprise : la
// paroi derrière les recouvre entièrement, la surface rendue ne change pas — variation
// de silhouette nulle. Vérifié numériquement ici : chaque triangle supprimé de
// facades/corps est couvert (les 3 sommets et le centroïde, barycentriques ≥ −tolérance)
// par un triangle conservé du même maillage, coplanaire.
//
// Vérifie :
//  1. les poses (forme, p, s) sont identiques d'une exécution à l'autre ;
//  2. tout triangle supprimé appartient aux familles gardées (la coupe de batimentLocal :
//     vinadio-ilot- bâti SS21, vinadio-eglise- église San Fiorenzo) ;
//  3. les supprimés des toits mesurent < 2 mm à l'échelle de pose (fente invisible) ;
//  4. les supprimés des facades/corps (pignons) sont couverts par des triangles conservés
//     coplanaires du même maillage (surface rendue inchangée) ;
//  5. aucun triangle n'est ajouté ni déplacé : les conservés sont identiques sommet par
//     sommet ; les boîtes englobantes par maillage ont un écart ≤ 2 mm ;
//  6. toute aiguille sous 2 mm de l'avant, dans une famille gardée, est supprimée ; il ne
//     subsiste aucune aiguille sous 2 mm dans les familles gardées ; les restantes sont
//     les triangulations gelées du fort (pas de coupe de faîtage, données non modifiées).
// Usage : node comparer-vinadio.mjs avant-complet.json apres-complet.json
// Relit les JSON COMPLETS (déchargé triangle par triangle) : les régénérer avec
// VINADIO_COMPLET=1 node aiguilles-vinadio.mjs <sortie>. Les JSON committés dans mesures/
// sont allégés (résumé par maillage) et ne portent que les preuves.
import { readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const ICI = dirname(fileURLToPath(import.meta.url));
const [fichierAvant, fichierApres] = process.argv.slice(2);
const avant = JSON.parse(readFileSync(resolve(ICI, fichierAvant), 'utf8'));
const apres = JSON.parse(readFileSync(resolve(ICI, fichierApres), 'utf8'));
const GARDE = 0.002;
const GARDEES = nom => /^(vinadio-ilot-|vinadio-eglise-)/.test(nom);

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
// Le point q est-il dans le triangle t (coplanaire), barycentriques ? tolérance barycentrique.
const dans = (t, q, tol) => {
  const [a, b, c] = t.v;
  const u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], v = [c[0] - a[0], c[1] - a[1], c[2] - a[2]];
  const n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]];
  const ln = Math.hypot(...n);
  if (ln < 1e-12) return false;
  const w = [q[0] - a[0], q[1] - a[1], q[2] - a[2]];
  if (Math.abs((w[0] * n[0] + w[1] * n[1] + w[2] * n[2]) / ln) > 1e-6) return false;
  const dot = (p, r) => p[0] * r[0] + p[1] * r[1] + p[2] * r[2];
  const m1 = dot(w, u), m2 = dot(w, v), m3 = dot(u, u), m4 = dot(u, v), m5 = dot(v, v);
  const det = m3 * m5 - m4 * m4;
  if (Math.abs(det) < 1e-12) return false;
  const beta = (m5 * m1 - m4 * m2) / det, gamma = (m3 * m2 - m4 * m1) / det;
  return (1 - beta - gamma) >= -tol && beta >= -tol && gamma >= -tol;
};
// Couverture : les 3 sommets et le centroïde du triangle supprimé sont dans des triangles
// conservés coplanaires du même maillage.
const couvert = (supp, conserves) => {
  const g = supp.v.reduce((s, q) => [s[0] + q[0] / 3, s[1] + q[1] / 3, s[2] + q[2] / 3], [0, 0, 0]);
  return [...supp.v, g].every(q => conserves.some(t => dans(t, q, 1e-6)));
};

let supprimes = 0, ajoutes = 0, hauteurMaxSupprimee = 0;
const parFamille = {};
const pignons = { supprimes: 0, couverts: 0, hauteurMax: 0 };
const boiteMax = { ecart: 0, maillage: null };
const cleFamille = cle => cle.startsWith('vinadio-ilot-') ? 'vinadio-ilot' : cle.startsWith('vinadio-eglise-') ? 'vinadio-eglise'
  : cle.startsWith('vinadio-fort') ? 'vinadio-fort' : 'autre';
for (const [cle, trianglesAvant] of Object.entries(avant.maillages)) {
  const trianglesApres = apres.maillages[cle];
  if (!trianglesApres) { problemes.push(`maillage disparu : ${cle}`); continue; }
  const nom = cle.split('|')[0];
  const famille = cleFamille(cle);
  const pans = /-toits$/.test(nom) || nom === 'vinadio-eglise-toit';
  const ensAvant = new Map(trianglesAvant.map(t => [nettoi(t.v), t]));
  const ensApres = new Map(trianglesApres.map(t => [nettoi(t.v), t]));
  for (const [k, t] of ensAvant) if (!ensApres.has(k)) {
    supprimes++;
    parFamille[famille] = (parFamille[famille] || 0) + 1;
    hauteurMaxSupprimee = Math.max(hauteurMaxSupprimee, t.hauteur);
    if (!GARDEES(cle)) problemes.push(`triangle supprimé hors familles gardées : ${cle}`);
    if (pans) {
      if (t.hauteur >= GARDE) problemes.push(`aiguille de pans supprimée mais ≥ 2 mm à l'échelle de pose (${(t.hauteur * 1000).toFixed(2)} mm) : ${cle}`);
    } else {
      // pignons (facades/corps) : la surface rendue doit être inchangée, couverture par un conservé coplanaire
      pignons.supprimes++;
      pignons.hauteurMax = Math.max(pignons.hauteurMax, t.hauteur);
      if (couvert(t, trianglesApres)) pignons.couverts++;
      else problemes.push(`pignon supprimé non couvert par un triangle conservé coplanaire : ${cle} (${(t.hauteur * 1000).toFixed(2)} mm)`);
    }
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
  // toute aiguille sous 2 mm de l'avant, dans une famille gardée, doit avoir disparu
  if (GARDEES(cle)) for (const t of trianglesAvant) {
    if (t.hauteur < GARDE && ensApres.has(nettoi(t.v))) problemes.push(`aiguille sous 2 mm de l'avant non supprimée : ${cle}`);
  }
}
const resteSous2mm = apres.aiguilles.filter(a => a.hauteur < GARDE);
const resteGarde = resteSous2mm.filter(a => GARDEES(a.nom));
for (const a of resteGarde) problemes.push(`aiguille sous 2 mm subsistante dans une famille gardée : ${a.nom} (${a.hauteur})`);

const rapport = {
  posesIdentiques: problemes.filter(p => p.startsWith('pose')).length === 0,
  trianglesSupprimes: supprimes, parFamille,
  hauteurMaxSupprimee: +hauteurMaxSupprimee.toFixed(5),
  pignons: { supprimes: pignons.supprimes, couverts: pignons.couverts, hauteurMaxMm: +(pignons.hauteurMax * 1000).toFixed(2) },
  trianglesAjoutes: ajoutes,
  boiteEnglobanteEcartMax: +boiteMax.ecart.toFixed(5), boiteEnglobanteMaillage: boiteMax.maillage,
  aiguillesSous2mmAvant: avant.aiguilles.filter(a => a.hauteur < GARDE).length,
  aiguillesSous2mmApres: resteSous2mm.length,
  aiguillesSous2mmApresHorsGardees: resteSous2mm.filter(a => !GARDEES(a.nom)).map(a => `${a.nom} (${(a.hauteur * 1000).toFixed(2)} mm)`),
  problemes
};
console.log(JSON.stringify(rapport, null, 1));
if (problemes.length) { console.error('ÉCHEC : ' + problemes.length + ' problème(s)'); process.exitCode = 1; }