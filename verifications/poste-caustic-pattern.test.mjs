import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';

const source = readFileSync(new URL('../src/poste/caustic-pattern.js', import.meta.url), 'utf8');
const script = new vm.Script(source, { filename: 'src/poste/caustic-pattern.js' });
const graines = [0, 1, 46, -17, 0xffffffff, 'verre', '', undefined];

function charger() {
  const interdit = nom => () => { throw new Error('Dépendance interdite : ' + nom); };
  const math = Object.create(Math);
  Object.defineProperty(math, 'random', { value: interdit('Math.random') });
  const temoin = Object.freeze({ intact: true });
  const contexte = vm.createContext({ Math: Object.freeze(math), BITUME: { poste: { temoin }, temoin },
    Date: interdit('Date'), fetch: interdit('fetch'), Image: interdit('Image'),
    document: undefined, window: undefined, require: interdit('require') },
  { codeGeneration: { strings: false, wasm: false } });
  script.runInContext(contexte, { timeout: 1000 });
  assert.equal(contexte.BITUME.temoin, temoin);
  assert.equal(contexte.BITUME.poste.temoin, temoin);
  assert.deepEqual(Object.keys(contexte.BITUME.poste).sort(), ['caustic-pattern', 'temoin']);
  return contexte.BITUME.poste['caustic-pattern'];
}

function grille(effet, temps) {
  const valeurs = [];
  for (let j = 0; j <= 48; j++) for (let i = 0; i <= 48; i++) {
    valeurs.push(effet.echantillonner(i / 48, j / 48, temps));
  }
  return valeurs;
}
const empreinte = a => createHash('sha256').update(JSON.stringify(a)).digest('hex');

test('module autonome, paramètres et budget de code', () => {
  const e = charger();
  assert.equal(e.echelle, .3);
  assert.equal(e.opacite, .15);
  assert.equal(e.periode, 8);
  assert.ok(Buffer.byteLength(source) <= 14000);
  assert.ok(Object.isFrozen(e));
  assert.equal(typeof e.creer, 'function');
  assert.equal(typeof e.echantillonner, 'function');
  const code = source.replace(/\/\*[\s\S]*?\*\/|\/\/[^\r\n]*/g, '');
  assert.doesNotMatch(code, /\b(?:document|window|Date|fetch|XMLHttpRequest|Image|WebSocket|require)\b|\bMath\s*\.\s*random/);
  const corps = code.slice(code.indexOf('function echantillonner'), code.indexOf('return Object.freeze({ echelle'));
  assert.doesNotMatch(corps, /\bnew\b|\[|\b(?:Array|Object|Map|Set)\b/);
});

test('alpha borné, réseau contrasté et projection limitée au panneau', () => {
  const e = charger();
  for (const graine of graines) for (const temps of [-2, 0, 1.25, 4, 7.9]) {
    const effet = e.creer({ graine });
    const a = grille(effet, temps);
    assert.ok(a.every(x => Number.isFinite(x) && x >= 0 && x <= .15));
    assert.ok(Math.max(...a) > .10, 'filaments lumineux');
    const fraction = a.filter(x => x > .015).length / a.length;
    assert.ok(fraction > .04 && fraction < .6, 'filaments distincts sur fond sombre');
    for (const q of [0, .1, .5, 1]) {
      for (const p of [[0, q], [1, q], [q, 0], [q, 1], [-.001, q], [q, 1.001]]) {
        assert.equal(effet.echantillonner(...p, temps), 0);
      }
    }
  }
});

test('valeurs non finies et hors domaine, sans NaN', () => {
  const e = charger();
  for (const v of [NaN, Infinity, -Infinity, null, '0.5', {}]) {
    assert.equal(e.echantillonner(v, .5, 0), 0);
    assert.equal(e.echantillonner(.5, v, 0), 0);
    assert.equal(e.echantillonner(.5, .5, v), 0);
  }
  assert.ok(Number.isFinite(e.echantillonner(.5, .5, Number.MAX_VALUE)));
  assert.equal(e.echantillonner(.5, .5), e.echantillonner(.5, .5, 0));
  for (const graine of [NaN, Infinity, null, {}, []]) {
    assert.equal(empreinte(grille(e.creer({ graine }), 0)), empreinte(grille(e, 0)));
  }
});

test('déterminisme, graines distinctes et absence de mutation', () => {
  const a = charger(), b = charger();
  const signatures = new Set();
  for (const graine of graines) {
    const o = Object.freeze({ graine });
    const effet = a.creer(o), ref = empreinte(grille(effet, 1.5));
    grille(effet, 3.75);
    grille(a.creer({ graine: 999 }), 2);
    assert.equal(empreinte(grille(effet, 1.5)), ref);
    assert.equal(empreinte(grille(b.creer(o), 1.5)), ref);
    assert.ok(Object.isFrozen(effet));
    signatures.add(ref);
  }
  assert.equal(signatures.size, graines.length - 1); // undefined et 46 : même défaut
});

test('animation continue, boucle de huit secondes sans saut', () => {
  const e = charger();
  const a = grille(e, 0), b = grille(e, 2), c = grille(e, 8);
  assert.deepEqual(c, a);
  assert.deepEqual(grille(e, -2), grille(e, 6));
  assert.ok(a.filter((v, i) => Math.abs(v - b[i]) > .015).length > 100);
  for (const t of [0, 1, 2, 4, 7.9999]) {
    const p = grille(e, t), q = grille(e, t + .0001);
    assert.ok(p.every((v, i) => Math.abs(v - q[i]) < .004), 'continuité temporelle');
  }
});

test('continuité spatiale des filaments et extinction douce au bord', () => {
  const e = charger();
  for (const temps of [0, 2, 5]) {
    for (let j = 0; j < 80; j++) for (let i = 0; i < 80; i++) {
      const x = i / 80, y = j / 80, a = e.echantillonner(x, y, temps);
      assert.ok(Math.abs(a - e.echantillonner(x + .0001, y, temps)) < .008);
      assert.ok(Math.abs(a - e.echantillonner(x, y + .0001, temps)) < .008);
    }
  }
  for (let i = 0; i <= 100; i++) assert.ok(e.echantillonner(.0001, i / 100, 0) < .00001);
});
