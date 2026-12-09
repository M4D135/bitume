// Lot vinadio-aiguilles — arêtes dégénérées dans la coupe du faîtage de Vinadio.
// Reconstitue les maillages procéduraux de src/vinadio-place.js (îlots du bâti SS21, église
// San Fiorenzo, Forte Albertino, dalles de la place et des parkings, lampadaire), les passe
// en monde et dresse la liste des triangles en aiguille : hauteur 2·aire/plus grande arête
// < 5 mm, ou arête minimale < 5 mm (deux sommets confondus). Méthode reprise du scan du lot
// larche-fins (mesures/aiguilles-faitage.mjs), mêmes poses fixes sur terrain plat.
// La garde du présent lot rejette en production toute aiguille de hauteur < 2 mm émise par
// la coupe du faîtage de batimentLocal (bâti SS21 et église) ; ce scan documente l'avant,
// l'après et l'état des triangulations gelées (fort, dalles) hors coupe.
// Usage : node aiguilles-vinadio.mjs <sortie.json>
// La sortie committée est allégée (résumé par maillage) ; VINADIO_COMPLET=1 écrit le déchargé
// triangle par triangle, que comparer-vinadio.mjs relit. Les deux se régénèrent.
import { createRequire } from 'node:module';
import { writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const ICI = dirname(fileURLToPath(import.meta.url));
const R = resolve(ICI, '../../../../../src') + '/';
const require = createRequire(import.meta.url);
const formes = new Map();
globalThis.FRender = { forme(n, tri) { formes.set(n, tri); } };
for (const f of ['circuit', 'couverts', 'larche-vinadio-data', 'larche-vinadio',
  'larche-vinadio-decor', 'decor', 'vinadio-place-data', 'vinadio-place']) require(R + f + '.js');
delete globalThis.FRender;
const B = globalThis.BITUME;
const c = B.larche.creer(210);

// Poses fixes (terrain plat fictif, même méthode que verifications/pietraporzio-bdtre.test.mjs
// et le scan du lot larche-fins) : les maillages et les poses p/s ne dépendent pas du relief,
// la comparaison avant/après se fait aux mêmes poses. Dédoublonnage par forme + échelle
// (les lampadaires partagent une forme à plusieurs poses).
const FAMILLES = /^vinadio-/;
const poses = new Map();
B.larcheDecor.poser(c, {
  terrain: { sol: () => 100 }, qualite: 'high', saison: { id: 'ete' },
  ajouter(proche) {
    for (const o of proche) {
      if (!o.shape || !formes.has(o.shape) || !o.s || !FAMILLES.test(o.shape)) continue;
      const cle = o.shape + '|' + o.s.map(v => v.toFixed(9)).join(',');
      if (!poses.has(cle)) poses.set(cle, { nom: o.shape, p: o.p, s: o.s, architecture: o.architecture || null, partie: o.partie || null });
    }
  }
});

const familleDe = nom => nom.startsWith('vinadio-ilot-') ? 'vinadio-ilot (bâti SS21)'
  : nom.startsWith('vinadio-eglise-') ? 'vinadio-eglise' : nom.startsWith('vinadio-dalle-')
    ? 'vinadio-dalle (place, parkings)' : nom.startsWith('vinadio-fort') ? 'vinadio-fort'
      : nom.startsWith('vinadio-lampadaire') ? 'vinadio-lampadaire' : 'autre';

function analyser() {
  const aiguilles = [], maillages = {};
  for (const [, pose] of poses) {
    const tri = formes.get(pose.nom);
    if (!tri) continue;
    const { p, s } = pose;
    const triangles = [];
    for (const t of tri) {
      const v = t.slice(0, 3).map(q => [p[0] + s[0] * q[0], p[1] + s[1] * q[1], p[2] + s[2] * q[2]]);
      const u = [v[1][0] - v[0][0], v[1][1] - v[0][1], v[1][2] - v[0][2]];
      const w = [v[2][0] - v[0][0], v[2][1] - v[0][1], v[2][2] - v[0][2]];
      const n = [u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]];
      const aire2 = Math.hypot(...n);
      const d = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
      const aretes = [d(v[0], v[1]), d(v[1], v[2]), d(v[2], v[0])];
      const minArete = Math.min(...aretes), maxArete = Math.max(...aretes);
      const hauteur = maxArete > 0 ? aire2 / maxArete : 0;
      const info = { nom: pose.nom, famille: familleDe(pose.nom), architecture: pose.architecture, partie: pose.partie, v, hauteur, minArete, maxArete, aire3: aire2 / 2, normale: t[3] };
      triangles.push(info);
      if (hauteur < 0.005 || minArete < 0.005) aiguilles.push(info);
    }
    maillages[pose.nom + '|' + pose.s.map(v => v.toFixed(6)).join(',')] = triangles;
  }
  return { aiguilles, maillages };
}

const { aiguilles, maillages } = analyser();
const resume = {};
for (const a of aiguilles) {
  const cle = a.famille + ' / ' + (a.partie || '?');
  resume[cle] = (resume[cle] || 0) + 1;
}
const sous2mm = aiguilles.filter(a => a.hauteur < 0.002);
const sortie = {
  date: '2026-12-09',
  lot: 'vinadio-aiguilles',
  nbFormes: poses.size,
  nbTriangles: Object.values(maillages).reduce((s, t) => s + t.length, 0),
  nbAiguilles: aiguilles.length,
  nbAiguillesSous2mm: sous2mm.length,
  resumeAiguilles: resume,
  poses: [...poses.values()],
  aiguilles: sous2mm.map(a => ({
    nom: a.nom, famille: a.famille, architecture: a.architecture, partie: a.partie,
    minArete: +a.minArete.toFixed(5), maxArete: +a.maxArete.toFixed(4),
    hauteur: +a.hauteur.toFixed(5), aire3: +a.aire3.toFixed(6),
    normale: a.normale.map(q => +q.toFixed(4))
  }))
};
if (process.env.VINADIO_COMPLET) {
  sortie.maillages = Object.fromEntries(Object.entries(maillages).map(([cle, ts]) => [cle, ts.map(t => ({
    v: t.v, hauteur: t.hauteur, minArete: t.minArete
  }))]));
} else {
  sortie.maillages = Object.fromEntries(Object.entries(maillages).map(([cle, ts]) => {
    const min = [Infinity, Infinity, Infinity], max = [-Infinity, -Infinity, -Infinity];
    let hauteurMin = Infinity, minAreteMin = Infinity;
    for (const t of ts) {
      hauteurMin = Math.min(hauteurMin, t.hauteur); minAreteMin = Math.min(minAreteMin, t.minArete);
      for (const v of t.v) for (let k = 0; k < 3; k++) { min[k] = Math.min(min[k], v[k]); max[k] = Math.max(max[k], v[k]); }
    }
    return [cle, { nb: ts.length, hauteurMin: +hauteurMin.toFixed(5), minAreteMin: +minAreteMin.toFixed(5),
      bbox: [min.map(v => +v.toFixed(3)), max.map(v => +v.toFixed(3))] }];
  }));
}
writeFileSync(resolve(ICI, process.argv[2] || 'vinadio-faitage.json'), JSON.stringify(sortie, null, 1) + '\n');
console.log(`formes vinadio analysées : ${sortie.nbFormes}, triangles : ${sortie.nbTriangles}`);
console.log(`aiguilles (hauteur < 5 mm ou arête < 5 mm) : ${sortie.nbAiguilles}, dont sous 2 mm : ${sortie.nbAiguillesSous2mm}`);
console.log('par famille (sous 5 mm) :', JSON.stringify(resume, null, 1));