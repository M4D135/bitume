import { readFileSync } from 'node:fs';
import { strict as assert } from 'node:assert';

const code = readFileSync(new URL('../src/jeu.js', import.meta.url), 'utf8');
const lignes = code.split('\n');

// Restes de la 205 dans la grille : interdits
const interdits = ['habillerGrille205', 'demande205', 'cleCircuit(i, course.vehicule)', 'graineCourse, vehicule)'];
for (const mot of interdits) assert.ok(!code.includes(mot), 'interdit trouve : ' + mot);

// Appel de l echappement, sans troisieme argument
const idxEch = lignes.findIndex(l => l.includes('B.echappement.creer('));
assert.ok(idxEch >= 0, 'ligne B.echappement.creer introuvable');
assert.equal(lignes[idxEch].trim(),
  'ech: B.echappement ? B.echappement.creer(course.voitures.length, enl ? enl.graine : graineCourse) : null,');

// Zone checkpoints -> combativite : plus de vehicule, plus de teinte 205
const idxCkp = lignes.findIndex(l => l.includes('checkpoints: seance.checkpoints'));
const idxCbt = lignes.findIndex(l => l.includes('combativite: COMBATIVITE'));
assert.ok(idxCkp >= 0 && idxCbt > idxCkp, 'bornes checkpoints/combativite introuvables');
for (let i = idxCkp; i <= idxCbt; i++) {
  assert.ok(!lignes[i].includes('vehicule'), '« vehicule » present entre checkpoints et combativite, ligne ' + (i + 1));
  assert.ok(!lignes[i].includes('teinte205'), '« teinte205 » present entre checkpoints et combativite, ligne ' + (i + 1));
}

// Zone des perles de pluie : le for preparateur, sans test de vehicule
const idxEau = lignes.findIndex(l => l.includes('eau-carrosserie.js'));
assert.ok(idxEau >= 0, 'commentaire eau-carrosserie.js introuvable');
const idxPrep = lignes.findIndex((l, i) => i > idxEau && l.includes('B.eauCarrosserie.preparer'));
assert.ok(idxPrep > idxEau, 'ligne B.eauCarrosserie.preparer introuvable');
assert.equal(lignes[idxPrep].trim(),
  'B.eauCarrosserie.preparer(S.modeles[k], (enl ? enl.graine : graineCourse) + k * 739);');
for (let i = idxEau; i <= idxPrep; i++)
  assert.ok(!lignes[i].includes('vehicule'), '« vehicule » present dans la zone eau-carrosserie, ligne ' + (i + 1));

console.log('grille-f1.test.mjs : tous les controles passent.');
