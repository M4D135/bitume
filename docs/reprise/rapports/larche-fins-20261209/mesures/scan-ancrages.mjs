// Lot larche-fins — scan d'ancrage du reste du décor Larche (src/larche-vinadio-decor.js).
// Pour chaque objet repéré, le pied (p[1] − s[1]/2) est confronté au terrain joué aux 16 points
// du pourtour de son empreinte (rectangle tourné : 4 points par côté). « jour » positif = le
// pied flotte au-dessus du sol en ce point. Les objets noyés ou ancrés au minimum du pourtour
// par construction (rochers, arbres, portiques, piles, maisons) sont vérifiés au passage.
// Usage : node scan-ancrages.mjs <sortie.json>
import { createRequire } from 'node:module';
import { writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const ICI = dirname(fileURLToPath(import.meta.url));
const R = resolve(ICI, '../../../../../src') + '/';
const require = createRequire(import.meta.url);
globalThis.FRender = { forme() {} };
for (const f of ['circuit', 'couverts', 'larche-vinadio-data', 'larche-vinadio',
  'larche-vinadio-decor', 'decor']) require(R + f + '.js');
delete globalThis.FRender;
const B = globalThis.BITUME;
const c = B.larche.creer(210);
const terr = B.larcheDecor.terrain(c);

const vus = [];
B.larcheDecor.poser(c, {
  terrain: terr, qualite: 'high', saison: { id: 'ete' },
  ajouter(proche, loin, x, z) { for (const o of proche) vus.push({ o, x, z }); }
});

function pourtour(o) {
  const [sx, , sz] = o.s;
  // Convention decor.js : r = [0, -a, 0] aligne le x local sur la tangente (cos a, sin a)
  // et le z local sur la droite (-sin a, cos a) ; a = -r[1].
  const a = -(o.r?.[1] || 0);
  const co = Math.cos(a), si = Math.sin(a);
  const pts = [];
  const cotes = [[-sx / 2, -sz / 2, sx / 2, -sz / 2], [sx / 2, -sz / 2, sx / 2, sz / 2],
    [sx / 2, sz / 2, -sx / 2, sz / 2], [-sx / 2, sz / 2, -sx / 2, -sz / 2]];
  for (const [x0, z0, x1, z1] of cotes) for (let k = 0; k < 4; k++) {
    const t = k / 4;
    const lx = x0 + (x1 - x0) * t, lz = z0 + (z1 - z0) * t;
    pts.push([o.p[0] + lx * co - lz * si, o.p[2] + lx * si + lz * co]);
  }
  return pts;
}

function jour(o) {
  const pied = o.p[1] - o.s[1] / 2;
  let flottaison = 0, enfoui = 0, minJour = Infinity, maxJour = -Infinity;
  for (const [x, z] of pourtour(o)) {
    const j = pied - terr.sol(x, z);
    minJour = Math.min(minJour, j); maxJour = Math.max(maxJour, j);
    if (j > 0) flottaison = Math.max(flottaison, j);
    if (-j > 0) enfoui = Math.max(enfoui, -j);
  }
  return { pied, flottaison: +flottaison.toFixed(3), enfouissementMax: +enfoui.toFixed(3), jourMin: +minJour.toFixed(3), jourMax: +maxJour.toFixed(3) };
}

const classes = {
  'borne du col (bovie 0,8×1,6×0,8, posée sur le y de la route)': o => o.shape === 'box' && o.s[0] === 0.8 && o.s[2] === 0.8 && o.s[1] >= 1.6 && o.mat === 23,
  'refuge/douane du col (8×6, pied au sol du centre − 1,4)': o => o.shape === 'box' && o.s[0] === 8 && o.s[2] === 6 && o.mat === 23,
  'piliers du portique d\'altitude (0,85, pied min(route, sol) − 1,5)': o => o.shape === 'box' && o.s[0] === 0.85 && o.mat === 23,
  'piliers du portique d\'arrivée (0,7, pied min(route, sol) − 1,5)': o => o.shape === 'box' && o.s[0] === 0.7 && o.mat === 0,
  'piles des ponts (cylindre 1,1, botte sous le tablier)': o => o.shape === 'cylinder' && o.s[0] === 1.1 && o.mat === 23,
  'ponton du lac (2,2×0,35×10, sur le niveau d\'eau)': o => o.shape === 'box' && o.s[1] === 0.35 && o.s[0] === 2.2,
  'maisons stura (mur h+2,4 centré h/2−1,2, pied my−2,4)': o => o.architecture === 'haute-stura' && o.partie === 'mur'
};
const sortie = { date: '2026-12-09', circuit: 'larche graine 210', qualite: 'high', classes: {} };
for (const [nom, filtre] of Object.entries(classes)) {
  const touches = vus.filter(({ o }) => filtre(o));
  const mesures = touches.map(({ o }) => jour(o));
  sortie.classes[nom] = {
    nb: touches.length,
    flottaisonMax: Math.max(0, ...mesures.map(m => m.flottaison)),
    enfouissementMax: Math.max(0, ...mesures.map(m => m.enfouissementMax)),
    enfouissementMin: Math.min(...mesures.map(m => m.enfouissementMax)),
    echantillon: mesures.slice(0, 3)
  };
}
writeFileSync(resolve(ICI, process.argv[2] || 'scan-ancrages.json'), JSON.stringify(sortie, null, 1) + '\n');
for (const [nom, r] of Object.entries(sortie.classes)) {
  console.log(`${nom} : ${r.nb} objets, flottaison max ${r.flottaisonMax} m, enfouissement ${r.enfouissementMin} à ${r.enfouissementMax} m`);
}