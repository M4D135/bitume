// Rivaux en feu (D1, « course musclée », 0.2.368) : une IA qui brûle (src/feu-moteur.js, e.feu) rentre au box, où la
// poudre l'éteint et où son pilote sort (X2, X3). Décisions seulement (src/strategie-stands.js, engager) ; le trajet et
// le service sont exercés par strategie-stands.test.mjs et pilote-en-feu.test.mjs.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createRequire } from 'node:module';
const req = createRequire(import.meta.url);
for (const nom of ['circuit', 'conduite', 'degats', 'contacts', 'course', 'meteo']) req('../src/' + nom + '.js');
const B = globalThis.BITUME;
const modulo = (x, L) => ((x % L) + L) % L;

function preparer({ feu = 0, use = .1, tours = 12 } = {}) {
  const c = B.circuit.creer(11, { theme: 'foret', longueur: 4200 });
  const co = B.course.creer(c, { rivaux: 1, graine: 44, tours });
  co.phase = 'course'; co.feux.vert = true; co.temps = co.horloge = 30;
  const v = co.voitures[1], e = v.etat;
  e.s = modulo(c.stands.debut - 350, c.longueur); e.d = 0; e.v = 25; e.psi = 0; e.beta = 0;
  e.pneus = 'slicks'; e.etatPneus.forEach(p => { p.usure = use; });
  e.feu = feu;
  v.maxPassages = v.passages = v.tours = 0;
  B.meteo.actuel = { pluie: 0, mouille: 0, neigeSol: 0 };
  return { co, v, e, c };
}
function observer(co, v, secondes) {
  let commande = null;
  for (let t = 0; t < secondes; t += .5) { co.temps += .5; commande = B.strategieStands.commandes(co, v, {}); }
  return commande;
}

test('une IA en feu rentre au box, pneus neufs ou pas ; elle garde sa monte', () => {
  const { co, v, e } = preparer({ feu: .5 });
  assert.ok(observer(co, v, 2), 'décision d’arrêt');
  const p = v.ia.stand;
  assert.equal(p.phase, 'approche');
  assert.equal(p.motif, 'feu');
  assert.equal(p.pneus, 'slicks');
  assert.equal(e.pneusProchainArret, 'slicks');
});

test('sans feu, ou sous le seuil, des pneus neufs ne programment rien', () => {
  for (const feu of [0, .1]) {
    const { co, v } = preparer({ feu });
    assert.equal(observer(co, v, 3), null, 'feu ' + feu);
    assert.equal(v.ia.stand.phase, 'repos');
  }
});

test('juste après un arrêt, un nouveau feu n’attend ni le délai ni le passage suivant', () => {
  const { co, v, e } = preparer({ feu: 0 });
  const p = v.ia.stand;
  p.attendre = co.temps + 25; p.passageAttente = 0; p.prochaineDecision = 0;   // comme finir() au sortir d'un arrêt
  assert.equal(observer(co, v, 2), null, 'sans feu, la voiture attend');
  e.feu = .4;
  assert.ok(observer(co, v, 1), 'en feu, elle rentre');
  assert.equal(p.motif, 'feu');
});

test('dans le dernier tour, elle finit en flammes ; trop près ou trop vite de l’entrée, elle attend le tour suivant', () => {
  const dernier = preparer({ feu: .8, tours: 3 });
  dernier.v.tours = 2;
  assert.equal(observer(dernier.co, dernier.v, 3), null);
  const proche = preparer({ feu: .8 });
  proche.e.s = modulo(proche.c.stands.debut - 20, proche.c.longueur);
  assert.equal(observer(proche.co, proche.v, 3), null);
});

test('la voiture du joueur n’est jamais conduite au box', () => {
  const { co } = preparer({ feu: .9 });
  const j = co.voitures[0];
  j.etat.feu = .9; j.etat.s = co.voitures[1].etat.s;
  assert.equal(observer(co, j, 3), null);
});
