// Lot larche-fins — garde de triangulation de la coupe du faîtage (src/pietraporzio.js).
// La coupe du faîtage peut poser un point d'intersection à quelques dixièmes de millimètre
// d'un sommet du contour : le triangle qui l'utilise est une aiguille dont la normale est
// fixée par le bruit numérique (rapport larche-ilotfix §9.1, bâtiment 11e7beea, deux sommets
// à 7 cm). Le rendu n'émet plus aucune aiguille de moins de 2 mm de hauteur sous sa plus
// grande arête, en mètres monde ; la fente qu'une telle aiguille couvrait est invisible et
// la silhouette ne bouge pas de plus de 2 mm (mesures du lot, comparer-faitage.mjs).
// Contrôlé ici sur les maillages réellement enregistrés, aux mêmes poses : les deux familles
// gardées (pietraporzio- au premier rang, stura-ilot- aux îlots) ne contiennent aucune
// aiguille sous 1,9 mm — la garde laisse 0,1 mm de tolérance au recalcul du test.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const formes = new Map();
globalThis.FRender = { forme(n, tri) { formes.set(n, tri); } };
for (const f of ['circuit', 'couverts', 'larche-vinadio-data', 'larche-vinadio',
  'larche-vinadio-decor', 'decor']) require('../src/' + f + '.js');
delete globalThis.FRender;
const B = globalThis.BITUME;
const c = B.larche.creer(210);

// Poses fixes sur terrain plat (même méthode que verifications/pietraporzio-bdtre.test.mjs) :
// maillages et poses p/s ne dépendent pas du relief.
const poses = new Map();
B.larcheDecor.poser(c, {
  terrain: { sol: () => 100 }, qualite: 'high', saison: { id: 'ete' },
  ajouter(proche) {
    for (const o of proche) {
      if (o.shape && o.s && /^(pietraporzio-|stura-ilot-)/.test(o.shape) && !poses.has(o.shape)) {
        poses.set(o.shape, { p: o.p, s: o.s });
      }
    }
  }
});

function hauteurMonde(t, p, s) {
  const v = t.slice(0, 3).map(q => [p[0] + s[0] * q[0], p[1] + s[1] * q[1], p[2] + s[2] * q[2]]);
  const u = [v[1][0] - v[0][0], v[1][1] - v[0][1], v[1][2] - v[0][2]];
  const w = [v[2][0] - v[0][0], v[2][1] - v[0][1], v[2][2] - v[0][2]];
  const aire2 = Math.hypot(u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]);
  const d = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
  const long = Math.max(d(v[0], v[1]), d(v[1], v[2]), d(v[2], v[0]));
  return long > 0 ? aire2 / long : 0;
}

test('les maillages gardés existent et portent des normales unitaires', () => {
  assert.ok(poses.size >= 24, `poses attendues pour les 24 maillages du bâti, trouvé ${poses.size}`);
  for (const [nom, pose] of poses) {
    const tri = formes.get(nom);
    assert.ok(tri && tri.length, `maillage vide ou absent : ${nom}`);
    for (const t of tri) {
      assert.ok(Math.abs(Math.hypot(...t[3]) - 1) < 1e-8, `normale non unitaire dans ${nom}`);
      for (const q of t.slice(0, 3)) assert.ok(q.every(Number.isFinite));
    }
  }
});

test('aucune aiguille sous 1,9 mm dans la coupe du faîtage des deux familles gardées', () => {
  let pire = Infinity, pireNom = null;
  for (const [nom, pose] of poses) {
    for (const t of formes.get(nom)) {
      const h = hauteurMonde(t, pose.p, pose.s);
      if (h < pire) { pire = h; pireNom = nom; }
      assert.ok(h >= 0.0019,
        `aiguille de ${(h * 1000).toFixed(2)} mm dans ${nom} : la garde de triangulation a été relâchée`);
    }
  }
  assert.ok(pire > 0, 'au moins un triangle analysé');
});