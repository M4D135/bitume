import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';

const source = readFileSync(new URL('../src/poste/transition-rideau.js', import.meta.url), 'utf8');
const script = new vm.Script(source, { filename: 'src/poste/transition-rideau.js' });
const types = ['rideau-vertical', 'fondu-radial', 'volets-plisses', 'rideau-horizontal'];
const proche = (a, b, eps = 1e-10) => assert.ok(Math.abs(a - b) <= eps, `${a} != ${b}`);
const empreinte = valeur => createHash('sha256').update(JSON.stringify(valeur)).digest('hex');

function charger() {
  const interdit = nom => () => { throw new Error('Dépendance interdite : ' + nom); };
  const math = Object.create(Math);
  Object.defineProperty(math, 'random', { value: interdit('Math.random') });
  const temoin = Object.freeze({ intact: true });
  const contexte = vm.createContext({
    Math: Object.freeze(math), BITUME: { poste: { temoin }, temoin },
    Date: interdit('Date'), performance: Object.freeze({ now: interdit('performance.now') }),
    fetch: interdit('fetch'), Image: interdit('Image'), require: interdit('require'),
    setTimeout: interdit('setTimeout'), setInterval: interdit('setInterval'),
  }, { codeGeneration: { strings: false, wasm: false } });
  script.runInContext(contexte, { timeout: 1000 });
  assert.equal(contexte.BITUME.temoin, temoin);
  assert.equal(contexte.BITUME.poste.temoin, temoin);
  assert.deepEqual(Object.keys(contexte.BITUME).sort(), ['poste', 'temoin']);
  assert.deepEqual(Object.keys(contexte.BITUME.poste).sort(), ['temoin', 'transition-rideau']);
  return contexte.BITUME.poste['transition-rideau'];
}

function verifierSortie(s) {
  assert.ok(s.every(Number.isFinite), 'sortie finie');
  assert.ok(s[0] >= 0 && s[0] <= 1, 'masque borné');
  assert.ok(s[1] >= 0 && s[1] <= 1, 'lueur bornée');
  assert.ok(s[2] >= .6 && s[2] <= 1, 'lumière bornée');
  assert.ok(s[3] >= -1 && s[3] <= 1, 'relief borné');
}

test('transition : module autonome, taille et fonctions publiques', () => {
  const api = charger();
  assert.equal(typeof api.creer, 'function');
  assert.equal(typeof api.easing, 'function');
  assert.ok(Buffer.byteLength(source, 'utf8') <= 14000);
  const code = source.replace(/\/\*[\s\S]*?\*\/|\/\/[^\r\n]*/g, '');
  assert.doesNotMatch(code, /\bMath\s*\.\s*random|\b(?:Date|document|window|fetch|Image|require|WebSocket)\b/);
  assert.doesNotMatch(code, /\bimport\s*(?:\(|['"{*])|\bexport\s/);
  const t = api.creer();
  assert.ok(Object.isFrozen(t));
  assert.equal(t.type, 'rideau-vertical');
  assert.equal(t.duree, 400);
  for (const nom of ['progression', 'masque', 'echantillon']) {
    assert.equal(typeof t[nom], 'function');
    assert.doesNotMatch(String(t[nom]), /\bnew\b|\breturn\s*[\[{]|\bArray\s*\(/);
  }
});

test('transition : expo in-out continue, symétrique et strictement croissante', () => {
  const { easing, creer } = charger();
  assert.equal(easing(0), 0);
  assert.equal(easing(.5), .5);
  assert.equal(easing(1), 1);
  proche(easing(.25), 31 / 2046);
  let dernier = -1;
  for (let i = 0; i <= 1000; i++) {
    const t = i / 1000, p = easing(t);
    assert.ok(p > dernier);
    proche(p + easing(1 - t), 1);
    dernier = p;
  }
  for (const duree of [200, 320, 400, 600]) {
    const t = creer({ duree });
    assert.equal(t.progression(-1), 0);
    assert.equal(t.progression(0), 0);
    assert.equal(t.progression(duree / 2), .5);
    assert.equal(t.progression(duree), 1);
    assert.equal(t.progression(duree + 1), 1);
  }
  assert.equal(creer({ duree: 100 }).duree, 200);
  assert.equal(creer({ duree: 900 }).duree, 600);
});

for (const type of types) {
  test(`${type} : masque monotone, bornes, extrémités et tampon réutilisé`, () => {
    const { creer } = charger();
    const sortie = new Float64Array(4);
    for (const options of [{}, { inverse: true, duree: 200, rapport: .25, plis: 4, douceur: .001 },
      { duree: 600, rapport: 8, plis: 23, douceur: .04 }]) {
      const t = creer({ type, ...options });
      for (let y = 0; y <= 10; y++) for (let x = 0; x <= 20; x++) {
        let dernier = -1;
        for (let i = 0; i <= 32; i++) {
          const p = t.progression(t.duree * i / 32), u = x / 20, v = y / 10;
          assert.equal(t.echantillon(u, v, p, sortie), sortie);
          verifierSortie(sortie);
          assert.equal(sortie[0], t.masque(u, v, p));
          assert.ok(sortie[0] >= dernier);
          dernier = sortie[0];
          if (i === 0 || i === 32) assert.deepEqual([...sortie], [i === 0 ? 0 : 1, 0, 1, 0]);
          if (type !== 'volets-plisses') assert.equal(sortie[3], 0);
        }
      }
    }
  });
}

test('transition : orientation, cercle en pixels et charnières alternées sans saut de masque', () => {
  const { creer } = charger();
  const v = creer({ type: 'rideau-vertical' });
  assert.equal(v.masque(.1, .2, .5), 1);
  assert.equal(v.masque(.9, .8, .5), 0);
  proche(v.masque(.1, .5, .5), .5);
  const h = creer({ type: 'rideau-horizontal' });
  assert.equal(h.masque(.2, .9, .5), 1);
  assert.equal(h.masque(.8, .1, .5), 0);
  proche(h.masque(.5, .9, .5), .5);
  const r = creer({ type: 'fondu-radial', rapport: 2 });
  assert.equal(r.masque(.5, .5, .5), 1);
  assert.equal(r.masque(0, 0, .5), 0);
  proche(r.masque(.5 + .2, .5, .36), r.masque(.5, .5 + .4, .36));
  const ri = creer({ type: 'fondu-radial', inverse: true });
  assert.equal(ri.masque(.5, .5, .5), 0);
  assert.equal(ri.masque(0, 0, .5), 1);
  for (const type of ['rideau-vertical', 'rideau-horizontal', 'volets-plisses']) {
    const a = creer({ type }), b = creer({ type, inverse: true });
    proche(a.masque(.27, .61, .44), b.masque(.73, .39, .44));
  }
  const f = creer({ type: 'volets-plisses', plis: 10 });
  const s = new Float64Array(4);
  assert.ok(f.echantillon(.05, .5, .5, s)[3] > .1);
  assert.ok(f.echantillon(.15, .5, .5, s)[3] < -.1);
  assert.ok(f.masque(.005, .5, .5) > f.masque(.095, .5, .5));
  assert.ok(f.masque(.105, .5, .5) < f.masque(.195, .5, .5));
  for (let i = 1; i < 10; i++) for (let j = 0; j <= 100; j++) {
    proche(f.masque(i / 10 - 1e-10, .5, j / 100), f.masque(i / 10 + 1e-10, .5, j / 100), 1e-6);
  }
});

test('transition : paramètres invalides, NaN, lueur désactivable et continuité temporelle', () => {
  const { creer } = charger();
  const t = creer({ type: 'volets-plisses', duree: NaN, rapport: Infinity, plis: -Infinity,
    douceur: NaN, intensite: 0 });
  assert.equal(t.duree, 400);
  assert.equal(t.rapport, 16 / 9);
  assert.equal(t.plis, 10);
  const s = new Float64Array(4);
  for (const x of [NaN, Infinity, -Infinity, undefined, null, {}, -20, 20]) {
    verifierSortie(t.echantillon(x, x, x, s));
    assert.equal(s[1], 0);
    assert.ok(Number.isFinite(t.progression(x)));
  }
  for (const type of types) {
    const f = creer({ type, douceur: .001, plis: 24 });
    for (let i = 0; i <= 100; i++) {
      f.echantillon(i / 100, i / 100, 1e-10, s);
      proche(s[1], 0, 1e-7); proche(s[2], 1, 1e-7); proche(s[3], 0, 1e-7);
      f.echantillon(i / 100, i / 100, 1 - 1e-10, s);
      proche(s[1], 0, 1e-7); proche(s[2], 1, 1e-7); proche(s[3], 0, 1e-7);
    }
  }
});

test('transition : mêmes résultats entre VM, sans historique ni mutation des options', () => {
  const a = charger(), b = charger();
  function empreintes(api, options) {
    const t = api.creer(options), valeurs = [], s = new Float32Array(4);
    for (let i = 0; i <= 120; i++) {
      t.echantillon((i % 13) / 12, (i % 11) / 10, t.progression(i * 5), s);
      valeurs.push([...s]);
    }
    return empreinte(valeurs);
  }
  const hashes = [];
  for (const type of types) {
    const options = Object.freeze({ type, duree: 600, rapport: 16 / 9, plis: 11 });
    const attendu = empreintes(a, options);
    empreintes(a, { type: 'volets-plisses', inverse: true });
    assert.equal(empreintes(a, options), attendu);
    assert.equal(empreintes(b, options), attendu);
    hashes.push(attendu);
  }
  assert.equal(new Set(hashes).size, types.length);
});
