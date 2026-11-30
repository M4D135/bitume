// Démos tirées dans un sac (David, 28/11 : « la démo qui est jouée […] soit aléatoire et aussi montre le circuit
// infini ») : chaque tour du sac passe une fois par chaque circuit et par la Route sans fin, dans un ordre tiré au
// hasard, et jamais la même démo deux fois de suite, ni d'un tour du sac au suivant, ni après un retour au titre.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
const JEU = readFileSync(new URL('../src/jeu.js', import.meta.url), 'utf8');
const extraire = (debut, fin) => { const a = JEU.indexOf(debut), b = JEU.indexOf(fin, a); assert.ok(a >= 0 && b > a, 'bloc ' + debut); return JEU.slice(a, b); };
const graine = extraire('  function graine32(a) {', '\n  }\n') + '\n  }\n';
const sac = extraire('  const ATTENTE_DEMO = 5', '  function majAttente()');
const NB = vm.runInNewContext('(' + JEU.match(/const CATALOGUE = (\[[\s\S]*?\n  \]);/)[1] + ')').length;
let n = 0;
const verifier = (nom, f) => { f(); n++; console.log('ok ' + nom); };

function ouvrir(heure) {
  const ctx = { Date: { now: () => heure }, CATALOGUE: { length: NB } };
  vm.runInNewContext(graine + sac + '\nthis.prochaineDemo = prochaineDemo; this.ROUTE = ROUTE_DEMO; this.DUREE = DUREE_DEMO_ROUTE;', ctx);
  return ctx;
}

verifier('chaque tour du sac montre tous les circuits et la Route sans fin, une fois chacun', () => {
  const J = ouvrir(1764340000000), tours = 30, vus = [];
  for (let k = 0; k < tours * (NB + 1); k++) vus.push(J.prochaineDemo(vus.length ? vus[vus.length - 1] : null));
  for (let t = 0; t < tours; t++) {
    const tour = vus.slice(t * (NB + 1), (t + 1) * (NB + 1));
    assert.deepEqual([...tour].map(String).sort(), [...Array(NB).keys(), J.ROUTE].map(String).sort(), 'tour ' + t);
  }
  assert.equal(J.DUREE, 180);
});

verifier('jamais deux fois de suite la même démo, d’un tour au suivant comme après un retour au titre', () => {
  for (const heure of [1, 42, 1764340000000, 1764349999999]) {
    const J = ouvrir(heure);
    let prec = null;
    for (let k = 0; k < 400; k++) {
      // une fois sur trois, le joueur est revenu au titre : la démo part sans « courante »
      const x = J.prochaineDemo(k % 3 === 0 ? null : prec);
      assert.notEqual(x, prec, 'répétition au tirage ' + k + ' (heure ' + heure + ')');
      prec = x;
    }
  }
});

verifier('l’ordre change d’une ouverture de la page à l’autre, et la Route sans fin y a sa place', () => {
  const ordres = new Set(), premieres = new Set();
  for (let h = 0; h < 40; h++) {
    const J = ouvrir(1764340000000 + h * 7919), o = [];
    for (let k = 0; k <= NB; k++) o.push(J.prochaineDemo(o.length ? o[o.length - 1] : null));
    ordres.add(o.join(',')); premieres.add(o[0]);
    assert.ok(o.includes(J.ROUTE));
  }
  assert.ok(ordres.size >= 35, 'trop peu d’ordres différents : ' + ordres.size);
  assert.ok(premieres.size >= 6, 'trop peu de premières démos différentes : ' + premieres.size);
});

verifier('une famille tirée pour la démo, choix du garage en solo et de l’hôte en ligne', () => {
  const selection = extraire('    const grille = enl || reglages;', '    const course = sansFin');
  function famille(demo, garage, hote, tirage, modele205 = true) {
    let appels = 0;
    const reglages = Object.freeze({ vehicule: garage });
    const ctx = { demo, reglages, enl: hote && { vehicule: hote }, B: { voiture205: modele205 },
      hasardDemo() { appels++; return tirage; } };
    const v = vm.runInNewContext(selection + '\nvehicule', ctx);
    assert.equal(appels, demo ? 1 : 0);
    return v || 'monoplace';
  }
  for (const garage of ['monoplace', '205']) {
    assert.equal(famille(true, garage, null, 0.1), '205');
    assert.equal(famille(true, garage, null, 0.9), 'monoplace');
    assert.equal(famille(false, garage, null, 0.1), garage);
    assert.equal(famille(false, garage, '205', 0.9), '205');
    assert.equal(famille(false, garage, 'monoplace', 0.1), 'monoplace');
  }
  assert.equal(famille(true, '205', null, 0, false), 'monoplace');
});

console.log(n + ' contrôles du sac des démos');
