import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';

const source = readFileSync(new URL('../src/poste/etalement-curseur.js', import.meta.url), 'utf8');
const script = new vm.Script(source, { filename: 'src/poste/etalement-curseur.js' });

function charger() {
  const interdit = nom => () => { throw new Error('Dépendance interdite : ' + nom); };
  const math = Object.create(Math);
  Object.defineProperty(math, 'random', { value: interdit('Math.random') });
  const temoin = Object.freeze({ intact: true });
  const contexte = vm.createContext({
    Math: Object.freeze(math), BITUME: { poste: { temoin }, temoin },
    Date: interdit('Date'), performance: Object.freeze({ now: interdit('performance.now') }),
    fetch: interdit('fetch'), Image: interdit('Image'), document: interdit('document'),
    setTimeout: interdit('setTimeout'), setInterval: interdit('setInterval'),
    require: interdit('require')
  }, { codeGeneration: { strings: false, wasm: false } });
  script.runInContext(contexte, { timeout: 1000 });
  assert.equal(contexte.BITUME.temoin, temoin);
  assert.equal(contexte.BITUME.poste.temoin, temoin);
  assert.deepEqual(Object.keys(contexte.BITUME.poste).sort(), ['etalement-curseur', 'temoin']);
  return contexte.BITUME.poste['etalement-curseur'];
}

const proche = (a, b) => assert.ok(Math.abs(a - b) < 1e-12, a + ' != ' + b);

test('module autonome, taille, contrat et instance immuable', () => {
  const p = charger();
  assert.ok(Buffer.byteLength(source) <= 14000);
  assert.equal(p.dureeMs, 150);
  const e = p.creer();
  assert.ok(Object.isFrozen(e));
  assert.equal(e.initiale, 0);
  assert.equal(e.cible, 1);
  for (const nom of ['progression', 'valeur', 'valeurConfirmee', 'annulee', 'validee', 'enCours']) {
    assert.equal(typeof p[nom], 'function');
    assert.equal(typeof e[nom], 'function');
  }
  const code = source.replace(/\/\*[\s\S]*?\*\/|\/\/[^\r\n]*/g, '');
  assert.doesNotMatch(code, /\bMath\s*\.\s*random|\b(?:Date|performance|document|window|fetch|Image|require|setTimeout|setInterval|WebSocket)\b/);
});

test('cubic Hermite : durée, symétrie, monotonie, tangentes et bornes', () => {
  const p = charger();
  assert.equal(p.progression(-1), 0);
  assert.equal(p.progression(0), 0);
  proche(p.progression(37.5), 0.15625);
  proche(p.progression(75), 0.5);
  proche(p.progression(112.5), 0.84375);
  assert.equal(p.progression(150), 1);
  assert.equal(p.progression(500), 1);
  let avant = 0;
  for (let i = 0; i <= 1500; i++) {
    const t = i / 10, q = p.progression(t);
    assert.ok(q >= avant && q <= 1);
    proche(q + p.progression(150 - t), 1);
    avant = q;
  }
  assert.ok(p.progression(.001) / .001 < 1e-6);
  assert.ok((1 - p.progression(149.999)) / .001 < 1e-6);
  for (let k = 1; k < 18; k++) {
    const t = 150 - 10 ** -k;
    assert.ok(p.progression(t) <= 1);
    assert.equal(p.validee(t), t === 150);
  }
});

test('la révélation se fait de gauche à droite, même pour une cible inférieure', () => {
  const p = charger();
  for (const initiale of [0, .35, 1]) for (const cible of [0, .2, .8, 1]) {
    const e = p.creer({ initiale, cible });
    let avant = 0;
    for (let t = 0; t <= 150; t++) {
      const v = e.valeur(t);
      assert.ok(v >= avant && v <= cible);
      proche(v, cible * p.progression(t));
      assert.equal(e.valeurConfirmee(t), t < 150 ? initiale : cible);
      assert.equal(e.validee(t), t >= 150);
      assert.equal(e.enCours(t), t < 150);
      avant = v;
    }
    assert.equal(e.valeur(150), cible);
  }
});

test('relâchement anticipé : annulation irréversible, même sans image intermédiaire', () => {
  const p = charger(), e = p.creer({ initiale: .28, cible: .8 });
  for (const r of [0, 1, 16.67, 75, 149.999]) {
    if (r > 0) {
      assert.equal(e.annulee(r - .001, r), false);
      proche(e.valeur(r - .001, r), e.valeur(r - .001));
    }
    for (const t of [r, 150, 500, 100000]) {
      assert.equal(e.annulee(t, r), true);
      assert.equal(e.validee(t, r), false);
      assert.equal(e.enCours(t, r), false);
      assert.equal(e.progression(t, r), 0);
      assert.equal(e.valeur(t, r), .28);
      assert.equal(e.valeurConfirmee(t, r), .28);
    }
  }
  for (const r of [150, 150.001, 800, Infinity, undefined]) {
    assert.equal(e.validee(149.999, r), false);
    assert.equal(e.validee(150, r), true);
    assert.equal(e.annulee(500, r), false);
    assert.equal(e.valeur(500, r), .8);
    assert.equal(e.valeurConfirmee(500, r), .8);
  }
});

test('entrées hors domaine : aucun NaN ni infini et valeurs bornées', () => {
  const p = charger();
  const invalides = [NaN, Infinity, -Infinity, undefined, null, {}, [], '75', -1, 2];
  for (const v of invalides) for (const t of invalides) {
    const e = p.creer({ initiale: v, cible: v });
    for (const r of invalides) {
      for (const n of [e.valeur(t, r), e.valeurConfirmee(t, r), e.progression(t, r)]) {
        assert.ok(Number.isFinite(n) && n >= 0 && n <= 1);
      }
      assert.equal(typeof e.validee(t, r), 'boolean');
      assert.equal(typeof e.annulee(t, r), 'boolean');
      assert.ok(!(e.validee(t, r) && e.annulee(t, r)));
    }
  }
  for (const o of [null, undefined, 0, false, 'x']) assert.equal(p.creer(o).cible, 1);
  const e = p.creer({ initiale: -1, cible: 9 });
  assert.equal(e.initiale, 0);
  assert.equal(e.cible, 1);
});

test('déterminisme, indépendance de la cadence, instances isolées et options non mutées', () => {
  const a = charger(), b = charger();
  const o = Object.freeze({ initiale: .19, cible: .91 });
  const e = a.creer(o), f = b.creer(o);
  const temps = [0, 7, 16.667, 36, 75, 98, 149.9, 150, 200];
  for (const r of [undefined, 87, 150]) for (const t of temps) {
    const attendu = f.valeur(t, r);
    for (let i = 200; i >= 0; i--) e.valeur(i, r);
    a.creer({ initiale: 1, cible: .1 }).valeur(t, r);
    assert.equal(e.valeur(t, r), attendu);
    assert.equal(e.valeur(t, r), a.valeur(o.initiale, o.cible, t, r));
    assert.equal(e.valeurConfirmee(t, r), f.valeurConfirmee(t, r));
  }
  assert.deepEqual(o, { initiale: .19, cible: .91 });
});

test('chemin par image exclusivement scalaire, sans objets ni fermetures', () => {
  const p = charger(), e = p.creer({ initiale: .2, cible: .7 });
  const debut = source.indexOf('  function creer(');
  const chemin = source.slice(0, debut).replace(/\/\*[\s\S]*?\*\/|\/\/[^\r\n]*/g, '');
  assert.doesNotMatch(chemin, /\bnew\s|\bArray\b|\bObject\b|\breturn\s*[{\[]/);
  let total = 0;
  for (let i = 0; i < 100000; i++) total += e.valeur(i % 200, i % 2 ? 80 : Infinity);
  assert.ok(Number.isFinite(total));
  assert.equal(e.progression, p.progression);
  assert.equal(e.annulee, p.annulee);
});

test('avant appui ou temps invalide : repos sur la valeur confirmée', () => {
  const e = charger().creer({ initiale: .71, cible: .19 });
  for (const t of [-1, -Infinity, Infinity, NaN, undefined, null, '0']) {
    assert.equal(e.valeur(t), .71);
    assert.equal(e.valeurConfirmee(t), .71);
    assert.equal(e.enCours(t), false);
    assert.equal(e.validee(t), false);
    assert.equal(e.annulee(t, 0), false);
    assert.equal(e.progression(t), 0);
  }
  assert.equal(e.enCours(0), true);
  assert.equal(e.valeur(0), 0);
  assert.equal(e.valeur(150), .19);
  assert.equal(e.valeur(150, 149.999), .71);
});
