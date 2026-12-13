import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
const require = createRequire(import.meta.url);
let appels = 0;
globalThis.FRender = { forme() { appels++; } };
require('../src/ferroview-geometrie.js');
require('../src/ferroview-scene.js');
require('../src/circuit.js');
require('../src/menu-arcade.js');
const B = globalThis.BITUME, G = B.ferroviewGeometrie;
let controles = 0;
function verifier(nom, fn) { fn(); controles++; console.log('ok ' + nom); }
const proche = (a, b, epsilon = 1e-8) => assert.ok(Math.abs(a - b) <= epsilon, `${a} ≠ ${b}`);
const transformer = (m, p) => p.map((_, k) => m[0][k] * p[0] + m[1][k] * p[1] + m[2][k] * p[2]);

verifier('charger les modules ne réserve aucune forme ni ressource ; le flag conditionne le registre avant create', () => {
  assert.equal(appels, 0);
  const jeu = readFileSync(new URL('../src/jeu.js', import.meta.url), 'utf8');
  const garde = jeu.match(/if \(menusFerroview && B\.ferroviewUi && B\.ferroviewScene && B\.ferroviewGeometrie\)\s+B\.ferroviewGeometrie\.enregistrer\(window\.FRender\);/);
  assert.ok(garde);
  assert.ok(jeu.indexOf(garde[0]) < jeu.indexOf('await window.FRenderBackends.create'));
  let n = 0;
  const contexte = { B: { ferroviewUi: {}, ferroviewScene: {}, ferroviewGeometrie: { enregistrer() { n++; } } }, window: { FRender: {} }, menusFerroview: false };
  vm.runInNewContext(garde[0], contexte); assert.equal(n, 0);
  contexte.menusFerroview = true; vm.runInNewContext(garde[0], contexte); assert.equal(n, 1);
});

verifier('les rubans sont fermés, biseautés et bornés, avec une topologie constante malgré le format', () => {
  let nombre;
  for (const [width, height] of [[300, 80], [1200, 30], [20, 100], [1300, 650], [60, 12]]) {
    const triangles = G.ruban({ width, height, radius: 14, depth: 28, projection: { ratio: .04, x: 1.1, y: -.8 } });
    nombre ??= triangles.length;
    assert.equal(triangles.length, nombre);
    assert.equal(nombre, 950, 'une subdivision bornée, identique pour les 80 réserves');
    const sommets = triangles.flatMap(t => t.slice(0, 3));
    const aretes = new Map(), echelle = [width, height, 28].map((v, k) => v * triangles.cadre.taille[k]);
    for (const t of triangles) {
      assert.equal(t.length, 6);
      for (const p of t) assert.ok(p.length === 3 && p.every(Number.isFinite));
      for (const n of t.slice(3)) proche(Math.hypot(...n), 1);
      const p = t.slice(0, 3).map(p => p.map((v, k) => v * echelle[k]));
      const u = p[1].map((v, k) => v - p[0][k]), v = p[2].map((v, k) => v - p[0][k]);
      const n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]];
      assert.ok(Math.hypot(...n) > 1e-10, 'aucun triangle dégénéré');
      for (const normale of t.slice(3)) assert.ok(n.reduce((s, v, k) => s + v * normale[k] / echelle[k], 0) > 0, 'normale cohérente après échelle anisotrope');
      for (let i = 0; i < 3; i++) {
        const a = t[i].map(v => v.toFixed(10)).join(','), b = t[(i + 1) % 3].map(v => v.toFixed(10)).join(',');
        const cle = [a, b].sort().join('/'), e = aretes.get(cle) || [0, 0]; e[0]++; e[1] += a < b ? 1 : -1; aretes.set(cle, e);
      }
    }
    assert.ok([...aretes.values()].every(e => e[0] === 2 && e[1] === 0), 'volume fermé, sans fissure entre face subdivisée et biseau');
    for (const p of sommets) for (const v of p) assert.ok(v >= -.500001 && v <= .500001);
    assert.ok(sommets.some(p => p[2] > .45) && sommets.some(p => p[2] < -.45), 'vraie épaisseur');
    assert.ok(triangles.some(t => Math.abs(t[3][2]) < .5), 'tranches et normales latérales');
    assert.equal(G.aplatir(triangles).length, nombre * 18);
  }
});

verifier('les contours courbes et concaves ne deviennent pas une boîte et gardent le budget', () => {
  const points = [[0, 28], [90, 3], [250, 0], [400, 16], [390, 78], [240, 58], [90, 68], [0, 96]];
  const a = G.ruban({ width: 400, height: 100, points }), b = G.ruban({ width: 400, height: 100 });
  assert.equal(a.length, b.length);
  assert.notDeepEqual(G.aplatir(a), G.aplatir(b));
  assert.throws(() => G.ruban({ points: [[0, 0], [NaN, 0], [1, 2]] }), TypeError);
  assert.throws(() => G.ruban({ width: -1 }), RangeError);
  assert.throws(() => G.echantillonnerContour([[0, 0], [1, 0], [2, 0]]), RangeError);
});

verifier('la projection rejoint les vrais rectangles CSS pour lacet, pente, roulis, portrait et vue partagée', () => {
  for (const vue of [{ x: 0, y: 0, width: 1672, height: 941 }, { x: 60, y: 40, width: 340, height: 800 }, { x: 836, y: 0, width: 836, height: 941 }]) {
    for (const camera of [{ pos: [0, 0, 0], yaw: 0, pitch: 0, roll: 0, fov: 60 }, { pos: [1200, 150, -700], yaw: 2.1, pitch: -.6, roll: .32, fov: 93 }]) {
      const rect = { x: vue.x + 20, y: vue.y + 70, width: Math.min(300, vue.width - 40), height: 80 };
      for (const profondeur of [.115, 1.8, 2.5]) {
        const f = G.cadre(rect, camera, vue, profondeur);
        for (const [x, y] of [[-.5, -.5], [.5, -.5], [.5, .5], [-.5, .5], [0, 0]]) {
          const local = transformer(f.matrice, [x * f.s[0], y * f.s[1], 0]);
          const proj = G.projeter(f.p.map((v, k) => v + local[k]), camera, vue);
          proche(proj[0], rect.x + rect.width * (.5 + x), 1e-7);
          proche(proj[1], rect.y + rect.height * (.5 - y), 1e-7);
          proche(proj[2], profondeur);
        }
      }
      const source = [[0, 20], [50, 0], [rect.width, 5], [rect.width - 8, 80], [120, 65], [0, 80]];
      const f = G.cadre(rect, camera, vue, .115), epaisseur = 28 * f.unite;
      const ruban = G.ruban({ width: rect.width, height: rect.height, points: source, depth: 28,
        projection: { ratio: epaisseur / .115, x: (rect.x + rect.width / 2 - vue.x - vue.width / 2) / rect.width,
          y: (vue.height / 2 - rect.y - rect.height / 2 + vue.y) / rect.height } });
      const contour = G.echantillonnerContour(source), dimensions = [f.s[0], f.s[1], epaisseur];
      for (let i = 0; i < ruban.length; i++) for (const p of ruban[i].slice(0, 3)) {
        const local = transformer(f.matrice, p.map((v, k) => (v * ruban.cadre.taille[k] + ruban.cadre.centre[k]) * dimensions[k]));
        const q = G.projeter(f.p.map((v, k) => v + local[k]), camera, vue);
        assert.ok(q[0] >= rect.x - 1e-6 && q[0] <= rect.x + rect.width + 1e-6 && q[1] >= rect.y - 1e-6 && q[1] <= rect.y + rect.height + 1e-6);
        assert.ok(q[2] > .008, 'relief hors du plan proche de pause');
        if (i >= 376 && i < 470) assert.ok(contour.some(p => Math.hypot(q[0] - rect.x - p[0], q[1] - rect.y - p[1]) < 1e-6), 'bord extérieur exactement sur le contour de picking');
      }
      const volume = [];
      for (const x of [-.45, .45]) for (const y of [-.05, .12]) for (const z of [-.4, .4]) volume.push([x, y, z]);
      const fit = G.cadreVolume(volume, camera, vue, rect, 6, 12), axes = G.axes(camera);
      for (const p of volume) {
        const monde = fit.p.map((x, k) => x + fit.echelle * (p[0] * axes.right[k] + p[1] * axes.up[k] - p[2] * axes.forward[k]));
        const q = G.projeter(monde, camera, vue);
        assert.ok(q[0] >= rect.x + 12 - 1e-6 && q[0] <= rect.x + rect.width - 12 + 1e-6);
        assert.ok(q[1] >= rect.y + 12 - 1e-6 && q[1] <= rect.y + rect.height - 12 + 1e-6);
        assert.ok(q[2] >= 2.05 - 1e-6, 'miniature derrière les commandes');
      }
    }
  }
  assert.throws(() => G.cadre({}, { pos: [0, 0, 0] }, { width: 0, height: 10 }), RangeError);
});

verifier('le circuit conserve les données et une échelle XYZ commune ; surface tournée vers le haut', () => {
  const c = B.circuit.creer(11, { theme: 'foret', longueur: 4200 });
  const avant = [Array.from(c.x), Array.from(c.y), Array.from(c.z)];
  const t = G.traceCircuit(c);
  assert.equal(t.points.length, G.SEGMENTS_TRACE + 1);
  assert.equal(t.route.length, G.SEGMENTS_TRACE * 2);
  assert.equal(t.presentationRoute.largeurMetrique, c.largeur || B.circuit.LARGEUR);
  assert.equal(t.presentationRoute.echelleCentreXYZ, 1);
  assert.ok(t.demiRoute > t.demiRouteReelle && t.presentationRoute.facteurLargeur > 1, 'largeur cartographique explicitement distincte');
  assert.ok(t.route.every(f => f[3][1] > .9));
  for (let i = 0; i < t.source.n; i++) {
    for (let k = 0; k < 3; k++) {
      const attendu = (t.source.points[i * 3 + k] - (k === 1 ? t.source.relief / 2 : 0)) * t.facteur;
      proche(t.points[i][k], attendu);
    }
  }
  assert.deepEqual(t.points[0], t.points[t.points.length - 1], 'fermeture du vrai tracé');
  assert.deepEqual([Array.from(c.x), Array.from(c.y), Array.from(c.z)], avant);
  for (const f of [...t.route, ...t.bordures, ...t.socle]) for (const p of f.slice(0, 3)) assert.ok(p.every(v => Number.isFinite(v) && Math.abs(v) <= .5));
});

verifier('un parcours ouvert conserve son arrivée et le même budget de sommets', () => {
  const c = { n: 4, x: [0, 30, 65, 100], y: [5, 10, 15, 25], z: [0, 10, -8, 0], ouvert: true, longueur: 110 };
  const t = G.traceCircuit(c);
  assert.equal(t.route.length, G.SEGMENTS_TRACE * 2);
  const dernier = t.source.n - 1;
  for (let k = 0; k < 3; k++) proche(t.points.at(-1)[k], (t.source.points[dernier * 3 + k] - (k === 1 ? t.source.relief / 2 : 0)) * t.facteur);
  assert.notDeepEqual(t.points[0], t.points.at(-1));
});

verifier('enregistrement idempotent et nombre de sommets compatible avec updateShape', () => {
  const formes = new Map(), registre = { forme(nom, triangles) { assert.ok(!formes.has(nom)); formes.set(nom, triangles); } };
  assert.equal(G.enregistrer(registre), true); assert.equal(G.enregistrer(registre), false);
  assert.equal(formes.size, G.PANNEAUX + G.PARTIES_TRACE.length);
  const t = G.traceCircuit(B.circuit.creer(11, { theme: 'foret', longueur: 4200 }));
  for (const partie of G.PARTIES_TRACE) assert.equal(formes.get(G.PREFIXE + 'trace-' + partie).length, t[partie].length);
});

verifier('île de présentation fermée et déterministe : budget constant, facettes finies, terrain sous la chaussée', () => {
  const c = B.circuit.creer(11, { theme: 'foret', longueur: 4200 });
  const avant = JSON.stringify([Array.from(c.x), Array.from(c.y), Array.from(c.z)]);
  const t = G.traceCircuit(c), autre = G.traceCircuit(c);
  assert.equal(t.ile.origineSol, 'interpolation-trace', 'ne prétend pas être le terrain monde');
  assert.equal(t.ile.triangles, 2816);
  for (const partie of G.PARTIES_TRACE) {
    assert.deepEqual(G.aplatir(t[partie]), G.aplatir(autre[partie]));
    for (const f of t[partie]) {
      for (const p of f.slice(0, 3)) assert.ok(p.every(v => Number.isFinite(v) && Math.abs(v) <= .5));
      for (const n of f.slice(3)) proche(Math.hypot(...n), 1);
    }
  }
  assert.ok(t.terrain.every(f => f[3][1] > 0), 'dessus orienté vers le haut');
  assert.ok(t.base.filter(f => f[3][1] < -.9).length === t.ile.contour.length, 'dessous fermé');
  for (const p of t.ile.contour) {
    assert.ok(t.terrain.some(f => f.slice(0, 3).includes(p)));
    assert.ok(t.roches.some(f => f.slice(0, 3).includes(p)), 'joint terrain/flanc partagé');
  }
  const aretes = new Map();
  for (const f of [...t.terrain, ...t.roches, ...t.base]) for (let i = 0; i < 3; i++) {
    const a = JSON.stringify(f[i]), b = JSON.stringify(f[(i + 1) % 3]);
    const cle = a < b ? a + '|' + b : b + '|' + a;
    const e = aretes.get(cle) || { compte: 0, sens: 0 };
    e.compte++; e.sens += a < b ? 1 : -1; aretes.set(cle, e);
  }
  assert.ok([...aretes.values()].every(e => e.compte === 2 && e.sens === 0), 'île fermée sans fissure, chaque arête partagée en sens opposés');
  for (const f of t.route) for (const [u, v] of [[0, 0], [.3, .3], [.05, .8], [.8, .05]]) {
    const p = f[0].map((x, k) => x * (1 - u - v) + f[1][k] * u + f[2][k] * v);
    const sol = t.ile.sol(p[0], p[2]);
    assert.ok(Number.isFinite(sol) && sol < p[1], 'la chaussée reste visible au-dessus du terrain');
  }
  assert.equal(JSON.stringify([Array.from(c.x), Array.from(c.y), Array.from(c.z)]), avant);
});

verifier('les arbres ont leurs racines sur les vraies facettes du socle et leurs houppiers hors de la piste', () => {
  require('../src/circuit-raccords.js');
  const c = B.raccords.creer({ id: 'forets-du-pacifique', theme: 'foret', graine: 11, troncons: [
    { id: 'val-brule', theme: 'foret', graine: 11, longueur: 4200 },
    { id: 'cap-sequoia', theme: 'pacifique', graine: 157, longueur: 5200 }
  ] });
  B.circuit.adoucirRelief(c); B.circuit.poserSauts(c, { nombre: 2 });
  const t = G.traceCircuit(c);
  assert.ok(t.ile.arbres.length > 50 && t.ile.arbres.length <= G.ILE_ARBRES);
  assert.deepEqual(t.ile.arbres, G.traceCircuit(c).ile.arbres);
  for (const arbre of t.ile.arbres) {
    proche(arbre.p[1], t.ile.sol(arbre.p[0], arbre.p[2]));
    assert.ok(t.ile.routeProche(arbre.p[0], arbre.p[2]).distance > t.demiRoute + arbre.rayon);
    assert.ok(arbre.p[1] + arbre.hauteur <= .5);
    assert.ok(arbre.hauteur >= .037 && arbre.hauteur <= .062 && arbre.facteurHauteur >= 1);
  }
  assert.ok(new Set(t.ile.arbres.map(a => a.variante)).size === 3);
  assert.ok(new Set(t.ile.arbres.map(a => a.essence)).size === 2);
  // Lire les vraies formes sans enregistrer tout le catalogue sur le registre factice du test.
  const registre = globalThis.FRender; delete globalThis.FRender;
  try { require('../src/botanique.js'); } finally { globalThis.FRender = registre; }
  const formes = new Map();
  for (const essence of ['feuillu', 'conifere']) for (let v = 0; v < 3; v++) for (const partie of ['bois', 'toutes']) {
    const faces = B.botanique.forme(essence, true, 'high', partie, v);
    for (const f of faces) for (const p of f.slice(0, 3)) {
      assert.ok(p.every(x => Number.isFinite(x) && Math.abs(x) <= .500001));
      assert.ok(Math.hypot(p[0], p[2]) <= .500001, 'couronne réelle dans le rayon réservé hors piste');
    }
    formes.set(B.botanique.nomForme(essence, true, 'high', partie, v), faces);
  }
  const vue = { x: 0, y: 0, width: 1672, height: 941 }, rect = { id: 'ile', type: 'circuit', x: 260, y: 285, width: 1160, height: 480 };
  let image, monde;
  const renderer = { stats: {}, updateShape() {}, setNappes() {}, setLots() {}, resize() {},
    setWorld(objets) { monde = objets; }, draw(camera, objets) { image = { camera, objets }; } };
  const scene = B.ferroviewScene.installer({ actif: true, contours: () => [rect],
    canvas: { getBoundingClientRect: () => ({ left: 0, top: 0, width: vue.width, height: vue.height }) } });
  try {
    assert.equal(scene.frame({ renderer, ecran: 'preparation', etape: 0, mode: 'menu', circuit: c, traceFigee: true }), true);
    const arbres = image.objets.filter(o => o.shape.startsWith('arbre-'));
    assert.equal(arbres.length, t.ile.arbres.length * 2);
    assert.equal(image.objets.length, arbres.length + G.PARTIES_TRACE.length);
    assert.ok(arbres.every(o => formes.has(o.shape) && o.overlay === true));
    const fond = monde.filter(o => o.shape.startsWith('arbre-'));
    assert.equal(fond.filter(o => o.shape.includes('-proche-medium')).length, 28 * 3);
    assert.equal(fond.filter(o => o.shape.includes('-loin-high')).length, 68 * 2);
    const formesFond = new Map();
    let trianglesFond = 0;
    for (const o of fond) {
      const match = o.shape.match(/^arbre-(feuillu|conifere)-(proche|loin)-(medium|high)(?:-v(\d))?(?:-(bois|feuillage|clair))?$/);
      assert.ok(match && !o.overlay, 'arbres du fond dans le monde, sans nouveau modèle');
      const [, essence, distance, qualite, variante = '0', partie = 'toutes'] = match;
      assert.equal(distance, Math.abs(o.p[0]) < 22 ? 'proche' : 'loin', 'les 28 arbres proches gardent leur modèle');
      if (!formesFond.has(o.shape)) formesFond.set(o.shape, B.botanique.forme(essence, distance === 'loin', qualite, partie, Number(variante)).length);
      trianglesFond += formesFond.get(o.shape);
    }
    assert.equal(trianglesFond, 382919, 'budget réel du fond : 28 medium.proche et 68 high.loin');
    let triangles = 0, xmin = Infinity, xmax = -Infinity, ymin = Infinity, ymax = -Infinity, procheCamera = Infinity;
    for (const o of arbres) {
      const faces = formes.get(o.shape); triangles += faces.length;
      const [rx, ry, rz] = o.r, cx = Math.cos(rx), sx = Math.sin(rx), cy = Math.cos(ry), sy = Math.sin(ry), cz = Math.cos(rz), sz = Math.sin(rz);
      for (const f of faces) for (const p of f.slice(0, 3)) {
        const [x, y, z] = p.map((v, k) => v * o.s[k]), y1 = cx * y - sx * z, z1 = sx * y + cx * z;
        const x2 = cy * x + sy * z1, z2 = -sy * x + cy * z1;
        const q = G.projeter([o.p[0] + cz * x2 - sz * y1, o.p[1] + sz * x2 + cz * y1, o.p[2] + z2], image.camera, vue);
        xmin = Math.min(xmin, q[0]); xmax = Math.max(xmax, q[0]); ymin = Math.min(ymin, q[1]); ymax = Math.max(ymax, q[1]); procheCamera = Math.min(procheCamera, q[2]);
      }
    }
    assert.equal(triangles, 119556, 'budget réel des 96 arbres du Circuit des Longues Ombres');
    assert.ok(xmin >= rect.x + 14 && xmax <= rect.x + rect.width - 14 && ymin >= rect.y + 14 && ymax <= rect.y + rect.height - 14, 'vrais sommets dans le cadrage');
    assert.ok(procheCamera >= 2.05, 'végétation derrière les commandes');
  } finally { scene.detruire(); }
});

verifier('la scène ne crée pas de séance et prouve le dessin après draw ; les formes stables ne sont pas réexpédiées', () => {
  const racine = { dataset: {} }, journal = [], renderer = { stats: { backend: 'test' }, updateShape() { journal.push('forme'); }, setWorld() { journal.push('monde'); },
    setNappes() { journal.push('nappes'); }, setLots() { journal.push('lots'); }, resize() {}, draw() { journal.push('draw'); assert.ok(!racine.dataset.fvRendu); } };
  const scene = B.ferroviewScene.installer({ actif: true, racine, renderer, contours: () => [{ id: 'x', x: 20, y: 20, width: 280, height: 72, type: 'ribbon' }] });
  assert.equal(scene.stats().framesMenu, 0);
  assert.equal(scene.frame({ renderer, ecran: 'titre', mode: 'menu' }), true);
  assert.equal(racine.dataset.fvRendu, 'pret'); assert.equal(scene.stats().framesMenu, 1);
  assert.deepEqual(scene.stats().camera.pos, [5.441150, 1.137561, 3.503987]);
  proche(scene.stats().camera.pitch, -.081043);
  assert.equal(journal.filter(x => x === 'forme').length, 1);
  delete racine.dataset.fvRendu;
  scene.frame({ renderer, ecran: 'titre', mode: 'menu' });
  assert.equal(journal.filter(x => x === 'forme').length, 1);
  for (const [etape, position, pitch] of [
    [0, [5.9, 2.2, 5.1]], [1, [7.627824, 2.304955, 7.064241], -.154279], [2, [4.4, 1.7, 3.5]]
  ]) {
    delete racine.dataset.fvRendu;
    scene.frame({ renderer, ecran: 'preparation', etape, mode: 'menu' });
    assert.deepEqual(scene.stats().camera.pos, position, 'cadrage limité à chaque étape');
    if (pitch !== undefined) proche(scene.stats().camera.pitch, pitch);
  }
  delete racine.dataset.fvRendu;
  scene.frame({ renderer, ecran: 'reglages', ongletReglages: 'r-pilotage', mode: 'menu' });
  assert.deepEqual(scene.stats().camera.pos, [9.233, 3.103, 7.843]);
  delete racine.dataset.fvRendu;
  scene.frame({ renderer, ecran: 'reglages', ongletReglages: 'r-image', mode: 'menu' });
  assert.deepEqual(scene.stats().camera.pos, [4.4, 1.7, 3.5], 'les autres menus gardent leur caméra');
  let retours = 0;
  assert.equal(scene.liberer(renderer, r => { assert.equal(r, renderer); retours++; }), true);
  assert.equal(scene.liberer(renderer, () => retours++), false); assert.equal(retours, 1);
  assert.equal(scene.stats().proprietaire, false);
  const objets = [], camera = { pos: [0, 0, 0], fov: 60 };
  delete racine.dataset.fvRendu;
  assert.equal(scene.frame({ renderer, ecran: 'pause', mode: 'overlay', objets, camera }), true);
  assert.equal(scene.stats().framesOverlay, 0); assert.equal(racine.dataset.fvRendu, undefined);
  assert.equal(objets.length, 2); scene.confirmer(renderer, { mode: 'overlay' });
  assert.equal(scene.stats().framesOverlay, 1); assert.equal(racine.dataset.fvRendu, 'pret');
  scene.detruire(); assert.equal(scene.stats().actif, false); assert.equal(racine.dataset.fvRendu, undefined);
});

verifier('un échec de draw ne valide pas le rendu 3D et garde le repli DOM', () => {
  const racine = { dataset: {} }, renderer = { stats: {}, updateShape() {}, setWorld() {}, setNappes() {}, setLots() {}, resize() {}, draw() { throw new Error('échec prévu'); } };
  const scene = B.ferroviewScene.installer({ actif: true, racine, contours: () => [{ id: 'x', x: 0, y: 0, width: 200, height: 80 }] });
  const precedent = console.warn; console.warn = () => {};
  try { assert.equal(scene.frame({ renderer, ecran: 'titre', mode: 'menu' }), false); } finally { console.warn = precedent; }
  assert.equal(scene.stats().framesMenu, 0); assert.equal(racine.dataset.fvRendu, undefined); assert.match(scene.stats().erreur, /échec prévu/);
});

verifier('fonds et contrôles gardent leur profondeur ; poignée et vrais pneus suivent leurs cadres', () => {
  let uploads = 0;
  const formes = new Map();
  const renderer = { stats: {}, updateShape(nom, sommets) { uploads++; formes.set(nom, sommets); } }, camera = { pos: [0, 0, 0], fov: 60 };
  const valeur = { min: '20', max: '120', value: '20' };
  const panneaux = [
    { id: 'fond', x: 0, y: 0, width: 1000, height: 600, depth: 28, layer: 0 },
    { id: 'support', x: 10, y: 20, width: 900, height: 120, depth: 28, layer: 1 },
    { id: 'bouton', x: 200, y: 50, width: 200, height: 60, layer: 3 },
    { id: 'curseur', type: 'slider', x: 250, y: 200, width: 538, height: 35, layer: 4, element: valeur }
  ];
  const scene = B.ferroviewScene.installer({ actif: true, contours: () => panneaux });
  const objets = []; scene.frame({ renderer, mode: 'overlay', ecran: 'pause', camera, objets });
  const profondeur = o => G.projeter(o.p, camera, { width: 1672, height: 941 })[2];
  assert.ok(profondeur(objets[1]) > profondeur(objets[3]) && profondeur(objets[3]) > profondeur(objets[5]));
  const debut = G.projeter(objets.at(-1).p, camera, { width: 1672, height: 941 });
  valeur.value = '120'; objets.length = 0; scene.frame({ renderer, mode: 'overlay', ecran: 'pause', camera, objets });
  const fin = G.projeter(objets.at(-1).p, camera, { width: 1672, height: 941 });
  assert.ok(fin[0] - debut[0] > 450 && fin[0] - debut[0] < 480);
  proche(debut[1], fin[1]);
  for (const fov of [35, 70.021736, 93]) {
    camera.fov = fov; objets.length = 0; scene.frame({ renderer, mode: 'overlay', ecran: 'pause', camera, objets });
    const bornes = o => {
      const t = formes.get(o.shape); let min = Infinity, max = -Infinity;
      for (let i = 0; i < t.length; i += 6) { const z = -o.p[2] - t[i + 2] * o.s[2]; min = Math.min(min, z); max = Math.max(max, z); }
      return [min, max];
    };
    const fond = bornes(objets[1]), support = bornes(objets[3]), bouton = bornes(objets[5]), curseur = bornes(objets[7]);
    assert.ok(support[1] < fond[0] && bouton[1] < support[0], 'les volumes complets gardent l’ordre des couches au champ du cockpit');
    assert.ok(curseur[0] > .008 && -objets.at(-1).p[2] + objets.at(-1).s[1] / 2 < curseur[0], 'la poignée reste entièrement devant son rail');
    const nombreUploads = uploads; objets.length = 0; scene.frame({ renderer, mode: 'overlay', ecran: 'pause', camera, objets });
    assert.equal(uploads, nombreUploads, 'aucun nouveau maillage pour une image stable');
    panneaux[2].state = { hover: true }; objets.length = 0; scene.frame({ renderer, mode: 'overlay', ecran: 'pause', camera, objets });
    assert.equal(uploads, nombreUploads, 'le relief de survol ne change pas la projection mise en cache'); delete panneaux[2].state;
  }
  scene.detruire();
  const couches = Array.from({ length: 6 }, (_, layer) => ({ id: 'couche-' + layer, x: 20, y: 80, width: 900, height: 150, depth: 28, layer }));
  let renduCouches;
  const rendu = { ...renderer, setWorld() {}, setNappes() {}, setLots() {}, resize() {}, draw(camera, objets) { renduCouches = { camera, objets }; } };
  const sceneCouches = B.ferroviewScene.installer({ actif: true, contours: () => couches });
  const bornesVolume = (o, camera) => {
    const t = formes.get(o.shape), centre = G.projeter(o.p, camera, { width: 1672, height: 941 })[2];
    let min = Infinity, max = -Infinity;
    for (let i = 0; i < t.length; i += 6) { const z = centre - t[i + 2] * o.s[2]; min = Math.min(min, z); max = Math.max(max, z); }
    return [min, max];
  };
  try {
    for (const mode of ['menu', 'overlay']) for (const fov of mode === 'menu' ? [35] : [35, 70.021736, 93]) {
      let precedent;
      for (let hover = -1; hover < 6; hover++) {
        for (let i = 0; i < 6; i++) couches[i].state = { hover: i === hover };
        const objets = [], camera = { pos: [0, 0, 0], fov };
        assert.equal(sceneCouches.frame({ renderer: rendu, mode, ecran: mode === 'menu' ? 'titre' : 'pause', camera, objets }), true);
        const image = mode === 'menu' ? renduCouches : { camera, objets };
        assert.equal(image.objets.length, 12);
        for (let i = 0; i < 6; i++) {
          const liseré = bornesVolume(image.objets[i * 2], image.camera), face = bornesVolume(image.objets[i * 2 + 1], image.camera);
          assert.ok(liseré[0] - face[1] > 1e-5, 'copie émissive entière derrière le dos opaque');
          assert.ok(face[0] > .008 && liseré[0] > .008, 'six couches et chaque survol hors du plan proche');
          if (i < 5) {
            const commande = bornesVolume(image.objets[i * 2 + 2], image.camera);
            assert.ok(face[0] - commande[1] >= (mode === 'menu' ? .005 : .0005) - 1e-7, 'copie de commande entière devant la face du support');
          }
        }
        if (precedent !== undefined) assert.equal(uploads, precedent, 'aucun upload des six formes pendant le survol');
        precedent = uploads;
      }
    }
  } finally { sceneCouches.detruire(); }
  const supportPneus = B.ferroviewScene.installer({ actif: true, contours: () => [
    { id: 'pneus-support', type: 'ribbon', x: 548, y: 278, width: 1060, height: 178, depth: 28, layer: 0 }
  ] });
  const cameraPneus = { pos: [0, 0, 0], fov: 70.02173645813062 }, objetsSupport = [];
  supportPneus.frame({ renderer, mode: 'overlay', ecran: 'pause', camera: cameraPneus, objets: objetsSupport });
  const procheSupportPneus = Math.min(...objetsSupport.map(o => bornesVolume(o, cameraPneus)[0]));
  supportPneus.detruire();
  const voitureInitiale = B.voiture;
  for (const f of ['pneus', 'carene', 'main', 'voiture']) require('../src/' + f + '.js');
  const pneus = ['slicks', 'inter', 'pluie', 'neige'].map((tyre, i) => ({ id: tyre, type: 'tyre', tyre,
    x: 665 + [0, 227, 459, 693][i], y: 101, width: 177, height: 219, selected: tyre === 'pluie' }));
  const scenePneus = B.ferroviewScene.installer({ actif: true, contours: () => pneus });
  const vue = { x: 0, y: 0, width: 1672, height: 941 }, avantPneus = uploads;
  try {
    for (const camera of [{ pos: [0, 0, 0], fov: 70.02173645813062 },
      { pos: [-674.8, .91, 10.04], yaw: -.23, pitch: -.035, roll: .3, fov: 93 }]) {
      const objets = [];
      assert.equal(scenePneus.frame({ renderer, mode: 'overlay', ecran: 'pause', camera, objets }), true);
      assert.equal(objets.length, 4);
      let triangles = 0, bordPrecedent = -Infinity;
      for (let i = 0; i < objets.length; i++) {
        const o = objets[i], p = pneus[i], forme = B.voiture.ROUES_FORMES.ar[p.tyre][0];
        assert.equal(o.shape, forme.nom); assert.equal(o.mat, 7); assert.equal(o.emissive, 0);
        assert.equal(o.overlay, true); triangles += forme.tri.length;
        proche(o.s[0] / forme.taille[0], o.s[1] / forme.taille[1]); proche(o.s[0] / forme.taille[0], o.s[2] / forme.taille[2]);
        const [rx, ry, rz] = o.r, cx = Math.cos(rx), sx = Math.sin(rx), cy = Math.cos(ry), sy = Math.sin(ry), cz = Math.cos(rz), sz = Math.sin(rz);
        const m = [[cz * cy, sz * cy, -sy], [cz * sy * sx - sz * cx, sz * sy * sx + cz * cx, cy * sx], [cz * sy * cx + sz * sx, sz * sy * cx - cz * sx, cy * cx]];
        const versOeil = camera.pos.map((v, k) => v - o.p[k]);
        assert.ok(Math.abs(m[1].reduce((s, v, k) => s + v * versOeil[k], 0)) / Math.hypot(...versOeil) < .6, 'la bande de roulement remplace la vue frontale du flanc');
        const min = [Infinity, Infinity, Infinity], max = [-Infinity, -Infinity, -Infinity];
        for (const face of forme.tri) for (const sommet of face.slice(0, 3)) {
          const q = G.projeter(transformer(m, sommet.map((v, k) => v * o.s[k])).map((v, k) => v + o.p[k]), camera, vue);
          for (let k = 0; k < 3; k++) { min[k] = Math.min(min[k], q[k]); max[k] = Math.max(max[k], q[k]); }
        }
        const largeur = p.width * (p.selected ? 1.1 : 1.02);
        assert.ok(min[0] >= p.x + (p.width - largeur) / 2 - 1e-7 && max[0] <= p.x + (p.width + largeur) / 2 + 1e-7);
        assert.ok(min[1] >= p.y - 1e-7); proche(max[1], p.y + p.height - 2, 1e-7);
        assert.ok(min[0] > bordPrecedent, 'aucun pneu ne recouvre son voisin'); bordPrecedent = max[0];
        assert.ok(min[2] >= .012 - 1e-8, 'vrais sommets hors du plan proche');
        if (camera.fov < 71) {
          assert.ok(min[2] > .088 && max[2] < .122, 'devant le support de pause');
          assert.ok(max[2] < procheSupportPneus && max[1] < 320, 'pneus à profondeur 0,105 non recouverts par support ou libellés');
          assert.ok(max[1] - min[1] > (p.selected ? 210 : 185), 'sculptures assez grandes dans le cadre de référence');
        }
      }
      assert.equal(triangles, 25904, 'quatre vrais pneus AR détaillés, sans nouveau maillage');
    }
    assert.equal(uploads, avantPneus, 'aucun upload pour les pneus déjà enregistrés');
  } finally { scenePneus.detruire(); if (voitureInitiale) B.voiture = voitureInitiale; else delete B.voiture; }
});

verifier('conditions réelles : saison, nuit, mouillage et précipitations déterministes sans séance', () => {
  require('../src/saisons.js'); require('../src/ambiance.js'); require('../src/meteo.js'); require('../src/conditions-course.js');
  const avant = globalThis.matchMedia; globalThis.matchMedia = () => ({ matches: true });
  const images = [], mondes = [], renderer = { stats: {}, updateShape() {}, setNappes() {}, setLots() {}, resize() {},
    setWorld(objets, _, ambiance) { mondes.push({ ambiance: structuredClone(ambiance), sol: objets[0]?.color.slice() }); },
    draw(camera, objets, fx) { images.push({ fx: structuredClone(fx), pluie: objets.filter(o => o.fx).map(o => ({ p: o.p.slice(), s: o.s.slice(), shape: o.shape })) }); } };
  const scene = B.ferroviewScene.installer({ actif: true, contours: () => [{ id: 'p', x: 0, y: 0, width: 300, height: 100 }] });
  const etat = { renderer, ecran: 'preparation', etape: 1, mode: 'menu', temps: 1000, conditions: Object.freeze({ saison: 'ete', moment: 'jour', meteo: 'soleil' }) };
  try {
    scene.frame(etat); assert.equal(images.at(-1).pluie.length, 0); assert.equal(images.at(-1).fx.weather.mouille, 0);
    const jour = mondes.at(-1);
    assert.equal(jour.ambiance.night, 0);
    assert.deepEqual(jour.ambiance.sunDirection, [-.685, .12, -.724]);
    etat.conditions = Object.freeze({ saison: 'automne', moment: 'crepuscule', meteo: 'pluie', forcePluie: 'moderee' });
    const choix = structuredClone(etat.conditions);
    scene.frame(etat); assert.equal(scene.stats().conditions.pluie, .45); assert.ok(images.at(-1).fx.weather.mouille > .4);
    assert.notDeepEqual(mondes.at(-1).ambiance, jour.ambiance); assert.notDeepEqual(mondes.at(-1).sol, jour.sol);
    assert.equal(mondes.at(-1).ambiance.night, 0, 'la palette de présentation est une heure dorée native');
    assert.deepEqual(mondes.at(-1).ambiance.sunDirection, jour.ambiance.sunDirection);
    assert.deepEqual(etat.conditions, choix, 'les choix de course restent intacts');
    assert.equal(scene.stats().conditions.moment, 'crepuscule');
    const repere = B.ambiance.REPERES.find(r => r[1] === 'orSoir')[0], orSoir = B.ambiance.creer(jour.ambiance, false);
    B.ambiance.appliquer(orSoir, 'cycle', repere);
    const preuve = scene.stats().atmospherePresentation;
    assert.equal(preuve.source, 'presentation'); assert.equal(preuve.palette, 'orSoir'); assert.equal(preuve.repereSecondes, repere);
    assert.equal(preuve.facteurBrume, .55); assert.equal(preuve.nuageColorimetrique, false);
    for (const cle of ['sunColor', 'ambient', 'skyTop', 'skyBottom', 'fog']) {
      assert.deepEqual(mondes.at(-1).ambiance[cle], orSoir.atmosphere[cle], 'palette publique : ' + cle);
      assert.deepEqual(preuve[cle], mondes.at(-1).ambiance[cle], 'atmosphère réellement fournie : ' + cle);
    }
    assert.equal(preuve.fogDensity, mondes.at(-1).ambiance.fogDensity);
    assert.ok(preuve.fogDensity > 0 && preuve.fogDensity < jour.ambiance.fogDensity);
    assert.deepEqual(preuve.meteo, images.at(-1).fx.weather, 'la vraie météo atteint toujours draw');
    preuve.sunColor[0] = 99; preuve.meteo.pluie = 99;
    assert.notEqual(scene.stats().atmospherePresentation.sunColor[0], 99, 'diagnostic détaché de la scène');
    assert.notEqual(scene.stats().atmospherePresentation.meteo.pluie, 99);
    const fixe = images.at(-1); assert.ok(fixe.pluie.length > 0 && fixe.pluie.length <= 192);
    etat.temps = 200000; assert.equal(scene.frame(etat), false, 'repos réel sous reduced-motion');
    scene.invalider(); scene.frame(etat); assert.deepEqual(images.at(-1).pluie, fixe.pluie); assert.equal(images.at(-1).fx.time, 0);
    etat.conditions = Object.freeze({ saison: 'ete', moment: 'jour', meteo: 'soleil' });
    scene.frame(etat); assert.deepEqual(mondes.at(-1).ambiance, jour.ambiance, 'le jour retrouve exactement son ambiance');
    etat.conditions = Object.freeze({ saison: 'hiver', moment: 'nuit', meteo: 'pluie', forcePluie: 'fine' });
    scene.frame(etat); assert.equal(scene.stats().conditions.neige, true); assert.ok(images.at(-1).pluie.every(g => g.shape === 'sphere'));
    assert.equal(mondes.at(-1).ambiance.night, 1);
    assert.deepEqual(mondes.at(-1).ambiance.sunDirection, jour.ambiance.sunDirection);
    assert.notDeepEqual(mondes.at(-1).ambiance.sunColor, jour.ambiance.sunColor, 'la nuit garde sa lumière propre');
    etat.conditions = Object.freeze({ saison: 'ete', moment: 'cycle', meteo: 'soleil' });
    scene.frame(etat);
    assert.equal(scene.stats().atmospherePresentation.palette, 'cycle');
    assert.equal(scene.stats().atmospherePresentation.facteurBrume, 1);
    assert.equal(scene.stats().atmospherePresentation.nuageColorimetrique, true);
    assert.notDeepEqual(mondes.at(-1).ambiance.sunDirection, jour.ambiance.sunDirection, 'le cycle conserve sa course solaire');
    scene.liberer(renderer);
    const nombreMondes = mondes.length;
    scene.frame({ renderer, ecran: 'pause', mode: 'overlay', objets: [], camera: { pos: [0, 0, 0], fov: 60 } });
    assert.equal(mondes.length, nombreMondes, 'Pause ne reprend pas le monde de présentation');
    assert.equal(scene.stats().atmospherePresentation, null, 'aucune ancienne ambiance de menu annoncée derrière Pause');
  } finally { if (avant) globalThis.matchMedia = avant; else delete globalThis.matchMedia; }
});

verifier('les menus transmettent les ombres du profil résolu, comme la course, sans tuile de proximité', () => {
  require('../src/graphismes.js'); require('../src/ombres.js');
  const images = [], renderer = { stats: {}, updateShape() {}, setWorld() {}, setNappes() {}, setLots() {}, resize() {},
    draw(camera, objets, fx) { images.push(fx); } };
  const scene = B.ferroviewScene.installer({ actif: true, contours: () => [{ id: 'p', x: 0, y: 0, width: 300, height: 100 }] });
  const avant = B.ombres.reglages.pcssFine, camera = { pos: [0, 1, 0], yaw: 0, pitch: 0, roll: 0 };
  const cas = [['low', 0, {}], ['medium', 0, {}], ['high', 0, {}], ['auto', 0, {}], ['auto', 2, {}],
    ['auto', 4, { ombres: 'ultra' }], ['high', 0, { ombres: 'medium' }], ['high', 0, { ombres: 'off' }],
    ['high', 0, { ombres: 'medium' }, true]];
  try {
    for (const [qualite, niveau, options, pcssFine = false] of cas) {
      B.ombres.reglages.pcssFine = pcssFine;
      const profil = B.graphismes.melange(qualite, niveau, { options });
      const course = B.ombres.preparer(B.ombres.creer(), profil, camera, [], 0, -1, 0, 0, -1, 0);
      scene.invalider();
      assert.equal(scene.frame({ renderer, ecran: 'titre', mode: 'menu', profil,
        conditions: { saison: 'ete', moment: 'jour', meteo: 'soleil' } }), true);
      const fx = images.at(-1);
      assert.equal(fx.shadows, profil.effets.ombres);
      assert.equal(fx.shadowMapScale, profil.rendu.shadowMapScale);
      assert.equal(fx.penombre, course.penombre);
      assert.equal(fx.ombreProche, undefined);
    }
  } finally { scene.detruire(); B.ombres.reglages.pcssFine = avant; }
});

verifier('le vrai bouton Figer arrête et reprend la miniature 3D ; aucun dessin 2D caché ni rattrapage', () => {
  const evenements = () => {
    const ecoutes = new Map();
    return { addEventListener(n, f) { if (!ecoutes.has(n)) ecoutes.set(n, new Set()); ecoutes.get(n).add(f); },
      removeEventListener(n, f) { ecoutes.get(n)?.delete(f); }, emettre(n, e = {}) { for (const f of ecoutes.get(n) || []) f(e); } };
  };
  const media = { ...evenements(), matches: false }, elements = new Map();
  const vue = { ...evenements(), matchMedia: () => media, innerWidth: 1672, innerHeight: 941,
    getComputedStyle: () => ({ display: 'block', visibility: 'visible' }) };
  const doc = { ...evenements(), hidden: false, defaultView: vue, getElementById: element };
  function element(id) {
    if (!elements.has(id)) {
      const attributs = new Map();
      elements.set(id, { ...evenements(), id, ownerDocument: doc, dataset: {}, hidden: false, disabled: false,
        setAttribute(n, v) { attributs.set(n, String(v)); }, getAttribute(n) { return attributs.get(n) ?? null; },
        matches: () => false, closest: () => null, getClientRects: () => [{}], querySelectorAll: () => [],
        getBoundingClientRect: () => ({ left: 200, top: 200, width: 1100, height: 500, right: 1300, bottom: 700 }),
        getContext() { throw new Error('Le Canvas2D masqué ne doit pas être dessiné'); } });
    }
    return elements.get(id);
  }
  const zone = { ...evenements(), ownerDocument: doc, dataset: {}, querySelector: () => ({ dataset: { menuTab: 'p-piste' } }) };
  const menu = B.menuArcade.installer(zone), bouton = element('p-rotation');
  const circuit = B.circuit.creer(11, { theme: 'foret', longueur: 4200 });
  menu.trace(circuit, { km: '4,2', virages: 12 }, { nom: 'Essai', lieu: 'Forêt' }, 0, 1);
  const avant = globalThis.matchMedia; globalThis.matchMedia = () => media;
  let uploads = 0, renduImage;
  const renderer = { stats: {}, updateShape() { uploads++; }, setWorld() {}, setNappes() {}, setLots() {}, resize() {},
    draw(camera, objets) { renduImage = { camera, objets }; } };
  let visible = true;
  const scene = B.ferroviewScene.installer({ actif: true, document: doc, contours: () => visible ? [{ id: 'p-trace-3d', type: 'circuit', x: 200, y: 200, width: 1100, height: 500 }] : [] });
  const etat = { renderer, ecran: 'preparation', etape: 0, mode: 'menu', circuit, conditions: { saison: 'ete', moment: 'jour', meteo: 'soleil' } };
  const image = temps => {
    menu.image(temps, false);
    scene.frame({ ...etat, temps, traceFigee: bouton.getAttribute('aria-pressed') === 'true' });
    return scene.stats().trace.rotation;
  };
  try {
    assert.equal(bouton.getAttribute('aria-pressed'), 'false');
    const debut = image(0), avantSeuil = image(20); proche(avantSeuil, debut);
    const mobile = image(60); assert.ok(mobile > debut);
    bouton.emettre('click'); assert.equal(bouton.getAttribute('aria-pressed'), 'true');
    assert.equal(bouton.textContent, 'Reprendre la rotation');
    proche(image(120), mobile); proche(image(8000), mobile);
    bouton.emettre('click'); assert.equal(bouton.getAttribute('aria-pressed'), 'false');
    proche(image(9000), mobile); assert.ok(image(9060) > mobile);
    const pose = scene.stats().trace.rotation;
    media.matches = true; media.emettre('change', { matches: true });
    proche(image(12000), pose); assert.equal(bouton.disabled, true); assert.equal(scene.stats().trace.pause, true);
    media.matches = false; media.emettre('change', { matches: false }); proche(image(15000), pose);
    visible = false; image(15100); visible = true; proche(image(30000), pose);
    doc.hidden = true; doc.emettre('visibilitychange'); doc.hidden = false; doc.emettre('visibilitychange'); proche(image(50000), pose);
    assert.ok(image(50060) > pose);
    const trace = G.traceCircuit(circuit), vueComplete = { x: 0, y: 0, width: 1672, height: 941 }, avantTour = uploads;
    let normaleInitiale, rotationParcourue = 0, precedente = scene.stats().trace.rotation;
    for (let i = 1; i <= 180; i++) {
      const angle = image(50060 + i * 200);
      rotationParcourue += (angle - precedente + Math.PI * 2) % (Math.PI * 2); precedente = angle;
      const plateau = renduImage.objets.find(o => o.shape === G.PREFIXE + 'trace-route');
      const [rx, ry, rz] = plateau.r, cx = Math.cos(rx), sx = Math.sin(rx), cy = Math.cos(ry), sy = Math.sin(ry), cz = Math.cos(rz), sz = Math.sin(rz);
      const m = [[cz * cy, sz * cy, -sy], [cz * sy * sx - sz * cx, sz * sy * sx + cz * cx, cy * sx], [cz * sy * cx + sz * sx, sz * sy * cx - cz * sx, cy * cx]];
      normaleInitiale ??= m[1];
      for (let k = 0; k < 3; k++) proche(m[1][k], normaleInitiale[k]);
      assert.ok(m[1].reduce((s, v, k) => s + v * (renduImage.camera.pos[k] - plateau.p[k]), 0) > 0, 'plateau visible sur tout le tour');
      for (const p of trace.cadrage) {
        const local = transformer(m, p.map((v, k) => v * plateau.s[k]));
        const q = G.projeter(plateau.p.map((v, k) => v + local[k]), renduImage.camera, vueComplete);
        assert.ok(q[0] >= 214 - 1e-6 && q[0] <= 1286 + 1e-6 && q[1] >= 214 - 1e-6 && q[1] <= 686 + 1e-6);
        assert.ok(q[2] >= 2.05 - 1e-6);
      }
    }
    assert.ok(rotationParcourue >= Math.PI * 2, 'un tour complet effectivement parcouru');
    assert.equal(uploads, avantTour, 'aucun maillage réexpédié pendant le tour');
    assert.equal(menu.stats().images, 0); assert.equal(menu.stats().actif, false);
    const jeu = readFileSync(new URL('../src/jeu.js', import.meta.url), 'utf8');
    assert.match(jeu, /menuArcade\.image\(t, ecran === 'preparation' && !apercuFerroview/);
    assert.match(jeu, /traceFigee: \$\('p-rotation'\)\?\.getAttribute\('aria-pressed'\) === 'true'/);
  } finally {
    scene.detruire(); menu.detruire();
    if (avant) globalThis.matchMedia = avant; else delete globalThis.matchMedia;
  }
});

console.log(`OK : ${controles} contrôles FerroView, géométrie, projection, garde et cycle de rendu.`);
