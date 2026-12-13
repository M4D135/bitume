import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import vm from 'node:vm';

const catalogue = new Map([['box', 12]]), privees = new Map();
let appels = 0, controles = 0;
const registre = { forme(nom, faces) {
  appels++;
  catalogue.set(nom, faces.length);
  if (nom.startsWith('ferroview-decor-')) privees.set(nom, faces);
} };
const interdit = () => { throw new Error('Une ressource externe au décor a été utilisée'); };
const contexte = vm.createContext({ FRender: registre, document: new Proxy({}, { get: interdit }),
  setTimeout: interdit, setInterval: interdit, requestAnimationFrame: interdit, fetch: interdit,
  Math: Object.assign(Object.create(Math), { random: interdit }) });
const charger = nom => vm.runInContext(readFileSync(new URL('../src/' + nom, import.meta.url), 'utf8'), contexte, { filename: nom });
charger('botanique.js');
const appelsBotaniques = appels, catalogueBotanique = [...catalogue];
charger('ferroview-decor.js');
const D = contexte.BITUME.ferroviewDecor;
const propre = v => JSON.parse(JSON.stringify(v));
const hash = v => createHash('sha256').update(JSON.stringify(v)).digest('hex');
const sub = (a, b) => a.map((v, k) => v - b[k]);
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const dot = (a, b) => a.reduce((s, v, k) => s + v * b[k], 0);
const proche = (a, b, epsilon = 1e-8) => assert.ok(Math.abs(a - b) <= epsilon, `${a} ≠ ${b}`);
function verifier(nom, fn) { fn(); controles++; console.log('ok ' + nom); }

verifier('charger le décor ne maille rien, ne touche pas au catalogue et ne lance aucune ressource', () => {
  assert.equal(appels, appelsBotaniques);
  assert.deepEqual([...catalogue], catalogueBotanique);
  assert.equal(privees.size, 0);
  assert.throws(() => D.construire(), /Enregistrer le décor/);
});

verifier('le registre est explicite et idempotent pour chaque renderer', () => {
  assert.equal(D.enregistrer(registre), true);
  assert.equal(privees.size, D.BUDGET.formesPrivees);
  const appelsAvant = appels;
  assert.equal(D.enregistrer(registre), false);
  assert.equal(appels, appelsAvant);
  const second = new Map(), autre = { forme(n, f) { assert.ok(!second.has(n)); second.set(n, f); } };
  assert.equal(D.enregistrer(autre), true);
  assert.equal(D.enregistrer(autre), false);
  assert.deepEqual([...second.keys()], [...privees.keys()]);
  for (const [nom, faces] of second) assert.equal(hash(faces), hash(privees.get(nom)));
});

verifier('les six maillages sont bornés dans le cube unité et tous leurs windings suivent les normales', () => {
  for (const [nom, faces] of privees) {
    assert.ok(faces.length > 0);
    for (const t of faces) {
      assert.equal(t.length, 6);
      for (const v of t) assert.ok(v.length === 3 && v.every(Number.isFinite), nom + ' : vecteur fini');
      for (const p of t.slice(0, 3)) for (const v of p) assert.ok(v >= -.5 && v <= .5, nom + ' : cube unité');
      const n = cross(sub(t[1], t[0]), sub(t[2], t[0]));
      assert.ok(Math.hypot(...n) > 1e-14, nom + ' : triangle non dégénéré');
      for (const normale of t.slice(3)) {
        proche(Math.hypot(...normale), 1);
        assert.ok(dot(n, normale) > 0, nom + ' : winding cohérent, deux côtés compris');
      }
    }
  }
});

const objets = D.construire();
verifier('toutes les instances utilisent le catalogue et le budget déclaré couvre les vrais triangles', () => {
  let triangles = 0, trianglesArbres = 0, objetsArbres = 0;
  const arbres = new Set();
  for (const o of objets) {
    assert.ok(catalogue.has(o.shape), 'forme absente : ' + o.shape);
    for (const cle of ['p', 's', 'r', 'color']) assert.ok(o[cle].length === 3 && o[cle].every(Number.isFinite), cle);
    assert.ok(o.s.every(v => v > 0), 'échelles strictement positives');
    assert.equal(o.outdoor, true);
    const compte = catalogue.get(o.shape);
    triangles += compte;
    if (o.shape.startsWith('arbre-')) {
      objetsArbres++; trianglesArbres += compte;
      arbres.add(JSON.stringify([o.p, o.s, o.r]));
    }
  }
  assert.equal(objets.length, D.BUDGET.objets);
  assert.equal(arbres.size, D.BUDGET.arbres);
  assert.ok(arbres.size >= 96 && arbres.size <= 120);
  assert.equal(objetsArbres, D.BUDGET.objetsArbres);
  assert.equal(trianglesArbres, D.BUDGET.trianglesArbres);
  assert.equal(triangles - trianglesArbres, D.BUDGET.trianglesDecor);
  assert.equal(triangles, D.BUDGET.trianglesTotal);
  assert.ok(triangles < 400000, 'plafond de la scène privée, avant passes supplémentaires');
});

verifier('les constructions sont déterministes, indépendantes et ne retouchent pas les formes enregistrées', () => {
  const formesAvant = hash([...privees]), appelsAvant = appels;
  const autre = D.construire();
  assert.equal(hash(objets), hash(autre));
  autre[0].p[0] += 1; autre[0].color[0] += .1;
  assert.notDeepEqual(propre(objets[0]), propre(autre[0]));
  assert.equal(hash(objets), hash(D.construire()));
  assert.equal(hash([...privees]), formesAvant);
  assert.equal(appels, appelsAvant, 'construire ne réenregistre rien après create');
});

verifier('la route est un seul ruban sans fente, remis en mètres à la hauteur de la voiture', () => {
  const o = objets.find(o => o.shape === 'ferroview-decor-route');
  const faces = privees.get(o.shape).map(t => t.slice(0, 3).map(p => p.map((v, k) => o.p[k] + v * o.s[k])));
  const cle = p => p.map(v => v.toFixed(7)).join(','), sommets = new Set(), aretes = new Map();
  for (const t of faces) {
    for (const p of t) { proche(p[1], 0); sommets.add(cle(p)); }
    assert.ok(cross(sub(t[1], t[0]), sub(t[2], t[0]))[1] > 0);
    for (let i = 0; i < 3; i++) {
      const a = cle(t[i]), b = cle(t[(i + 1) % 3]), k = a < b ? a + '/' + b : b + '/' + a;
      aretes.set(k, (aretes.get(k) || 0) + 1);
    }
  }
  assert.equal(faces.length, D.BUDGET.sectionsRoute * 2);
  assert.equal(sommets.size, (D.BUDGET.sectionsRoute + 1) * 2);
  assert.ok([...aretes.values()].every(n => n === 1 || n === 2), 'aucune arête multiple');
  assert.equal([...aretes.values()].filter(n => n === 1).length, D.BUDGET.sectionsRoute * 2 + 2, 'seul le périmètre est ouvert');
  const points = faces.flat();
  assert.ok(Math.min(...points.map(p => p[2])) < -45, 'virage profond');
  assert.ok(Math.max(...points.map(p => p[0])) - Math.min(...points.map(p => p[0])) > 190, 'la pose rétablit les mètres');
  for (const z of [-5.3, 5.3]) assert.ok(points.some(p => Math.abs(p[0]) < 1e-8 && Math.abs(p[2] - z) < 1e-8), 'tangente et largeur à la voiture');
});

verifier('les normales retrouvent la pente physique après les échelles non uniformes des nappes', () => {
  for (const o of objets.filter(o => privees.has(o.shape) && !o.shape.endsWith('feuille'))) {
    for (const t of privees.get(o.shape)) {
      const p = t.slice(0, 3).map(p => p.map((v, k) => o.p[k] + v * o.s[k]));
      const n = cross(sub(p[1], p[0]), sub(p[2], p[0]));
      for (const locale of t.slice(3)) {
        const monde = locale.map((v, k) => v / o.s[k]);
        const accord = dot(n, monde) / Math.hypot(...n) / Math.hypot(...monde);
        assert.ok(accord > .97, o.shape + ' : inverse de l’échelle pour les normales');
      }
    }
  }
});

verifier('palette et ambiance restent des valeurs privées sans mutation ni remplacement des autres saisons', () => {
  const source = [.68, .30, .075], arbres = objets.filter(o => o.ombreFerroview);
  assert.ok(arbres.length > 0);
  for (const o of arbres) {
    assert.ok(o.ombreFerroview >= .25 && o.ombreFerroview <= .65);
    assert.deepEqual(propre(D.teinte(o, source, 'ete')), source);
    const automne = D.teinte(o, source, 'automne');
    assert.ok(automne.every((v, k) => v > 0 && v < source[k]));
  }
  assert.deepEqual(propre(D.teinte({}, source, 'automne')), source);
  assert.deepEqual(source, [.68, .30, .075]);
  const avant = hash(objets), a = D.ambiance(), b = D.ambiance();
  a.sunColor[0] = 0; a.outdoorZones[0].w = 1;
  assert.notDeepEqual(propre(a), propre(b));
  assert.equal(hash(objets), avant);
});

console.log(`FerroView décor : ${controles} contrôles, ${D.BUDGET.arbres} arbres, ${D.BUDGET.trianglesTotal} triangles — OK`);
