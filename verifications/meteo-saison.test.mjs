// Climat de saison côté meteo.js (lot S1) et vent renforcé (lot S1) : le tirage initial d'une course
// suit la saison à graine fixée ; sans saison, l'initial d'origine est intact ; ventJeu garde ses
// formules à bit près quand l'échelle est absente, et son intégrale exacte quand elle est là.
import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';
for (const m of ['meteo']) await import(fileURLToPath(new URL('../src/' + m + '.js', import.meta.url)));
const M = globalThis.BITUME.meteo;
let controles = 0;
const verifier = (nom, f) => { f(); controles++; console.log('ok ' + nom); };
const figer = m => JSON.stringify(m);

verifier('même graine, même climat tiré ; les quatre saisons tirent leur climat', () => {
  for (const saison of ['printemps', 'ete', 'automne', 'hiver']) {
    const a = M.initial(777, saison), b = M.initial(777, saison);
    assert.equal(figer(a), figer(b), saison + ' : même graine, même climat');
    assert.ok(Number.isFinite(a.mouille) && a.mouille === 0);
    assert.ok(a.pluie >= 0 && a.pluie <= 1);
    if (saison === 'printemps') {
      assert.equal(a.fixe, false, 'giboulées : le cycle variable');
      assert.equal(a.giboulees, 1);
    } else if (saison === 'ete') {
      // Une graine donne l'orage à grêle, une autre la passe d'averse ou la vague de chaleur.
      const familles = new Set();
      for (const graine of [1, 7, 42, 123, 2026, 31235]) {
        const m = M.initial(graine, 'ete');
        familles.add(m.phase === 'orage' && m.grele > 0 ? 'orage' : m.fixe ? 'fixe' : 'cycle');
        if (m.phase === 'orage') {
          assert.ok(m.grele >= .3 && m.grele <= 1, 'grêle entre quelques grelons et chord');
          assert.ok(m.pluie >= .75 && m.pluie <= 1);
          assert.equal(m.fixe, true, "l'orage tient la course");
          assert.ok(m.prochainEclair > 0, "éclairs de l'orage");
        }
      }
      assert.ok(familles.size >= 1);
      const orages = [];
      for (const graine of [1, 7, 42, 123, 2026, 31235, 900001, 55]) if (M.initial(graine, 'ete').phase === 'orage') orages.push(graine);
      assert(orages.length >= 1 && orages.length <= 5, "une pluie d'été sur deux, environ");
    } else if (saison === 'automne') {
      const m = M.initial(777, 'automne');
      assert.ok(m.vent >= .6 && m.vent <= 1.1, 'pluie et vent');
      assert.ok(m.fixe === false || m.pluie >= .55, 'pluie tenue ou cycle');
    } else {
      const m = M.initial(777, 'hiver');
      assert.equal(m.fixe, true);
      assert.ok(m.pluie >= .35 && m.pluie <= .75, 'la neige tient en pluie flocons');
      assert.ok(m.vent >= .3 && m.vent <= .7);
    }
  }
  // Des graines distinctes tirent des climats distincts (l'été au moins change d'avis).
  const ete = new Set();
  for (let graine = 0; graine < 40; graine++) { const m = M.initial(graine * 7919, 'ete'); ete.add(m.phase + '|' + m.fixe); }
  assert(ete.size >= 2, "l'été n'est pas monotone");
});

verifier("sans saison, l'initial d'origine est intact ; saison inconnue rejetée", () => {
  for (const graine of [0, 1, 42, 999]) {
    const a = M.initial(graine), b = M.initial(graine);
    assert.equal(figer(a), figer(b));
    assert.equal(figer(a), figer(M.initial(graine, undefined)));
    assert.equal(figer(a), figer(M.initial(graine, 'saison-inconnue')));
    assert.ok(['clair', 'pluie'].includes(a.phase));
    assert.equal(typeof a.fixe, 'boolean');
  }
  // Le tirage d'origine ne porte ni grêle ni vent renforcé.
  assert.equal(M.initial(42).grele, undefined);
  assert.equal(M.initial(42).vent, undefined);
});

verifier("le climat tiré tient la course : l'orage à grêle reste orage, la giboulée cyclée", () => {
  let orage = null;
  for (let graine = 0; graine < 60 && !orage; graine++) { const m = M.initial(graine * 104729, 'ete'); if (m.phase === 'orage') orage = m; }
  assert.ok(orage, 'un orage à grêle tiré');
  const S = { meteo: orage };
  for (let i = 0; i < 600; i++) M.avancer(S, 1 / 60);   // dix secondes
  assert.equal(S.meteo.phase, 'orage');
  assert.ok(S.meteo.pluie > .7, 'pluie tenue');
  assert.equal(S.meteo.grele, orage.grele, "la grêle du tirage survit à l'avancement");
  assert.ok(S.meteo.eclair >= 0);
  const printemps = { meteo: M.initial(5, 'printemps') };
  for (let i = 0; i < 60 * 60; i++) M.avancer(printemps, 1 / 60);   // une minute de cycle
  assert.ok(printemps.meteo.t > 59);
  assert.ok(['clair', 'couvre', 'pluie', 'orage'].includes(printemps.meteo.phase));
});

verifier("ventJeu : bonus absent ou nul, formules d'origine à bit près ; bonus 1, vent doublé", () => {
  const v = [0, 0, 0, 0], w = [0, 0, 0, 0];
  for (const furie of [0, .5, 1]) for (const t of [0, .5, 3.7, 41.2, 600]) {
    M.ventJeu(t, furie, v);
    M.ventJeu(t, furie, w, 0); assert.deepEqual(w, v, 'bonus 0 : bit pour bit');
    M.ventJeu(t, furie, w, NaN); assert.deepEqual(w, v, 'NaN : ignoré');
    M.ventJeu(t, furie, w, -2); assert.deepEqual(w, v, 'négatif : ignoré');
    M.ventJeu(t, furie, w, 1);
    for (let k = 0; k < 4; k++) assert.ok(Math.abs(w[k] - 2 * v[k]) < 1e-9 * (1 + Math.abs(v[k])), 'vent doublé en ' + k);
    M.ventJeu(t, furie, w, 9);
    for (let k = 0; k < 4; k++) assert.ok(Math.abs(w[k] - 5 * v[k]) < 1e-9 * (1 + Math.abs(v[k])), 'bonus borné à 5 fois');
  }
  // L'intégrale exacte tient avec bonus : la dérive reste l'intégrale du vent.
  const a = [0, 0, 0, 0], b = [0, 0, 0, 0], h = 1e-4;
  for (const bonus of [.8, 2]) for (const t of [.3, 7.9, 33.3, 250]) {
    M.ventJeu(t, .5, v, bonus); M.ventJeu(t - h, .5, a, bonus); M.ventJeu(t + h, .5, b, bonus);
    assert.ok(Math.abs((b[2] - a[2]) / (2 * h) - v[0]) < 1e-5, 'dérive X à ' + t);
    assert.ok(Math.abs((b[3] - a[3]) / (2 * h) - v[1]) < 1e-5, 'dérive Z à ' + t);
  }
  M.ventJeu(0, 1, v, 1); assert.equal(v[2], 0); assert.equal(v[3], 0);
});

verifier('avancer : le vent du climat renforce la course et survit à la pause', () => {
  const sec = { meteo: M.pour('soleil') };
  const vent = { meteo: M.pour('pluie') }; vent.meteo.vent = .8;
  for (const m of [sec.meteo, vent.meteo]) for (let i = 0; i < 120; i++) M.avancer({ meteo: m }, 1 / 60);
  assert.ok(Math.hypot(vent.meteo.ventX, vent.meteo.ventZ) > 1.5 * Math.hypot(sec.meteo.ventX, sec.meteo.ventZ),
    'le vent automnal souffle plus fort');
  const avant = figer(vent.meteo);
  for (const dt of [0, -1, NaN]) M.avancer({ meteo: vent.meteo }, dt);
  assert.equal(figer(vent.meteo), avant, 'pause exacte');
  assert.equal(vent.meteo.vent, .8, "l'échelle de vent reste dans l'état");
});

console.log('meteo-saison : ' + controles + ' contrôles passés');