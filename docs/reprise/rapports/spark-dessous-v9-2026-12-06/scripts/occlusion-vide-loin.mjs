// Mission spark-dessous-v9-2026-12-06 : la pose « vide-loin » a 56 plages de soutènement
// dans son cadre (bande y≈409-421, à 61 m) mais zéro pixel modifié entre 0.2.447 et la
// branche courante. Hypothèse : le relief entre la caméra et le mur masque les murs.
// Test : échantillonnage de la hauteur rendue du terrain (orail de triangles, comme le
// scan) le long de la ligne de vue caméra → pied du mur, pour trois s de la bande.
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const SRC = new URL('../../../../../src/', import.meta.url).pathname;
for (const f of ['circuit', 'rallye', 'couverts', 'route-des-cimes', 'marseille', 'larche-vinadio',
  'circuit-raccords', 'carene', 'botanique', 'ecologie', 'saisons', 'vegetation', 'bords', 'virages',
  'lieux', 'decor', 'obstacles', 'solides-physx'])
  require(SRC + f + '.js');
const B = globalThis.BITUME;
const { catalogueJeu, creerCircuitCatalogue } =
  await import('../../../../../tools/qualification/circuit-catalogue.mjs');

const def = catalogueJeu.find(c => c.id === 'route-des-cimes');
const c = creerCircuitCatalogue(B, def);
const decor = B.decor.construire(c, { qualite: 'high', vegetation: false, saison: 'ete', organique: true, arbres: 0, neigeVolume: false });
const lim = B.decor.limites(c);
const largeurBord = 1.2;
function piedJupe(i, cote) {
  const bord = cote < 0 ? -1 : 1;
  const limite = cote < 0 ? lim.G[i] : lim.D[i];
  const ext = limite + 4;
  const w = c.largeur / 2;
  const tanDevers = Math.tan(c.devers[i]);
  const yBord = c.y[i] - bord * w * tanDevers;
  const fortExt = bord > 0 && Math.abs(c.devers[i]) > .12 && (-bord * tanDevers) > 0;
  let yHaut;
  if (fortExt) {
    const penteExt = -bord * tanDevers;
    yHaut = yBord - .015 + Math.min(.85, largeurBord * penteExt * .75)
      + Math.min(.55, .35 * penteExt * Math.min(2.2, Math.max(0, ext - w - 1.2)));
  } else yHaut = yBord - .02 * (ext - w - 1.2);
  const d = bord * (ext + 4);
  const a = c.cap[i];
  return [c.x[i] - Math.sin(a) * d, yHaut - 2.6, c.z[i] + Math.cos(a) * d];
}

// Orail de triangles du terrain rendu, mailles de 32 m (comme scan-jupes.mjs).
const casesSol = new Map(), MAILLE_SOL = 32;
const ptSommet = (v, i) => Array.from(v.subarray(13 * i, 13 * i + 3));
for (const n of decor.nappes) {
  if (n.surfaceType !== 'terrain') continue;
  for (let k = 0; k < n.indices.length; k += 3) {
    const t = [ptSommet(n.sommets, n.indices[k]), ptSommet(n.sommets, n.indices[k + 1]), ptSommet(n.sommets, n.indices[k + 2])];
    const minX = Math.floor(Math.min(...t.map(p => p[0])) / MAILLE_SOL), maxX = Math.floor(Math.max(...t.map(p => p[0])) / MAILLE_SOL);
    const minZ = Math.floor(Math.min(...t.map(p => p[2])) / MAILLE_SOL), maxZ = Math.floor(Math.max(...t.map(p => p[2])) / MAILLE_SOL);
    for (let i = minX; i <= maxX; i++) for (let j = minZ; j <= maxZ; j++) {
      const cle = i + ',' + j, liste = casesSol.get(cle) || []; if (!casesSol.has(cle)) casesSol.set(cle, liste); liste.push(t);
    }
  }
}
const solRendu = (x, z) => {
  let h = -Infinity;
  for (const [a, b, cc] of casesSol.get(Math.floor(x / MAILLE_SOL) + ',' + Math.floor(z / MAILLE_SOL)) || []) {
    const det = (b[2] - cc[2]) * (a[0] - cc[0]) + (cc[0] - b[0]) * (a[2] - cc[2]);
    if (Math.abs(det) < 1e-10) continue;
    const u = ((b[2] - cc[2]) * (x - cc[0]) + (cc[0] - b[0]) * (z - cc[2])) / det;
    const v = ((cc[2] - a[2]) * (x - cc[0]) + (a[0] - cc[0]) * (z - cc[2])) / det, w = 1 - u - v;
    if (Math.min(u, v, w) >= -1e-6) h = Math.max(h, u * a[1] + v * b[1] + w * cc[1]);
  }
  return h;
};

const CAMERAS = [
  { nom: 'vide-loin', pos: [1390, 216.5, -2262] },
  { nom: 'vide-pres', pos: [1385, 219.3, -2294] },
];
for (const s of [4200, 4220, 4240]) {
  const i = Math.round(s / c.pas) % c.n;
  const pied = piedJupe(i, -1);
  for (const cam of CAMERAS) {
    let masque = 0, premier = null;
    for (let t = .05; t <= .95; t += .05) {
      const x = cam.pos[0] + (pied[0] - cam.pos[0]) * t;
      const z = cam.pos[2] + (pied[2] - cam.pos[2]) * t;
      const yVue = cam.pos[1] + (pied[1] - cam.pos[1]) * t;
      const h = solRendu(x, z);
      if (Number.isFinite(h) && h > yVue + .1) { masque++; if (!premier) premier = { t, x: +x.toFixed(1), z: +z.toFixed(1), terrain: +h.toFixed(1), vue: +yVue.toFixed(1) }; }
    }
    console.log(cam.nom + ' → pied G s=' + s + ' [' + pied.map(v => v.toFixed(1)) + '] : '
      + (premier ? 'MASQUÉ par le terrain dès t=' + premier.t + ' (terrain ' + premier.terrain + ' > vue ' + premier.vue + ' à [' + premier.x + ',' + premier.z + ']), ' + masque + '/19 échantillons masqués'
        : 'ligne de vue dégagée'));
  }
}