// Courte absence du clavier dans la page Web (22 et 23/12/2026) : la course continue, une touche relâchée pendant
// l'absence ne reste pas enfoncée, une touche tenue le reste. Vraie production de src/jeu.js, horloge simulée.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';

const jeu = readFileSync(new URL('../src/jeu.js', import.meta.url), 'utf8');
const memoire = jeu.slice(jeu.indexOf("  let dernierAppui = ''"), jeu.indexOf('\n', jeu.indexOf('  const appuyerTouche =')) + 1);
const debut = jeu.indexOf('  let absence = 0;'), fin = jeu.indexOf("  document.addEventListener('visibilitychange'", debut);
assert(debut > 0 && fin > debut && memoire.includes('doute'));

function page() {
  const ecoutes = {}, minuteries = new Map(), touches = new Set(), p = { pauses: 0, focus: true, touches };
  let t = 0, id = 0;
  const api = new Function('document', 'touches', 'souris', 'relacherTactile', 'enCourse', 'basculerPause', 'pauseAuto',
    'addEventListener', 'setTimeout', 'clearTimeout', 'toucheDe', memoire + jeu.slice(debut, fin) +
    '\nreturn { appuyer: appuyerTouche, repeter: confirmerTouche };')(
    { hasFocus: () => p.focus }, touches, {}, () => {}, () => true, () => p.pauses++, true, (n, f) => { ecoutes[n] = f; },
    (f, ms) => { minuteries.set(++id, { f, a: t + ms }); return id; }, n => minuteries.delete(n),
    (n, a) => n ? [] : { gauche: ['KeyA'], droite: ['KeyD'], gaz: ['KeyW'], frein: ['KeyS'] }[a]);
  p.attendre = ms => { t += ms; for (const [n, m] of [...minuteries]) if (m.a <= t) { minuteries.delete(n); m.f(); } };
  p.absence = ms => { p.focus = false; ecoutes.blur(); p.attendre(ms); p.focus = true; ecoutes.focus(); };
  return Object.assign(p, api);
}

test('une absence de 40 ms ne suspend rien et garde les touches tenues', () => {
  const p = page();
  p.appuyer('KeyW'); p.repeter('KeyW'); p.absence(40);
  p.attendre(90); p.repeter('KeyW'); p.attendre(5000);
  assert.equal(p.pauses, 0); assert(p.touches.has('KeyW'));
});
test('la touche relâchée pendant l’absence est rendue, les autres restent', () => {
  const p = page();
  p.appuyer('KeyW'); p.repeter('KeyW'); p.appuyer('KeyA'); p.absence(30); p.attendre(699);
  assert(p.touches.has('KeyA')); p.attendre(1);
  assert.deepEqual([...p.touches], ['KeyW']);
});
test('gauche relâchée pendant l’absence, puis droite : la gauche est rendue aussitôt ; gaz puis volant : les gaz restent', () => {
  const p = page();
  p.appuyer('KeyW'); p.repeter('KeyW'); p.appuyer('KeyA'); p.absence(30); p.attendre(200); p.appuyer('KeyD');
  assert.deepEqual([...p.touches], ['KeyW', 'KeyD']);
  const q = page();
  q.appuyer('KeyA'); q.repeter('KeyA'); q.touches.delete('KeyA'); q.appuyer('KeyW'); q.absence(30); q.attendre(200); q.appuyer('KeyD'); q.attendre(5000);
  assert.deepEqual([...q.touches], ['KeyW', 'KeyD']);
  const r = page();   // sans absence, tenir les deux reste permis
  r.appuyer('KeyA'); r.repeter('KeyA'); r.appuyer('KeyD'); assert.deepEqual([...r.touches], ['KeyA', 'KeyD']);
});
test('gaz tenus après un coup de volant : rien ne se répète, rien n’est rendu', () => {
  const p = page();
  p.appuyer('KeyW'); p.repeter('KeyW'); p.appuyer('KeyA'); p.touches.delete('KeyA'); p.absence(30); p.attendre(5000);
  assert.deepEqual([...p.touches], ['KeyW']);
});
test('répétition tardive, ou clavier qui ne répète jamais : la touche tenue revient ou reste', () => {
  const p = page();
  p.appuyer('KeyA'); p.repeter('KeyA'); p.absence(30); p.attendre(800); assert(!p.touches.has('KeyA'));
  p.repeter('KeyA'); assert(p.touches.has('KeyA'));
  const q = page(); q.appuyer('KeyA'); q.absence(30); q.attendre(5000); assert(q.touches.has('KeyA'));
});
test('une absence de 350 ms suspend la course et rend tout', () => {
  const p = page();
  p.appuyer('KeyW'); p.absence(350);
  assert.equal(p.pauses, 1); assert.equal(p.touches.size, 0);
});
test('les deux lignes du clavier passent par cette règle', () => {
  assert(jeu.includes('if (e.repeat) { if (course) { e.preventDefault(); confirmerTouche(e.code); } return; }'));
  assert(jeu.includes('    appuyerTouche(e.code);\n'));
});
