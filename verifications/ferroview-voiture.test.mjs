import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';

const require = createRequire(import.meta.url);
const source = readFileSync(new URL('../src/ferroview-voiture.js', import.meta.url), 'utf8');
let controles = 0;
function verifier(nom, fn) { fn(); controles++; console.log('ok ' + nom); }

verifier('adaptateur indépendant du modèle, du renderer et des propriétés des instances', () => {
  const B = {};
  Object.defineProperty(B, 'voiture', { get() { throw new Error('lecture prématurée du modèle'); } });
  vm.runInContext(source, vm.createContext({ BITUME: B }));
  const renderer = new Proxy({}, { get() { throw new Error('lecture du renderer'); } });
  assert.equal(B.ferroviewVoiture.enregistrer(renderer), false);
  assert.equal(B.ferroviewVoiture.enregistrer(renderer), false);
  assert.equal(B.ferroviewVoiture.compter().formes, 0);
  assert.equal(B.ferroviewVoiture.compter().triangles, 0);
  assert.equal(B.ferroviewVoiture.appliquer([]), 0);
  const objetsOpaques = new Proxy([{}], { get() { throw new Error('lecture d’une instance'); } });
  assert.equal(B.ferroviewVoiture.appliquer(objetsOpaques), 0);
});

require('../src/carene.js');
require('../src/main.js');
require('../src/voiture.js');
require('../src/ferroview-voiture.js');
const B = globalThis.BITUME, V = B.voiture, F = B.ferroviewVoiture;
const empreinteFormes = JSON.stringify(V.FORMES);
const livree = { couleur: [.90, .91, .92], seconde: [.82, .055, .025], numero: 1, pneus: 'slicks' };
const modele = V.modele(livree, { peintureSRVB: true });
const etat = { p: [0, .045, 0], cap: 0, tangage: 0, roulis: 0, braquage: -.05, roule: 0, v: 0, pilote: { dehors: false } };
const objets = [];
V.poser(modele, etat, objets, { detail: 'complet', rouesDetail: 0 });
const avant = objets.slice(), valeursAvant = JSON.stringify(objets), corpsAvant = JSON.stringify(modele.corps);

verifier('formes, matériaux, couleurs et instances natifs intégralement conservés', () => {
  let enregistrements = 0;
  assert.equal(F.enregistrer({ forme() { enregistrements++; } }), false);
  assert.equal(F.appliquer(objets), 0);
  assert.equal(enregistrements, 0);
  assert.deepEqual(F.compter(), { formes: 0, triangles: 0 });
  assert.equal(objets.length, avant.length);
  assert.equal(JSON.stringify(objets), valeursAvant);
  assert.ok(objets.every((o, i) => o === avant[i]), 'aucune instance clonée ou remplacée');
  assert.equal(JSON.stringify(V.FORMES), empreinteFormes, 'registre de géométrie intact');
});

verifier('formes et palettes futures conservées sans dépendre de leur structure', () => {
  const couches = Object.freeze(Array.from({ length: 43 }, (_, indice) => Object.freeze({ indice, poids: .5 })));
  const futurs = Object.freeze(['coque-native', 'aile-nouvelle', 'plaque-native', 'echappement-natif'].map((shape, i) => Object.freeze({
    shape, mat: 24 + i / 8, color: Object.freeze([.1 + i * .2, .2, .3]), couches,
    p: Object.freeze([i, 0, 0]), s: Object.freeze([1, 1, 1]), r: Object.freeze([0, 0, 0])
  })));
  const empreinte = JSON.stringify(futurs);
  assert.equal(F.appliquer(futurs), 0);
  assert.equal(F.appliquer(futurs), 0);
  assert.equal(JSON.stringify(futurs), empreinte);
  assert.ok(futurs.every(o => o.couches === couches));
});

verifier('caches du modèle préservés et application idempotente', () => {
  assert.equal(JSON.stringify(modele.corps), corpsAvant);
  assert.equal(JSON.stringify(avant), valeursAvant, 'aucune retouche des objets mis en cache par voiture.poser');
  const encore = [];
  V.poser(modele, etat, encore, { detail: 'complet', rouesDetail: 0 });
  assert.equal(JSON.stringify(encore), valeursAvant, 'une nouvelle pose du modèle reste intacte');
  const resultat = JSON.stringify(objets), identites = objets.slice();
  assert.equal(F.appliquer(objets), 0);
  assert.equal(JSON.stringify(objets), resultat);
  assert.ok(objets.every((o, i) => o === identites[i]));
  assert.deepEqual(F.compter(), { formes: 0, triangles: 0 });
});

console.log(`${controles} contrôles voiture d’exposition réussis.`);
