// Légende de la démonstration Web : « Sous la neige » quand les précipitations tombent en flocons, « Sous la pluie »
// sinon (relevé le 19/12/2026 en hiver). Vraie production de src/jeu.js, comme Realisateur.hpp côté natif.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';

const jeu = readFileSync(new URL('../src/jeu.js', import.meta.url), 'utf8');
const prendre = (debut, fin) => {
  const a = jeu.indexOf(debut), b = jeu.indexOf(fin, a);
  assert(a > 0 && b > a, debut); return jeu.slice(a, b + fin.length);
};
const legende = new Function('S', 'p', 'j', 'LIBELLES_PLAN', prendre('  function precipitationsNeige(S) {', '\n  }\n')
  + prendre('const legende = ', ';') + '\nreturn legende;');
const lire = (meteo, saison, plan = {}) => legende({ meteo, course: {}, nature: { saison } },
  { motif: 'pluie', vue: 'poste', ...plan }, { nom: 'Vasseur' }, { poste: 'Bord de piste' });
const hiver = { theme: 'alpes', neige: true };

test('hiver en montagne : la neige, saison ou réglage manuel', () => {
  assert.equal(lire({ pluie: .8 }, hiver), 'Sous la neige · Vasseur');
  assert.equal(lire({ pluie: .8, precipitationsNeige: true }, hiver), 'Sous la neige · Vasseur');
  assert.equal(lire({ pluie: .8, reel: true, neige: true }, { theme: 'alpes', neige: false }), 'Sous la neige · Vasseur');
});
test('pluie ailleurs : été, littoral en hiver, pluie choisie en hiver', () => {
  assert.equal(lire({ pluie: .8 }, { theme: 'alpes', neige: false }), 'Sous la pluie · Vasseur');
  assert.equal(lire({ pluie: .8 }, { theme: 'cote', neige: true }), 'Sous la pluie · Vasseur');
  assert.equal(lire({ pluie: .8, precipitationsNeige: false }, hiver), 'Sous la pluie · Vasseur');
});
test('les autres plans gardent leur légende', () => {
  assert.equal(lire({ pluie: .8 }, hiver, { motif: 'depart', passage: {} }), 'Passage du peloton');
  assert.equal(lire({ pluie: .8 }, hiver, { motif: 'duel' }), 'Bord de piste · Vasseur');
  assert.equal(lire({ pluie: .8 }, hiver, { motif: 'freinage', label: 'Épingle' }), 'Freinage · Épingle');
});
