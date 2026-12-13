import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';

const require = createRequire(import.meta.url);
const source = readFileSync(new URL('../src/ferroview-voiture.js', import.meta.url), 'utf8');
let controles = 0;
function verifier(nom, fn) { fn(); controles++; console.log('ok ' + nom); }
const proche = (a, b, epsilon = 1e-9) => assert.ok(Math.abs(a - b) <= epsilon, `${a} ≠ ${b}`);

verifier('le module inactif ne lit pas le modèle et ne prépare aucune forme', () => {
  const B = {};
  Object.defineProperty(B, 'voiture', { get() { throw new Error('lecture prématurée du modèle'); } });
  const contexte = vm.createContext({ BITUME: B });
  vm.runInContext(source, contexte);
  assert.equal(B.ferroviewVoiture.compter().formes, 0);
  assert.equal(B.ferroviewVoiture.compter().triangles, 0);
  assert.equal(B.ferroviewVoiture.appliquer([]), 0);
});

require('../src/carene.js');
require('../src/main.js');
require('../src/voiture.js');
require('../src/ferroview-voiture.js');
const B = globalThis.BITUME, V = B.voiture, F = B.ferroviewVoiture;
const original = V.FORMES.goutte, empreinte = JSON.stringify(original);
const formes = new Map();
const registre = { forme(nom, triangles) { assert.ok(!formes.has(nom)); formes.set(nom, triangles); } };

verifier('enregistrement explicite idempotent ; le modèle partagé reste intact', () => {
  assert.equal(F.enregistrer(registre), true);
  assert.equal(F.enregistrer(registre), false);
  assert.equal(formes.size, 2);
  assert.equal(JSON.stringify(original), empreinte);
  assert.equal(F.compter().formes, 2);
  assert.equal(F.compter().triangles, [...formes.values()].reduce((s, f) => s + f.length, 0));
});

const aire = face => {
  const [a, b, c] = face;
  const u = b.map((v, k) => (v - a[k]) * original.taille[k]);
  const v = c.map((w, k) => (w - a[k]) * original.taille[k]);
  return Math.hypot(u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]) / 2;
};

verifier('la séparation des couleurs conserve la surface, le repère et les normales à la jonction', () => {
  const rouge = formes.get('fv-voiture-goutte-rouge'), blanc = formes.get('fv-voiture-nez-blanc');
  const aireOriginale = original.tri.reduce((s, f) => s + aire(f), 0);
  const airePartagee = [...rouge, ...blanc].reduce((s, f) => s + aire(f), 0);
  proche(airePartagee, aireOriginale, aireOriginale * 1e-10);
  const plan = (1.60 - original.centre[0]) / original.taille[0];
  const coutures = [new Set(), new Set()];
  for (const [partie, faces] of [[0, rouge], [1, blanc]]) for (const face of faces) {
    assert.equal(face.length, 6);
    assert.ok(aire(face) > 0);
    for (let i = 0; i < 3; i++) {
      const p = face[i], n = face[i + 3];
      assert.ok(p.every(v => Number.isFinite(v) && Math.abs(v) <= .5000001));
      assert.ok(n.every(Number.isFinite)); proche(Math.hypot(...n), 1, 1e-7);
      assert.ok(partie ? p[0] >= plan - 1e-12 : p[0] <= plan + 1e-12);
      if (p[0] === plan) coutures[partie].add(JSON.stringify([p, n]));
    }
  }
  assert.ok(coutures[0].size > 10);
  assert.deepEqual([...coutures[0]].sort(), [...coutures[1]].sort(), 'mêmes positions et mêmes normales des deux couleurs');
  const canoniques = face => JSON.stringify(face.slice(0, 3).map(p => JSON.stringify(p)).sort());
  const rouges = new Set(rouge.map(canoniques));
  assert.ok(blanc.every(f => !rouges.has(canoniques(f))), 'aucun triangle en double sur les deux peintures');
  assert.equal(JSON.stringify(original), empreinte);
});

verifier('seules les instances privées changent de peinture ; roues et pose du modèle restent identiques', () => {
  const livree = { couleur: [.82, .055, .025], seconde: [.9, .88, .78], numero: 1, pneus: 'slicks' };
  const modele = V.modele(livree, { peintureSRVB: true });
  const etat = { p: [0, .045, 0], cap: 0, tangage: 0, roulis: 0, braquage: -.05, roule: 0, v: 0, pilote: { dehors: true } };
  const objets = [];
  V.poser(modele, etat, objets, { detail: 'complet', rouesDetail: 0 });
  const avant = objets.slice(), valeursAvant = JSON.stringify(objets), corpsAvant = JSON.stringify(modele.corps);
  const goutte = avant.find(o => o.shape === original.nom);
  assert.ok(F.appliquer(objets) > 0);
  assert.equal(objets.length, avant.length + 1);
  const partition = objets.filter(o => o.shape.startsWith('fv-voiture-'));
  assert.equal(partition.length, 2);
  for (const o of partition) {
    assert.deepEqual(o.p, goutte.p); assert.deepEqual(o.s, goutte.s); assert.deepEqual(o.r, goutte.r);
  }
  for (const nom of ['aileron-avant', 'aileron-arriere', 'derives-avant', 'bande', 'filet', 'quille', 'fleche']) {
    const o = objets.find(o => o.shape === V.FORMES[nom].nom);
    assert.equal(o.mat, 17); assert.ok(o.color.every(c => c > .7 && c < .9));
  }
  const derive = objets.find(o => o.shape === V.FORMES['derives-arriere'].nom);
  assert.equal(derive.mat, 17.125); assert.deepEqual(derive.color, goutte.color);
  for (const o of avant.filter(o => /roue|jante|valve/.test(o.shape))) assert.ok(objets.includes(o), 'instance roue conservée : ' + o.shape);
  assert.equal(JSON.stringify(modele.corps), corpsAvant);
  assert.equal(JSON.stringify(avant), valeursAvant, 'aucune retouche des objets mis en cache par voiture.poser');
  const encore = [];
  V.poser(modele, etat, encore, { detail: 'complet', rouesDetail: 0 });
  assert.equal(JSON.stringify(encore), valeursAvant, 'une nouvelle pose du modèle reste intacte');
  const resultat = JSON.stringify(objets), identites = objets.slice();
  assert.equal(F.appliquer(objets), 0);
  assert.equal(JSON.stringify(objets), resultat);
  assert.ok(objets.every((o, i) => o === identites[i]));
});

console.log(`${controles} contrôles voiture d’exposition réussis.`);
