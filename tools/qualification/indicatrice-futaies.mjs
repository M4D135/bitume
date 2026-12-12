// Indicateur structurel des formes lointaines des futaies (lot fluidité 1080p/pluie, 12/12/2026) :
// pour chaque forme enregistrée au loin (nom « futaie-…-loin-… » et variantes), compte les triangles,
// les triangles dégénérés (aire nulle : ne rasterisent jamais, retirables à rendu identique), les
// triangles recto-verso (double face : dos visible des surfaces ouvertes, non retirables) et les
// sommets en double. Charge botanique/forets avec un FRender fantôme qui capture les formes.
// Usage : node tools/qualification/indicatrice-futaies.mjs [--forme suffixe]
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import { pathToFileURL } from 'node:url';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const capture = new Map();
globalThis.FRender = { forme(nom, faces) { capture.set(nom, faces); } };
await import(pathToFileURL(path.join(ROOT, 'src', 'botanique.js')).href);
await import(pathToFileURL(path.join(ROOT, 'src', 'forets.js')).href);
const B = globalThis.BITUME;
for (const mod of [B.botanique, B.forets]) if (mod?.installer) mod.installer(globalThis.FRender);

const aire = tri => {
  const [a, b, c] = tri;
  const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2];
  const vx = c[0] - a[0], vy = c[1] - a[1], vz = c[2] - a[2];
  const cx = uy * vz - uz * vy, cy = uz * vx - ux * vz, cz = ux * vy - uy * vx;
  return .5 * Math.hypot(cx, cy, cz);
};
const filtre = process.argv.includes('--forme') ? process.argv[process.argv.indexOf('--forme') + 1] : 'loin';
let totalTri = 0, totalDeg = 0, totalDos = 0, totalDoublons = 0, formes = 0;
const lignes = [];
for (const [nom, faces] of capture) {
  if (!nom.includes(filtre)) continue;
  formes++;
  let deg = 0, dos = 0;
  const vus = new Set();
  let doublons = 0;
  for (const tri of faces) {
    if (aire(tri) < 1e-9) deg++;
    if (tri.length > 6 && tri[3] && Math.abs(tri[3][0] + tri[6][0]) < 1e-9 && Math.abs(tri[3][1] + tri[6][1]) < 1e-9 && Math.abs(tri[3][2] + tri[6][2]) < 1e-9) dos++;
    for (let k = 0; k < 3; k++) {
      const p = tri[k];
      const cle = p[0].toFixed(6) + ',' + p[1].toFixed(6) + ',' + p[2].toFixed(6);
      if (vus.has(cle)) doublons++;
      vus.add(cle);
    }
  }
  totalTri += faces.length; totalDeg += deg; totalDos += dos; totalDoublons += doublons;
  lignes.push([nom, faces.length, deg, dos, doublons]);
}
lignes.sort((a, b) => b[2] - a[2] || b[1] - a[1]);
console.log(JSON.stringify({ filtre, formes: formes, triangles: totalTri, degeneres: totalDeg, rectoVerso: totalDos, sommetsDoublons: totalDoublons, top: lignes.slice(0, 12) }));