// Mesure d'ancrage des îlots BDTRE (Pietraporzio couronne, Argentera) sur le terrain joué.
// Usage : node mesurer-ancrage-ilotfix.mjs <racine-repo> [etiquette]
import { createRequire } from 'node:module';

const racine = process.argv[2] || '/home/m4d135/work/bitume-agents/larche-ilotfix';
const etiquette = process.argv[3] || 'etat';
const require = createRequire(racine + '/src/');
globalThis.FRender = { forme() {} };
for (const f of ['circuit', 'couverts', 'larche-vinadio-data', 'larche-vinadio', 'larche-vinadio-decor', 'decor'])
  require(racine + '/src/' + f + '.js');
delete globalThis.FRender;

const B = globalThis.BITUME;
const c = B.larche.creer(210);
const terrain = B.larcheDecor.terrain(c);
if (!terrain) throw new Error('terrain null');

function dedans(poly, x, z) {
  let r = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const [xi, zi] = poly[i], [xj, zj] = poly[j];
    if ((zi > z) !== (zj > z) && x < (xj - xi) * (z - zi) / (zj - zi) + xi) r = !r;
  }
  return r;
}

function mesurer(f) {
  const poly = f.cm.map(([u, v]) => [f.x + u / 100, f.z + v / 100]);
  // Échantillons de l'outil : sommets, milieux d'arêtes, centroïdes des triangles.
  const outils = [];
  for (const [u, v] of f.cm) outils.push(terrain.sol(f.x + u / 100, f.z + v / 100));
  for (let i = 0; i < f.cm.length; i++) {
    const a = f.cm[i], b = f.cm[(i + 1) % f.cm.length];
    outils.push(terrain.sol(f.x + (a[0] + b[0]) / 200, f.z + (a[1] + b[1]) / 200));
  }
  for (const [a, b, cc] of f.tri) {
    const p = [0, 1].map(k => (f.cm[a][k] + f.cm[b][k] + f.cm[cc][k]) / 3);
    outils.push(terrain.sol(f.x + p[0] / 100, f.z + p[1] / 100));
  }
  // Densité indépendante : bord tous les 0,5 m + grille intérieure tous les 2 m.
  const xs = poly.map(p => p[0]), zs = poly.map(p => p[1]);
  const x0 = Math.min(...xs), x1 = Math.max(...xs), z0 = Math.min(...zs), z1 = Math.max(...zs);
  const denses = [];
  for (let i = 0; i < poly.length; i++) {
    const a = poly[i], b = poly[(i + 1) % poly.length];
    const l = Math.hypot(b[0] - a[0], b[1] - a[1]), n = Math.max(1, Math.ceil(l / 0.5));
    for (let k = 0; k < n; k++) {
      const t = k / n;
      denses.push(terrain.sol(a[0] + t * (b[0] - a[0]), a[1] + t * (b[1] - a[1])));
    }
  }
  for (let x = x0; x <= x1; x += 2) for (let z = z0; z <= z1; z += 2)
    if (dedans(poly, x, z)) denses.push(terrain.sol(x, z));
  const med = t => { const s = [...t].sort((a, b) => a - b); return (s[(s.length - 1) >> 1] + s[s.length >> 1]) / 2; };
  const gmin = Math.min(...denses), gmed = med(denses), gmax = Math.max(...denses);
  const base = f.solCm[0] / 100 - 0.45;   // pied du bâti tel que le rendu le pose
  const rive = f.solCm[1] / 100 + f.h;    // reference haute sans montée de toit
  return {
    id: f.id.slice(0, 8), village: f.village, s: f.s, h: f.h, axe: f.axe,
    solCm: f.solCm,
    solCmMed: f.solCm[1] / 100,
    terrainMin: +gmin.toFixed(2), terrainMed: +gmed.toFixed(2), terrainMax: +gmax.toFixed(2),
    deriveMed: +(f.solCm[1] / 100 - gmed).toFixed(2),
    piedEnterre: +(gmin - base).toFixed(2),   // > 0 : le pied est sous le sol le plus bas
    flottement: +(base - gmin).toFixed(2),    // > 0 : le pied est AU-DESSUS du sol le plus bas
    sommetSousTerrain: +(rive - gmax).toFixed(2)
  };
}

const lignes = [];
for (const [village, batiments] of [['Pietraporzio', B.pietraporzioCouronne], ['Argentera', B.argenteraBdtre]])
  for (const f of batiments || []) lignes.push(mesurer({ ...f, village }));

console.log(JSON.stringify({ etiquette, nb: lignes.length, ilots: lignes }, null, 1));
const derives = lignes.map(l => l.deriveMed);
const flot = lignes.map(l => l.flottement);
console.error(`[${etiquette}] ${lignes.length} îlots — dérive médiane solCm vs terrain : min ${Math.min(...derives)} m, max ${Math.max(...derives)} m ; pieds au-dessus du sol le plus bas : ${flot.filter(v => v > 0).length}/${lignes.length}`);