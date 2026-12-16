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

verifier('les vues d’exposition partagent les mêmes profils sans changer le véhicule de course', () => {
  require('../src/ferroview-geometrie.js');
  require('../src/ferroview-scene.js');
  const G = B.ferroviewGeometrie, formes = new Map(), prefixe = G.PREFIXE + 'accueil-';
  let liste;
  const renderer = { stats: { backend: 'test' }, updateShape() {}, setWorld() {}, setLots() {}, setNappes() {}, resize() {},
    forme(nom, tri) { if (nom.startsWith(prefixe)) formes.set(nom, tri); },
    draw(camera, objets) { liste = objets.slice(); } };
  G.enregistrer(renderer);
  assert.equal(G.enregistrer(renderer), false);
  assert.ok(formes.has(prefixe + 'avant-lames') && formes.has(prefixe + 'goutte-claire'));
  for (const [nom, triangles] of formes) {
    assert.ok(triangles.length > 0);
    for (const t of triangles) {
      assert.ok(t.every(v => v.every(Number.isFinite)), nom);
      for (let i = 3; i < 6; i++) assert.ok(Math.abs(Math.hypot(...t[i]) - 1) < 1e-6, nom);
    }
  }
  const scene = B.ferroviewScene.installer({ actif: true, renderer, racine: { dataset: {} },
    contours: () => [{ id: 'x', x: 20, y: 20, width: 280, height: 72, type: 'ribbon' }] });
  try {
    const afficher = ecran => {
      assert.ok(scene.frame({ renderer, mode: 'menu', ecran }));
      return liste.filter(o => String(o.shape).startsWith(prefixe));
    };
    const titre = afficher('titre');
    const piste = [];
    const auto = V.modele(livree, { peintureSRVB: true });
    assert.ok(!auto.corps.some(p => p.numeroNez), 'aucun segment de chiffre suspendu au-dessus du nez court');
    const chiffres = auto.corps.filter(p => p.shape === 'box' && p.s[2] === .003 && !p.numeroNez);
    for (const cote of [-1, 1]) assert.equal(chiffres.filter(p => p.o[2] * cote > .45).length, 2, 'numéro 1 sur le ponton');
    V.poser(auto, { ...etat, p: [0, 0, 0] }, piste, { detail: 'complet', rouesDetail: 0 });
    assert.equal(formes.size, 8);
    for (const [nom, triangles] of formes) {
      const match = o => o.shape === nom;
      assert.equal(titre.filter(match).length, 1, nom);
      assert.equal(piste.filter(match).length, 1, nom);
      const course = piste.find(match), accueil = titre.find(match);
      assert.equal(G.trianglesMonoplace(nom), triangles, 'pluie, affichage et ombres partagent le même maillage');
      for (const cle of ['p', 's', 'r']) assert.deepEqual(course[cle], accueil[cle], nom + ' ' + cle);
      if (nom.includes('avant-')) assert.ok(Math.abs(course.p[2]) < 1e-6, 'aileron centré entre les roues');
    }
    const second = new Map();
    G.enregistrerMonoplace({ forme(nom, tri) { second.set(nom, tri); } });
    for (const [nom, triangles] of formes) assert.equal(second.get(nom), triangles, 'restauration sans recalcul');

    const lames = titre.find(o => o.shape === prefixe + 'avant-lames');
    const levres = titre.find(o => o.shape === prefixe + 'avant-levres');
    assert.ok(lames.mat !== levres.mat, 'la peinture des lames est distincte du jonc poli');
    const vitre = liste.find(o => o.shape === 'bitume-robe-bulle');
    assert.ok(vitre.fx && vitre.alpha > .5 && vitre.alpha < 1, 'saute-vent fumé et transparent');
    assert.deepEqual(new Set(titre.map(o => o.shape)), new Set(formes.keys()));
    assert.ok(!liste.some(o => o.shape === 'bitume-robe-avant-lames'), 'sans superposition');
    assert.equal(afficher('reglages')[0], titre[0], 'la même monoplace dans les réglages');
    assert.ok(!liste.some(o => o.shape === 'bitume-robe-avant-lames'));
    const lamesReglages = liste.find(o => o.shape === lames.shape);
    assert.deepEqual(lamesReglages.p, lames.p);
    assert.deepEqual(lamesReglages.s, lames.s);
    assert.notEqual(lamesReglages.mat, lames.mat, 'les réglages gardent leur propre vernis');
    const retour = afficher('titre');
    assert.equal(retour[0], titre[0], 'mêmes objets réutilisés');
    assert.equal(retour.find(o => o.shape === lames.shape), lames, 'lames inchangées au retour');
    assert.equal(JSON.stringify(V.FORMES), empreinteFormes, 'modèle de course intact');
  } finally { scene.detruire(); }
});

console.log(`${controles} contrôles voiture d’exposition réussis.`);
