import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';

const source = readFileSync(new URL('../src/poste/foudre.js', import.meta.url), 'utf8');
const script = new vm.Script(source, { filename: 'src/poste/foudre.js' });
const formes = ['nuage-sol', 'dans-le-nuage', 'lointain'];
const graines = [0, 1, 4, 5, -17, 0x7fffffff, 0xffffffff, 'orage', 'éclair', ''];
const empreinte = (v) => createHash('sha256').update(JSON.stringify(v)).digest('hex');
const distance = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);

function charger() {
  const interdit = nom => () => { throw new Error('Dépendance interdite : ' + nom); };
  const math = Object.create(Math);
  Object.defineProperty(math, 'random', { value: interdit('Math.random') });
  const temoin = Object.freeze({ intact: true });
  const contexte = vm.createContext({ Math: Object.freeze(math), BITUME: { poste: { temoin }, temoin },
    Date: interdit('Date'), fetch: interdit('fetch'), Image: interdit('Image'), require: interdit('require'),
    performance: Object.freeze({ now: interdit('performance.now') }),
    crypto: Object.freeze({ getRandomValues: interdit('crypto.getRandomValues') })
  }, { codeGeneration: { strings: false, wasm: false } });
  script.runInContext(contexte, { timeout: 1000 });
  assert.equal(contexte.BITUME.temoin, temoin);
  assert.equal(contexte.BITUME.poste.temoin, temoin);
  return contexte.BITUME.poste;
}

function verifier(f, depart, arrivee) {
  assert.ok(formes.includes(f.forme));
  assert.ok(f.tronc.length >= 16 && f.tronc.length <= 128);
  assert.ok(f.branches.length >= 3 && f.branches.length <= 12);
  assert.equal(f.segments.length, f.tronc.length + f.branches.reduce((n, b) => n + b.length, 0));
  assert.ok(f.segments.length <= (f.forme === 'lointain' ? 88 : 448));
  const sommets = new Set();
  let indice = 0;
  for (const [j, canal] of [f.tronc, ...f.branches].entries()) {
    assert.ok(canal.length > 0);
    if (j) assert.ok(sommets.has(canal[0].a), 'fourche exactement raccordée à un canal existant');
    for (const [i, s] of canal.entries()) {
      assert.equal(s, f.segments[indice++], 'pas de duplication de segments');
      for (const p of [s.a, s.b]) {
        assert.equal(p.length, 3);
        assert.ok(p.every(Number.isFinite), 'coordonnées finies');
        sommets.add(p);
      }
      assert.ok(distance(s.a, s.b) > 0, 'segment non dégénéré');
      assert.ok(s.epaisseur > 0 && s.epaisseur <= 1.2);
      assert.ok(s.intensite > 0 && s.intensite <= 1);
      if (i) {
        assert.equal(s.a, canal[i - 1].b, 'aucune fissure dans le canal');
        assert.ok(s.epaisseur < canal[i - 1].epaisseur, 'diamètre décroissant');
      }
    }
  }
  if (depart) assert.equal(distance(f.tronc[0].a, depart), 0);
  if (arrivee) assert.equal(distance(f.tronc.at(-1).b, arrivee), 0);
  assert.ok(f.rallumages === 2 || f.rallumages === 3);
  assert.ok(f.duree > .35 && f.duree < .65);
}

function signature(f) {
  const temps = Array.from({ length: 701 }, (_, i) => f.intensite(i / 1000));
  return empreinte([f, temps]);
}

test('foudre : registre isolé, autonomie et taille du module', () => {
  const poste = charger();
  assert.deepEqual(Object.keys(poste).sort(), ['foudre', 'temoin']);
  assert.equal(typeof poste.foudre.creer, 'function');
  assert.equal(typeof poste.foudre.intensite, 'function');
  assert.ok(Buffer.byteLength(source) <= 14000);
  const code = source.replace(/\/\*[\s\S]*?\*\/|\/\/[^\r\n]*/g, '');
  assert.doesNotMatch(code, /\b(?:document|window|fetch|XMLHttpRequest|WebSocket|Image|require|importScripts|Date)\b/);
  assert.doesNotMatch(code, /\bMath\s*\.\s*random|\bimport\s*(?:\(|['"{*])|\bexport\s/);
});

for (const forme of formes) {
  test('foudre : segments, cotes, raccords et budget : ' + forme, () => {
    const { creer } = charger().foudre;
    for (const graine of graines) {
      const f = creer({ graine, forme });
      verifier(f);
      assert.equal(f.forme, forme);
      assert.ok(f.segments.every(s => s.a[1] >= 0 && s.b[1] >= 0));
      if (forme !== 'dans-le-nuage') {
        assert.equal(f.tronc.at(-1).b[1], 0);
        assert.ok(f.tronc.every(s => s.a[1] >= s.b[1]));
      }
      if (forme === 'lointain') assert.ok(f.segments.every(s => s.intensite <= .62));
    }
  });
}

test('foudre : extrémités exactes, inférence et vecteurs valides', () => {
  const { creer } = charger().foudre;
  for (const [depart, arrivee] of [[[42, 900, -20], [90, 0, 33]], [[100, 400, 200], [-50, 410, 1800]],
    [[0, 20, 0], [0, 21, 0]], [[0, 0, 0], [100, 0, 0]], [[10, 0, 10], [10, 500, 10]],
    [[1e7, 1e7, 1e7], [-1e7, 0, -1e7]]]) {
    const f = creer({ depart, arrivee });
    verifier(f, depart, arrivee);
    assert.equal(f.forme, Math.min(depart[1], arrivee[1]) <= 1 ? 'nuage-sol' : 'dans-le-nuage');
    assert.ok(f.segments.every(s => s.a[1] >= 0 && s.b[1] >= 0));
  }
  const f = creer({ depart: { x: 1, y: 200, z: 2 }, arrivee: new Float32Array([3, 0, 4]) });
  verifier(f, [1, 200, 2], [3, 0, 4]);
});

test('foudre : amorce, coup, deux ou trois reprises, enveloppe continue et bornée', () => {
  const poste = charger().foudre;
  const compte = new Set();
  for (const graine of graines) {
    const f = poste.creer({ graine });
    compte.add(f.rallumages);
    for (const t of [-1, 0, NaN, Infinity, -Infinity, f.duree, f.duree + 1]) assert.equal(f.intensite(t), 0);
    const valeurs = Array.from({ length: 7001 }, (_, i) => f.intensite(i / 10000));
    assert.ok(valeurs.every(v => Number.isFinite(v) && v >= 0 && v <= 1));
    assert.ok(valeurs.slice(0, 400).some(v => v > .005 && v < .06));
    const pics = valeurs.filter((v, i) => i > 0 && i < valeurs.length - 1 && v > .25 && v > valeurs[i - 1] && v >= valeurs[i + 1]);
    assert.equal(pics.length, 1 + f.rallumages, 'nombre de coups distincts');
    assert.ok(pics[0] > .98 && pics[1] < pics[0]);
    assert.ok(valeurs.every((v, i) => !i || Math.abs(v - valeurs[i - 1]) < .12), 'aucun saut à 0,1 ms');
  }
  assert.deepEqual([...compte].sort(), [2, 3]);
  for (let i = 0; i < 700; i++) assert.equal(poste.intensite(i / 1000), poste.creer().intensite(i / 1000));
});

test('foudre : déterminisme inter-VM, diversification, saisons sans effet', () => {
  const a = charger().foudre, b = charger().foudre;
  for (const forme of formes) {
    const empreintes = new Set();
    for (const graine of graines) {
      const options = Object.freeze({ graine, forme, depart: Object.freeze([1, 900, 2]), arrivee: Object.freeze([6, 0, 9]) });
      const attendu = signature(a.creer(options));
      a.creer({ graine: 'autre' });
      assert.equal(signature(a.creer(options)), attendu);
      assert.equal(signature(b.creer(options)), attendu);
      for (const saison of ['printemps', 'ete', 'automne', 'hiver']) assert.equal(signature(a.creer({ ...options, saison })), attendu);
      empreintes.add(attendu);
    }
    assert.equal(empreintes.size, graines.length);
  }
});

test('foudre : entrées hors domaine, coïncidence et indépendance', () => {
  const { creer } = charger().foudre;
  const attendu = signature(creer());
  for (const options of [null, false, 1, 'foudre', {}, { graine: NaN }, { graine: Infinity }, { depart: [0, NaN, 0] }, { arrivee: [0, 0, Infinity] }]) {
    assert.equal(signature(creer(options)), attendu);
  }
  const vide = creer({ depart: [0, 10, 0], arrivee: [0, 10, 0] });
  assert.equal(vide.segments.length, 0);
  assert.equal(vide.intensite(.05), 0);
  const a = creer(), b = creer();
  a.tronc[0].a[0] = 123;
  a.tronc[0].epaisseur = 999;
  a.branches.length = 0;
  assert.equal(signature(b), attendu);
  assert.equal(signature(creer()), attendu);
});
