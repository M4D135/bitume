import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';

const source = readFileSync(new URL('../src/poste/bounce-success.js', import.meta.url), 'utf8');
const script = new vm.Script(source, { filename: 'src/poste/bounce-success.js' });

function charger() {
  const interdit = nom => () => { throw new Error('Dépendance interdite : ' + nom); };
  const math = Object.create(Math);
  Object.defineProperty(math, 'random', { value: interdit('Math.random') });
  const temoin = Object.freeze({ intact: true });
  const contexte = vm.createContext({
    Math: Object.freeze(math), BITUME: { poste: { temoin }, temoin },
    Date: interdit('Date'), performance: { now: interdit('performance.now') },
    fetch: interdit('fetch'), Image: interdit('Image'), require: interdit('require'),
    setTimeout: interdit('setTimeout'), setInterval: interdit('setInterval')
  }, { codeGeneration: { strings: false, wasm: false } });
  script.runInContext(contexte, { timeout: 1000 });
  assert.equal(contexte.BITUME.temoin, temoin);
  assert.equal(contexte.BITUME.poste.temoin, temoin);
  assert.deepEqual(Object.keys(contexte.BITUME.poste).sort(), ['bounce-success', 'temoin']);
  return contexte.BITUME.poste['bounce-success'];
}

test('bounce-success : registre autonome, taille et palette linéaire', () => {
  const e = charger();
  assert.ok(Buffer.byteLength(source, 'utf8') <= 14000);
  assert.equal(e.dureeMs, 250);
  assert.ok(Object.isFrozen(e.couleurAmbre));
  assert.equal(e.couleurAmbre.length, 3);
  assert.ok(e.couleurAmbre.every(v => Number.isFinite(v) && v >= 0 && v <= 1));
  assert.ok(e.couleurAmbre[0] > e.couleurAmbre[1] && e.couleurAmbre[1] > e.couleurAmbre[2]);
  const code = source.replace(/\/\*[\s\S]*?\*\/|\/\/[^\r\n]*/g, '');
  assert.doesNotMatch(code, /\b(?:document|window|fetch|Image|Date|require|XMLHttpRequest|WebSocket)\b|Math\s*\.\s*random/);
});

test('bounce-success : retour exact au repos, entrées non finies et hors domaine', () => {
  const e = charger();
  for (const t of [undefined, null, false, '20', {}, NaN, Infinity, -Infinity, -1, 0, 250, 251, 1e99]) {
    assert.equal(e.scaleY(t), 1);
    assert.equal(e.flash(t), 0);
  }
});

test('bounce-success : un seul rebond, amplitude 15 %, durée 250 ms', () => {
  const e = charger();
  const sommet = 250 * Math.atan(2 * Math.PI / 4) / Math.PI;
  assert.ok(sommet > 60 && sommet < 100);
  assert.ok(Math.abs(e.scaleY(sommet) - 1.15) < 1e-12);
  let dernier = 1;
  for (let i = 1; i <= 2500; i++) {
    const t = i / 10, y = e.scaleY(t);
    assert.ok(Number.isFinite(y) && y >= 1 && y <= 1.15);
    if (t <= sommet) assert.ok(y >= dernier - 1e-12);
    if (t - .1 >= sommet) assert.ok(y <= dernier + 1e-12);
    if (t < 250) assert.ok(y > 1);
    dernier = y;
  }
  assert.equal(dernier, 1);
});

test('bounce-success : flash ambré simultané, bref et borné', () => {
  const e = charger();
  assert.equal(e.flash(18), .65);
  assert.ok(e.scaleY(18) > 1 && e.flash(18) > 0);
  assert.ok(e.flash(80) > 0);
  let dernier = 0;
  for (let i = 1; i <= 2500; i++) {
    const t = i / 10, f = e.flash(t);
    assert.ok(Number.isFinite(f) && f >= 0 && f <= .65);
    assert.ok(t <= 18 ? f >= dernier : f <= dernier);
    if (t < 112) assert.ok(f > 0);
    else assert.equal(f, 0);
    dernier = f;
  }
});

test('bounce-success : raccords sans saut de valeur ni de vitesse', () => {
  const e = charger(), h = .001;
  for (const [f, joints] of [[e.scaleY, [0, 250]], [e.flash, [0, 18, 112]]]) {
    for (const t of joints) {
      const a = (f(t) - f(t - h)) / h, b = (f(t + h) - f(t)) / h;
      assert.ok(Math.abs(a) < .00001 && Math.abs(b) < .00001);
    }
  }
});

test('bounce-success : évaluation sans allocation de sortie, tampons indépendants', () => {
  const e = charger(), a = e.creer(), b = e.creer();
  assert.notEqual(a, b);
  assert.equal(a.scaleY, 1);
  assert.equal(a.flash, 0);
  Object.seal(a);
  for (let i = 0; i < 20000; i++) {
    const t = (i * 17 % 301) - 20;
    assert.equal(e.evaluer(t, a), a);
    assert.equal(a.scaleY, e.scaleY(t));
    assert.equal(a.flash, e.flash(t));
  }
  assert.equal(b.scaleY, 1);
  assert.equal(b.flash, 0);
  e.evaluer(NaN, a);
  assert.equal(a.scaleY, 1);
  assert.equal(a.flash, 0);
});

test('bounce-success : déterminisme entre VM, ordre indépendant et redéclenchement', () => {
  const a = charger(), b = charger(), sortie = a.creer();
  for (const t of [250, 18, 5, 80, 999, 112, 80, 0, 0.25, 249.75]) {
    a.evaluer(t, sortie);
    const valeur = JSON.stringify(sortie);
    a.evaluer(93, sortie);
    assert.equal(JSON.stringify(a.evaluer(t, sortie)), valeur);
    assert.equal(JSON.stringify(b.evaluer(t, b.creer())), valeur);
  }
});
