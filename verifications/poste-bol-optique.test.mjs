import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';

const source = readFileSync(new URL('../src/poste/bol-optique.js', import.meta.url), 'utf8');
const script = new vm.Script(source, { filename: 'src/poste/bol-optique.js' });
const empreinte = v => createHash('sha256').update(JSON.stringify(v)).digest('hex');
const sub = (a, b) => a.map((v, i) => v - b[i]);
const dot = (a, b) => a.reduce((s, v, i) => s + v * b[i], 0);
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const graines = [0, 1, 46, 20261214, -17, 0xffffffff, 'optique', ''];

function charger() {
  const interdit = nom => () => { throw new Error('Dépendance interdite : ' + nom); };
  const math = Object.create(Math);
  Object.defineProperty(math, 'random', { value: interdit('Math.random') });
  const temoin = Object.freeze({ intact: true });
  const contexte = vm.createContext({ Math: Object.freeze(math), BITUME: { poste: { temoin }, temoin },
    Date: interdit('Date'), performance: { now: interdit('performance.now') },
    crypto: { getRandomValues: interdit('crypto.getRandomValues') }, fetch: interdit('fetch'),
    XMLHttpRequest: interdit('XMLHttpRequest'), WebSocket: interdit('WebSocket'),
    Image: interdit('Image'), require: interdit('require'), setTimeout: interdit('setTimeout')
  }, { codeGeneration: { strings: false, wasm: false } });
  script.runInContext(contexte, { timeout: 1000 });
  assert.equal(contexte.BITUME.temoin, temoin);
  assert.equal(contexte.BITUME.poste.temoin, temoin);
  assert.deepEqual(Object.keys(contexte.BITUME).sort(), ['poste', 'temoin']);
  assert.deepEqual(Object.keys(contexte.BITUME.poste).sort(), ['bol-optique', 'temoin']);
  return { poste: contexte.BITUME.poste['bol-optique'], creer(options) {
    contexte.options = options;
    try { return vm.runInContext("BITUME.poste['bol-optique'].creer(options)", contexte, { timeout: 2000 }); }
    finally { delete contexte.options; }
  } };
}

// Une coque et un anneau fermés : deux faces par arête et sens opposés.
// Le volume signé doit être positif, même si les objets sont concaves.
function verifier(piece) {
  const aretes = new Map(), sommets = new Map();
  let volume = 0, lisses = 0;
  const origine = piece.tri[0][0];
  const id = p => { const c = JSON.stringify(p); if (!sommets.has(c)) sommets.set(c, sommets.size); return sommets.get(c); };
  for (const tri of piece.tri) {
    assert.equal(tri.length, 6);
    for (const v of tri) {
      assert.equal(v.length, 3);
      assert.ok(v.every(Number.isFinite), 'vecteur fini');
    }
    const [a, b, c, na, nb, nc] = tri;
    const face = cross(sub(b, a), sub(c, a)), aire = Math.hypot(...face);
    assert.ok(aire > 1e-12, 'triangle non dégénéré');
    for (const n of [na, nb, nc]) {
      assert.ok(Math.abs(Math.hypot(...n) - 1) < 1e-6, 'normale unitaire');
      assert.ok(dot(face, n) / aire > 1e-8, 'normale vers l’extérieur');
    }
    if (Math.hypot(...sub(na, nb)) > 1e-5 || Math.hypot(...sub(na, nc)) > 1e-5) lisses++;
    volume += dot(sub(a, origine), cross(sub(b, origine), sub(c, origine))) / 6;
    const ids = [a, b, c].map(id);
    for (let i = 0; i < 3; i++) {
      const x = ids[i], y = ids[(i + 1) % 3], k = Math.min(x, y) + ',' + Math.max(x, y);
      const v = aretes.get(k) || [0, 0];
      v[0]++; v[1] += x < y ? 1 : -1;
      aretes.set(k, v);
    }
  }
  for (const [nombre, sens] of aretes.values()) {
    assert.equal(nombre, 2, 'arête fermée');
    assert.equal(sens, 0, 'arête orientée');
  }
  assert.ok(volume > 0, 'volume extérieur positif');
  assert.ok(lisses > 0, 'normales interpolées');
}

function cotes(pieces) {
  const min = [Infinity, Infinity, Infinity], max = [-Infinity, -Infinity, -Infinity];
  for (const p of pieces) for (const tri of p.tri) for (const v of tri.slice(0, 3)) {
    for (let k = 0; k < 3; k++) { min[k] = Math.min(min[k], v[k]); max[k] = Math.max(max[k], v[k]); }
  }
  return { min, max, taille: sub(max, min) };
}

test('bol optique : registre autonome, placement rigide et source compacte', () => {
  const { poste } = charger(), p = poste.placement;
  assert.equal(typeof poste.creer, 'function');
  assert.equal(p.recul.length, 2);
  assert.ok(p.recul.every(Number.isFinite) && p.recul[0] <= p.recul[1]);
  assert.ok(p.pas > 0 && p.rayon >= .5);
  assert.equal(p.souplesse, 0);
  assert.equal(p.raccord, 0);
  assert.ok(Buffer.byteLength(source) <= 14000);
  const code = source.replace(/\/\*[\s\S]*?\*\/|\/\/[^\r\n]*/g, '');
  assert.doesNotMatch(code, /\bMath\s*(?:\.\s*random|\[\s*['"]random['"]\s*\])/);
  assert.doesNotMatch(code, /\b(?:Date|document|window|fetch|XMLHttpRequest|WebSocket|Image|require|importScripts|import|export)\b/);
});

for (const niveau of [0, 1]) {
  test('bol optique : maillage, enveloppe, matières et budget LOD ' + niveau, () => {
    const { creer } = charger();
    for (const graine of graines) {
      const pieces = creer({ graine, niveau });
      assert.equal(pieces.length, 2);
      assert.equal(new Set(pieces.map(p => p.nom)).size, 2);
      for (const p of pieces) {
        assert.match(p.nom, /^poste-bol-optique-/);
        assert.equal(p.groupe, 'bol-optique');
        assert.equal(p.couleur.length, 3);
        assert.ok(p.couleur.every(v => Number.isFinite(v) && v >= 0 && v <= 1));
        verifier(p);
      }
      assert.equal(pieces[0].mat, 16);
      assert.equal(pieces[1].mat, 1.25);
      const nombre = pieces.reduce((s, p) => s + p.tri.length, 0);
      assert.equal(nombre, niveau === 0 ? 2712 : 296);
      assert.ok(nombre <= (niveau === 0 ? 2800 : 350));
      const { min, max, taille } = cotes(pieces);
      assert.ok(Math.abs(taille[0] - .6) < .01, 'longueur 600 mm');
      assert.ok(Math.abs(taille[2] - .8) < .002, 'largeur 800 mm');
      assert.ok(Math.abs(min[1]) < 1e-9, 'ancrage y=0');
      assert.ok(Math.abs(max[1] - .24) < .001, 'pare-brise bas');
      assert.ok(Math.abs(min[2] + max[2]) < 1e-9, 'symétrie latérale');
    }
  });
  test('bol optique : cadre de 15 mm continu et vitre incurvée LOD ' + niveau, () => {
    const [vitre, cadre] = charger().creer({ niveau });
    const pans = niveau === 0 ? 8 : 4, anneaux = niveau === 0 ? 76 : 20;
    for (let i = 0; i < anneaux; i++) {
      const base = i * pans * 2;
      const dehors = cadre.tri[base][0];
      const dedans = cadre.tri[base + (niveau === 0 ? 4 : 1) * 2][0];
      const largeur = Math.hypot(...sub(dehors, dedans));
      assert.ok(largeur > .013 && largeur < .017, 'cadre entre 13 et 17 mm : ' + largeur);
    }
    // La surface avant n'est pas un plan ni un simple paravent vertical.
    const ns = vitre.tri.slice(0, 4 * (niveau === 0 ? 24 : 6));
    assert.ok(ns.some(t => Math.abs(t[3][2]) > .15), 'courbure latérale');
    assert.ok(ns.some(t => t[3][1] > .3), 'inclinaison longitudinale');
  });
}

test('bol optique : déterminisme, saisons, vent et options invalides', () => {
  const a = charger(), b = charger();
  for (const niveau of [0, 1]) for (const graine of graines) {
    const o = Object.freeze({ graine, niveau });
    const h = empreinte(a.creer(o));
    a.creer({ graine: 'autre', niveau: 1 - niveau });
    assert.equal(empreinte(a.creer(o)), h);
    assert.equal(empreinte(b.creer(o)), h);
    for (const saison of ['printemps', 'ete', 'automne', 'hiver']) {
      assert.equal(empreinte(a.creer({ ...o, saison, vent: 1 })), h, 'pièce inerte');
    }
  }
  const defaut = empreinte(a.creer());
  for (const o of [undefined, null, false, 0, '', {}]) assert.equal(empreinte(a.creer(o)), defaut);
  for (const graine of [NaN, Infinity, null, {}, []]) assert.equal(empreinte(a.creer({ graine })), defaut);
  for (const niveau of [NaN, Infinity, '1', null, -1, 2]) assert.equal(empreinte(a.creer({ niveau })), defaut);
  assert.notEqual(empreinte(a.creer({ graine: 1 })), defaut, 'variation de teinte');
});

test('bol optique : créations indépendantes, mêmes contours à chaque graine', () => {
  const { creer } = charger();
  for (const niveau of [0, 1]) {
    const a = creer({ niveau }), b = creer({ niveau }), h = empreinte(b);
    a[0].couleur[0] = 123;
    a[0].tri[0][0][0] = 123;
    a[0].tri[0][3][0] = 123;
    assert.equal(empreinte(b), h);
    assert.equal(empreinte(creer({ niveau })), h);
    assert.equal(empreinte(b.map(p => p.tri)), empreinte(creer({ niveau, graine: 9 }).map(p => p.tri)));
  }
});
