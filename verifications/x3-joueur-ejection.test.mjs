// Mission X3 (10/12/2026), partie A côté joueur : l'interrupteur d'éjection, câblé par src/jeu.js à la création
// de la course et CONSOMMÉ par le cœur dans src/course.js (pas encore dans l'arbre : contrat). Les rivaux sont
// toujours éjectés en cas de choc fatal ; le joueur aussi, SAUF au niveau de réalisme « arcade » où il garde la
// remise en piste en moins d'une seconde (décision David du 16/11). Hors périmètre : la Route sans fin, le chrono
// et les courses en ligne (l'interrupteur n'y est pas passé).
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import '../src/niveaux-realisme.js';
import { test } from 'node:test';

const B = globalThis.BITUME;
const jeu = readFileSync(new URL('../src/jeu.js', import.meta.url), 'utf8');
function extraire(nom) {
  const debut = jeu.indexOf('  function ' + nom + '('); assert(debut >= 0, nom);
  let fin = jeu.indexOf('{', debut), niveau = 1;
  for (fin++; niveau && fin < jeu.length; fin++) {
    if (jeu[fin] === '{') niveau++;
    else if (jeu[fin] === '}') niveau--;
  }
  assert.equal(niveau, 0, nom); return jeu.slice(debut, fin);
}
function optionsEjection(niveauRealisme, avecModule = true) {
  return new Function('B', 'reglages', `
    ${extraire('optionsEjection')}
    return optionsEjection();
  `)(avecModule ? B : {}, { niveauRealisme });
}

test('les rivaux sont toujours éjectés ; le joueur aussi, sauf en arcade', () => {
  assert.deepEqual(optionsEjection('arcade'), { ia: true, joueur: false }, 'arcade : remise en piste en moins d\'une seconde');
  assert.deepEqual(optionsEjection('sport'), { ia: true, joueur: true });
  assert.deepEqual(optionsEjection('simulation'), { ia: true, joueur: true });
  assert.deepEqual(optionsEjection(null), { ia: true, joueur: true }, 'réglages personnalisés : le défaut mission tient');
  assert.deepEqual(optionsEjection(undefined), { ia: true, joueur: true });
  assert.deepEqual(optionsEjection('arcade', false), { ia: true, joueur: false }, 'module des niveaux absent : valeur brute');
  assert.deepEqual(optionsEjection('inconnu'), { ia: true, joueur: true }, 'niveau inconnu : non arcade, fatal');
});
test('l\'interrupteur est câblé à la création de la course, pas en ligne ni au chrono', () => {
  assert.match(jeu, /ejection: enl \|\| type === 'chrono' \? undefined : optionsEjection\(\),/, 'le lancement le passe au cœur');
  assert.match(jeu, /graine: GRAINE_JETABLE, placeJoueur: 2, ejection: mode === 'course' \? optionsEjection\(\) : undefined/,
    'la course jetable de chauffe le passe aussi');
});
test('la Route sans fin et le chrono gardent leur logique', () => {
  // le bloc B.course.creer de la Route sans fin ne porte pas l'interrupteur
  const a = jeu.indexOf('const course = sansFin ? B.course.creer(c, {');
  const b = jeu.indexOf('}) : B.course.creer(c, {', a);
  assert.ok(a >= 0 && b > a, 'blocs de création retrouvés');
  assert.ok(!jeu.slice(a, b).includes('ejection'), 'Route sans fin : pas d\'interrupteur');
  assert.match(jeu, /mode: type === 'chrono' \? 'chrono' : 'course'/, 'le chrono partage le bloc, mais l\'interrupteur y est absent');
  assert.match(jeu, /ejection: enl \|\| type === 'chrono' \? undefined : optionsEjection\(\),/, 'chrono et en ligne : pas d\'interrupteur');
});
test('le cœur trouvera l\'interrupteur sous options.ejection, forme du contrat', () => {
  const o = optionsEjection('sport');
  assert.deepEqual(Object.keys(o).sort(), ['ia', 'joueur'], 'forme { ia, joueur }');
  assert.equal(typeof o.ia, 'boolean'); assert.equal(typeof o.joueur, 'boolean');
});