// Lot larche-fins — ancrage au minimum du pourtour : clochers de Bersezio et Sambuco,
// puis borne du col de Larche (même motif de correctif, même lot).
// Avant le correctif, le cylindre du clocher était posé au sol de son centre : le bord aval
// pouvait se détacher du sol jusqu'à 42,4 cm (rapport larche-ilotfix §6, mesuré aux 16 points
// du bord). Le pied est désormais ancré au minimum du pourtour (64 bords, 16 intérieurs,
// centre) moins 1 cm de marge ; sommet et flèche gardent leur hauteur historique.
// La borne du col, posée sur le y de la route 14 m hors de l'axe, flottait de 92 cm
// (scan-ancrages du lot) ; même ancrage, sommet conservé.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
globalThis.FRender = { forme() {} };
for (const f of ['circuit', 'couverts', 'larche-vinadio-data', 'larche-vinadio',
  'larche-vinadio-decor', 'decor']) require('../src/' + f + '.js');
delete globalThis.FRender;
const B = globalThis.BITUME;
const c = B.larche.creer(210);
const terr = B.larcheDecor.terrain(c);

function relever() {
  const trouv = [];
  const vus = [];
  B.larcheDecor.poser(c, {
    terrain: terr, qualite: 'high', saison: { id: 'ete' },
    ajouter(proche) { for (const o of proche) vus.push(o); }
  });
  for (const o of vus) {
    if (o.shape === 'cylinder' && o.s[0] === 1.5 && o.s[2] === 1.5 && o.mat === 23) {
      const fleche = vus.find(q => q.shape === 'octa' && q.s[0] === 1.2 && q.s[1] === 4
        && q.p[0] === o.p[0] && q.p[2] === o.p[2]);
      trouv.push({ o, fleche });
    }
  }
  return trouv;
}

const CENTRES = [[5382.11, 5185.44], [13945.54, 10680.38]]; // Bersezio, Sambuco (rapport larche-ilotfix §6)

test('les deux clochers du parcours sont présents, sommet et flèche à leur hauteur historique', () => {
  const clochers = relever();
  assert.equal(clochers.length, 2, 'Bersezio et Sambuco attendus');
  for (const [x, z] of CENTRES) {
    const { o, fleche } = clochers.find(t => Math.abs(t.o.p[0] - x) < 0.05 && Math.abs(t.o.p[2] - z) < 0.05)
      || assert.fail(`clocher absent de (${x} ; ${z})`);
    const solCentre = terr.sol(o.p[0], o.p[2]);
    assert.ok(Math.abs(o.p[1] + o.s[1] / 2 - (solCentre + 10)) < 1e-9,
      'le sommet doit rester au sol du centre + 10 m');
    assert.ok(fleche, 'la flèche accompagne le clocher');
    assert.deepEqual(fleche.s, [1.2, 4, 1.2]);
    assert.ok(Math.abs(fleche.p[1] - (solCentre + 12)) < 1e-9,
      'la flèche doit rester au sol du centre + 12 m');
  }
});

test("aucun clocher ne flotte : pied au moins 1 cm sous le sol aux 16 points du bord, enfouissement pas excessif", () => {
  for (const { o } of relever()) {
    const pied = o.p[1] - o.s[1] / 2;
    let enfouissementMax = 0;
    for (let i = 0; i < 16; i++) {
      const a = i / 16 * Math.PI * 2;
      const sol = terr.sol(o.p[0] + Math.cos(a) * 0.75, o.p[2] + Math.sin(a) * 0.75);
      assert.ok(pied <= sol - 0.009,
        `le bord du cylindre flotte de ${(pied - sol).toFixed(3)} m au point ${i} du clocher (${o.p[0].toFixed(2)} ; ${o.p[2].toFixed(2)})`);
      enfouissementMax = Math.max(enfouissementMax, sol - pied);
    }
    assert.ok(enfouissementMax <= 1.0,
      `enfouissement excessif : ${enfouissementMax.toFixed(3)} m sur le bord amont (precedent des maisons : 2,4 m)`);
  }
});

test("deux poses successives des clochers identiques : extraction déterministe", () => {
  const a = JSON.stringify(relever().map(t => [t.o.p, t.o.s, t.fleche.p, t.fleche.s]));
  const b = JSON.stringify(relever().map(t => [t.o.p, t.o.s, t.fleche.p, t.fleche.s]));
  assert.equal(a, b);
});

test("la borne du col est ancrée au minimum de son pourtour, sommet au y de la route + 1,6 m", () => {
  const vus = [];
  B.larcheDecor.poser(c, {
    terrain: terr, qualite: 'high', saison: { id: 'ete' },
    ajouter(proche) { for (const o of proche) vus.push(o); }
  });
  const borne = vus.find(o => o.shape === 'box' && o.s[0] === 0.8 && o.s[2] === 0.8 && o.mat === 23);
  assert.ok(borne, 'borne du col absente du décor');
  const idx = Math.min(c.n - 1, Math.round(30 / c.pas));
  assert.ok(Math.abs(borne.p[1] + borne.s[1] / 2 - (c.y[idx] + 1.6)) < 1e-9,
    'le sommet doit rester au y de la route + 1,6 m');
  const pied = borne.p[1] - borne.s[1] / 2;
  for (let i = 0; i < 16; i++) {
    const a = i / 16 * Math.PI * 2;
    const sol = terr.sol(borne.p[0] + Math.cos(a) * 0.566, borne.p[2] + Math.sin(a) * 0.566);
    assert.ok(pied <= sol - 0.009,
      `la borne flotte de ${(pied - sol).toFixed(3)} m au point ${i} du pourtour`);
  }
});