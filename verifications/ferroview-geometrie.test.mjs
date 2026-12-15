import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
import { createHash } from 'node:crypto';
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
    const triangles = G.ruban({ width, height, radius: 14 });
    nombre ??= triangles.length;
    assert.equal(triangles.length, nombre);
    const sommets = triangles.flatMap(t => t.slice(0, 3));
    for (const t of triangles) {
      assert.equal(t.length, 6);
      for (const p of t) assert.ok(p.length === 3 && p.every(Number.isFinite));
      for (const n of t.slice(3)) proche(Math.hypot(...n), 1);
    }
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

verifier('les deux aperçus voisins conservent leurs tracés respectifs et leurs arbres hors piste', () => {
  const circuits = [11, 43].map(n => B.circuit.creer(n, { theme: 'foret', longueur: 4200 }));
  const avant = circuits.map(c => [Array.from(c.x), Array.from(c.z)]);
  const [a, b] = circuits.map(G.apercuVoisin);
  assert.notDeepEqual(a.route, b.route);
  assert.deepEqual(G.apercuVoisin(circuits[0]), a);
  assert.deepEqual(circuits.map(c => [Array.from(c.x), Array.from(c.z)]), avant);
  for (const lot of [a, b]) {
    for (const ruban of [lot.route, lot.bordures]) {
      assert.equal(ruban.length, G.SEGMENTS_TRACE * 36);
      assert(ruban.every(Number.isFinite));
      for (let i = 0; i < ruban.length; i += 6) {
        assert(Math.hypot(ruban[i], ruban[i + 2]) < .45);
        assert(ruban[i + 4] > .99, 'normale dirigée vers la caméra');
      }
    }
    assert(lot.sol.every(Number.isFinite));
    const ancrages = [];
    let bas = Infinity, haut = -Infinity;
    for (let i = 0; i < lot.sol.length; i += 18) {
      const centre = [0, 1, 2].map(k => (lot.sol[i + k] + lot.sol[i + k + 6] + lot.sol[i + k + 12]) / 3);
      ancrages.push(centre);
      bas = Math.min(bas, centre[1]); haut = Math.max(haut, centre[1]);
      for (let j = 0; j < 18; j += 6) {
        proche(Math.hypot(...lot.sol.slice(i + j + 3, i + j + 6)), 1, 1e-6);
        assert(lot.sol[i + j + 4] > 0);
      }
    }
    assert(haut - bas > .04);
    assert(lot.arbres.length > 10 && lot.arbres.length < 320);
    for (const { x, y, z } of lot.arbres) {
      assert(ancrages.some(p => Math.abs(p[0] - x) < 1e-6 && Math.abs(p[1] - y) < 1e-6 && Math.abs(p[2] - z) < 1e-6), 'racine dans le vide');
    }
    for (const { x, z, h } of lot.arbres) {
      assert(h > 0 && Math.hypot(x, z) <= .461);
      for (let i = 0; i < lot.route.length; i += 36) {
        const mx = (lot.route[i] + lot.route[i + 30]) / 2, mz = (lot.route[i + 2] + lot.route[i + 32]) / 2;
        assert(Math.hypot(x - mx, z - mz) >= .04899, 'arbre sur la route');
      }
    }
  }
});

verifier('la miniature remplit son cadre en perspective, même quand ce cadre est excentré', () => {
  const vue = { width: 1672, height: 941 }, camera = { pos: [0, 0, 0], yaw: .2, pitch: -.1, fov: 35 };
  const points = [];
  for (const x of [-.45, .45]) for (const y of [-.1, .1]) for (const z of [-.23, .23]) points.push([x, y + z * .5, z * .8]);
  for (const rect of [{ x: 282, y: 303, width: 1112, height: 456 }, { x: 30, y: 100, width: 500, height: 300 }]) {
    const f = G.cadre(rect, camera, vue, 2.5), pose = B.ferroviewScene.cadrerMiniature(points, f, rect);
    const pixels = points.map(p => G.projeter(pose.position.map((v, k) => v + transformer(f.matrice, p)[k] * pose.echelle), camera, vue));
    const min = [0, 1].map(k => Math.min(...pixels.map(p => p[k]))), max = [0, 1].map(k => Math.max(...pixels.map(p => p[k])));
    assert.ok(min[0] >= rect.x && min[1] >= rect.y && max[0] <= rect.x + rect.width && max[1] <= rect.y + rect.height);
    proche((min[0] + max[0]) / 2, rect.x + rect.width / 2, .1);
    proche((min[1] + max[1]) / 2, rect.y + rect.height / 2, .1);
    assert.ok((max[0] - min[0]) / rect.width >= .95 || (max[1] - min[1]) / rect.height >= .95, 'au moins une dimension utilise réellement le cadre');
  }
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
  assert.equal(formes.size, G.PANNEAUX * 2 + 12);
  const c = B.circuit.creer(11, { theme: 'foret', longueur: 4200 }), t = G.traceCircuit(c);
  const sol = G.apercuVoisin(c).sol;
  for (const cote of [-1, 1]) assert.equal(formes.get(G.PREFIXE + 'voisin-' + cote + '-sol').length * 18, sol.length);
  const rails = G.glissieresIle(t.points, t.demiRoute);
  assert(rails.every(Number.isFinite));
  assert.equal(rails.length, formes.get(G.PREFIXE + 'glissieres').length * 18);
  assert.deepEqual(t.points, G.traceCircuit(c).points);
  for (const partie of ['route', 'bordures', 'socle']) assert.equal(formes.get(G.PREFIXE + 'trace-' + partie).length, t[partie].length);
});

verifier('les surfaces immuables sont réutilisées, le ciel sec change et le départ libère la mémoire', () => {
  const origine = B.ferroviewDecor, lots = [];
  const renderer = { stats: { backend: 'test' }, updateShape() {}, setWorld() {}, setLots() {}, resize() {}, draw() {},
    setNappes(n) { lots.push(n); } };
  B.ferroviewDecor = {
    BUDGET: { formesPrivees: 0 }, construire: () => [],
    nappes: (vallee, mouillee, dore) => [{ sommets: new Float32Array(13), indices: new Uint32Array(3), vallee, mouillee, dore }]
  };
  const scene = B.ferroviewScene.installer({ actif: true, racine: {dataset:{}}, renderer,
    contours: () => [{ id: 'x', x: 20, y: 20, width: 280, height: 72, type: 'ribbon' }] });
  try {
    const afficher = (ecran, moment) => scene.frame({ renderer, ecran, mode: 'menu', etape: 1, conditions: { moment, meteo: 'soleil' } });
    afficher('titre'); afficher('preparation', 'jour'); afficher('preparation', 'crepuscule');
    afficher('titre'); afficher('preparation', 'jour');
    assert.equal(lots.length, 5);
    assert.equal(lots[1][0].dore, false); assert.equal(lots[2][0].dore, true);
    assert.equal(lots[0], lots[3]); assert.equal(lots[1], lots[4]);
    assert.equal(scene.stats().sols.reprises, 2);
    assert.equal(scene.stats().sols.octets, 3 * 64);
    scene.liberer(renderer);
    assert.equal(scene.stats().sols.octets, 0);
  } finally { scene.detruire(); B.ferroviewDecor = origine; }
});

verifier('la scène ne crée pas de séance et prouve le dessin après draw ; les formes stables ne sont pas réexpédiées', () => {
  const racine = { dataset: {} }, journal = [], renderer = { stats: { backend: 'test' }, updateShape() { journal.push('forme'); }, setWorld() { journal.push('monde'); },
    setNappes() { journal.push('nappes'); }, setLots() { journal.push('lots'); }, resize() {}, draw() { journal.push('draw'); assert.ok(!racine.dataset.fvRendu); } };
  const scene = B.ferroviewScene.installer({ actif: true, racine, renderer, contours: () => [{ id: 'x', x: 20, y: 20, width: 280, height: 72, type: 'ribbon' }] });
  assert.equal(scene.stats().framesMenu, 0);
  assert.equal(scene.frame({ renderer, ecran: 'titre', mode: 'menu' }), true);
  assert.equal(racine.dataset.fvRendu, 'pret'); assert.equal(scene.stats().framesMenu, 1);
  assert.equal(journal.filter(x => x === 'forme').length, 1);
  delete racine.dataset.fvRendu;
  scene.frame({ renderer, ecran: 'titre', mode: 'menu' });
  assert.equal(journal.filter(x => x === 'forme').length, 1);
  let retours = 0;
  assert.equal(scene.liberer(renderer, r => { assert.equal(r, renderer); retours++; }), true);
  assert.equal(scene.liberer(renderer, () => retours++), false); assert.equal(retours, 1);
  assert.equal(scene.stats().proprietaire, false);
  const objets = [], camera = { pos: [0, 0, 0], fov: 60 };
  delete racine.dataset.fvRendu;
  assert.equal(scene.frame({ renderer, ecran: 'pause', mode: 'overlay', objets, camera }), true);
  assert.equal(scene.stats().framesOverlay, 0); assert.equal(racine.dataset.fvRendu, undefined);
  assert.deepEqual(objets.map(o => o.fvPartie), ['bord', 'filet', 'ombre', 'ombre', 'ombre', 'face']); scene.confirmer(renderer, { mode: 'overlay' });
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

verifier('fonds, supports et contrôles ne se recouvrent pas en profondeur ; la poignée suit le vrai range', () => {
  const renderer = { stats: {}, updateShape() {} }, camera = { pos: [0, 0, 0], fov: 60 };
  const valeur = { min: '20', max: '120', value: '20' };
  const panneaux = [
    { id: 'fond', x: 0, y: 0, width: 1000, height: 600, layer: 0 },
    { id: 'support', x: 10, y: 20, width: 900, height: 120, layer: 1 },
    { id: 'bouton', x: 200, y: 50, width: 200, height: 60, layer: 3 },
    { id: 'curseur', type: 'slider', x: 250, y: 200, width: 538, height: 35, layer: 4, element: valeur }
  ];
  const scene = B.ferroviewScene.installer({ actif: true, contours: () => panneaux });
  const objets = []; scene.frame({ renderer, mode: 'overlay', ecran: 'pause', camera, objets });
  const profondeur = o => G.projeter(o.p, camera, { width: 1672, height: 941 })[2];
  const piece = (id, partie) => objets.find(o => o.fvVolume === id && o.fvPartie === partie);
  assert.ok(profondeur(piece('fond', 'face')) > profondeur(piece('support', 'face')) && profondeur(piece('support', 'face')) > profondeur(piece('bouton', 'face')));
  // Une ombre reste derrière toutes les pièces de son propre bouton : elle ne peut jamais salir sa face.
  for (const { id } of panneaux) for (const o of objets.filter(o => o.fvVolume === id && o.fvPartie === 'ombre'))
    for (const partie of ['face', 'bord']) assert.ok(profondeur(o) > profondeur(piece(id, partie)), `${id} : ombre devant ${partie}`);
  const debut = G.projeter(objets.at(-1).p, camera, { width: 1672, height: 941 });
  valeur.value = '120'; objets.length = 0; scene.frame({ renderer, mode: 'overlay', ecran: 'pause', camera, objets });
  const fin = G.projeter(objets.at(-1).p, camera, { width: 1672, height: 941 });
  assert.ok(fin[0] - debut[0] > 450 && fin[0] - debut[0] < 480);
  proche(debut[1], fin[1]);
});

verifier('le bord neutre garde au moins un pixel autour des onglets excentrés, avec deux plans séparés', () => {
  const formes = new Map(), vue = { width: 1672, height: 941 };
  let camera;
  const silhouette = [[.11,.13],[.28,.04],[.74,.01],[.94,.02],[.99,.08],[.98,.18],[.90,.81],[.87,.97],[.05,1],[0,.95],[.02,.85]];
  const panneaux = [
    { id: 'championnat', x: 793, y: 168, width: 301, height: 90 },
    { id: 'chrono', x: 1076, y: 176, width: 242, height: 94 },
    { id: 'sans-fin', x: 1299, y: 202, width: 240, height: 100 },
    { id: 'conditions', x: 704, y: 77, width: 306, height: 82 }
  ].map(p => ({ ...p, type: 'button', depth: 12, points: silhouette.map(([x, y]) => [p.x + x * p.width, p.y + y * p.height]) }));
  const cote = (a, b, c) => (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]);
  const enveloppe = objet => {
    const sommets = formes.get(objet.shape), points = [], axes = G.axes(camera);
    const matrice = [axes.right, axes.up, axes.forward.map(v => -v)];
    for (let i = 0; i < sommets.length; i += 6) {
      const local = transformer(matrice, objet.s.map((s, k) => s * sommets[i + k]));
      points.push(G.projeter(objet.p.map((v, k) => v + local[k]), camera, vue));
    }
    points.sort((a, b) => a[0] - b[0] || a[1] - b[1]);
    const demi = liste => {
      const h = [];
      for (const p of liste) { while (h.length > 1 && cote(h.at(-2), h.at(-1), p) <= 0) h.pop(); h.push(p); }
      return h.slice(0, -1);
    };
    return [...demi(points), ...demi(points.slice().reverse())];
  };
  for (const mode of ['menu', 'overlay']) {
    camera = { pos: [0, 0, 0], fov: 35 };
    const objets = [], renderer = { stats: {}, updateShape(nom, sommets) { formes.set(nom, sommets); },
      setWorld() {}, setNappes() {}, setLots() {}, resize() {}, draw(c, liste) { camera = c; objets.push(...liste); } };
    const scene = B.ferroviewScene.installer({ actif: true, contours: () => panneaux });
    assert.equal(scene.frame({ renderer, mode, ecran: mode === 'menu' ? 'titre' : 'pause', camera, objets }), true);
    for (let i = 0; i < panneaux.length; i++) {
      const [bord, face] = ['bord', 'face'].map(partie => objets.find(o => o.fvVolume === panneaux[i].id && o.fvPartie === partie)), exterieur = enveloppe(bord), interieur = enveloppe(face);
      assert.ok(G.projeter(bord.p, camera, vue)[2] > G.projeter(face.p, camera, vue)[2], 'la coque reste derrière la face');
      for (const p of interieur) for (let j = 0; j < exterieur.length; j++) {
        const a = exterieur[j], b = exterieur[(j + 1) % exterieur.length];
        const marge = cote(a, b, p) / Math.hypot(b[0] - a[0], b[1] - a[1]);
        assert.ok(marge >= 1, `${mode}, ${panneaux[i].id} : marge projetée ${marge} px, insuffisante sans MSAA`);
      }
    }
    scene.detruire();
  }
});

verifier('une plaque épaisse montre son dessous : il dépasse en bas de la valeur demandée, jamais en haut, et reste derrière', () => {
  const formes = new Map(), vue = { width: 1672, height: 941 }, camera = { pos: [0, 0, 0], fov: 35 }, objets = [];
  const p = { id: 'solo', type: 'ribbon', x: 40, y: 300, width: 460, height: 160, depth: 28, dessous: 52 };
  const renderer = { stats: {}, updateShape(nom, sommets) { formes.set(nom, sommets); } };
  const scene = B.ferroviewScene.installer({ actif: true, contours: () => [p, { ...p, id: 'plat', y: 620, dessous: 0 }] });
  scene.frame({ renderer, mode: 'overlay', ecran: 'pause', camera, objets });
  const piece = (id, partie) => objets.find(o => o.fvVolume === id && o.fvPartie === partie);
  assert.equal(piece('plat', 'dessous'), undefined);
  const axes = G.axes(camera), matrice = [axes.right, axes.up, axes.forward.map(v => -v)];
  const ecran = objet => { const s = formes.get(objet.shape), q = [];
    for (let i = 0; i < s.length; i += 6) q.push(G.projeter(transformer(matrice, objet.s.map((e, k) => e * s[i + k])).map((v, k) => v + objet.p[k]), camera, vue));
    return q; };
  const face = ecran(piece('solo', 'face')), dessous = ecran(piece('solo', 'dessous')), y = q => q.map(v => v[1]);
  assert.ok(Math.abs(Math.max(...y(dessous)) - (p.y + p.height + 52)) < 1.5, 'la paroi descend de 52 pixels');
  assert.ok(Math.min(...y(dessous)) >= p.y - 1 && Math.min(...y(dessous)) >= Math.min(...y(face)) - 2, 'rien ne dépasse en haut');
  assert.ok(Math.min(...dessous.map(v => v[2])) > Math.min(...face.map(v => v[2])), 'la paroi reste derrière la face');
  scene.detruire();
});

verifier('sélection et focus éclairent le label ou la commande, jamais leurs panneaux parents', () => {
  const input = { checked: true }, doc = { activeElement: null };
  const element = (tagName, attributs = {}) => ({ tagName,
    getAttribute: nom => attributs[nom] ?? null,
    classList: { contains: nom => attributs.class === nom },
    matches: selecteur => selecteur === ':hover' && doc.activeElement === input,
    querySelector: selecteur => selecteur === 'input:checked' && input.checked ? input : null,
    contains: enfant => enfant === input
  });
  const panneaux = [
    { id: 'fieldset', type: 'ribbon', element: element('FIELDSET') },
    { id: 'fond', type: 'panel', element: element('DIV') },
    { id: 'decor', type: 'ribbon', element: element('DIV', { class: 'fv-decoration' }) },
    { id: 'cache', type: 'button', element: element('I', { 'aria-hidden': 'true' }) },
    { id: 'label', type: 'button', element: element('LABEL') },
    { id: 'onglet', type: 'button', element: element('BUTTON', { 'aria-selected': 'true' }) },
    { id: 'indicateur', type: 'button', element: element('I', { 'aria-hidden': 'true' }), etatDelegue: true }
  ].map((p, i) => ({ ...p, x: 20 + i * 220, y: 200, width: 200, height: 80 }));
  const renderer = { stats: {}, updateShape() {} }, camera = { pos: [0, 0, 0], fov: 60 };
  const scene = B.ferroviewScene.installer({ actif: true, document: doc, contours: () => panneaux });
  for (const focus of [false, true]) {
    input.checked = !focus; doc.activeElement = focus ? input : null;
    for (const i of [0, 1, 2, 3, 6]) {
      panneaux[i].actif = !focus;
      panneaux[i].state = { active: !focus, hover: focus, focus };
    }
    const objets = [];
    assert.equal(scene.frame({ renderer, mode: 'overlay', ecran: 'pause', camera, objets }), true);
    const bord = i => objets.find(o => o.fvVolume === panneaux[i].id && o.fvPartie === 'bord');
    for (const i of [0, 1, 2, 3]) assert.ok(bord(i).emissive < .1, `${panneaux[i].id} ne doit hériter ni de la sélection ni du focus`);
    assert.ok(bord(4).emissive > 1, 'le label conserve la sélection ou le focus de son vrai input');
    assert.ok(bord(5).emissive > 1, 'la commande explicitement sélectionnée reste éclairée');
    assert.ok(bord(6).emissive > 1, 'la poignée Figer conserve l’état explicitement délégué du vrai bouton');
  }
  scene.detruire();
});

verifier('les vrais pneus gardent leurs sculptures et leur cadre après champ, redimensionnement et sélection', () => {
  const voitureInitiale = B.voiture;
  for (const nom of ['pneus', 'carene', 'main', 'voiture']) require('../src/' + nom + '.js');
  const types = ['slicks', 'inter', 'pluie', 'neige'], voitureComplete = B.voiture;
  const empreinte = forme => createHash('sha256').update(JSON.stringify([forme.centre, forme.taille, forme.tri])).digest('hex');
  const avantModeles = types.map(type => empreinte(voitureComplete.ROUES_FORMES.ar[type][0]));
  const formesParNom = new Map(Object.values(voitureComplete.FORMES).map(f => [f.nom, f]));
  const modelesComplets = etat => {
    const modele = B.voiture;
    try { B.voiture = { ...voitureComplete, FORMES: null }; scene.frame(etat); }
    finally { B.voiture = modele; }
  };
  let vue, pneus, uploads = 0;
  const canvas = { getBoundingClientRect: () => ({ left: vue.x, top: vue.y, width: vue.width, height: vue.height }) };
  const renderer = { stats: {}, updateShape() { uploads++; } };
  const scene = B.ferroviewScene.installer({ actif: true, canvas, contours: () => pneus });
  try {
    for (const echelle of [1, .72]) {
      vue = { x: 31, y: 17, width: 1672 * echelle, height: 941 * echelle };
      pneus = types.map((tyre, i) => ({ id: tyre, type: 'tyre', tyre,
        x: vue.x + (665 + [0, 227, 459, 693][i]) * echelle, y: vue.y + 101 * echelle,
        width: 177 * echelle, height: 219 * echelle, etatDelegue: true,
        element: { tagName: 'I', getAttribute: nom => nom === 'aria-hidden' ? 'true' : null } }));
      for (const fov of [70.02173645813062, 93, 110]) for (const choisi of ['pluie', 'slicks']) {
        for (const p of pneus) p.state = { active: p.tyre === choisi };
        const camera = { pos: [-674.8, .91, 10.04], yaw: -.23, pitch: -.035, roll: .3, fov }, objets = [];
        assert.equal(scene.frame({ renderer, mode: 'overlay', ecran: 'pause', camera, objets }), true);
        assert.equal(objets.length, 19, '4 groupes Slicks et 5 groupes par pneu sculpté');
        const complets = [];
        modelesComplets({ renderer, mode: 'overlay', ecran: 'pause', camera, objets: complets });
        assert.equal(complets.length, 4, 'repli entier sans catalogue des partitions');
        let bordPrecedent = -Infinity, triangles = 0, offset = 0;
        for (let i = 0; i < complets.length; i++) {
          const o = complets[i], p = pneus[i], selectionne = p.tyre === choisi, forme = voitureComplete.ROUES_FORMES.ar[p.tyre][0];
          assert.equal(o.shape, forme.nom);
          const nombre = p.tyre === 'slicks' ? 4 : 5, groupes = objets.slice(offset, offset + nombre); offset += nombre;
          const indices = new Map(forme.tri.map((t, index) => [t, index])), utilises = new Set();
          for (const groupe of groupes) {
            const partition = formesParNom.get(groupe.shape);
            assert.ok(partition && partition !== forme, 'forme de partition préexistante, pas le pneu entier superposé');
            assert.deepEqual(partition.centre, forme.centre); assert.deepEqual(partition.taille, forme.taille);
            for (const cle of ['p', 's', 'r']) assert.deepEqual(groupe[cle], o[cle], 'pose commune exacte sans seconde peau');
            assert.equal(groupe.mat, 7); assert.equal(groupe.emissive, 0); assert.equal(groupe.overlay, true); assert.equal(groupe.outdoor, true);
            assert.ok(groupe.color.every(v => Number.isFinite(v) && v >= .01 && v <= .20));
            proche(groupe.color[0], groupe.color[1]); proche(groupe.color[1], groupe.color[2]);
            for (const tri of partition.tri) {
              const index = indices.get(tri);
              assert.ok(index !== undefined, 'sommets et normales proviennent exactement du pneu complet');
              assert.ok(!utilises.has(index), 'aucun triangle dessiné deux fois'); utilises.add(index);
            }
            triangles += partition.tri.length;
          }
          assert.equal(utilises.size, forme.tri.length, 'union complète des indices du modèle original');
          for (const sommet of groupes.slice(1, 4)) assert.ok(sommet.color[0] > groupes[0].color[0] * 2, 'sommet lisible au-dessus des flancs');
          if (nombre === 5) assert.ok(groupes[4].color[0] < groupes[0].color[0] / 3, 'le fond de rainure reste distinct');
          proche(o.s[0] / forme.taille[0], o.s[1] / forme.taille[1]); proche(o.s[0] / forme.taille[0], o.s[2] / forme.taille[2]);
          const [rx, ry, rz] = o.r, cx = Math.cos(rx), sx = Math.sin(rx), cy = Math.cos(ry), sy = Math.sin(ry), cz = Math.cos(rz), sz = Math.sin(rz);
          const m = [[cz * cy, sz * cy, -sy], [cz * sy * sx - sz * cx, sz * sy * sx + cz * cx, cy * sx], [cz * sy * cx + sz * sx, sz * sy * cx - cz * sx, cy * cx]];
          const versOeil = camera.pos.map((v, k) => v - o.p[k]);
          assert.ok(Math.abs(m[1].reduce((s, v, k) => s + v * versOeil[k], 0)) / Math.hypot(...versOeil) < .6, 'la bande de roulement reste exposée');
          const min = [Infinity, Infinity, Infinity], max = [-Infinity, -Infinity, -Infinity];
          for (const face of forme.tri) for (let j = 0; j < 3; j++) {
            const point = transformer(m, face[j].map((v, k) => v * o.s[k])).map((v, k) => v + o.p[k]);
            const q = G.projeter(point, camera, vue);
            for (let k = 0; k < 3; k++) { min[k] = Math.min(min[k], q[k]); max[k] = Math.max(max[k], q[k]); }
          }
          assert.ok(min[0] >= p.x - 25 * echelle - 1e-7 && max[0] <= p.x + 199 * echelle + 1e-7, 'tous les sommets restent dans leur vrai label');
          assert.ok(min[1] >= p.y - 1e-7 && max[1] <= p.y + p.height - 1e-7, 'aucun recouvrement du texte');
          proche(max[1], p.y + p.height - 2, 1e-7);
          assert.ok(min[0] > bordPrecedent, 'aucun pneu ne recouvre son voisin'); bordPrecedent = max[0];
          assert.ok(min[2] >= .012 - 1e-8, 'aucun sommet derrière le plan proche');
          if (fov < 71) assert.ok(max[1] - min[1] > (selectionne ? 210 : 185) * echelle, 'la sélection du vrai label agrandit le modèle');
        }
        // 25 904 avant les flancs nervurés des maquettes ; huit anneaux de plus par flanc, 96 secteurs, deux triangles.
        assert.equal(triangles, 25904 + 4 * 16 * 96 * 2, 'quatre modèles AR déjà présents dans le jeu');
        const repetes = [];
        scene.frame({ renderer, mode: 'overlay', ecran: 'pause', camera, objets: repetes });
        assert.deepEqual(repetes, objets, 'le cache conserve la pose exacte');
      }
    }
    assert.equal(uploads, 0, 'aucun maillage supplémentaire à charger');
    assert.deepEqual(types.map(type => empreinte(voitureComplete.ROUES_FORMES.ar[type][0])), avantModeles, 'aucune modification des roues de course');
    const camera = { pos: [0, 0, 0], fov: 70 };
    pneus = [pneus.find(p => p.tyre === 'pluie')];
    const registrePartiel = { ...voitureComplete.FORMES }; delete registrePartiel['fond-sculpture-ar-pluie-4-0'];
    for (const modele of [undefined, {}, { ...voitureComplete, FORMES: registrePartiel }]) {
      B.voiture = modele;
      const objets = [];
      assert.equal(scene.frame({ renderer, mode: 'overlay', ecran: 'pause', camera, objets }), !!modele?.ROUES_FORMES);
      assert.equal(scene.stats().erreur, null);
      if (modele?.ROUES_FORMES) {
        assert.equal(objets.length, 1, 'une partition absente utilise le pneu entier une seule fois');
        assert.equal(objets[0].shape, voitureComplete.ROUES_FORMES.ar.pluie[0].nom);
      } else assert.deepEqual(objets, [], 'absence de modèle traitée sans erreur');
    }
    B.voiture = voitureComplete;
  } finally { scene.detruire(); if (voitureInitiale) B.voiture = voitureInitiale; else delete B.voiture; }
});

verifier('conditions réelles : saison, nuit, mouillage et précipitations déterministes sans séance', () => {
  require('../src/saisons.js'); require('../src/ambiance.js'); require('../src/meteo.js'); require('../src/conditions-course.js');
  const avant = globalThis.matchMedia; globalThis.matchMedia = () => ({ matches: true });
  const images = [], mondes = [], renderer = { stats: {}, updateShape() {}, setNappes() {}, setLots() {}, resize() {},
    setWorld(objets, _, ambiance) { mondes.push({ ambiance: structuredClone(ambiance), sol: objets[0]?.color.slice() }); },
    draw(camera, objets, fx) { images.push({ fx: structuredClone(fx), pluie: objets.filter(o => o.fx && !o.fvPartie).map(o => ({ p: o.p.slice(), s: o.s.slice(), shape: o.shape })) }); } };
  const scene = B.ferroviewScene.installer({ actif: true, contours: () => [{ id: 'p', x: 0, y: 0, width: 300, height: 100 }] });
  const etat = { renderer, ecran: 'preparation', etape: 1, mode: 'menu', temps: 1000, conditions: { saison: 'ete', moment: 'jour', meteo: 'soleil' } };
  try {
    scene.frame(etat); assert.equal(images.at(-1).pluie.length, 0); assert.equal(images.at(-1).fx.weather.mouille, 0);
    const jour = mondes.at(-1);
    etat.conditions = { saison: 'automne', moment: 'crepuscule', meteo: 'pluie', forcePluie: 'moderee' };
    scene.frame(etat); assert.equal(scene.stats().conditions.pluie, .45); assert.ok(images.at(-1).fx.weather.mouille > .4);
    assert.notDeepEqual(mondes.at(-1).ambiance, jour.ambiance); assert.notDeepEqual(mondes.at(-1).sol, jour.sol);
    const fixe = images.at(-1); assert.ok(fixe.pluie.length > 0 && fixe.pluie.length <= 640);
    etat.temps = 200000; assert.equal(scene.frame(etat), false, 'repos réel sous reduced-motion');
    scene.invalider(); scene.frame(etat); assert.deepEqual(images.at(-1).pluie, fixe.pluie); assert.equal(images.at(-1).fx.time, 0);
    etat.conditions = { saison: 'hiver', moment: 'nuit', meteo: 'pluie', forcePluie: 'fine' };
    scene.frame(etat); assert.equal(scene.stats().conditions.neige, true); assert.ok(images.at(-1).pluie.every(g => g.shape === 'sphere'));
    assert.equal(mondes.at(-1).ambiance.night, 1);
  } finally { if (avant) globalThis.matchMedia = avant; else delete globalThis.matchMedia; }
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
  const renderer = { stats: {}, updateShape() {}, setWorld() {}, setNappes() {}, setLots() {}, resize() {}, draw() {} };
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
