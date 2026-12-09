// Lot vinadio-aiguilles — garde de triangulation de la coupe du faîtage de Vinadio
// (src/vinadio-place.js, batimentLocal), reprise de la garde du lot larche-fins dans
// src/pietraporzio.js. La coupe du faîtage peut poser un point d'intersection à quelques
// dixièmes de millimètre d'un sommet du contour : le triangle qui l'utilise est une aiguille
// dont la normale est fixée par le bruit numérique (rapport larche-ilotfix §9.1). Le rendu
// n'émet plus aucune aiguille de moins de 2 mm de hauteur sous sa plus grande arête, en
// mètres monde (largeur × montee × profondeur), dans les pans et les pignons de batimentLocal
// — bâti SS21 (îlots) et église San Fiorenzo ; les murs, sans coupe, ne sont pas gardés.
// Contrôlé ici sur les maillages réellement enregistrés, aux mêmes poses (terrain plat
// fictif, même méthode que verifications/larche-faitage.test.mjs) : les familles gardées
// (vinadio-ilot-, vinadio-eglise-) ne contiennent aucune aiguille sous 1,9 mm — la garde
// laisse 0,1 mm de tolérance au recalcul du test. Les 30 aiguilles sous 2 mm mesurées au
// rapport larche-fins §6 : 27 supprimées par cette garde, les 3 restantes étant les
// triangulations gelées du fort (pas de coupe de faîtage ; mesures du lot,
// docs/reprise/rapports/vinadio-aiguilles-20261209/).
import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const formes = new Map();
globalThis.FRender = { forme(n, tri) { formes.set(n, tri); } };
for (const f of ['circuit', 'couverts', 'larche-vinadio-data', 'larche-vinadio',
  'larche-vinadio-decor', 'decor', 'vinadio-place-data', 'vinadio-place']) require('../src/' + f + '.js');
delete globalThis.FRender;
const B = globalThis.BITUME;
const c = B.larche.creer(210);

// Poses fixes sur terrain plat : maillages et poses p/s ne dépendent pas du relief.
const GARDEES = /^vinadio-(ilot-|eglise-)/;
const poses = new Map();
B.larcheDecor.poser(c, {
  terrain: { sol: () => 100 }, qualite: 'high', saison: { id: 'ete' },
  ajouter(proche) {
    for (const o of proche) {
      if (o.shape && o.s && GARDEES.test(o.shape) && !poses.has(o.shape)) {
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

test('les maillages gardés de Vinadio existent et portent des normales unitaires', () => {
  assert.ok(poses.size >= 30, `poses attendues pour le bâti SS21 et l'église, trouvé ${poses.size}`);
  for (const [nom, pose] of poses) {
    const tri = formes.get(nom);
    assert.ok(tri && tri.length, `maillage vide ou absent : ${nom}`);
    for (const t of tri) {
      assert.ok(Math.abs(Math.hypot(...t[3]) - 1) < 1e-8, `normale non unitaire dans ${nom}`);
      for (const q of t.slice(0, 3)) assert.ok(q.every(Number.isFinite));
    }
  }
});

test('aucune aiguille sous 1,9 mm dans la coupe du faîtage du bâti SS21 et de l\'église', () => {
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