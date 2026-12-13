import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { once } from 'node:events';
import { Worker as WorkerNode } from 'node:worker_threads';
import { createHash } from 'node:crypto';
import { catalogueJeu, creerCircuitCatalogue } from '../tools/qualification/circuit-catalogue.mjs';
const require = createRequire(import.meta.url);
for (const n of ['circuit', 'couverts', 'circuit-raccords-data', 'larche-vinadio-data', 'destinations', 'menu-arcade', 'ferroview-geometrie', 'ferroview-scene']) require('../src/' + n + '.js');
const B = globalThis.BITUME, G = B.ferroviewGeometrie;
let controles = 0;
async function verifier(nom, fn) { await fn(); controles++; console.log('ok ' + nom); }
const proche = (a, b, epsilon = 1e-4) => assert.ok(Math.abs(a - b) <= epsilon, `${a} ≠ ${b}`);
const plan = (x, z) => 12 + x * .04 - z * .02;
const c = { n: 64, largeur: 11, longueur: 754,
  x: Array.from({ length: 64 }, (_, i) => Math.cos(i * Math.PI / 32) * 120),
  z: Array.from({ length: 64 }, (_, i) => Math.sin(i * Math.PI / 32) * 120) };
c.y = c.x.map((x, i) => plan(x, c.z[i]) + 5);
const maillageSol = { x0: -200, z0: -200, nx: 41, nz: 41, pas: 10, alterne: true,
  H: Float32Array.from({ length: 41 * 41 }, (_, i) => plan(-200 + i % 41 * 10, -200 + Math.floor(i / 41) * 10)) };
const arbres = [];
for (let i = 0; i < 200; i++) {
  const a = i * 2.399963229728653, rayon = 105 * Math.sqrt((i + 1) / 200), x = Math.cos(a) * rayon, z = Math.sin(a) * rayon;
  for (const partie of ['bois', 'feuillage', 'clair']) arbres.push({ shape: 'arbre-feuillu-' + partie, p: [x, plan(x, z) + 9, z], s: [9, 18, 9], r: [0, a, 0], mat: partie === 'bois' ? 26 : 27, color: [.2, .3, .1] });
}
let ile, ileLonguesOmbres, circuitLonguesOmbres;
await verifier('les altitudes viennent du maillage rendu et conservent une seule échelle XYZ', () => {
  const avant = structuredClone(c);
  ile = G.ileCircuit(c, { maillageSol, sol() { throw new Error('La grille rendue doit primer sur la sonde'); }, lots: [{ objets: arbres }] });
  assert.equal(ile.stats.source, 'grille du décor');
  assert.equal(ile.stats.echelleAltitude, 1);
  assert.ok(ile.stats.trianglesSol > 100 && ile.stats.trianglesSol <= G.ILE_SOL);
  assert.ok(ile.stats.trianglesTranche > 0 && ile.stats.trianglesTranche <= G.ILE_TRANCHE);
  assert.equal(ile.sol.length, G.ILE_SOL * 18); assert.equal(ile.tranche.length, G.ILE_TRANCHE * 18);
  for (const tampon of [ile.sol, ile.tranche]) {
    assert.ok(tampon.every(Number.isFinite));
    for (let i = 0; i < tampon.length; i += 6) {
      assert.ok(Math.max(Math.abs(tampon[i]), Math.abs(tampon[i + 1]), Math.abs(tampon[i + 2])) <= .500001);
      proche(Math.hypot(tampon[i + 3], tampon[i + 4], tampon[i + 5]), 1);
    }
  }
  for (let i = 0; i < ile.stats.trianglesSol * 18; i += 6) {
    const [x, y, z] = [0, 1, 2].map(k => ile.sol[i + k] / ile.unite + ile.origine[k]);
    proche(y, plan(x, z));
  }
  const trace = G.traceCircuit(c);
  for (let i = 0; i < trace.source.n; i++) {
    const source = trace.source.indices[i];
    for (let k = 0; k < 3; k++) {
      const normalise = (trace.source.points[i * 3 + k] - (k === 1 ? trace.source.relief / 2 : 0)) * trace.facteur;
      proche(normalise * ile.reductionTrace, (c[['x', 'y', 'z'][k]][source] - ile.origine[k]) * ile.unite, 1e-8);
    }
  }
  assert.deepEqual(c, avant);
});

await verifier('les arbres proviennent des positions et modèles du décor, avec un plafond de 128', () => {
  assert.equal(ile.stats.arbres, G.ILE_ARBRES);
  assert.ok(ile.arbres.length <= G.ILE_ARBRES * 3);
  for (const a of ile.arbres) {
    const p = a.p.map((v, k) => v / ile.unite + ile.origine[k]);
    const original = arbres.find(o => o.shape === a.shape && Math.hypot(o.p[0] - p[0], o.p[2] - p[2]) < 1e-6);
    assert.ok(original, 'aucun arbre inventé dans la miniature');
    for (let k = 0; k < 3; k++) { proche(p[k], original.p[k]); proche(a.s[k] / ile.unite, original.s[k]); }
    assert.deepEqual(a.r, original.r); assert.deepEqual(a.color, original.color);
  }
});

const modules = [...readFileSync(new URL('../construire.py', import.meta.url), 'utf8').match(/MODULES = \[([\s\S]*?)\n\]/)[1].matchAll(/'([^']+\.js)'/g)].map(m => m[1]);
const scripts = [...modules.filter(n => !n.startsWith('ferroview-')), 'ferroview-geometrie.js'].map(n => ({
  textContent: '\n// ---- ' + n + ' ----\n' + readFileSync(new URL('../src/' + n, import.meta.url), 'utf8')
}));
const programme = B.ferroviewScene.programmeIle({ scripts });
await verifier('le Worker extrait les sources locales utiles dans leur ordre, sans renderer ni PhysX', () => {
  assert.equal(B.ferroviewScene.programmeIle({ scripts: [] }), null);
  assert.ok(programme.indexOf('// ---- circuit.js ----') < programme.indexOf('// ---- decor.js ----'));
  assert.ok(programme.indexOf('// ---- carene.js ----') < programme.indexOf('// ---- ferroview-geometrie.js ----'));
  assert.doesNotMatch(programme, /\/\/ ---- (?:ferro\/|moteur\/|solides-physx|conduite|jeu|course)/);
});

function hauteurMiniature(m, x, z) {
  const v = m.sol;
  let maximum = -Infinity;
  for (let k = 0; k < m.stats.trianglesSol * 18; k += 18) {
    const ax = v[k], az = v[k + 2], bx = v[k + 6] - ax, bz = v[k + 8] - az, cx = v[k + 12] - ax, cz = v[k + 14] - az;
    const d = bx * cz - bz * cx, u = ((x - ax) * cz - (z - az) * cx) / d, t = (bx * (z - az) - bz * (x - ax)) / d;
    if (u >= -1e-7 && t >= -1e-7 && u + t <= 1.0000001) maximum = Math.max(maximum, v[k + 1] + u * (v[k + 7] - v[k + 1]) + t * (v[k + 13] - v[k + 1]));
  }
  return maximum;
}

await verifier('la présentation conserve sa source, raccorde les racines et garde la chaussée visible', () => {
  const source = createHash('sha256').update(JSON.stringify(ile)).digest('hex');
  const m = G.presentationCircuit(c, ile);
  assert.equal(createHash('sha256').update(JSON.stringify(ile)).digest('hex'), source);
  assert.equal(m.stats.sourceMetriqueConservee, true);
  assert.ok(m.stats.echelleAltitude >= 1 && m.stats.echelleAltitude <= 10);
  assert.ok(m.stats.arbres > 0 && m.stats.arbres <= G.ILE_ARBRES);
  for (const nom of ['sol', 'tranche', 'route', 'bordures', 'socle']) assert.ok(m[nom].every(Number.isFinite), nom);
  assert.equal(m.sol.length, ile.sol.length); assert.equal(m.tranche.length, ile.tranche.length);
  assert.equal(m.route.length, G.SEGMENTS_TRACE * 2 * 18);
  for (const a of m.arbres) {
    proche(a.p[1] - a.s[1] / 2, hauteurMiniature(m, a.p[0], a.p[2]), 1e-6);
    assert.ok(a.s[1] >= (ile.bornes[1][0] - ile.bornes[0][0]) * .013);
  }
  for (let i = 0; i < m.route.length; i += 18) {
    const x = (m.route[i] + m.route[i + 6] + m.route[i + 12]) / 3;
    const y = (m.route[i + 1] + m.route[i + 7] + m.route[i + 13]) / 3;
    const z = (m.route[i + 2] + m.route[i + 8] + m.route[i + 14]) / 3;
    assert.ok(hauteurMiniature(m, x, z) <= y + 1e-5, 'aucune facette du talus ne couvre la route de présentation');
  }
});

await verifier('le Worker réel traite les dix circuits sans course, réseau ou GPU ; leur chaussée reste dégagée', async () => {
  const worker = new WorkerNode(`const { parentPort, workerData } = require('node:worker_threads');
    globalThis.self = globalThis;
    self.fetch = () => { throw new Error('Réseau interdit dans cette préparation'); };
    self.postMessage = (data, transferts) => parentPort.postMessage(data, transferts);
    new Function('require', 'module', 'exports', workerData)(undefined, undefined, undefined);
    if (globalThis.FRender || BITUME.course || BITUME.physique) throw new Error('La préparation ne doit pas initialiser le jeu');
    parentPort.on('message', data => self.onmessage({ data }));`, { eval: true, workerData: programme, execArgv: [] });
  let sondes = 0, decoupes = 0;
  try {
    for (const definition of catalogueJeu) {
      const circuit = creerCircuitCatalogue(B, definition), avant = createHash('sha256').update(JSON.stringify(circuit)).digest('hex');
      const reponse = once(worker, 'message'); worker.postMessage({ circuit });
      const [{ ile: m, erreur }] = await reponse;
      assert.equal(erreur, undefined, definition.nom + ': ' + erreur);
      assert.ok(m.sol instanceof Float32Array && m.tranche instanceof Float32Array);
      assert.equal(m.sol.byteLength + m.tranche.byteLength, (G.ILE_SOL + G.ILE_TRANCHE) * 18 * 4);
      assert.ok(m.sol.every(Number.isFinite) && m.tranche.every(Number.isFinite));
      assert.ok(m.stats.trianglesSol <= G.ILE_SOL && m.stats.trianglesTranche <= G.ILE_TRANCHE && m.stats.arbres <= G.ILE_ARBRES);
      assert.equal(createHash('sha256').update(JSON.stringify(circuit)).digest('hex'), avant);
      assert.ok(m.presentation, 'le Worker transfère la maquette séparément de sa topographie source');
      assert.equal(m.presentation.stats.sourceMetriqueConservee, true);
      if (definition.nom === 'Circuit des Longues Ombres') {
        ileLonguesOmbres = m; circuitLonguesOmbres = circuit;
        assert.ok(m.presentation.stats.arbres >= 80, 'la miniature forestière doit réellement porter ses arbres');
        assert.ok(m.presentation.stats.hauteurArbresMax > .03, 'les houppiers doivent dépasser le détail sous-pixel');
        assert.ok(m.presentation.stats.echelleAltitude > 4, 'le relief de présentation est explicitement accentué');
        assert.ok(m.presentation.stats.largeurChaussee > .018, 'la piste de présentation reste lisible');
      }
      const trace = G.traceCircuit(circuit);
      for (const triangle of trace.route) for (const poids of [[1 / 3, 1 / 3, 1 / 3], [.6, .2, .2]]) {
        const p = [0, 1, 2].map(k => triangle[0][k] * poids[0] + triangle[1][k] * poids[1] + triangle[2][k] * poids[2]).map(v => v * m.reductionTrace);
        const terrain = hauteurMiniature(m, p[0], p[2]);
        assert.ok(terrain <= p[1] + m.unite * .05, definition.nom + ': la miniature de terrain masque la chaussée');
        sondes++;
      }
      decoupes += m.stats.coupesChaussee;
    }
  } finally { await worker.terminate(); }
  assert.ok(decoupes > 0, 'la qualification comprend le relief alpin nécessitant la découpe');
  assert.equal(sondes, catalogueJeu.length * G.SEGMENTS_TRACE * 4);
});

await verifier('un seul Worker à la fois, annulation réelle, résultat tardif ignoré et cache de trois îles', () => {
  const anciens = { Worker: globalThis.Worker, create: URL.createObjectURL, revoke: URL.revokeObjectURL, media: globalThis.matchMedia };
  const workers = [], revoques = [], uploads = [], ecoutes = new Map();
  class FauxWorker {
    constructor(url) { this.url = url; workers.push(this); }
    postMessage(message) { this.circuit = message.circuit; }
    terminate() { this.termine = true; }
    finir() { this.onmessage({ data: { ile: { ...ile, stats: { ...ile.stats } } } }); }
  }
  globalThis.Worker = FauxWorker; URL.createObjectURL = () => 'blob:ile-' + workers.length; URL.revokeObjectURL = url => revoques.push(url);
  globalThis.matchMedia = () => ({ matches: true });
  const doc = { scripts, hidden: false, addEventListener(n, f) { ecoutes.set(n, f); }, removeEventListener(n) { ecoutes.delete(n); } };
  const renderer = { stats: {}, setNappes() {}, setLots() {}, setWorld() {}, resize() {}, draw() {}, updateShape(n) { uploads.push(n); } };
  const scene = B.ferroviewScene.installer({ actif: true, document: doc, contours: () => [{ id: 'trace', type: 'circuit', x: 100, y: 100, width: 1100, height: 500 }] });
  const etat = { renderer, ecran: 'preparation', etape: 0, mode: 'menu', circuit: c, temps: 0, traceFigee: true };
  const image = circuit => { etat.circuit = circuit; scene.frame(etat); };
  const copies = Array.from({ length: 5 }, () => structuredClone(c));
  try {
    image(c); assert.equal(workers.length, 1); assert.equal(scene.stats().ile.statut, 'construction');
    image(c); assert.equal(workers.length, 1);
    workers[0].finir(); assert.equal(scene.stats().ile.statut, 'prete'); assert.ok(workers[0].termine);
    assert.equal(scene.stats().ile.dessinee, false, 'un calcul terminé ne prouve pas un dessin');
    assert.equal(uploads.filter(n => n.includes('-ile-')).length, 0, 'aucun upload hors de frame');
    image(c); assert.equal(uploads.filter(n => n.includes('-ile-')).length, 2);
    assert.equal(scene.stats().ile.dessinee, true, 'seul draw terminé valide la miniature');
    image(c); assert.equal(uploads.filter(n => n.includes('-ile-')).length, 2, 'réemploi des tampons stables');
    image(copies[0]); const abandonne = workers.at(-1);
    image(copies[1]); assert.ok(abandonne.termine);
    abandonne.finir(); assert.equal(scene.stats().ile.statut, 'construction', 'réponse obsolète écartée');
    workers.at(-1).finir(); image(copies[1]);
    const n = workers.length; image(c); assert.equal(workers.length, n); assert.equal(scene.stats().ile.mode, 'cache');
    for (const circuit of copies.slice(2, 4)) { image(circuit); workers.at(-1).finir(); image(circuit); }
    assert.equal(scene.stats().ile.cache, 3);
    image(copies[1]); assert.equal(workers.length, n + 3, 'la moins récemment utilisée a été évincée');
    doc.hidden = true; ecoutes.get('visibilitychange')(); assert.ok(workers.at(-1).termine);
    const cache = workers.length; image(copies[1]); assert.equal(workers.length, cache, 'aucune préparation masquée');
    doc.hidden = false; image(copies[1]); assert.equal(workers.length, cache + 1);
    scene.liberer(); assert.ok(workers.at(-1).termine);
  } finally {
    scene.detruire();
    assert.equal(scene.stats().ile.cache, 0); assert.equal(ecoutes.size, 0);
    assert.equal(new Set(revoques).size, workers.length, 'chaque URL locale est libérée');
    if (anciens.Worker) globalThis.Worker = anciens.Worker; else delete globalThis.Worker;
    URL.createObjectURL = anciens.create; URL.revokeObjectURL = anciens.revoke;
    if (anciens.media) globalThis.matchMedia = anciens.media; else delete globalThis.matchMedia;
  }
});

await verifier('sans Worker, le menu conserve la chaussée et ne construit aucun décor sur le fil UI', () => {
  const avant = globalThis.Worker; delete globalThis.Worker;
  const anciens = B.decor; B.decor = { construire() { throw new Error('Construction synchrone interdite'); } };
  const objets = [], renderer = { stats: {}, updateShape() {}, setNappes() {}, setLots() {}, setWorld() {}, resize() {}, draw(_, meshes) { objets.push(...meshes); } };
  const scene = B.ferroviewScene.installer({ actif: true, contours: () => [{ id: 'trace', type: 'circuit', x: 100, y: 100, width: 1100, height: 500 }] });
  try {
    assert.equal(scene.frame({ renderer, mode: 'menu', ecran: 'preparation', etape: 0, circuit: c }), true);
    assert.equal(scene.stats().ile.statut, 'indisponible');
    assert.ok(objets.some(o => o.shape === G.PREFIXE + 'trace-route'));
    assert.equal(scene.stats().erreur, null);
  } finally { scene.detruire(); B.decor = anciens; if (avant) globalThis.Worker = avant; }
});

await verifier('un renderer neuf et le retour A→B→A récupèrent les vrais tampons de présentation', () => {
  const anciens = { Worker: globalThis.Worker, create: URL.createObjectURL, revoke: URL.revokeObjectURL, media: globalThis.matchMedia };
  const workers = [], presentation = G.presentationCircuit(c, ile);
  class FauxWorker {
    constructor() { workers.push(this); }
    postMessage(message) { this.circuit = message.circuit; }
    terminate() { this.termine = true; }
    finir() { this.onmessage({ data: { ile: { ...ile, presentation, stats: { ...ile.stats } } } }); }
  }
  const creerRenderer = () => ({ stats: {}, tampons: new Map(), dessins: 0,
    setNappes() {}, setLots() {}, setWorld() {}, resize() {},
    updateShape(nom, valeurs) { this.tampons.set(nom, Float32Array.from(valeurs)); }, draw() { this.dessins++; } });
  globalThis.Worker = FauxWorker; URL.createObjectURL = () => 'blob:cache-' + workers.length; URL.revokeObjectURL = () => {};
  globalThis.matchMedia = () => ({ matches: true });
  const doc = { scripts, hidden: false, addEventListener() {}, removeEventListener() {} };
  const scene = B.ferroviewScene.installer({ actif: true, document: doc,
    contours: () => [{ id: 'trace', type: 'circuit', x: 282, y: 303, width: 1112, height: 456 }, { id: 'ruban', type: 'ribbon', x: 30, y: 30, width: 250, height: 70 }] });
  const a = creerRenderer(), b = creerRenderer(), autreCircuit = structuredClone(c);
  const image = (renderer, circuit = c) => scene.frame({ renderer, ecran: 'preparation', etape: 0, mode: 'menu', circuit, temps: 0, traceFigee: true });
  const route = G.PREFIXE + 'trace-route', panneau = G.PREFIXE + 'panneau-0';
  try {
    image(a); workers[0].finir(); image(a);
    assert.deepEqual(a.tampons.get(route), presentation.route);
    assert.ok(a.tampons.has(panneau));
    assert.equal(image(b), true, 'la clé de la dernière image ne vaut pas pour le nouveau renderer');
    assert.equal(b.dessins, 1);
    assert.ok(b.tampons.has(panneau), 'le nouveau renderer reçoit aussi les panneaux');
    assert.deepEqual(b.tampons.get(route), presentation.route);
    assert.deepEqual(b.tampons.get(G.PREFIXE + 'ile-sol'), presentation.sol);
    const stable = b.dessins;
    assert.equal(image(b), false); assert.equal(b.dessins, stable, 'le renderer courant conserve son cache au repos');
    image(b, autreCircuit); const enAttente = workers.at(-1);
    assert.notDeepEqual(b.tampons.get(route), presentation.route, 'B attend son Worker avec son tracé source');
    image(b);
    assert.ok(enAttente.termine, 'la préparation B est annulée au retour sur A');
    assert.equal(scene.stats().ile.mode, 'cache');
    assert.deepEqual(b.tampons.get(route), presentation.route, 'A réexpédie sa présentation même si son île était encore la dernière chargée');
    assert.equal(scene.stats().ile.dessinee, true);
  } finally {
    scene.detruire();
    if (anciens.Worker) globalThis.Worker = anciens.Worker; else delete globalThis.Worker;
    URL.createObjectURL = anciens.create; URL.revokeObjectURL = anciens.revoke;
    if (anciens.media) globalThis.matchMedia = anciens.media; else delete globalThis.matchMedia;
  }
});

await verifier('les vrais sommets reçus par le renderer sont cadrés et centrés avec les arbres', () => {
  const anciens = { Worker: globalThis.Worker, create: URL.createObjectURL, revoke: URL.revokeObjectURL, media: globalThis.matchMedia };
  const workers = [], tampons = new Map(); let camera, objets;
  class FauxWorker {
    constructor() { workers.push(this); }
    postMessage() {} terminate() {}
    finir() { this.onmessage({ data: { ile: ileLonguesOmbres } }); }
  }
  globalThis.Worker = FauxWorker; URL.createObjectURL = () => 'blob:cadrage'; URL.revokeObjectURL = () => {};
  globalThis.matchMedia = () => ({ matches: true });
  const renderer = { stats: {}, setNappes() {}, setLots() {}, setWorld() {}, resize() {},
    updateShape(nom, valeurs) { tampons.set(nom, Float32Array.from(valeurs)); }, draw(cam, liste) { camera = structuredClone(cam); objets = structuredClone(liste); } };
  const rect = { x: 282, y: 303, width: 1112, height: 456 }, vue = { width: 1672, height: 941 };
  const scene = B.ferroviewScene.installer({ actif: true, document: { scripts, hidden: false, addEventListener() {}, removeEventListener() {} },
    contours: () => [{ id: 'trace', type: 'circuit', ...rect }] });
  const image = () => scene.frame({ renderer, ecran: 'preparation', etape: 0, mode: 'menu', circuit: circuitLonguesOmbres, temps: 0, traceFigee: true });
  function projeter(o, p) {
    const [x, y, z] = p.map((v, k) => v * o.s[k]), [rx, ry, rz] = o.r;
    const cy = Math.cos(ry), sy = Math.sin(ry), cx = Math.cos(rx), sx = Math.sin(rx), cz = Math.cos(rz), sz = Math.sin(rz);
    const q = [cy * x + sy * sx * y + sy * cx * z, cx * y - sx * z, -sy * x + cy * sx * y + cy * cx * z];
    return G.projeter([cz * q[0] - sz * q[1] + o.p[0], sz * q[0] + cz * q[1] + o.p[1], q[2] + o.p[2]], camera, vue);
  }
  try {
    image(); workers[0].finir(); image();
    const pixels = [];
    for (const o of objets) {
      if (o.shape === G.PREFIXE + 'ile-sol' || o.shape === G.PREFIXE + 'ile-tranche') {
        const t = tampons.get(o.shape);
        for (let i = 0; i < t.length; i += 6) pixels.push(projeter(o, Array.from(t.slice(i, i + 3))));
      } else if (o.shape.startsWith('arbre-') && o.overlay) {
        for (let i = 0; i < 8; i++) pixels.push(projeter(o, [0, 1, 2].map(k => (i >> k & 1) ? .5 : -.5)));
      }
    }
    assert.ok(pixels.length > 10000, 'la mesure utilise les tampons réellement transmis, pas les coins de leur boîte globale');
    const min = [0, 1].map(k => Math.min(...pixels.map(p => p[k]))), max = [0, 1].map(k => Math.max(...pixels.map(p => p[k])));
    assert.ok(min[0] >= rect.x && min[1] >= rect.y && max[0] <= rect.x + rect.width && max[1] <= rect.y + rect.height);
    proche((min[0] + max[0]) / 2, rect.x + rect.width / 2, .1);
    proche((min[1] + max[1]) / 2, rect.y + rect.height / 2, .1);
    assert.ok(max[0] - min[0] > 1000, 'la silhouette n’est plus réduite par des coins fictifs');
    assert.ok(scene.stats().ile.cadragePresentation.points < 10000, 'les points dédupliqués et boîtes d’arbres restent bornés');
  } finally {
    scene.detruire();
    if (anciens.Worker) globalThis.Worker = anciens.Worker; else delete globalThis.Worker;
    URL.createObjectURL = anciens.create; URL.revokeObjectURL = anciens.revoke;
    if (anciens.media) globalThis.matchMedia = anciens.media; else delete globalThis.matchMedia;
  }
});

console.log(`OK : ${controles} contrôles île FerroView, topographie, Worker réel, cache et repli.`);
